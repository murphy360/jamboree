import { useEffect, useMemo, useState } from "react";
import type { TileLocation } from "./useTileLocations";
import { nextHistoryLimit, resolveHistoryWindow } from "./historyPaging";

type TileHistoryResponse = {
  tile_uuid: string;
  label: string;
  total_points?: number;
  returned_points?: number;
  history_truncated?: boolean;
  items: TileLocation[];
};

const DEFAULT_TILE_HISTORY_LIMIT = Number(import.meta.env.VITE_TILE_HISTORY_LIMIT ?? "7000");
const DEFAULT_TILE_HISTORY_INITIAL_BATCH = Number(
  import.meta.env.VITE_TILE_HISTORY_INITIAL_BATCH ?? "1000",
);
const DEFAULT_TILE_HISTORY_DEDUPE_TOLERANCE_METERS = Number(
  import.meta.env.VITE_TILE_HISTORY_DEDUPE_TOLERANCE_METERS ?? "20",
);

function buildHistoryUrlWithLimit(baseUrl: string, tileUuid: string, limit: number): string {
  const url = new URL(`${baseUrl}/tiles/${encodeURIComponent(tileUuid)}/history`, window.location.origin);
  if (Number.isFinite(limit) && limit > 0) {
    url.searchParams.set("limit", String(limit));
  }
  url.searchParams.set("dedupe_consecutive", "true");
  if (
    Number.isFinite(DEFAULT_TILE_HISTORY_DEDUPE_TOLERANCE_METERS)
    && DEFAULT_TILE_HISTORY_DEDUPE_TOLERANCE_METERS >= 0
  ) {
    url.searchParams.set("dedupe_tolerance_meters", String(DEFAULT_TILE_HISTORY_DEDUPE_TOLERANCE_METERS));
  }
  return url.toString();
}

function historyContinues(payload: TileHistoryResponse): boolean {
  const returnedPoints = payload.returned_points ?? payload.items.length;
  const totalPoints = payload.total_points ?? returnedPoints;
  return Boolean(payload.history_truncated) && returnedPoints < totalPoints;
}

async function fetchHistoryPage(baseUrl: string, tileUuid: string, limit: number): Promise<TileHistoryResponse> {
  const response = await fetch(buildHistoryUrlWithLimit(baseUrl, tileUuid, limit));
  if (!response.ok) {
    throw new Error(`History request failed with ${response.status}`);
  }
  return (await response.json()) as TileHistoryResponse;
}

async function loadPagedHistory(
  baseUrl: string,
  tileUuid: string,
  isCancelled: () => boolean,
  setHistory: (items: TileLocation[]) => void,
): Promise<void> {
  const pageWindow = resolveHistoryWindow(DEFAULT_TILE_HISTORY_LIMIT, DEFAULT_TILE_HISTORY_INITIAL_BATCH);
  let requestedLimit = pageWindow.initialLimit;

  while (!isCancelled()) {
    const payload = await fetchHistoryPage(baseUrl, tileUuid, requestedLimit);
    if (!isCancelled()) {
      setHistory(Array.isArray(payload.items) ? payload.items : []);
    }
    if (!historyContinues(payload)) {
      return;
    }
    const returnedPoints = payload.returned_points ?? payload.items.length;
    const totalPoints = payload.total_points ?? returnedPoints;
    const nextLimit = nextHistoryLimit(requestedLimit, returnedPoints, totalPoints, pageWindow);
    if (nextLimit === null) {
      return;
    }
    requestedLimit = nextLimit;
  }
}

export function useTileHistory(baseUrl: string, tileUuid: string | null) {
  const [history, setHistory] = useState<TileLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const normalizedBaseUrl = useMemo(() => baseUrl.trim().replace(/\/$/, ""), [baseUrl]);

  useEffect(() => {
    if (!normalizedBaseUrl || !tileUuid) {
      setHistory([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const loadHistory = async () => {
      setLoading(true);
      try {
        await loadPagedHistory(normalizedBaseUrl, tileUuid, () => cancelled, setHistory);
      } catch {
        if (!cancelled) {
          setHistory([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [normalizedBaseUrl, tileUuid]);

  return { history, loading };
}

import { useEffect, useMemo, useRef, useState } from "react";
import type { TileLocation } from "./useTileLocations";
import { nextHistoryLimit, resolveHistoryWindow } from "./historyPaging";

export type TileDailySummary = {
  date: string;
  point_count: number;
  start_observed_at: string;
  end_observed_at: string;
  total_span_minutes: number;
};

export type TileDwellCluster = {
  latitude: number;
  longitude: number;
  samples: number;
  minutes_spent: number;
};

export type AreaPolygonPoint = {
  latitude: number;
  longitude: number;
};

export type CustomArea = {
  area_id: string;
  tile_uuid: string;
  name: string;
  polygon: AreaPolygonPoint[];
  samples: number;
  minutes_spent: number;
  created_at: string;
  updated_at: string;
  source_type?: string;
  source_name?: string | null;
  source_url?: string | null;
  source_feature_id?: string | null;
};

export type TileDetails = {
  tile_uuid: string;
  label: string;
  total_points: number;
  returned_points: number;
  history_truncated: boolean;
  first_observed_at: string;
  last_observed_at: string;
  items: TileLocation[];
  daily_breakdown: TileDailySummary[];
  dwell_clusters: TileDwellCluster[];
  custom_areas: CustomArea[];
};

const DEFAULT_TILE_DETAILS_HISTORY_LIMIT = Number(
  import.meta.env.VITE_TILE_DETAILS_HISTORY_LIMIT ?? "7000",
);
const DEFAULT_TILE_DETAILS_INITIAL_BATCH = Number(
  import.meta.env.VITE_TILE_DETAILS_INITIAL_BATCH ?? "1000",
);
const DEFAULT_TILE_DETAILS_DEDUPE_TOLERANCE_METERS = Number(
  import.meta.env.VITE_TILE_DETAILS_DEDUPE_TOLERANCE_METERS ?? "20",
);

function buildDetailsUrlWithLimit(baseUrl: string, tileUuid: string, historyLimit: number): string {
  const url = new URL(`${baseUrl}/tiles/${encodeURIComponent(tileUuid)}/details`, window.location.origin);
  if (Number.isFinite(historyLimit) && historyLimit > 0) {
    url.searchParams.set("history_limit", String(historyLimit));
  }
  url.searchParams.set("dedupe_consecutive", "true");
  if (
    Number.isFinite(DEFAULT_TILE_DETAILS_DEDUPE_TOLERANCE_METERS)
    && DEFAULT_TILE_DETAILS_DEDUPE_TOLERANCE_METERS >= 0
  ) {
    url.searchParams.set("dedupe_tolerance_meters", String(DEFAULT_TILE_DETAILS_DEDUPE_TOLERANCE_METERS));
  }
  return url.toString();
}

function seedDetails(tileUuid: string, initialLocation: TileLocation): TileDetails {
  return {
    tile_uuid: tileUuid,
    label: initialLocation.label,
    total_points: 1,
    returned_points: 1,
    history_truncated: false,
    first_observed_at: initialLocation.observed_at,
    last_observed_at: initialLocation.observed_at,
    items: [initialLocation],
    daily_breakdown: [],
    dwell_clusters: [],
    custom_areas: [],
  };
}

async function fetchDetailsPage(baseUrl: string, tileUuid: string, historyLimit: number): Promise<TileDetails> {
  const response = await fetch(buildDetailsUrlWithLimit(baseUrl, tileUuid, historyLimit));
  if (!response.ok) {
    throw new Error(`Details request failed with ${response.status}`);
  }
  return (await response.json()) as TileDetails;
}

function detailsPageContinues(payload: TileDetails): boolean {
  return payload.history_truncated && payload.returned_points < payload.total_points;
}

async function loadPagedDetails(
  baseUrl: string,
  tileUuid: string,
  isCancelled: () => boolean,
  setDetails: (details: TileDetails) => void,
): Promise<void> {
  const pageWindow = resolveHistoryWindow(
    DEFAULT_TILE_DETAILS_HISTORY_LIMIT,
    DEFAULT_TILE_DETAILS_INITIAL_BATCH,
  );
  let requestedLimit = pageWindow.initialLimit;

  while (!isCancelled()) {
    const payload = await fetchDetailsPage(baseUrl, tileUuid, requestedLimit);
    if (!isCancelled()) {
      setDetails(payload);
    }
    if (!detailsPageContinues(payload)) {
      return;
    }
    const nextLimit = nextHistoryLimit(
      requestedLimit,
      payload.returned_points,
      payload.total_points,
      pageWindow,
    );
    if (nextLimit === null) {
      return;
    }
    requestedLimit = nextLimit;
  }
}

export function useTileDetails(
  baseUrl: string,
  tileUuid: string | null,
  refreshKey = 0,
  initialLocation: TileLocation | null = null,
) {
  const [details, setDetails] = useState<TileDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const normalizedBaseUrl = useMemo(() => baseUrl.trim().replace(/\/$/, ""), [baseUrl]);
  const initialLocationRef = useRef(initialLocation);
  initialLocationRef.current = initialLocation;

  useEffect(() => {
    if (!normalizedBaseUrl || !tileUuid) {
      setDetails(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const seeded = initialLocationRef.current;
    if (seeded && seeded.tile_uuid === tileUuid) {
      setDetails(seedDetails(tileUuid, seeded));
    }

    const loadDetails = async () => {
      setLoading(true);
      try {
        await loadPagedDetails(normalizedBaseUrl, tileUuid, () => cancelled, setDetails);
      } catch {
        // Keep seeded/current details visible if full history loading fails.
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [normalizedBaseUrl, refreshKey, tileUuid]);

  return { details, loading };
}

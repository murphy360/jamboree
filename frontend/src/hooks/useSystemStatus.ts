import { useEffect, useMemo, useState } from "react";

type HealthResponse = {
  status: string;
  app_name: string;
};

type TileStatusResponse = {
  ok: boolean;
  tile_count: number;
  detail: string;
};

type StatusSnapshot = {
  backendConnected: boolean;
  homeAssistantConnected: boolean;
  tileCount: number | null;
};

async function fetchWithTimeout(input: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function readBackendConnected(baseUrl: string): Promise<boolean> {
  const healthResponse = await fetchWithTimeout(`${baseUrl}/health`, 4000);
  const health = (await healthResponse.json()) as HealthResponse;
  return healthResponse.ok && health.status === "ok";
}

async function readTileStatus(baseUrl: string): Promise<Pick<StatusSnapshot, "homeAssistantConnected" | "tileCount">> {
  try {
    const tileStatusResponse = await fetchWithTimeout(`${baseUrl}/debug/tile-status`, 5000);
    const tileStatus = (await tileStatusResponse.json()) as TileStatusResponse;
    return {
      homeAssistantConnected: tileStatusResponse.ok && tileStatus.ok,
      tileCount: tileStatus.tile_count ?? 0,
    };
  } catch {
    return { homeAssistantConnected: false, tileCount: null };
  }
}

async function readSystemStatus(baseUrl: string): Promise<StatusSnapshot> {
  try {
    const backendConnected = await readBackendConnected(baseUrl);
    const tileStatus = await readTileStatus(baseUrl);
    return { backendConnected, ...tileStatus };
  } catch {
    return { backendConnected: false, homeAssistantConnected: false, tileCount: 0 };
  }
}

export function useSystemStatus(baseUrl: string) {
  const [backendConnected, setBackendConnected] = useState(false);
  const [homeAssistantConnected, setHomeAssistantConnected] = useState(false);
  const [tileCount, setTileCount] = useState(0);
  const normalizedBaseUrl = useMemo(() => baseUrl.trim().replace(/\/$/, ""), [baseUrl]);

  useEffect(() => {
    if (!normalizedBaseUrl) {
      return;
    }

    let cancelled = false;
    const refresh = async () => {
      const status = await readSystemStatus(normalizedBaseUrl);
      if (cancelled) {
        return;
      }
      setBackendConnected(status.backendConnected);
      setHomeAssistantConnected(status.homeAssistantConnected);
      if (status.tileCount !== null) {
        setTileCount(status.tileCount);
      }
    };

    void refresh();
    const timerId = window.setInterval(() => {
      void refresh();
    }, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [normalizedBaseUrl]);

  return { backendConnected, homeAssistantConnected, tileCount };
}

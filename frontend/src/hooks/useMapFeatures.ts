import { useEffect, useMemo, useState } from "react";

export type ImportedMapPoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  folderName: string | null;
};

type RawMapFeature = {
  id?: string;
  name?: string;
  folder_name?: string | null;
  geometry_type?: string;
  geometry?: {
    coordinates?: number[];
  };
};

function finiteCoordinate(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapPointRecord(item: RawMapFeature, latitude: number, longitude: number): ImportedMapPoint {
  const name = item.name ?? "Unnamed Point";
  return {
    id: item.id ?? `${name}-${latitude}-${longitude}`,
    name,
    latitude,
    longitude,
    folderName: item.folder_name ?? null,
  };
}

function parseMapPoint(item: RawMapFeature): ImportedMapPoint | null {
  if (item.geometry_type !== "Point") {
    return null;
  }

  const coords = item.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) {
    return null;
  }

  const longitude = finiteCoordinate(coords[0]);
  const latitude = finiteCoordinate(coords[1]);
  if (longitude === null || latitude === null) {
    return null;
  }

  return mapPointRecord(item, latitude, longitude);
}

function isHumanReadableName(name: string): boolean {
  const normalized = name.trim();
  if (!normalized) {
    return false;
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith("feature")) {
    return false;
  }

  const hasLetter = /[a-z]/i.test(normalized);
  const digitsOnly = /^\d+$/.test(normalized);
  return hasLetter && !digitsOnly;
}

export function useMapFeatures(baseUrl: string, tileUuid = "global") {
  const [points, setPoints] = useState<ImportedMapPoint[]>([]);

  const normalizedBaseUrl = useMemo(
    () => baseUrl.trim().replace(/\/$/, ""),
    [baseUrl],
  );

  useEffect(() => {
    if (!normalizedBaseUrl) {
      setPoints([]);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(
          `${normalizedBaseUrl}/map-features?tile_uuid=${encodeURIComponent(tileUuid)}`,
        );
        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as RawMapFeature[];
        if (!Array.isArray(payload)) {
          return;
        }

        const parsed = payload
          .map((item) => parseMapPoint(item))
          .filter((item): item is ImportedMapPoint => item !== null)
          .filter((item) => isHumanReadableName(item.name));

        if (!cancelled) {
          setPoints(parsed);
        }
      } catch {
        if (!cancelled) {
          setPoints([]);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [normalizedBaseUrl, tileUuid]);

  return { points };
}

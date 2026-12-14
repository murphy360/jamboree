import type { DwellVisitRow } from "../utils/dwellAnalytics";
import type { AreaPolygonPoint, CustomArea } from "./useTileDetails";

export type DwellLocationKind = "area" | "hotspot";

export type DwellOverallDisplayRow = {
  entryId: string;
  locationKind: DwellLocationKind;
  locationLabel: string;
  latitude: number;
  longitude: number;
  samples: number;
  minutesSpent: number;
  visitCount: number;
};

export type DwellTimelineDisplayRow = {
  entryId: string;
  hotspotId: number;
  latitude: number;
  longitude: number;
  startObservedAt: string;
  endObservedAt: string;
  samples: number;
  minutesSpent: number;
  locationKind: DwellLocationKind;
  locationLabel: string;
  resolutionDebug?: string;
};

export type SelectableLocationRow = {
  entryId: string;
  locationKind: DwellLocationKind;
  locationLabel: string;
  latitude: number;
  longitude: number;
  centers: AreaPolygonPoint[];
  samples: number;
  minutesSpent: number;
  visitCount: number;
};

type LocationDescriptor = {
  entryId: string;
  locationKind: DwellLocationKind;
  locationLabel: string;
  areaId?: string;
};

type TimedTilePoint = {
  latitude: number;
  longitude: number;
  observedAtMs: number;
};

const DEFAULT_TRANSIENT_VISIT_MAX_MINUTES = 8;
const DEFAULT_AREA_LABEL_PRIORITY = "subcamp:300,camp:220,village:180,headquarters:120,hq:110,patch:40,piggot:30";

type AreaPriorityRule = {
  keyword: string;
  weight: number;
};

export function getTransientVisitMaxMinutes(): number {
  const configured = Number(import.meta.env.VITE_DWELL_TRANSIENT_VISIT_MAX_MINUTES ?? "");
  if (!Number.isFinite(configured) || configured < 0) {
    return DEFAULT_TRANSIENT_VISIT_MAX_MINUTES;
  }
  return configured;
}

function parseAreaPriorityRules(value: string): AreaPriorityRule[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      const [rawKeyword, rawWeight] = part.split(":");
      const keyword = (rawKeyword ?? "").trim().toLowerCase();
      const weight = Number((rawWeight ?? "").trim());
      if (!keyword || !Number.isFinite(weight)) {
        return null;
      }
      return { keyword, weight } satisfies AreaPriorityRule;
    })
    .filter((rule): rule is AreaPriorityRule => Boolean(rule));
}

const AREA_PRIORITY_RULES = parseAreaPriorityRules(
  import.meta.env.VITE_AREA_LABEL_PRIORITY ?? DEFAULT_AREA_LABEL_PRIORITY,
);

function areaPriorityScore(area: CustomArea): number {
  const name = area.name.toLowerCase();
  let best = 0;
  AREA_PRIORITY_RULES.forEach((rule) => {
    if (name.includes(rule.keyword)) {
      best = Math.max(best, rule.weight);
    }
  });
  return best;
}

function findBestContainingArea(lat: number, lon: number, areas: CustomArea[]): CustomArea | null {
  const containingAreas = areas.filter((candidate) => pointInPolygon(lat, lon, candidate.polygon));
  if (containingAreas.length === 0) {
    return null;
  }

  return containingAreas.reduce((best, current) => {
    const bestPriority = areaPriorityScore(best);
    const currentPriority = areaPriorityScore(current);
    if (currentPriority !== bestPriority) {
      return currentPriority > bestPriority ? current : best;
    }
    return polygonAreaScore(current.polygon) > polygonAreaScore(best.polygon) ? current : best;
  });
}

function areaToDescriptor(area: CustomArea): LocationDescriptor {
  return {
    entryId: `area:${area.area_id}`,
    locationKind: "area",
    locationLabel: area.name,
    areaId: area.area_id,
  };
}

function pointInPolygon(lat: number, lon: number, polygon: AreaPolygonPoint[]): boolean {
  const n = polygon.length;
  if (n < 3) return false;
  const epsilon = 1e-9;

  const pointOnSegment = (
    pointLat: number,
    pointLon: number,
    startLat: number,
    startLon: number,
    endLat: number,
    endLon: number,
  ): boolean => {
    const cross = (pointLat - startLat) * (endLon - startLon) - (pointLon - startLon) * (endLat - startLat);
    if (Math.abs(cross) > epsilon) return false;

    const dot = (pointLat - startLat) * (endLat - startLat) + (pointLon - startLon) * (endLon - startLon);
    if (dot < -epsilon) return false;

    const squaredLen = (endLat - startLat) ** 2 + (endLon - startLon) ** 2;
    return dot <= squaredLen + epsilon;
  };

  let inside = false;
  let j = n - 1;
  for (let i = 0; i < n; i += 1) {
    const piLat = polygon[i].latitude;
    const piLon = polygon[i].longitude;
    const pjLat = polygon[j].latitude;
    const pjLon = polygon[j].longitude;

    if (pointOnSegment(lat, lon, piLat, piLon, pjLat, pjLon)) return true;

    const lonCrosses = (piLon > lon) !== (pjLon > lon);
    if (lonCrosses) {
      const latIntersect =
        ((pjLat - piLat) * (lon - piLon)) / (pjLon - piLon) +
        piLat;
      if (lat < latIntersect) inside = !inside;
    }
    j = i;
  }
  return inside;
}

function polygonAreaScore(polygon: AreaPolygonPoint[]): number {
  if (polygon.length < 3) {
    return 0;
  }

  let areaTwice = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const nextIndex = (index + 1) % polygon.length;
    const current = polygon[index];
    const next = polygon[nextIndex];
    areaTwice += current.longitude * next.latitude - next.longitude * current.latitude;
  }

  return Math.abs(areaTwice) / 2;
}

export function getLocationDescriptor(lat: number, lon: number, hotspotId: number, areas: CustomArea[]): LocationDescriptor {
  const area = findBestContainingArea(lat, lon, areas);
  if (area) {
    return areaToDescriptor(area);
  }

  return {
    entryId: `hotspot:${hotspotId}`,
    locationKind: "hotspot",
    locationLabel: `Hotspot #${hotspotId + 1}`,
  };
}

export function getVisitLocationDescriptor(
  visit: DwellVisitRow,
  areas: CustomArea[],
  points: TimedTilePoint[],
): { descriptor: LocationDescriptor; resolutionDebug: string } {
  // Hard rule: if the visit center is inside an area, use that area label.
  const centerArea = findBestContainingArea(visit.latitude, visit.longitude, areas);
  if (centerArea) {
    return {
      descriptor: areaToDescriptor(centerArea),
      resolutionDebug: `center-match area=${centerArea.name} (${centerArea.area_id})`,
    };
  }

  const startMs = Date.parse(visit.startObservedAt);
  const endMs = Date.parse(visit.endObservedAt);

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    const descriptor = getLocationDescriptor(visit.latitude, visit.longitude, visit.hotspotId, areas);
    return {
      descriptor,
      resolutionDebug: "fallback=invalid-visit-window",
    };
  }

  const areaVotes = new Map<string, { area: CustomArea; count: number }>();

  points.forEach((point) => {
    if (point.observedAtMs < startMs || point.observedAtMs > endMs) {
      return;
    }
    const match = findBestContainingArea(point.latitude, point.longitude, areas);
    if (!match) {
      return;
    }
    const existing = areaVotes.get(match.area_id);
    if (!existing) {
      areaVotes.set(match.area_id, { area: match, count: 1 });
      return;
    }
    existing.count += 1;
  });

  if (areaVotes.size > 0) {
    const winner = [...areaVotes.values()].reduce((best, current) => {
      if (current.count !== best.count) {
        return current.count > best.count ? current : best;
      }
      const bestPriority = areaPriorityScore(best.area);
      const currentPriority = areaPriorityScore(current.area);
      if (currentPriority !== bestPriority) {
        return currentPriority > bestPriority ? current : best;
      }
      return polygonAreaScore(current.area.polygon) > polygonAreaScore(best.area.polygon)
        ? current
        : best;
    });

    const voteSummary = [...areaVotes.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((entry) => `${entry.area.name}:${entry.count}`)
      .join(", ");

    return {
      descriptor: areaToDescriptor(winner.area),
      resolutionDebug: `vote-match winner=${winner.area.name} (${winner.count}); votes=[${voteSummary}]`,
    };
  }

  const descriptor = getLocationDescriptor(visit.latitude, visit.longitude, visit.hotspotId, areas);
  return {
    descriptor,
    resolutionDebug: "fallback=no-area-votes",
  };
}


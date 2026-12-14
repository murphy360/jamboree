import { analyzeDwellHotspots } from "../utils/dwellAnalytics";
import type { CustomArea, TileDetails } from "../hooks/useTileDetails";
import type { TileLocation } from "../hooks/useTileLocations";

export type ObservedRange = { startMs: number | null; endMs: number | null };

export function observedDateKey(item: TileLocation): string {
  const directMatch = /^(\d{4}-\d{2}-\d{2})/.exec(item.observed_at);
  if (directMatch) {
    return directMatch[1];
  }
  const parsed = new Date(item.observed_at);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toISOString().slice(0, 10);
}

export function defaultRangeForYear(year: number): { start: string; end: string } {
  return { start: `${year}-07-22T06:00`, end: `${year}-07-31T17:00` };
}

export function rangeForDay(day: string): { start: string; end: string } {
  return { start: `${day}T00:00`, end: `${day}T23:59` };
}

function boundMs(value: string): number | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeObservedRange(rangeStart: string, rangeEnd: string): ObservedRange {
  const startMs = boundMs(rangeStart);
  const endMs = boundMs(rangeEnd);
  if (startMs === null || endMs === null) {
    return { startMs, endMs };
  }
  return { startMs: Math.min(startMs, endMs), endMs: Math.max(startMs, endMs) };
}

function itemInView(item: TileLocation, selectedDay: string, range: ObservedRange): boolean {
  if (selectedDay !== "all" && observedDateKey(item) !== selectedDay) {
    return false;
  }
  const observedMs = boundMs(item.observed_at);
  if (observedMs === null) {
    return false;
  }
  if (range.startMs !== null && observedMs < range.startMs) {
    return false;
  }
  return range.endMs === null || observedMs <= range.endMs;
}

export function filterObservedItems(items: TileLocation[], selectedDay: string, range: ObservedRange): TileLocation[] {
  return items.filter((item) => itemInView(item, selectedDay, range));
}

export function filterDwellClusters(
  details: TileDetails,
  filteredItems: TileLocation[],
  selectedDay: string,
  range: ObservedRange,
  mergeRadiusMeters: number,
) {
  const usingAllDays = selectedDay === "all";
  const usingFullWindow = range.startMs === null && range.endMs === null;
  if (usingAllDays && usingFullWindow) {
    return details.dwell_clusters;
  }
  if (filteredItems.length === 0) {
    return [];
  }
  const analysis = analyzeDwellHotspots(
    filteredItems,
    "ever",
    filteredItems[filteredItems.length - 1].observed_at,
    mergeRadiusMeters,
    30,
    details.custom_areas.map((area) => area.polygon),
  );
  return analysis.overall.map((cluster) => ({
    latitude: cluster.latitude,
    longitude: cluster.longitude,
    samples: cluster.samples,
    minutes_spent: cluster.minutesSpent,
  }));
}

function usesFullWindow(selectedDay: string, range: ObservedRange): boolean {
  return selectedDay === "all" && range.startMs === null && range.endMs === null;
}

function observedAtOr(item: TileLocation | undefined, fallback: string): string {
  return item?.observed_at ?? fallback;
}

export function buildFilteredDetails(
  details: TileDetails,
  filteredItems: TileLocation[],
  selectedDay: string,
  range: ObservedRange,
  selectedDaySummary: TileDetails["daily_breakdown"][number] | null,
  dwellClusters: TileDetails["dwell_clusters"],
): TileDetails {
  if (usesFullWindow(selectedDay, range)) {
    return details;
  }
  const dailyBreakdown = selectedDaySummary ? [selectedDaySummary] : [];
  return {
    ...details,
    total_points: filteredItems.length,
    returned_points: filteredItems.length,
    history_truncated: false,
    first_observed_at: observedAtOr(filteredItems[0], details.first_observed_at),
    last_observed_at: observedAtOr(filteredItems[filteredItems.length - 1], details.last_observed_at),
    items: filteredItems,
    daily_breakdown: dailyBreakdown,
    dwell_clusters: dwellClusters,
  };
}

export function mergeOverlayAreas(globalAreas: CustomArea[], tileAreas: CustomArea[]): CustomArea[] {
  const merged = new Map<string, CustomArea>();
  for (const area of globalAreas) {
    merged.set(`${area.tile_uuid}:${area.area_id}`, area);
  }
  for (const area of tileAreas) {
    merged.set(`${area.tile_uuid}:${area.area_id}`, area);
  }
  return [...merged.values()];
}

export function yearFromObservedAt(value: string): number {
  const observedYear = new Date(value).getFullYear();
  return Number.isFinite(observedYear) ? observedYear : new Date().getFullYear();
}

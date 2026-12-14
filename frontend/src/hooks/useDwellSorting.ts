import { useMemo, useState } from "react";
import { analyzeDwellHotspots, type DwellTimeFilter, type DwellViewMode, type DwellVisitRow } from "../utils/dwellAnalytics";
import type { AreaPolygonPoint, CustomArea, TileDetails } from "./useTileDetails";
import {
  getLocationDescriptor,
  getTransientVisitMaxMinutes,
  getVisitLocationDescriptor,
  type DwellOverallDisplayRow,
  type DwellTimelineDisplayRow,
  type SelectableLocationRow,
} from "./dwellSortingModel";
import { mergeConsecutiveAreaVisits, suppressTransientAreaTransitions } from "./dwellVisitMerge";

type OverallSort = "minutes" | "visits" | "samples";
type TimelineSort = "recent" | "oldest";

export type { DwellLocationKind, DwellOverallDisplayRow, DwellTimelineDisplayRow, SelectableLocationRow } from "./dwellSortingModel";

function sortOverallRows(items: DwellOverallDisplayRow[], overallSort: OverallSort): DwellOverallDisplayRow[] {
  const sorted = [...items];
  if (overallSort === "visits") {
    sorted.sort((a, b) => b.visitCount - a.visitCount || b.minutesSpent - a.minutesSpent);
  } else if (overallSort === "samples") {
    sorted.sort((a, b) => b.samples - a.samples || b.minutesSpent - a.minutesSpent);
  } else {
    sorted.sort((a, b) => b.minutesSpent - a.minutesSpent || b.visitCount - a.visitCount);
  }
  return sorted;
}

function buildOverallRows(
  clusters: { latitude: number; longitude: number; hotspotId: number; samples: number; minutesSpent: number; visitCount: number }[],
  areas: CustomArea[],
  overallSort: OverallSort,
): DwellOverallDisplayRow[] {
  const buckets = new Map<string, DwellOverallDisplayRow>();
  clusters.forEach((cluster) => {
    const descriptor = getLocationDescriptor(cluster.latitude, cluster.longitude, cluster.hotspotId, areas);
    const existing = buckets.get(descriptor.entryId);
    if (!existing) {
      buckets.set(descriptor.entryId, {
        entryId: descriptor.entryId,
        locationKind: descriptor.locationKind,
        locationLabel: descriptor.locationLabel,
        latitude: cluster.latitude,
        longitude: cluster.longitude,
        samples: cluster.samples,
        minutesSpent: cluster.minutesSpent,
        visitCount: cluster.visitCount,
      });
      return;
    }
    const combinedSamples = existing.samples + cluster.samples;
    existing.latitude = (existing.latitude * existing.samples + cluster.latitude * cluster.samples) / combinedSamples;
    existing.longitude = (existing.longitude * existing.samples + cluster.longitude * cluster.samples) / combinedSamples;
    existing.samples = combinedSamples;
    existing.minutesSpent += cluster.minutesSpent;
    existing.visitCount += cluster.visitCount;
  });
  return sortOverallRows([...buckets.values()], overallSort);
}

function selectableFromOverall(item: DwellOverallDisplayRow, area: CustomArea | undefined): SelectableLocationRow {
  const centers = area ? area.polygon : [{ latitude: item.latitude, longitude: item.longitude }];
  return {
    entryId: item.entryId,
    locationKind: item.locationKind,
    locationLabel: item.locationLabel,
    latitude: item.latitude,
    longitude: item.longitude,
    centers,
    samples: item.samples,
    minutesSpent: item.minutesSpent,
    visitCount: item.visitCount,
  };
}

function buildSelectableLocations(allOverall: DwellOverallDisplayRow[], areas: CustomArea[]): SelectableLocationRow[] {
  const areaById = new Map(areas.map((area) => [area.area_id, area]));
  return allOverall.map((item) => {
    if (item.locationKind !== "area") {
      return selectableFromOverall(item, undefined);
    }
    return selectableFromOverall(item, areaById.get(item.entryId.slice("area:".length)));
  });
}

function buildSortedTimeline(
  details: TileDetails,
  visits: DwellVisitRow[],
  timelineSort: TimelineSort,
): DwellTimelineDisplayRow[] {
  const timedPoints = details.items
    .map((item) => ({
      latitude: item.latitude,
      longitude: item.longitude,
      observedAtMs: Date.parse(item.observed_at),
    }))
    .filter((item) => Number.isFinite(item.observedAtMs));
  const timelineRows = visits.map((visit) => {
    const resolution = getVisitLocationDescriptor(visit, details.custom_areas, timedPoints);
    return { ...visit, ...resolution.descriptor, resolutionDebug: resolution.resolutionDebug };
  });
  const smoothedItems = suppressTransientAreaTransitions(
    mergeConsecutiveAreaVisits(timelineRows),
    getTransientVisitMaxMinutes(),
  );
  const items = smoothedItems.map((visit) => {
    const resolution = getVisitLocationDescriptor(visit, details.custom_areas, timedPoints);
    return {
      ...visit,
      ...resolution.descriptor,
      resolutionDebug: `${resolution.resolutionDebug}; post-merge-relabel=true`,
    };
  });
  const direction = timelineSort === "oldest" ? 1 : -1;
  items.sort(
    (a, b) =>
      direction * (new Date(a.startObservedAt).getTime() - new Date(b.startObservedAt).getTime()) ||
      b.minutesSpent - a.minutesSpent,
  );
  return items;
}

export function useDwellSorting(details: TileDetails, areaPolygons: AreaPolygonPoint[][]) {
  const [viewMode, setViewMode] = useState<DwellViewMode>("overall");
  const [timeFilter, setTimeFilter] = useState<DwellTimeFilter>("ever");
  const [overallSort, setOverallSort] = useState<OverallSort>("minutes");
  const [timelineSort, setTimelineSort] = useState<TimelineSort>("recent");

  const dwellForOverall = useMemo(
    () => analyzeDwellHotspots(details.items, timeFilter, details.last_observed_at, 50, 30, areaPolygons),
    [areaPolygons, details.items, details.last_observed_at, timeFilter],
  );
  const dwellForTimeline = useMemo(
    () => analyzeDwellHotspots(details.items, timeFilter, details.last_observed_at, 50, 30),
    [details.items, details.last_observed_at, timeFilter],
  );
  const allOverall = useMemo(
    () => buildOverallRows(dwellForTimeline.overall, details.custom_areas, overallSort),
    [details.custom_areas, dwellForTimeline.overall, overallSort],
  );
  const sortedOverall = useMemo(() => allOverall.slice(0, 12), [allOverall]);
  const selectableLocations = useMemo(
    () => buildSelectableLocations(allOverall, details.custom_areas),
    [allOverall, details.custom_areas],
  );
  const sortedTimeline = useMemo(
    () => buildSortedTimeline(details, dwellForTimeline.visits, timelineSort),
    [details, dwellForTimeline.visits, timelineSort],
  );

  return {
    viewMode,
    setViewMode,
    timeFilter,
    setTimeFilter,
    overallSort,
    setOverallSort,
    timelineSort,
    setTimelineSort,
    dwell: dwellForOverall,
    sortedOverall,
    selectableLocations,
    sortedTimeline,
  };
}

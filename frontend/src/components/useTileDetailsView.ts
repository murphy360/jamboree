import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCustomAreas } from "../hooks/useCustomAreas";
import type { CreateAreaOptions } from "../hooks/customAreaClient";
import type { TileDetails } from "../hooks/useTileDetails";
import {
  buildFilteredDetails,
  defaultRangeForYear,
  filterDwellClusters,
  filterObservedItems,
  mergeOverlayAreas,
  normalizeObservedRange,
  rangeForDay,
  yearFromObservedAt,
} from "./tileDetailsFilters";

const DEFAULT_DWELL_MERGE_RADIUS_METERS = Number(import.meta.env.VITE_DWELL_MERGE_RADIUS_METERS ?? "100");

function useDetailFilters(details: TileDetails) {
  const [selectedHotspot, setSelectedHotspot] = useState<import("./DwellHotspotsPanel").SelectedHotspot | null>(null);
  const [selectedDay, setSelectedDay] = useState("all");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const lastObservedRef = useRef(details.last_observed_at);
  lastObservedRef.current = details.last_observed_at;

  useEffect(() => {
    const defaults = defaultRangeForYear(yearFromObservedAt(lastObservedRef.current));
    setSelectedDay("all");
    setRangeStart(defaults.start);
    setRangeEnd(defaults.end);
    setSelectedHotspot(null);
  }, [details.tile_uuid]);

  const availableDays = useMemo(
    () => [...details.daily_breakdown].sort((left, right) => right.date.localeCompare(left.date)),
    [details.daily_breakdown],
  );
  const normalizedRange = useMemo(() => normalizeObservedRange(rangeStart, rangeEnd), [rangeEnd, rangeStart]);
  const filteredItems = useMemo(
    () => filterObservedItems(details.items, selectedDay, normalizedRange),
    [details.items, normalizedRange, selectedDay],
  );
  const selectedDaySummary = useMemo(
    () => availableDays.find((day) => day.date === selectedDay) ?? null,
    [availableDays, selectedDay],
  );
  const filteredDwellClusters = useMemo(
    () => filterDwellClusters(details, filteredItems, selectedDay, normalizedRange, DEFAULT_DWELL_MERGE_RADIUS_METERS),
    [details, filteredItems, normalizedRange, selectedDay],
  );
  const filteredDetails = useMemo(
    () => buildFilteredDetails(details, filteredItems, selectedDay, normalizedRange, selectedDaySummary, filteredDwellClusters),
    [details, filteredDwellClusters, filteredItems, normalizedRange, selectedDay, selectedDaySummary],
  );
  const isDefaultWindow = useMemo(() => {
    const defaults = defaultRangeForYear(yearFromObservedAt(details.last_observed_at));
    return rangeStart === defaults.start && rangeEnd === defaults.end;
  }, [details.last_observed_at, rangeEnd, rangeStart]);

  const handleDayChange = useCallback((value: string) => {
    setSelectedDay(value);
    if (value === "all") {
      const defaults = defaultRangeForYear(yearFromObservedAt(lastObservedRef.current));
      setRangeStart(defaults.start);
      setRangeEnd(defaults.end);
    } else {
      const dayRange = rangeForDay(value);
      setRangeStart(dayRange.start);
      setRangeEnd(dayRange.end);
    }
    setSelectedHotspot(null);
  }, []);

  return {
    selectedHotspot,
    setSelectedHotspot,
    selectedDay,
    rangeStart,
    rangeEnd,
    availableDays,
    filteredItems,
    filteredDetails,
    isDefaultWindow,
    handleDayChange,
    setRangeStart,
    setRangeEnd,
  };
}

function useTrackerDelete(baseUrl: string, tileUuid: string, label: string, onTrackerRemoved: () => void) {
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const handleDeleteTracker = useCallback(async () => {
    const confirmed = window.confirm(`Remove tracker "${label}" and all saved history? This cannot be undone.`);
    if (!confirmed) {
      return;
    }
    setDeletePending(true);
    setDeleteError(null);
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/tiles/${encodeURIComponent(tileUuid)}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { detail?: string };
        throw new Error(payload.detail ?? `Delete failed (${response.status})`);
      }
      onTrackerRemoved();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Unable to remove tracker.");
      setDeletePending(false);
    }
  }, [baseUrl, label, onTrackerRemoved, tileUuid]);
  return { deletePending, deleteError, handleDeleteTracker };
}

export function useTileDetailsView(
  details: TileDetails,
  baseUrl: string,
  tileUuid: string,
  onRefreshDetails: () => void,
  onTrackerRemoved: () => void,
) {
  const filters = useDetailFilters(details);
  const areasApi = useCustomAreas({ baseUrl, tileUuid, onRefresh: onRefreshDetails });
  const globalAreas = useCustomAreas({ baseUrl, tileUuid: "global", onRefresh: () => {} });
  const deletion = useTrackerDelete(baseUrl, tileUuid, details.label, onTrackerRemoved);
  const mapOverlayAreas = useMemo(
    () => mergeOverlayAreas(globalAreas.areas, details.custom_areas),
    [details.custom_areas, globalAreas.areas],
  );
  const hotspotDetails = useMemo(
    () => ({ ...filters.filteredDetails, custom_areas: mapOverlayAreas }),
    [filters.filteredDetails, mapOverlayAreas],
  );
  const handleCreateArea = useCallback(
    (name: string, centers: { latitude: number; longitude: number }[], options?: CreateAreaOptions) =>
      areasApi.createArea(name, centers, options),
    [areasApi],
  );
  const handleRangeStartChange = useCallback((value: string) => {
    filters.setRangeStart(value);
    filters.setSelectedHotspot(null);
  }, [filters]);
  const handleRangeEndChange = useCallback((value: string) => {
    filters.setRangeEnd(value);
    filters.setSelectedHotspot(null);
  }, [filters]);

  return { ...filters, ...areasApi, ...deletion, mapOverlayAreas, hotspotDetails, handleCreateArea, handleRangeStartChange, handleRangeEndChange };
}

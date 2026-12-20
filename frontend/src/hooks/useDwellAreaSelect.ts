import { useState } from "react";
import type { AreaPolygonPoint } from "./useTileDetails";
import type { SelectableLocationRow } from "./useDwellSorting";

type UseDwellAreaSelectOptions = {
  selectableLocations: SelectableLocationRow[];
  onCreateArea: (
    name: string,
    centers: AreaPolygonPoint[],
    options?: {
      mergeIntoAreaId?: string;
      mergeSourceAreaIds?: string[];
      hotspotCenters?: AreaPolygonPoint[];
    },
  ) => Promise<void>;
};

function centerKey(point: AreaPolygonPoint): string {
  return `${point.latitude.toFixed(6)}:${point.longitude.toFixed(6)}`;
}

function uniquePoints(points: AreaPolygonPoint[]): AreaPolygonPoint[] {
  const unique = new Map<string, AreaPolygonPoint>();
  points.forEach((point) => {
    unique.set(centerKey(point), point);
  });
  return [...unique.values()];
}

function selectedPoints(locations: SelectableLocationRow[], selectedIds: Set<string>, hotspotOnly: boolean): AreaPolygonPoint[] {
  return locations
    .filter((location) => selectedIds.has(location.entryId) && (!hotspotOnly || location.locationKind === "hotspot"))
    .flatMap((location) => location.centers);
}

function areaMergeSelection(locations: SelectableLocationRow[], selectedIds: Set<string>) {
  const selectedAreaLocations = locations.filter(
    (location) => selectedIds.has(location.entryId) && location.locationKind === "area",
  );
  const selectedAreaIds = selectedAreaLocations.map((location) => location.entryId.replace(/^area:/, ""));
  return {
    selectedAreaIds,
    mergeIntoAreaId: selectedAreaIds[0],
    mergeIntoAreaLabel: selectedAreaLocations[0]?.locationLabel,
  };
}

function toggleSelectedId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

export function useDwellAreaSelect({ selectableLocations, onCreateArea }: UseDwellAreaSelectOptions) {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [areaNameInput, setAreaNameInput] = useState("");
  const [naming, setNaming] = useState(false);
  const [creating, setCreating] = useState(false);

  const uniqueCenters = uniquePoints(selectedPoints(selectableLocations, selectedIds, false));
  const uniqueHotspotCenters = uniquePoints(selectedPoints(selectableLocations, selectedIds, true));
  const canCreate = selectedIds.size >= 2 && uniqueCenters.length >= 3;
  const mergeSelection = areaMergeSelection(selectableLocations, selectedIds);
  const mergeMode = Boolean(mergeSelection.mergeIntoAreaId);

  function toggleSelectMode() {
    setSelectMode((prev) => !prev);
    setSelectedIds(new Set());
    setNaming(false);
    setAreaNameInput("");
  }

  function toggleId(id: string) {
    setSelectedIds((prev) => toggleSelectedId(prev, id));
  }

  async function confirmCreate() {
    if (!canCreate) return;

    const trimmedName = areaNameInput.trim();
    if (!mergeMode && !trimmedName) return;
    const requestName = mergeMode
      ? (mergeSelection.mergeIntoAreaLabel ?? trimmedName ?? "Merged Area")
      : trimmedName;

    setCreating(true);
    try {
      await onCreateArea(requestName, uniqueCenters, {
        mergeIntoAreaId: mergeSelection.mergeIntoAreaId,
        mergeSourceAreaIds: mergeSelection.selectedAreaIds,
        hotspotCenters: uniqueHotspotCenters,
      });
      setNaming(false);
      setAreaNameInput("");
      setSelectedIds(new Set());
      setSelectMode(false);
    } finally {
      setCreating(false);
    }
  }

  function startCreateOrMerge() {
    if (!canCreate || creating) return;
    if (mergeMode) {
      void confirmCreate();
      return;
    }
    setNaming(true);
  }

  return {
    selectMode,
    selectedIds,
    areaNameInput,
    setAreaNameInput,
    naming,
    canCreate,
    mergeMode,
    mergeIntoAreaLabel: mergeSelection.mergeIntoAreaLabel,
    selectedCenterCount: uniqueCenters.length,
    setNaming,
    creating,
    toggleSelectMode,
    toggleId,
    startCreateOrMerge,
    confirmCreate,
  };
}

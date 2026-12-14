import { useEffect, useMemo, useState } from "react";
import type { CustomArea } from "../hooks/useTileDetails";

export type AreaSortMode = "samples-desc" | "samples-asc" | "name-asc" | "name-desc";

type MergeUndo = { areaId: string; areaName: string; mergedAt: string } | null;

function compareAreas(sortMode: AreaSortMode, left: CustomArea, right: CustomArea): number {
  if (sortMode === "samples-desc") {
    return right.samples - left.samples || left.name.localeCompare(right.name);
  }
  if (sortMode === "samples-asc") {
    return left.samples - right.samples || left.name.localeCompare(right.name);
  }
  if (sortMode === "name-desc") {
    return right.name.localeCompare(left.name);
  }
  return left.name.localeCompare(right.name);
}

function focusSelection(next: Set<string>, onFocusAreas?: (areaIds: string[]) => void): Set<string> {
  onFocusAreas?.(Array.from(next));
  return next;
}

function useAreaSelectionState(areas: CustomArea[], onFocusAreas?: (areaIds: string[]) => void) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState<AreaSortMode>("samples-desc");
  const sortedAreas = useMemo(
    () => [...areas].sort((left, right) => compareAreas(sortMode, left, right)),
    [areas, sortMode],
  );
  const selectedAreas = useMemo(
    () => sortedAreas.filter((area) => selectedIds.has(area.area_id)),
    [sortedAreas, selectedIds],
  );

  useEffect(() => {
    const validIds = new Set(areas.map((area) => area.area_id));
    const nextSelectedIds = new Set(Array.from(selectedIds).filter((areaId) => validIds.has(areaId)));
    if (nextSelectedIds.size === selectedIds.size) {
      return;
    }
    setSelectedIds(nextSelectedIds);
    onFocusAreas?.(Array.from(nextSelectedIds));
  }, [areas, onFocusAreas, selectedIds]);

  const toggleSelected = (areaId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(areaId)) {
        next.delete(areaId);
      } else {
        next.add(areaId);
      }
      return focusSelection(next, onFocusAreas);
    });
  };

  return { selectedIds, setSelectedIds, sortMode, setSortMode, sortedAreas, selectedAreas, toggleSelected };
}

function useAreaBulkActions(
  selectedAreas: CustomArea[],
  setSelectedIds: (next: Set<string>) => void,
  latestMergeUndo: MergeUndo,
  onDeleteMany: (areaIds: string[]) => Promise<void>,
  onMergeAreas: (targetAreaId: string, sourceAreaIds: string[]) => Promise<void>,
  onUndoMerge: (areaId: string) => Promise<void>,
  onFocusAreas?: (areaIds: string[]) => void,
) {
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleDeleteSelected = async () => {
    if (selectedAreas.length === 0 || !confirm(`Delete ${selectedAreas.length} selected areas?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      await onDeleteMany(selectedAreas.map((area) => area.area_id));
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const handleMergeSelected = async () => {
    if (selectedAreas.length < 2) {
      return;
    }
    const target = selectedAreas[0];
    const sources = selectedAreas.slice(1);
    if (!confirm(`Merge ${sources.length} areas into "${target.name}"?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      await onMergeAreas(target.area_id, sources.map((area) => area.area_id));
      setSelectedIds(focusSelection(new Set([target.area_id]), onFocusAreas));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleUndoMerge = async () => {
    if (!latestMergeUndo || !confirm(`Undo the last merge into "${latestMergeUndo.areaName}"?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      await onUndoMerge(latestMergeUndo.areaId);
      setSelectedIds(focusSelection(new Set([latestMergeUndo.areaId]), onFocusAreas));
    } finally {
      setBulkBusy(false);
    }
  };

  return { bulkBusy, handleDeleteSelected, handleMergeSelected, handleUndoMerge };
}

export function useAreaSelection(
  areas: CustomArea[],
  latestMergeUndo: MergeUndo,
  onDeleteMany: (areaIds: string[]) => Promise<void>,
  onMergeAreas: (targetAreaId: string, sourceAreaIds: string[]) => Promise<void>,
  onUndoMerge: (areaId: string) => Promise<void>,
  onFocusAreas?: (areaIds: string[]) => void,
) {
  const selection = useAreaSelectionState(areas, onFocusAreas);
  const bulk = useAreaBulkActions(
    selection.selectedAreas,
    selection.setSelectedIds,
    latestMergeUndo,
    onDeleteMany,
    onMergeAreas,
    onUndoMerge,
    onFocusAreas,
  );
  return {
    sortMode: selection.sortMode,
    setSortMode: selection.setSortMode,
    sortedAreas: selection.sortedAreas,
    selectedAreas: selection.selectedAreas,
    selectedIds: selection.selectedIds,
    toggleSelected: selection.toggleSelected,
    selectAll: () => selection.setSelectedIds(focusSelection(new Set(selection.sortedAreas.map((area) => area.area_id)), onFocusAreas)),
    clearSelection: () => selection.setSelectedIds(focusSelection(new Set(), onFocusAreas)),
    ...bulk,
  };
}

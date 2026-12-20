import { useCallback, useMemo, useState } from "react";
import { useCustomAreas } from "../hooks/useCustomAreas";
import { useMapFeatures } from "../hooks/useMapFeatures";
import type { AreaPolygonPoint, CustomArea } from "../hooks/useTileDetails";
import type { TileLocation } from "../hooks/useTileLocations";
import { buildSortedTileEntries, getAgeBandConfig, type TileListEntry } from "../utils/tileAge";
import { pointInPolygon } from "../utils/pointInPolygon";
import type { AreaGroupedTileList } from "./TrackedTileList";

export type TileListMode = "all" | "stale" | "areas" | "moving" | "hotspots" | "top-areas" | "leaderboard" | "area-editor";

export type FocusedHotspot = {
  latitude: number;
  longitude: number;
  label: string;
  radiusMeters: number;
};

function isStaleTile(entry: TileListEntry, orangeAfterMinutes: number): boolean {
  if (!Number.isFinite(entry.ageMs)) {
    return true;
  }
  return entry.ageMs >= orangeAfterMinutes * 60_000;
}

function groupTilesByArea(sortedTiles: TileListEntry[], areas: CustomArea[]) {
  const groups: AreaGroupedTileList[] = areas.map((area) => ({
    area,
    entries: sortedTiles.filter((entry) => pointInPolygon(entry.tile.latitude, entry.tile.longitude, area.polygon)),
  }));
  const tilesInAreas = new Set(groups.flatMap((group) => group.entries.map((entry) => entry.tile.tile_uuid)));
  const unassigned = sortedTiles.filter((entry) => !tilesInAreas.has(entry.tile.tile_uuid));
  return { groups, unassigned };
}

function useTrackerLists(locations: TileLocation[], areas: CustomArea[]) {
  const currentTimeMs = Date.now();
  const ageBandConfig = useMemo(() => getAgeBandConfig(), []);
  const sortedTiles = useMemo(
    () => buildSortedTileEntries(locations, currentTimeMs, ageBandConfig),
    [ageBandConfig, currentTimeMs, locations],
  );
  const staleTiles = useMemo(
    () => sortedTiles.filter((entry) => isStaleTile(entry, ageBandConfig.orangeAfterMinutes)),
    [ageBandConfig.orangeAfterMinutes, sortedTiles],
  );
  const groupedTiles = useMemo(() => groupTilesByArea(sortedTiles, areas), [areas, sortedTiles]);
  return { sortedTiles, staleTiles, groupedTiles };
}

function useHotspotFocus(areas: CustomArea[]) {
  const [focusedHotspot, setFocusedHotspot] = useState<FocusedHotspot | null>(null);
  const [focusSignal, setFocusSignal] = useState(0);
  const [focusedAreaIds, setFocusedAreaIds] = useState<string[]>([]);
  const [areaFocusSignal, setAreaFocusSignal] = useState(0);
  const focusedAreas = useMemo(
    () => areas.filter((area) => focusedAreaIds.includes(area.area_id)),
    [areas, focusedAreaIds],
  );
  const handleSelectTopHotspot = useCallback((hotspot: FocusedHotspot) => {
    setFocusedHotspot(hotspot);
    setFocusSignal((value) => value + 1);
  }, []);
  const handleFocusAreas = useCallback((areaIds: string[]) => {
    setFocusedAreaIds(areaIds);
    if (areaIds.length > 0) {
      setAreaFocusSignal((value) => value + 1);
    }
  }, []);
  const handleFocusedHotspotHandled = useCallback(() => {}, []);
  return {
    focusedHotspot,
    focusSignal,
    focusedAreas,
    areaFocusSignal,
    handleSelectTopHotspot,
    handleFocusAreas,
    handleFocusedHotspotHandled,
  };
}

function useAreaEditor(
  areas: CustomArea[],
  focusedHotspot: FocusedHotspot | null,
  updateAreaPolygon: (areaId: string, polygon: AreaPolygonPoint[]) => Promise<void>,
) {
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [draftAreaPolygon, setDraftAreaPolygon] = useState<AreaPolygonPoint[] | null>(null);
  const [hotspotMapEditUnlocked, setHotspotMapEditUnlocked] = useState(false);
  const editingArea = useMemo(
    () => areas.find((area) => area.area_id === editingAreaId) ?? null,
    [areas, editingAreaId],
  );
  const startAreaEdit = useCallback((areaId: string) => {
    const area = areas.find((candidate) => candidate.area_id === areaId);
    if (!area) {
      return;
    }
    setEditingAreaId(area.area_id);
    setDraftAreaPolygon(area.polygon.map((point) => ({ latitude: point.latitude, longitude: point.longitude })));
  }, [areas]);
  const cancelAreaEdit = useCallback(() => {
    setEditingAreaId(null);
    setDraftAreaPolygon(null);
  }, []);
  const handleSaveAreaEdit = useCallback(async () => {
    if (!editingArea || !draftAreaPolygon) {
      return;
    }
    const anchor = focusedHotspot ? `Hotspot anchor: ${focusedHotspot.label}.` : null;
    const confirmMessage = [`Save the updated polygon for "${editingArea.name}"?`, anchor].filter(Boolean).join("\n");
    if (!window.confirm(confirmMessage)) {
      return;
    }
    try {
      await updateAreaPolygon(editingArea.area_id, draftAreaPolygon);
      cancelAreaEdit();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Failed to save area polygon.");
    }
  }, [cancelAreaEdit, draftAreaPolygon, editingArea, focusedHotspot, updateAreaPolygon]);
  const handleCancelAreaEdit = useCallback(() => {
    if (window.confirm("Discard the current polygon edits?")) {
      cancelAreaEdit();
    }
  }, [cancelAreaEdit]);
  return {
    editingAreaId,
    draftAreaPolygon,
    setDraftAreaPolygon,
    hotspotMapEditUnlocked,
    setHotspotMapEditUnlocked,
    editingArea,
    startAreaEdit,
    handleSaveAreaEdit,
    handleCancelAreaEdit,
  };
}

async function createDrawnArea(
  points: AreaPolygonPoint[],
  createArea: (name: string, centers: AreaPolygonPoint[], options?: { preserveShape?: boolean }) => Promise<void>,
) {
  const name = window.prompt("Name this area")?.trim();
  if (!name) {
    return;
  }
  try {
    await createArea(name, points, { preserveShape: true });
  } catch (error) {
    window.alert(error instanceof Error ? error.message : "Failed to create area.");
  }
}

export function useLiveTrackerModel(backendUrl: string, locations: TileLocation[]) {
  const [tileListMode, setTileListMode] = useState<TileListMode>("all");
  const [showNamedPoints, setShowNamedPoints] = useState(true);
  const areasApi = useCustomAreas({
    baseUrl: backendUrl,
    tileUuid: "global",
    onRefresh: () => {},
  });
  const { points: importedPoints } = useMapFeatures(backendUrl, "global");
  const lists = useTrackerLists(locations, areasApi.areas);
  const focus = useHotspotFocus(areasApi.areas);
  const editor = useAreaEditor(areasApi.areas, focus.focusedHotspot, areasApi.updateAreaPolygon);
  const handleDrawPolygon = useCallback(
    (points: AreaPolygonPoint[]) => createDrawnArea(points, areasApi.createArea),
    [areasApi.createArea],
  );
  const handleMapAreaClick = useCallback((areaId: string) => {
    if (tileListMode !== "hotspots" || !editor.hotspotMapEditUnlocked) {
      return;
    }
    editor.startAreaEdit(areaId);
  }, [editor, tileListMode]);
  const handleSelectTopHotspot = useCallback((hotspot: FocusedHotspot) => {
    focus.handleSelectTopHotspot(hotspot);
    editor.setHotspotMapEditUnlocked(false);
  }, [editor, focus]);
  const areaEditorPoints = tileListMode === "area-editor" && showNamedPoints ? importedPoints : [];

  return {
    tileListMode,
    setTileListMode,
    showNamedPoints,
    setShowNamedPoints,
    importedPoints,
    areaEditorPoints,
    areasApi,
    lists,
    focus,
    editor,
    handleDrawPolygon,
    handleMapAreaClick,
    handleSelectTopHotspot,
  };
}

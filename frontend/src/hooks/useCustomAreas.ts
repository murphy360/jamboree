import { useCallback, useEffect, useMemo, useState } from "react";
import type { AreaPolygonPoint } from "./useTileDetails";
import type { CustomArea } from "../types/react-leaflet-core";
import {
  createCustomArea,
  deleteCustomArea,
  deleteCustomAreas,
  loadAreas,
  loadMergeUndo,
  mergeCustomAreas,
  renameCustomArea,
  undoCustomAreaMerge,
  updateCustomAreaPolygon,
  type CreateAreaOptions,
  type MergeUndoState,
} from "./customAreaClient";

type UseCustomAreasOptions = {
  baseUrl: string;
  tileUuid: string | null;
  onRefresh: () => void;
};

export function useCustomAreas({ baseUrl, tileUuid, onRefresh }: UseCustomAreasOptions) {
  const normalizedBaseUrl = useMemo(() => baseUrl.trim().replace(/\/$/, ""), [baseUrl]);
  const [areas, setAreas] = useState<CustomArea[]>([]);
  const [latestMergeUndo, setLatestMergeUndo] = useState<MergeUndoState | null>(null);

  const fetchAreas = useCallback(async () => {
    const next = await loadAreas(normalizedBaseUrl, tileUuid);
    if (next) {
      setAreas(next);
    }
  }, [normalizedBaseUrl, tileUuid]);

  const fetchLatestMergeUndo = useCallback(async () => {
    const next = await loadMergeUndo(normalizedBaseUrl, tileUuid);
    if (next !== undefined) {
      setLatestMergeUndo(next);
    }
  }, [normalizedBaseUrl, tileUuid]);

  useEffect(() => {
    void fetchAreas();
    void fetchLatestMergeUndo();
  }, [fetchAreas, fetchLatestMergeUndo]);

  const refresh = useCallback(async () => {
    await fetchAreas();
    await fetchLatestMergeUndo();
    onRefresh();
  }, [fetchAreas, fetchLatestMergeUndo, onRefresh]);

  const createArea = useCallback(async (
    name: string,
    clusterCenters: AreaPolygonPoint[],
    options?: CreateAreaOptions,
  ) => {
    await createCustomArea(normalizedBaseUrl, tileUuid, name, clusterCenters, options);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const renameArea = useCallback(async (areaId: string, name: string) => {
    await renameCustomArea(normalizedBaseUrl, tileUuid, areaId, name);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const updateAreaPolygon = useCallback(async (areaId: string, polygon: AreaPolygonPoint[]) => {
    await updateCustomAreaPolygon(normalizedBaseUrl, tileUuid, areaId, polygon);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const deleteArea = useCallback(async (areaId: string) => {
    await deleteCustomArea(normalizedBaseUrl, tileUuid, areaId);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const deleteAreas = useCallback(async (areaIds: string[]) => {
    await deleteCustomAreas(normalizedBaseUrl, tileUuid, areaIds);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const mergeAreas = useCallback(async (targetAreaId: string, sourceAreaIds: string[]) => {
    await mergeCustomAreas(normalizedBaseUrl, tileUuid, targetAreaId, sourceAreaIds);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  const undoMerge = useCallback(async (areaId: string) => {
    await undoCustomAreaMerge(normalizedBaseUrl, tileUuid, areaId);
    await refresh();
  }, [normalizedBaseUrl, refresh, tileUuid]);

  return {
    areas,
    createArea,
    renameArea,
    updateAreaPolygon,
    deleteArea,
    deleteAreas,
    mergeAreas,
    latestMergeUndo,
    undoMerge,
  };
}

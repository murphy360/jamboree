import type { AreaPolygonPoint } from "./useTileDetails";
import type { CustomArea } from "../types/react-leaflet-core";

export type CreateAreaOptions = {
  mergeIntoAreaId?: string;
  mergeSourceAreaIds?: string[];
  hotspotCenters?: AreaPolygonPoint[];
  preserveShape?: boolean;
};

export type MergeUndoState = {
  areaId: string;
  areaName: string;
  mergedAt: string;
};

function areaCollectionUrl(baseUrl: string, tileUuid: string): string {
  return `${baseUrl}/tiles/${encodeURIComponent(tileUuid)}/areas`;
}

function areaUrl(baseUrl: string, tileUuid: string, areaId: string): string {
  return `${areaCollectionUrl(baseUrl, tileUuid)}/${encodeURIComponent(areaId)}`;
}

async function sendJson(url: string, method: string, body?: unknown): Promise<Response> {
  return fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function errorDetail(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as { detail?: string };
  return payload.detail ?? fallback;
}

async function assertOk(response: Response, fallback: string, allowNotFound = false): Promise<void> {
  if (response.ok || (allowNotFound && response.status === 404)) {
    return;
  }
  throw new Error(await errorDetail(response, fallback));
}

function canCall(baseUrl: string, tileUuid: string | null): tileUuid is string {
  return Boolean(tileUuid && baseUrl);
}

export async function loadAreas(baseUrl: string, tileUuid: string | null): Promise<CustomArea[] | null> {
  if (!canCall(baseUrl, tileUuid)) {
    return [];
  }
  const response = await fetch(areaCollectionUrl(baseUrl, tileUuid));
  if (!response.ok) {
    return null;
  }
  const data = await response.json();
  if (Array.isArray(data)) {
    return data as CustomArea[];
  }
  return (data.areas ?? []) as CustomArea[];
}

export async function loadMergeUndo(
  baseUrl: string,
  tileUuid: string | null,
): Promise<MergeUndoState | null | undefined> {
  if (!canCall(baseUrl, tileUuid)) {
    return null;
  }
  const response = await fetch(`${areaCollectionUrl(baseUrl, tileUuid)}/merge-undo`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    return undefined;
  }
  return (await response.json()) as MergeUndoState;
}

function createAreaBody(name: string, clusterCenters: AreaPolygonPoint[], options?: CreateAreaOptions) {
  return {
    name,
    cluster_centers: clusterCenters,
    preserve_shape: Boolean(options?.preserveShape),
    hotspot_centers: options?.hotspotCenters ?? [],
    merge_into_area_id: options?.mergeIntoAreaId,
    merge_source_area_ids: options?.mergeSourceAreaIds ?? [],
  };
}

export async function createCustomArea(
  baseUrl: string,
  tileUuid: string | null,
  name: string,
  clusterCenters: AreaPolygonPoint[],
  options?: CreateAreaOptions,
): Promise<void> {
  if (!canCall(baseUrl, tileUuid)) {
    return;
  }
  const response = await sendJson(
    areaCollectionUrl(baseUrl, tileUuid),
    "POST",
    createAreaBody(name, clusterCenters, options),
  );
  await assertOk(response, `Create area failed (${response.status})`);
}

export async function renameCustomArea(
  baseUrl: string,
  tileUuid: string | null,
  areaId: string,
  name: string,
): Promise<void> {
  if (!canCall(baseUrl, tileUuid)) {
    return;
  }
  const response = await sendJson(areaUrl(baseUrl, tileUuid, areaId), "PATCH", { name });
  await assertOk(response, `Rename failed (${response.status})`);
}

export async function updateCustomAreaPolygon(
  baseUrl: string,
  tileUuid: string | null,
  areaId: string,
  polygon: AreaPolygonPoint[],
): Promise<void> {
  if (!canCall(baseUrl, tileUuid)) {
    return;
  }
  const response = await sendJson(`${areaUrl(baseUrl, tileUuid, areaId)}/polygon`, "PATCH", { polygon });
  await assertOk(response, `Area polygon update failed (${response.status})`);
}

export async function deleteCustomArea(baseUrl: string, tileUuid: string | null, areaId: string): Promise<void> {
  if (!canCall(baseUrl, tileUuid)) {
    return;
  }
  const response = await sendJson(areaUrl(baseUrl, tileUuid, areaId), "DELETE");
  await assertOk(response, `Delete failed (${response.status})`, true);
}

export async function deleteCustomAreas(baseUrl: string, tileUuid: string | null, areaIds: string[]): Promise<void> {
  if (!canCall(baseUrl, tileUuid) || areaIds.length === 0) {
    return;
  }
  for (const areaId of areaIds) {
    await deleteCustomArea(baseUrl, tileUuid, areaId);
  }
}

export async function mergeCustomAreas(
  baseUrl: string,
  tileUuid: string | null,
  targetAreaId: string,
  sourceAreaIds: string[],
): Promise<void> {
  if (!canCall(baseUrl, tileUuid) || !targetAreaId || sourceAreaIds.length === 0) {
    return;
  }
  const response = await sendJson(
    areaCollectionUrl(baseUrl, tileUuid),
    "POST",
    createAreaBody("merge", [], {
      mergeIntoAreaId: targetAreaId,
      mergeSourceAreaIds: sourceAreaIds,
      hotspotCenters: [],
    }),
  );
  await assertOk(response, `Merge failed (${response.status})`);
}

export async function undoCustomAreaMerge(baseUrl: string, tileUuid: string | null, areaId: string): Promise<void> {
  if (!canCall(baseUrl, tileUuid) || !areaId) {
    return;
  }
  const response = await sendJson(`${areaUrl(baseUrl, tileUuid, areaId)}/undo-merge`, "POST");
  await assertOk(response, `Undo merge failed (${response.status})`);
}

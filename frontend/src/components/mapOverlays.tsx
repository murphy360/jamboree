import { Circle, CircleMarker, Tooltip } from "react-leaflet";
import { ArcGISLayers } from "./ArcGISLayers";
import { Breadcrumbs } from "./Breadcrumbs";
import { AreaPolygonEditorOverlay } from "./AreaPolygonEditorOverlay";
import type { TileLocation } from "../hooks/useTileLocations";
import type { AreaPolygonPoint, CustomArea } from "../hooks/useTileDetails";
import type { ImportedMapPoint } from "../hooks/useMapFeatures";
import { PolygonDrawControl } from "./polygonDrawControl";

type SelectedTileHighlightProps = {
  selected: TileLocation | null;
  color: string;
};

export function SelectedTileHighlight({ selected, color }: SelectedTileHighlightProps) {
  if (!selected) {
    return null;
  }

  return (
    <CircleMarker
      center={[selected.latitude, selected.longitude]}
      radius={14}
      pathOptions={{ color, weight: 2.5, fillOpacity: 0, opacity: 0.55, dashArray: "2 6" }}
      interactive={false}
    />
  );
}

export function findSelectedTile(locations: TileLocation[], selectedTileUuid: string | null): TileLocation | null {
  if (!selectedTileUuid) {
    return null;
  }

  return locations.find((item) => item.tile_uuid === selectedTileUuid) ?? null;
}

export function getSelectedMarkerColor(selected: TileLocation | null, tileColorByUuid?: Record<string, string>): string {
  if (!selected || !tileColorByUuid) {
    return "#2563eb";
  }

  return tileColorByUuid[selected.tile_uuid] ?? "#2563eb";
}

export function BreadcrumbOverlay({ breadcrumbs, color }: { breadcrumbs?: TileLocation[]; color?: string }) {
  if (!breadcrumbs || breadcrumbs.length <= 1) {
    return null;
  }

  return <Breadcrumbs points={breadcrumbs} color={color || "#0f766e"} />;
}

export function ImportedPointsOverlay({ points }: { points: ImportedMapPoint[] }) {
  if (points.length === 0) {
    return null;
  }

  return (
    <>
      {points.map((point) => (
        <CircleMarker
          key={point.id}
          center={[point.latitude, point.longitude]}
          radius={5}
          pathOptions={{ color: "#b45309", fillColor: "#f59e0b", fillOpacity: 0.8, weight: 1.5 }}
        >
          <Tooltip permanent direction="top" offset={[0, -8]} className="imported-point-label">
            {point.name}
          </Tooltip>
        </CircleMarker>
      ))}
    </>
  );
}

type FocusedHotspot = { latitude: number; longitude: number; label: string; radiusMeters?: number };

export function FocusedHotspotMarker({ hotspot }: { hotspot: FocusedHotspot | null }) {
  if (!hotspot) {
    return null;
  }
  const radius = hotspot.radiusMeters ?? 50;
  return (
    <>
      <Circle
        center={[hotspot.latitude, hotspot.longitude]}
        radius={radius}
        pathOptions={{ color: "#f59e0b", fillColor: "#fde68a", fillOpacity: 0.18, weight: 2 }}
      />
      <CircleMarker
        center={[hotspot.latitude, hotspot.longitude]}
        radius={9}
        pathOptions={{ color: "#0f172a", fillColor: "#facc15", fillOpacity: 0.92, weight: 2.5 }}
      >
        <Tooltip direction="top" offset={[0, -10]}>
          {hotspot.label}
        </Tooltip>
      </CircleMarker>
    </>
  );
}

export function AreaEditorSlot({
  area,
  polygon,
  onChange,
}: {
  area: CustomArea | null;
  polygon: { latitude: number; longitude: number }[] | null;
  onChange?: (polygon: { latitude: number; longitude: number }[]) => void;
}) {
  if (!area || !polygon || !onChange) {
    return null;
  }
  return <AreaPolygonEditorOverlay area={area} polygon={polygon} onChange={onChange} />;
}

export function GisLayers({ show }: { show: boolean }) {
  if (!show) {
    return null;
  }
  return <ArcGISLayers showNSJRegions={true} showSummitLakes={true} />;
}

export function DrawControlSlot({
  onDrawPolygon,
}: {
  onDrawPolygon?: (points: AreaPolygonPoint[]) => void | Promise<void>;
}) {
  if (!onDrawPolygon) {
    return null;
  }
  return <PolygonDrawControl onDrawPolygon={onDrawPolygon} />;
}

export function areasOrEmpty<T>(areas: T[] | undefined): T[] {
  return areas ?? [];
}

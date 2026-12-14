import { useCallback, useState } from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import { AreaPolygons } from "./AreaPolygons";
import { TileMarkers } from "./TileMarkers";
import type { TileLocation } from "../hooks/useTileLocations";
import type { AreaPolygonPoint, CustomArea } from "../hooks/useTileDetails";
import type { ImportedMapPoint } from "../hooks/useMapFeatures";
import { FitToLocations, FocusAreas, FocusHotspot, MapClickHandler } from "./mapCamera";
import {
  AreaEditorSlot,
  BreadcrumbOverlay,
  DrawControlSlot,
  FocusedHotspotMarker,
  GisLayers,
  ImportedPointsOverlay,
  SelectedTileHighlight,
  areasOrEmpty,
  findSelectedTile,
  getSelectedMarkerColor,
} from "./mapOverlays";

type FocusedHotspot = {
  latitude: number;
  longitude: number;
  label: string;
  radiusMeters?: number;
};

type LiveMapProps = {
  locations: TileLocation[];
  areas?: CustomArea[];
  onAreaClick?: (areaId: string) => void;
  selectedAreaId?: string | null;
  selectedTileUuid: string | null;
  onTileClick: (tile: TileLocation) => void;
  onMapClick: () => void;
  onDrawPolygon?: (points: AreaPolygonPoint[]) => void | Promise<void>;
  breadcrumbs?: TileLocation[];
  breadcrumbColor?: string;
  tileColorByUuid?: Record<string, string>;
  editableArea?: CustomArea | null;
  editablePolygon?: { latitude: number; longitude: number }[] | null;
  onEditablePolygonChange?: (polygon: { latitude: number; longitude: number }[]) => void;
  fitSignal?: number;
  showGisLayers?: boolean;
  importedPoints?: ImportedMapPoint[];
  focusedHotspot?: FocusedHotspot | null;
  focusSignal?: number;
  onFocusedHotspotHandled?: () => void;
  focusedAreas?: CustomArea[];
  areaFocusSignal?: number;
};

const DEFAULT_CENTER: [number, number] = [38.076, -81.073];

function viewDefaults(props: LiveMapProps) {
  return {
    selectedAreaId: props.selectedAreaId ?? null,
    fitSignal: props.fitSignal ?? 0,
    showGisLayers: props.showGisLayers ?? true,
    importedPoints: props.importedPoints ?? [],
    focusedHotspot: props.focusedHotspot ?? null,
  };
}

function focusDefaults(props: LiveMapProps) {
  return {
    focusSignal: props.focusSignal ?? 0,
    focusedAreas: props.focusedAreas ?? [],
    areaFocusSignal: props.areaFocusSignal ?? 0,
    editableArea: props.editableArea ?? null,
    editablePolygon: props.editablePolygon ?? null,
  };
}

export function LiveMap(props: LiveMapProps) {
  const view = viewDefaults(props);
  const focus = focusDefaults(props);
  const selected = findSelectedTile(props.locations, props.selectedTileUuid);
  const selectedMarkerColor = getSelectedMarkerColor(selected, props.tileColorByUuid);
  const [visibleAreaLabels, setVisibleAreaLabels] = useState<Record<string, boolean>>({});
  const toggleAreaLabel = useCallback((areaId: string) => {
    setVisibleAreaLabels((current) => ({
      ...current,
      [areaId]: !current[areaId],
    }));
  }, []);

  return (
    <section className="map-frame">
      <MapContainer center={DEFAULT_CENTER} zoom={14} className="map-canvas">
        <FitToLocations locations={props.locations} fitSignal={view.fitSignal} />
        <FocusHotspot
          focusedHotspot={view.focusedHotspot}
          focusSignal={focus.focusSignal}
          onHandled={props.onFocusedHotspotHandled}
        />
        <FocusAreas focusedAreas={focus.focusedAreas} areaFocusSignal={focus.areaFocusSignal} />
        <MapClickHandler onMapClick={props.onMapClick} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GisLayers show={view.showGisLayers} />
        <AreaPolygons
          areas={areasOrEmpty(props.areas)}
          visibleLabels={visibleAreaLabels}
          onToggleLabel={toggleAreaLabel}
          onAreaClick={props.onAreaClick}
          selectedAreaId={view.selectedAreaId}
        />
        <AreaEditorSlot
          area={focus.editableArea}
          polygon={focus.editablePolygon}
          onChange={props.onEditablePolygonChange}
        />
        <BreadcrumbOverlay breadcrumbs={props.breadcrumbs} color={props.breadcrumbColor} />
        <ImportedPointsOverlay points={view.importedPoints} />
        <FocusedHotspotMarker hotspot={view.focusedHotspot} />
        <TileMarkers
          locations={props.locations}
          selectedTileUuid={props.selectedTileUuid}
          onTileClick={props.onTileClick}
          tileColorByUuid={props.tileColorByUuid}
        />
        <SelectedTileHighlight selected={selected} color={selectedMarkerColor} />
        <DrawControlSlot onDrawPolygon={props.onDrawPolygon} />
      </MapContainer>
    </section>
  );
}

export default LiveMap;

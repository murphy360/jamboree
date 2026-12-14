import type { TileLocation } from "../hooks/useTileLocations";
import { LiveMap } from "./LiveMap";
import { TrackerModePanel, TrackerModeTabs } from "./TrackerModePanel";
import { useLiveTrackerModel } from "./useLiveTrackerModel";

type LiveTrackerViewProps = {
  backendUrl: string;
  locations: TileLocation[];
  onOpenDetails: (tileUuid: string) => void;
  showGisLayers: boolean;
};

function LiveTrackerMap({
  model,
  locations,
  showGisLayers,
}: {
  model: ReturnType<typeof useLiveTrackerModel>;
  locations: TileLocation[];
  showGisLayers: boolean;
}) {
  const drawPolygon = model.tileListMode === "area-editor" ? model.handleDrawPolygon : undefined;
  return (
    <LiveMap
      locations={locations}
      areas={model.areasApi.areas}
      onAreaClick={model.handleMapAreaClick}
      selectedAreaId={model.editor.editingAreaId}
      editableArea={model.editor.editingArea}
      editablePolygon={model.editor.draftAreaPolygon}
      onEditablePolygonChange={model.editor.setDraftAreaPolygon}
      selectedTileUuid={null}
      onTileClick={() => {}}
      onMapClick={() => {}}
      onDrawPolygon={drawPolygon}
      showGisLayers={showGisLayers}
      importedPoints={model.areaEditorPoints}
      focusedHotspot={model.focus.focusedHotspot}
      focusSignal={model.focus.focusSignal}
      onFocusedHotspotHandled={model.focus.handleFocusedHotspotHandled}
      focusedAreas={model.focus.focusedAreas}
      areaFocusSignal={model.focus.areaFocusSignal}
    />
  );
}

export function LiveTrackerView({ backendUrl, locations, onOpenDetails, showGisLayers }: LiveTrackerViewProps) {
  const model = useLiveTrackerModel(backendUrl, locations);
  return (
    <div className="live-tracker-view">
      <LiveTrackerMap model={model} locations={locations} showGisLayers={showGisLayers} />
      <TrackerModeTabs mode={model.tileListMode} onChange={model.setTileListMode} />
      <TrackerModePanel model={model} backendUrl={backendUrl} locations={locations} onOpenDetails={onOpenDetails} />
    </div>
  );
}

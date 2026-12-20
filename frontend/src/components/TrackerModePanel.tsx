import type { ComponentType } from "react";
import type { TileLocation } from "../hooks/useTileLocations";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { TopAreasPanel } from "./TopAreasPanel";
import { TopHotspotsPanel } from "./TopHotspotsPanel";
import { CustomAreasPanel } from "./CustomAreasPanel";
import { TrackedTileAreaGroups, TrackedTileList } from "./TrackedTileList";
import type { TileListMode, useLiveTrackerModel } from "./useLiveTrackerModel";

type TrackerModel = ReturnType<typeof useLiveTrackerModel>;

type ModeProps = {
  model: TrackerModel;
  backendUrl: string;
  locations: TileLocation[];
  onOpenDetails: (tileUuid: string) => void;
};

function AllTilesMode({ model, onOpenDetails }: ModeProps) {
  return (
    <TrackedTileList
      entries={model.lists.sortedTiles}
      selectedTileUuid={null}
      onTileClick={() => {}}
      onOpenDetails={onOpenDetails}
    />
  );
}

function StaleTilesMode({ model, onOpenDetails }: ModeProps) {
  return (
    <TrackedTileList
      entries={model.lists.staleTiles}
      selectedTileUuid={null}
      onTileClick={() => {}}
      onOpenDetails={onOpenDetails}
    />
  );
}

function AreasMode({ model, onOpenDetails }: ModeProps) {
  return (
    <TrackedTileAreaGroups
      groups={model.lists.groupedTiles.groups}
      unassigned={model.lists.groupedTiles.unassigned}
      selectedTileUuid={null}
      onTileClick={() => {}}
      onOpenDetails={onOpenDetails}
    />
  );
}

function MovingMode({ model, onOpenDetails }: ModeProps) {
  return (
    <TrackedTileList
      entries={model.lists.groupedTiles.unassigned}
      selectedTileUuid={null}
      onTileClick={() => {}}
      onOpenDetails={onOpenDetails}
    />
  );
}

function HotspotEditActions({ model }: { model: TrackerModel }) {
  const { editor, focus } = model;
  if (!focus.focusedHotspot) {
    return null;
  }
  const unlocked = editor.hotspotMapEditUnlocked;
  return (
    <>
      <div className="tile-area-selection-actions">
        <button
          type="button"
          className={unlocked ? "tile-area-btn is-active" : "tile-area-btn"}
          onClick={() => editor.setHotspotMapEditUnlocked((value) => !value)}
        >
          {unlocked ? "Lock area selection" : "Unlock area selection on map"}
        </button>
      </div>
      <p className="tile-history-meta">
        {unlocked
          ? "Click an area polygon on the map to start editing it around the selected hotspot."
          : "Select a hotspot row, then unlock map area selection to edit a polygon directly from the map."}
      </p>
    </>
  );
}

function HotspotPolygonEditor({ model }: { model: TrackerModel }) {
  const { editor } = model;
  if (!editor.editingArea) {
    return null;
  }
  const vertexCount = editor.draftAreaPolygon ? `${editor.draftAreaPolygon.length} vertices` : "No polygon loaded";
  return (
    <section className="hotspot-area-edit-card">
      <h3>Edit Area</h3>
      <p>
        Adjust the vertices for <strong>{editor.editingArea.name}</strong> around the selected hotspot, then save.
      </p>
      <p className="tile-history-meta">{vertexCount}</p>
      <div className="tile-area-selection-actions">
        <button
          type="button"
          className="tile-area-btn"
          onClick={() => void editor.handleSaveAreaEdit()}
          disabled={!editor.draftAreaPolygon}
        >
          Save polygon
        </button>
        <button type="button" className="tile-area-btn tile-area-btn-delete" onClick={editor.handleCancelAreaEdit}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function HotspotsMode({ model, backendUrl, locations }: ModeProps) {
  return (
    <section className="tile-details-panel">
      <TopHotspotsPanel
        backendUrl={backendUrl}
        locations={locations}
        areas={model.areasApi.areas}
        onSelectHotspot={model.handleSelectTopHotspot}
      />
      <HotspotEditActions model={model} />
      <HotspotPolygonEditor model={model} />
    </section>
  );
}

function TopAreasMode({ backendUrl }: ModeProps) {
  return <TopAreasPanel backendUrl={backendUrl} />;
}

function LeaderboardMode({ backendUrl }: ModeProps) {
  return <LeaderboardPanel backendUrl={backendUrl} />;
}

function AreaEditorMode({ model }: ModeProps) {
  return (
    <section className="tile-details-panel">
      <h3 className="tile-details-subtitle">Area Editor</h3>
      <p className="tile-list-empty">
        Draw a polygon directly on the map to create an area. Rename or delete existing areas below.
      </p>
      <label className="area-editor-toggle">
        <input
          type="checkbox"
          checked={model.showNamedPoints}
          onChange={(event) => model.setShowNamedPoints(event.target.checked)}
        />
        <span>Show imported points with human-readable names ({model.importedPoints.length})</span>
      </label>
      <CustomAreasPanel
        areas={model.areasApi.areas}
        onRename={model.areasApi.renameArea}
        onDelete={model.areasApi.deleteArea}
        onDeleteMany={model.areasApi.deleteAreas}
        onMergeAreas={model.areasApi.mergeAreas}
        onUndoMerge={model.areasApi.undoMerge}
        latestMergeUndo={model.areasApi.latestMergeUndo}
        onFocusAreas={model.focus.handleFocusAreas}
      />
    </section>
  );
}

const MODE_PANELS: Record<TileListMode, ComponentType<ModeProps>> = {
  all: AllTilesMode,
  stale: StaleTilesMode,
  areas: AreasMode,
  moving: MovingMode,
  hotspots: HotspotsMode,
  "top-areas": TopAreasMode,
  leaderboard: LeaderboardMode,
  "area-editor": AreaEditorMode,
};

export function TrackerModePanel(props: ModeProps) {
  const Panel = MODE_PANELS[props.model.tileListMode];
  return <Panel {...props} />;
}

const MODE_LABELS: { mode: TileListMode; label: string }[] = [
  { mode: "all", label: "All Tiles" },
  { mode: "stale", label: "Not Seen Recently" },
  { mode: "areas", label: "By Area" },
  { mode: "moving", label: "Moving" },
  { mode: "hotspots", label: "Top Hotspots" },
  { mode: "top-areas", label: "Top Areas" },
  { mode: "leaderboard", label: "Leaderboard" },
  { mode: "area-editor", label: "Area Editor" },
];

function tabClass(active: boolean): string {
  return active ? "is-active" : "";
}

export function TrackerModeTabs({
  mode,
  onChange,
}: {
  mode: TileListMode;
  onChange: (mode: TileListMode) => void;
}) {
  return (
    <div className="tabs">
      {MODE_LABELS.map((item) => (
        <button key={item.mode} className={tabClass(mode === item.mode)} onClick={() => onChange(item.mode)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

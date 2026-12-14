import { useState } from "react";
import type { CustomArea } from "../hooks/useTileDetails";
import { useAreaSelection, type AreaSortMode } from "./customAreaSelection";

type CustomAreasPanelProps = {
  areas: CustomArea[];
  onRename: (areaId: string, name: string) => Promise<void>;
  onDelete: (areaId: string) => Promise<void>;
  onDeleteMany: (areaIds: string[]) => Promise<void>;
  onMergeAreas: (targetAreaId: string, sourceAreaIds: string[]) => Promise<void>;
  onUndoMerge: (areaId: string) => Promise<void>;
  latestMergeUndo: { areaId: string; areaName: string; mergedAt: string } | null;
  onFocusAreas?: (areaIds: string[]) => void;
};

type AreaRowProps = {
  area: CustomArea;
  selected: boolean;
  onToggleSelected: (areaId: string) => void;
  onFocusArea?: (areaId: string) => void;
  onRename: (areaId: string, name: string) => Promise<void>;
  onDelete: (areaId: string) => Promise<void>;
};

function formatMinutes(value: number): string {
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

function AreaNameEditor({
  area,
  onRename,
  onCancel,
}: {
  area: CustomArea;
  onRename: (areaId: string, name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [nameInput, setNameInput] = useState(area.name);
  const [busy, setBusy] = useState(false);

  async function confirmRename() {
    if (!nameInput.trim() || nameInput.trim() === area.name) {
      onCancel();
      return;
    }
    setBusy(true);
    try {
      await onRename(area.area_id, nameInput.trim());
      onCancel();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tile-area-create-row">
      <input
        className="tile-area-name-input"
        value={nameInput}
        onChange={(event) => setNameInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            void confirmRename();
          }
          if (event.key === "Escape") {
            onCancel();
          }
        }}
        autoFocus
      />
      <button type="button" className="tile-area-confirm" onClick={() => void confirmRename()} disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </button>
      <button type="button" className="tile-area-cancel" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

function AreaRow({ area, selected, onToggleSelected, onFocusArea, onRename, onDelete }: AreaRowProps) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirmDelete() {
    if (!confirm(`Delete area "${area.name}"? Hotspots will be recalculated.`)) return;
    setBusy(true);
    try {
      await onDelete(area.area_id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="tile-details-item tile-area-row">
      {editing ? (
        <AreaNameEditor area={area} onRename={onRename} onCancel={() => setEditing(false)} />
      ) : (
        <div className="tile-area-row-content">
          <div className="tile-area-row-info">
            <input
              type="checkbox"
              className="tile-area-checkbox"
              checked={selected}
              onChange={() => onToggleSelected(area.area_id)}
              aria-label={`Select ${area.name}`}
            />
            <button
              type="button"
              className="tile-area-name-btn"
              onClick={() => onFocusArea?.(area.area_id)}
              title="Center map on this area"
            >
              {area.name}
            </button>
            <span>{area.samples} samples</span>
            {area.minutes_spent > 0 && <span>{formatMinutes(area.minutes_spent)}</span>}
            <span>{area.polygon.length}-sided polygon</span>
          </div>
          <div className="tile-area-row-actions">
            <button type="button" className="tile-area-btn" onClick={() => setEditing(true)} disabled={busy}>
              Rename
            </button>
            <button type="button" className="tile-area-btn tile-area-btn-delete" onClick={() => void confirmDelete()} disabled={busy}>
              Delete
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function mergeButtonLabel(busy: boolean): string {
  return busy ? "Working…" : "Merge selected";
}

function undoButtonTitle(latestMergeUndo: CustomAreasPanelProps["latestMergeUndo"]): string {
  return latestMergeUndo ? `Undo the last merge into ${latestMergeUndo.areaName}` : "No merge is available to undo";
}

function AreaToolbar({
  selection,
  latestMergeUndo,
}: {
  selection: ReturnType<typeof useAreaSelection>;
  latestMergeUndo: CustomAreasPanelProps["latestMergeUndo"];
}) {
  return (
    <div className="tile-area-toolbar">
        <label className="tile-area-sort">
          <span>Sort</span>
          <select value={selection.sortMode} onChange={(event) => selection.setSortMode(event.target.value as AreaSortMode)}>
            <option value="samples-desc">Samples (high to low)</option>
            <option value="samples-asc">Samples (low to high)</option>
            <option value="name-asc">Name (A-Z)</option>
            <option value="name-desc">Name (Z-A)</option>
          </select>
        </label>
        <div className="tile-area-selection-actions">
          <button type="button" className="tile-area-btn" onClick={selection.selectAll} disabled={selection.bulkBusy || selection.sortedAreas.length === 0}>
            Select all
          </button>
          <button type="button" className="tile-area-btn" onClick={selection.clearSelection} disabled={selection.bulkBusy || selection.selectedAreas.length === 0}>
            Clear
          </button>
          <button
            type="button"
            className="tile-area-btn"
            onClick={() => void selection.handleMergeSelected()}
            disabled={selection.bulkBusy || selection.selectedAreas.length < 2}
            title="Merges into the first selected area in current sort order"
          >
            {mergeButtonLabel(selection.bulkBusy)}
          </button>
          <button
            type="button"
            className="tile-area-btn"
            onClick={() => void selection.handleUndoMerge()}
            disabled={selection.bulkBusy || !latestMergeUndo}
            title={undoButtonTitle(latestMergeUndo)}
          >
            Undo merge
          </button>
          <button
            type="button"
            className="tile-area-btn tile-area-btn-delete"
            onClick={() => void selection.handleDeleteSelected()}
            disabled={selection.bulkBusy || selection.selectedAreas.length === 0}
          >
            Delete selected
          </button>
        </div>
    </div>
  );
}

export function CustomAreasPanel({
  areas,
  onRename,
  onDelete,
  onDeleteMany,
  onMergeAreas,
  onUndoMerge,
  latestMergeUndo,
  onFocusAreas,
}: CustomAreasPanelProps) {
  const selection = useAreaSelection(areas, latestMergeUndo, onDeleteMany, onMergeAreas, onUndoMerge, onFocusAreas);

  if (areas.length === 0) {
    return (
      <p className="tile-list-empty">
        No areas yet. Select 3+ hotspots and choose &ldquo;Create area&rdquo;.
      </p>
    );
  }

  return (
    <>
      <AreaToolbar selection={selection} latestMergeUndo={latestMergeUndo} />
      <p className="tile-history-meta">Selected: {selection.selectedAreas.length}</p>

      <ul className="tile-details-list">
        {selection.sortedAreas.map((area) => (
          <AreaRow
            key={area.area_id}
            area={area}
            selected={selection.selectedIds.has(area.area_id)}
            onToggleSelected={selection.toggleSelected}
            onFocusArea={(areaId) => onFocusAreas?.([areaId])}
            onRename={onRename}
            onDelete={onDelete}
          />
        ))}
      </ul>
    </>
  );
}

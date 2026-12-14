import type { TileLocation } from "../hooks/useTileLocations";
import type { CustomArea } from "../hooks/useTileDetails";
import type { TileListEntry } from "../utils/tileAge";

export type AreaGroupedTileList = {
  area: CustomArea;
  entries: TileListEntry[];
};

export function TrackedTileList({
  entries,
  selectedTileUuid,
  onTileClick,
  onOpenDetails,
}: {
  entries: TileListEntry[];
  selectedTileUuid: string | null;
  onTileClick: (tile: TileLocation) => void;
  onOpenDetails: (tileUuid: string) => void;
}) {
  if (entries.length === 0) {
    return <p className="tile-list-empty">No tile positions received yet.</p>;
  }

  return (
    <ul className="tile-list">
      {entries.map((entry, index) => {
        const tile = entry.tile;

        return (
          <li key={tile.tile_uuid} className="tile-list-item">
            <div className="tile-list-item-row">
              <button
                type="button"
                className={tile.tile_uuid === selectedTileUuid ? "tile-list-button is-active" : "tile-list-button"}
                style={{ borderLeftColor: entry.color }}
                onClick={() => onTileClick(tile)}
              >
                <div className="tile-list-row">
                  <h3>
                    <span className="tile-list-rank">#{index + 1}.</span> {tile.label}
                  </h3>
                  <p className="tile-list-age">{entry.ageLabel}</p>
                </div>
              </button>
              <button
                type="button"
                className="tile-list-details-button"
                onClick={() => onOpenDetails(tile.tile_uuid)}
              >
                Details
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function TrackedTileAreaGroups({
  groups,
  unassigned,
  selectedTileUuid,
  onTileClick,
  onOpenDetails,
}: {
  groups: AreaGroupedTileList[];
  unassigned: TileListEntry[];
  selectedTileUuid: string | null;
  onTileClick: (tile: TileLocation) => void;
  onOpenDetails: (tileUuid: string) => void;
}) {
  if (groups.length === 0 && unassigned.length === 0) {
    return <p className="tile-list-empty">No tile positions received yet.</p>;
  }

  return (
    <div className="tile-area-groups">
      {groups.map((group) => (
        <section key={group.area.area_id} className="tile-area-group">
          <h3>{group.area.name}</h3>
          <TrackedTileList
            entries={group.entries}
            selectedTileUuid={selectedTileUuid}
            onTileClick={onTileClick}
            onOpenDetails={onOpenDetails}
          />
        </section>
      ))}
      {unassigned.length > 0 ? (
        <section className="tile-area-group">
          <h3>Outside Named Areas</h3>
          <TrackedTileList
            entries={unassigned}
            selectedTileUuid={selectedTileUuid}
            onTileClick={onTileClick}
            onOpenDetails={onOpenDetails}
          />
        </section>
      ) : null}
    </div>
  );
}

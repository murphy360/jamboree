import type { CustomArea, TileDetails } from "../hooks/useTileDetails";
import type { TileLocation } from "../hooks/useTileLocations";
import type { SelectedHotspot } from "./DwellHotspotsPanel";
import { TileDetailsMap } from "./TileDetailsMap";
import type { useTileDetailsView } from "./useTileDetailsView";

type DetailsView = ReturnType<typeof useTileDetailsView>;

function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }
  return parsed.toLocaleString();
}

export function DetailsHeader({
  details,
  onBack,
  deletePending,
  deleteError,
  onDelete,
}: {
  details: TileDetails;
  onBack: () => void;
  deletePending: boolean;
  deleteError: string | null;
  onDelete: () => void;
}) {
  return (
    <>
      <div className="tile-details-header">
        <div>
          <p className="tile-history-kicker">Tile details</p>
          <h2>{details.label}</h2>
          <p className="tile-history-meta">{details.tile_uuid}</p>
        </div>
        <div className="tile-details-actions">
          <button type="button" className="tile-details-back" onClick={onBack}>
            Back to live map
          </button>
          <button type="button" className="tile-details-remove" onClick={onDelete} disabled={deletePending}>
            {deletePending ? "Removing..." : "Remove tracker"}
          </button>
        </div>
      </div>
      {deleteError ? <p className="tile-details-error">{deleteError}</p> : null}
    </>
  );
}

export function DetailsFilters({ view }: { view: DetailsView }) {
  return (
    <div className="tile-details-filters">
      <label className="tile-details-filter" htmlFor="details-day-filter">
        <span>Day Filter</span>
        <select id="details-day-filter" value={view.selectedDay} onChange={(event) => view.handleDayChange(event.target.value)}>
          <option value="all">All days</option>
          {view.availableDays.map((day) => (
            <option key={day.date} value={day.date}>
              {day.date} ({day.point_count.toLocaleString()} pts)
            </option>
          ))}
        </select>
      </label>
      <label className="tile-details-filter" htmlFor="details-start-filter">
        <span>Start</span>
        <input
          id="details-start-filter"
          type="datetime-local"
          value={view.rangeStart}
          onChange={(event) => view.handleRangeStartChange(event.target.value)}
        />
      </label>
      <label className="tile-details-filter" htmlFor="details-end-filter">
        <span>End</span>
        <input
          id="details-end-filter"
          type="datetime-local"
          value={view.rangeEnd}
          onChange={(event) => view.handleRangeEndChange(event.target.value)}
        />
      </label>
    </div>
  );
}

export function DetailsSummary({
  details,
  loading,
  selectedPointCount,
  selectedDay,
  isDefaultWindow,
}: {
  details: TileDetails;
  loading: boolean;
  selectedPointCount: number;
  selectedDay: string;
  isDefaultWindow: boolean;
}) {
  const dayText = selectedDay === "all" ? " across all loaded days." : ` on ${selectedDay}.`;
  const windowText = isDefaultWindow ? " Using default Jul 22 06:00 to Jul 31 17:00 window." : "";
  const loadedText = loading
    ? " so far. Loading additional historical points in the background."
    : " for this view.";
  return (
    <>
      {loading ? (
        <p className="tile-history-meta">
          Showing current position now. Full historical details are still loading in the background.
        </p>
      ) : null}
      <div className="tile-details-stats">
        <article>
          <h3>All-time points</h3>
          <p>{details.total_points}</p>
        </article>
        <article>
          <h3>First seen</h3>
          <p>{formatDateTime(details.first_observed_at)}</p>
        </article>
        <article>
          <h3>Last seen</h3>
          <p>{formatDateTime(details.last_observed_at)}</p>
        </article>
      </div>
      <p className="tile-history-meta">
        Showing {selectedPointCount.toLocaleString()} point{selectedPointCount === 1 ? "" : "s"}
        {dayText}
        {windowText}
      </p>
      {details.history_truncated ? (
        <p className="tile-history-meta">
          Loaded {details.returned_points.toLocaleString()} of {details.total_points.toLocaleString()} points
          {loadedText}
        </p>
      ) : null}
    </>
  );
}

export function DetailsMapSection({
  selectedDay,
  history,
  dwellClusters,
  customAreas,
  selectedHotspot,
  showGisLayers,
}: {
  selectedDay: string;
  history: TileLocation[];
  dwellClusters: TileDetails["dwell_clusters"];
  customAreas: CustomArea[];
  selectedHotspot: SelectedHotspot | null;
  showGisLayers: boolean;
}) {
  const title = selectedDay === "all" ? "All-time track and dwell intensity" : `Track and dwell intensity for ${selectedDay}`;
  return (
    <>
      <h3 className="tile-details-subtitle">{title}</h3>
      <TileDetailsMap
        history={history}
        dwellClusters={dwellClusters}
        customAreas={customAreas}
        selectedHotspot={selectedHotspot}
        showGisLayers={showGisLayers}
      />
    </>
  );
}

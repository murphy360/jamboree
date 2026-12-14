import { useState } from "react";
import { useTopAreas } from "../hooks/useTopAreas";

type TopAreasPanelProps = {
  backendUrl: string;
};

function formatMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0m";
  }
  const wholeMinutes = Math.round(minutes);
  const h = Math.floor(wholeMinutes / 60);
  const m = wholeMinutes % 60;
  if (h > 0) {
    return `${h}h ${m}m`;
  }
  return `${m}m`;
}

function modeClass(active: boolean): string {
  return active ? "leaderboard-mode-btn is-active" : "leaderboard-mode-btn";
}

function TopAreasControls({
  dateMode,
  selectedDate,
  today,
  onMode,
  onDate,
}: {
  dateMode: "daily" | "overall";
  selectedDate: string;
  today: string;
  onMode: (mode: "daily" | "overall") => void;
  onDate: (value: string) => void;
}) {
  return (
    <div className="leaderboard-controls">
      <div className="leaderboard-mode-toggle">
        <button type="button" className={modeClass(dateMode === "daily")} onClick={() => onMode("daily")}>
          Daily
        </button>
        <button type="button" className={modeClass(dateMode === "overall")} onClick={() => onMode("overall")}>
          Overall
        </button>
      </div>
      {dateMode === "daily" ? (
        <input
          type="date"
          className="leaderboard-date-input"
          value={selectedDate}
          max={today}
          onChange={(event) => onDate(event.target.value)}
        />
      ) : null}
    </div>
  );
}

function TopAreasTable({ items }: { items: NonNullable<ReturnType<typeof useTopAreas>["data"]>["items"] }) {
  if (items.length === 0) {
    return <p className="leaderboard-empty">No historical area dwell data yet.</p>;
  }

  return (
    <table className="leaderboard-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Area</th>
          <th>Time Spent</th>
          <th>Samples</th>
          <th>Tiles</th>
        </tr>
      </thead>
      <tbody>
        {items.map((entry) => (
          <tr key={entry.area_id}>
            <td className="leaderboard-rank">{entry.rank}</td>
            <td>{entry.area_name}</td>
            <td className="leaderboard-value">{formatMinutes(entry.minutes_spent)}</td>
            <td className="leaderboard-value">{entry.samples}</td>
            <td className="leaderboard-value">{entry.tiles_count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TopAreasBody({
  loading,
  error,
  items,
}: {
  loading: boolean;
  error: string | null;
  items: NonNullable<ReturnType<typeof useTopAreas>["data"]>["items"];
}) {
  if (loading) {
    return <p className="leaderboard-status">Loading...</p>;
  }
  if (error) {
    return <p className="leaderboard-status leaderboard-error">Error: {error}</p>;
  }
  return (
    <>
      <p className="tile-history-meta">Ranked by total historical minutes inside each named area.</p>
      <TopAreasTable items={items} />
    </>
  );
}

export function TopAreasPanel({ backendUrl }: TopAreasPanelProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [dateMode, setDateMode] = useState<"daily" | "overall">("overall");
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const queryDate = dateMode === "daily" ? selectedDate : null;
  const { data, loading, error, refresh } = useTopAreas(backendUrl, queryDate, 20);

  return (
    <section className="leaderboard-panel">
      <div className="leaderboard-header">
        <h2>Top Areas</h2>
        <button type="button" className="leaderboard-refresh-btn" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      <TopAreasControls
        dateMode={dateMode}
        selectedDate={selectedDate}
        today={today}
        onMode={setDateMode}
        onDate={setSelectedDate}
      />
      <TopAreasBody loading={loading} error={error} items={data?.items ?? []} />
    </section>
  );
}

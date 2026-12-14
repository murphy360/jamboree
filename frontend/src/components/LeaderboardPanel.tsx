import { useState } from "react";
import { useLeaderboard, type LeaderboardEntry } from "../hooks/useLeaderboard";

type LeaderboardPanelProps = {
  backendUrl: string;
};

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function formatCampTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function LeaderboardTable({
  entries,
  metric,
}: {
  entries: LeaderboardEntry[];
  metric: "distance" | "camp_time" | "patch_trading_time";
}) {
  if (entries.length === 0) {
    return <p className="leaderboard-empty">No data yet.</p>;
  }

  return (
    <table className="leaderboard-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Name</th>
          <th>
            {metric === "distance"
              ? "Distance"
              : metric === "camp_time"
                ? "Time in Camp"
                : "Time in Patch Trading"}
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.tile_uuid}>
            <td className="leaderboard-rank">{entry.rank}</td>
            <td>{entry.label}</td>
            <td className="leaderboard-value">
              {metric === "distance"
                ? formatDistance(entry.value)
                : formatCampTime(entry.value)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function modeClass(active: boolean): string {
  return active ? "leaderboard-mode-btn is-active" : "leaderboard-mode-btn";
}

function LeaderboardControls({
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

function LeaderboardSections({ data }: { data: ReturnType<typeof useLeaderboard>["data"] }) {
  return (
    <div className="leaderboard-sections">
      <section className="leaderboard-section">
        <h3>Most Distance</h3>
        <LeaderboardTable entries={data?.distance ?? []} metric="distance" />
      </section>
      <section className="leaderboard-section">
        <h3>Most Time in Camp Subcamp C1</h3>
        <LeaderboardTable entries={data?.camp_time ?? []} metric="camp_time" />
      </section>
      <section className="leaderboard-section">
        <h3>Most Time in Patch Trading ("patch trading" or patch+trade)</h3>
        <LeaderboardTable entries={data?.patch_trading_time ?? []} metric="patch_trading_time" />
      </section>
    </div>
  );
}

function LeaderboardBody({
  loading,
  error,
  data,
}: {
  loading: boolean;
  error: string | null;
  data: ReturnType<typeof useLeaderboard>["data"];
}) {
  if (loading) {
    return <p className="leaderboard-status">Loading...</p>;
  }
  if (error) {
    return <p className="leaderboard-status leaderboard-error">Error: {error}</p>;
  }
  return <LeaderboardSections data={data} />;
}

export function LeaderboardPanel({ backendUrl }: LeaderboardPanelProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [dateMode, setDateMode] = useState<"daily" | "overall">("daily");
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const queryDate = dateMode === "daily" ? selectedDate : null;
  const { data, loading, error, refresh } = useLeaderboard(backendUrl, queryDate);

  return (
    <div className="leaderboard-panel">
      <div className="leaderboard-header">
        <h2>Leaderboard</h2>
        <button type="button" className="leaderboard-refresh-btn" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      <LeaderboardControls
        dateMode={dateMode}
        selectedDate={selectedDate}
        today={today}
        onMode={setDateMode}
        onDate={setSelectedDate}
      />
      <LeaderboardBody loading={loading} error={error} data={data} />
    </div>
  );
}

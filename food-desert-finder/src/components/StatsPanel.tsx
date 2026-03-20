import type { AnalysisStats } from "../types";

interface StatsPanelProps {
  cityName: string;
  stats: AnalysisStats;
}

export default function StatsPanel({ cityName, stats }: StatsPanelProps) {
  return (
    <div className="stats-panel">
      <div className="stats-header">
        <h2 className="stats-city">{cityName}</h2>
        <span className="stats-badge">Food Access Report</span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-icon">&#x1F3EA;</span>
          <div className="stat-content">
            <span className="stat-value">
              {stats.storeCount.toLocaleString()}
            </span>
            <span className="stat-label">Grocery stores</span>
          </div>
        </div>

        <div className="stat-card stat-card-danger">
          <span className="stat-icon">&#x1F534;</span>
          <div className="stat-content">
            <span className="stat-value">{stats.desertPercent}%</span>
            <span className="stat-label">Food desert area</span>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon">&#x1F4CF;</span>
          <div className="stat-content">
            <span className="stat-value">
              {stats.avgDistance.toLocaleString()}m
            </span>
            <span className="stat-label">Avg. to nearest store</span>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon">&#x1F4CA;</span>
          <div className="stat-content">
            <span className="stat-value">
              {stats.totalCells.toLocaleString()}
            </span>
            <span className="stat-label">Grid cells analyzed</span>
          </div>
        </div>
      </div>

      <div className="stats-distribution">
        <span className="distribution-label">Access Distribution</span>
        <div className="distribution-bar">
          {stats.excellentPercent > 0 && (
            <div
              className="distribution-segment"
              style={{
                width: `${stats.excellentPercent}%`,
                backgroundColor: "rgb(34, 197, 94)",
              }}
              title={`Excellent: ${stats.excellentPercent}%`}
            />
          )}
          {stats.goodPercent > 0 && (
            <div
              className="distribution-segment"
              style={{
                width: `${stats.goodPercent}%`,
                backgroundColor: "rgb(132, 204, 22)",
              }}
              title={`Good: ${stats.goodPercent}%`}
            />
          )}
          {stats.moderatePercent > 0 && (
            <div
              className="distribution-segment"
              style={{
                width: `${stats.moderatePercent}%`,
                backgroundColor: "rgb(234, 179, 8)",
              }}
              title={`Moderate: ${stats.moderatePercent}%`}
            />
          )}
          {stats.desertPercent > 0 && (
            <div
              className="distribution-segment"
              style={{
                width: `${stats.desertPercent}%`,
                backgroundColor: "rgb(239, 68, 68)",
              }}
              title={`Desert: ${stats.desertPercent}%`}
            />
          )}
          {stats.severePercent > 0 && (
            <div
              className="distribution-segment"
              style={{
                width: `${stats.severePercent}%`,
                backgroundColor: "rgb(153, 27, 27)",
              }}
              title={`Severe: ${stats.severePercent}%`}
            />
          )}
        </div>
        <div className="distribution-labels">
          <span style={{ color: "rgb(34, 197, 94)" }}>Excellent</span>
          <span style={{ color: "rgb(234, 179, 8)" }}>Moderate</span>
          <span style={{ color: "rgb(239, 68, 68)" }}>Desert</span>
        </div>
      </div>

      <div className="stats-footer">
        <span>Food desert = {">"}1 mile to nearest grocery store (USDA)</span>
        <span>
          Powered by{" "}
          <a href="https://plaza.fyi" target="_blank" rel="noopener">
            Plaza
          </a>
        </span>
      </div>
    </div>
  );
}

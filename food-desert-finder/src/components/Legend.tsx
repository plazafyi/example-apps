import { LEGEND_STOPS } from "../lib/colors";

export default function Legend() {
  return (
    <div className="legend">
      <div className="legend-title">Grocery Access</div>
      <div className="legend-items">
        {LEGEND_STOPS.map((stop) => (
          <div key={stop.label} className="legend-item">
            <div
              className="legend-swatch"
              style={{ backgroundColor: stop.color }}
            />
            <div className="legend-text">
              <span className="legend-range">{stop.label}</span>
              <span className="legend-desc">{stop.description}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="legend-note">
        Column height = distance to nearest store
      </div>
    </div>
  );
}

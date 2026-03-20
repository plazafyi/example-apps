"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import maplibregl from "maplibre-gl";
import { geocode, getIsochrones } from "../lib/plaza";

const STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

const ZONES = [
  {
    minutes: 10,
    color: "rgba(5,150,105,0.35)",
    stroke: "#059669",
    fee: "Free",
    label: "0-10 min",
  },
  {
    minutes: 20,
    color: "rgba(245,158,11,0.35)",
    stroke: "#f59e0b",
    fee: "$5",
    label: "10-20 min",
  },
  {
    minutes: 30,
    color: "rgba(239,68,68,0.35)",
    stroke: "#ef4444",
    fee: "$10",
    label: "20-30 min",
  },
];

export default function DeliveryMap() {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasZones, setHasZones] = useState(false);

  const apiKey =
    typeof window !== "undefined" ? process.env.NEXT_PUBLIC_PLAZA_API_KEY : "";

  useEffect(() => {
    if (mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      center: [-73.985, 40.748],
      zoom: 12,
    });
    map.addControl(new maplibregl.NavigationControl(), "bottom-right");
    mapRef.current = map;
    return () => map.remove();
  }, []);

  const clearZones = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    ZONES.forEach((_, i) => {
      const id = `zone-${i}`;
      if (map.getLayer(`${id}-fill`)) map.removeLayer(`${id}-fill`);
      if (map.getLayer(`${id}-line`)) map.removeLayer(`${id}-line`);
      if (map.getSource(id)) map.removeSource(id);
    });
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!address.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const location = await geocode(address, apiKey);
      const map = mapRef.current;

      if (markerRef.current) markerRef.current.remove();
      markerRef.current = new maplibregl.Marker({ color: "#dc2626" })
        .setLngLat([location.lng, location.lat])
        .addTo(map);

      const geojson = await getIsochrones(location.lat, location.lng, apiKey);
      clearZones();

      const features = geojson.features || [];
      // Sort descending by contour so largest draws first (smallest on top)
      const sorted = [...features].sort((a, b) => {
        const aMin = a.properties?.contour ?? a.properties?.minutes ?? 0;
        const bMin = b.properties?.contour ?? b.properties?.minutes ?? 0;
        return bMin - aMin;
      });

      sorted.forEach((feature, i) => {
        const contour =
          feature.properties?.contour ?? feature.properties?.minutes ?? 0;
        const zone = ZONES.find((z) => z.minutes === contour) || ZONES[i];
        if (!zone) return;

        const sourceId = `zone-${ZONES.indexOf(zone)}`;
        map.addSource(sourceId, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [feature] },
        });
        map.addLayer({
          id: `${sourceId}-fill`,
          type: "fill",
          source: sourceId,
          paint: { "fill-color": zone.color },
        });
        map.addLayer({
          id: `${sourceId}-line`,
          type: "line",
          source: sourceId,
          paint: { "line-color": zone.stroke, "line-width": 2 },
        });
      });

      // Fit bounds to largest zone
      if (sorted.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        const coords = sorted[0].geometry.coordinates;
        const ring =
          sorted[0].geometry.type === "MultiPolygon" ? coords[0][0] : coords[0];
        ring.forEach((c) => bounds.extend(c));
        map.fitBounds(bounds, { padding: 60 });
      }

      setHasZones(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <div ref={containerRef} className="map-container" />
      <div className="panel">
        <h1>Delivery Zones</h1>
        <p className="subtitle">See delivery time zones for any restaurant</p>
        <form onSubmit={handleSearch}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Restaurant address..."
            disabled={loading}
          />
          <button type="submit" disabled={loading || !address.trim()}>
            {loading ? "Loading..." : "Generate"}
          </button>
        </form>
        {error && <div className="error">{error}</div>}
        {hasZones && (
          <div className="legend">
            <h3>Delivery Fee Tiers</h3>
            {ZONES.map((zone) => (
              <div key={zone.minutes} className="legend-item">
                <div
                  className="legend-swatch"
                  style={{
                    background: zone.color,
                    border: `2px solid ${zone.stroke}`,
                  }}
                />
                <span className="legend-label">{zone.label}</span>
                <span className="legend-fee">{zone.fee}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

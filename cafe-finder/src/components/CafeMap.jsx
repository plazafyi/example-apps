import { useRef, useEffect } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

export default function CafeMap({ center, cafes, selectedId, onSelect }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const originMarkerRef = useRef(null);

  useEffect(() => {
    if (mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      center: [-73.985, 40.748],
      zoom: 13,
    });
    map.addControl(new maplibregl.NavigationControl(), "bottom-right");
    mapRef.current = map;
    return () => map.remove();
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    if (originMarkerRef.current) {
      originMarkerRef.current.remove();
    }
    const el = document.createElement("div");
    el.style.width = "16px";
    el.style.height = "16px";
    el.style.borderRadius = "50%";
    el.style.background = "#3b82f6";
    el.style.border = "3px solid #fff";
    el.style.boxShadow = "0 1px 4px rgba(0,0,0,0.3)";
    originMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([center.lng, center.lat])
      .addTo(map);
    map.flyTo({ center: [center.lng, center.lat], zoom: 15 });
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    cafes.forEach((cafe) => {
      const el = document.createElement("div");
      el.style.width = "28px";
      el.style.height = "28px";
      el.style.borderRadius = "50%";
      el.style.background = cafe.id === selectedId ? "#dc2626" : "#f97316";
      el.style.border = "2px solid #fff";
      el.style.boxShadow = "0 1px 4px rgba(0,0,0,0.3)";
      el.style.cursor = "pointer";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.fontSize = "14px";
      el.textContent = "\u2615";
      el.addEventListener("click", () => onSelect(cafe.id));
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([cafe.lng, cafe.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [cafes, selectedId, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const cafe = cafes.find((c) => c.id === selectedId);
    if (cafe) {
      map.flyTo({ center: [cafe.lng, cafe.lat], zoom: 16, duration: 800 });
    }
  }, [selectedId, cafes]);

  return <div ref={containerRef} className="map-container" />;
}

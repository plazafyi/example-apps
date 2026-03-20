import { useEffect, useCallback, useState, useRef } from "react";
import { Map, useControl } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import { MapboxOverlay } from "@deck.gl/mapbox";
import type { MapboxOverlayProps } from "@deck.gl/mapbox";
import { ColumnLayer, ScatterplotLayer, GeoJsonLayer } from "@deck.gl/layers";
import type { PickingInfo } from "@deck.gl/core";
import { getAccessColor, getElevation } from "../lib/colors";
import { GRID_STEP } from "../lib/analysis";
import { fetchIsochrone } from "../lib/plaza";
import type {
  GridCell,
  StoreLocation,
  GeoJSONFeatureCollection,
} from "../types";
import "maplibre-gl/dist/maplibre-gl.css";

const MAP_STYLE =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

interface DeckMapProps {
  center: [number, number] | null;
  grid: GridCell[];
  stores: StoreLocation[];
}

function DeckGLOverlay(props: MapboxOverlayProps) {
  const overlay = useControl(() => new MapboxOverlay({ interleaved: false }));
  overlay.setProps(props);
  return null;
}

function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(1)}km`;
}

function classLabel(c: GridCell["classification"]): string {
  switch (c) {
    case "excellent":
      return "Excellent access";
    case "good":
      return "Good access";
    case "moderate":
      return "Moderate access";
    case "desert":
      return "Food desert";
    case "severe":
      return "Severe food desert";
  }
}

export default function DeckMap({ center, grid, stores }: DeckMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [isochrone, setIsochrone] = useState<GeoJSONFeatureCollection | null>(
    null,
  );
  const [isoLoading, setIsoLoading] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    cell: GridCell;
  } | null>(null);
  const [pulsePhase, setPulsePhase] = useState(0);

  // Animate store pulse
  useEffect(() => {
    let frame: number;
    const animate = () => {
      setPulsePhase(Date.now() / 1000);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Fly to city when center changes
  useEffect(() => {
    if (!center || !mapRef.current) return;
    const map = mapRef.current.getMap();
    map.flyTo({
      center: [center[0], center[1]],
      zoom: 12.5,
      pitch: 50,
      bearing: -15,
      duration: 2500,
      essential: true,
    });
    setIsochrone(null);
  }, [center]);

  const handleGridClick = useCallback((info: PickingInfo) => {
    if (!info.object) return;
    const cell = info.object as GridCell;
    setIsoLoading(true);
    void fetchIsochrone(cell.lat, cell.lng)
      .then((iso) => setIsochrone(iso))
      .catch((err) => console.error("Failed to fetch isochrone:", err))
      .finally(() => setIsoLoading(false));
  }, []);

  const handleGridHover = useCallback((info: PickingInfo) => {
    if (info.object) {
      setHoverInfo({
        x: info.x,
        y: info.y,
        cell: info.object as GridCell,
      });
    } else {
      setHoverInfo(null);
    }
  }, []);

  // Compute column radius in meters based on grid step and latitude
  const colRadius = center
    ? (GRID_STEP * 111000 * Math.cos((center[1] * Math.PI) / 180)) / 2
    : 200;

  const pulseOpacity = 0.6 + 0.4 * Math.sin(pulsePhase * 2);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layers: any[] = [
    new ColumnLayer<GridCell>({
      id: "grid-columns",
      data: grid,
      diskResolution: 6,
      radius: colRadius * 0.92,
      extruded: true,
      elevationScale: 1,
      getPosition: (d) => [d.lng, d.lat],
      getFillColor: (d) =>
        [...getAccessColor(d.distanceToStore), 200] as [
          number,
          number,
          number,
          number,
        ],
      getElevation: (d) => getElevation(d.distanceToStore),
      pickable: true,
      onClick: handleGridClick,
      onHover: handleGridHover,
      updateTriggers: {
        getFillColor: [grid.length],
        getElevation: [grid.length],
      },
      transitions: {
        getElevation: { duration: 800, easing: (t: number) => t * (2 - t) },
        getFillColor: { duration: 600 },
      },
    }),

    new ScatterplotLayer<StoreLocation>({
      id: "store-points",
      data: stores,
      getPosition: (d) => [d.lng, d.lat],
      getFillColor: [255, 255, 255, Math.round(pulseOpacity * 255)],
      getLineColor: [96, 165, 250, 255],
      getRadius: 60,
      lineWidthMinPixels: 2,
      stroked: true,
      filled: true,
      radiusMinPixels: 4,
      radiusMaxPixels: 12,
      pickable: true,
      updateTriggers: {
        getFillColor: [Math.round(pulsePhase * 2)],
      },
    }),

    ...(isochrone
      ? [
          new GeoJsonLayer({
            id: "isochrone-layer",
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data: isochrone as any,
            filled: true,
            stroked: true,
            getFillColor: [96, 165, 250, 50],
            getLineColor: [255, 255, 255, 180],
            getLineWidth: 2,
            lineWidthMinPixels: 2,
          }),
        ]
      : []),
  ];

  return (
    <div className="map-container">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: center ? center[0] : -95.7,
          latitude: center ? center[1] : 37.1,
          zoom: center ? 12.5 : 4,
          pitch: center ? 50 : 0,
          bearing: center ? -15 : 0,
        }}
        mapStyle={MAP_STYLE}
        attributionControl={false}
      >
        <DeckGLOverlay layers={layers} />
      </Map>

      {hoverInfo && (
        <div
          className="map-tooltip"
          style={{
            left: hoverInfo.x + 12,
            top: hoverInfo.y - 12,
          }}
        >
          <div
            className="tooltip-classification"
            data-class={hoverInfo.cell.classification}
          >
            {classLabel(hoverInfo.cell.classification)}
          </div>
          <div className="tooltip-distance">
            {formatDistance(hoverInfo.cell.distanceToStore)} to nearest store
          </div>
          {hoverInfo.cell.nearestStore && (
            <div className="tooltip-store">
              {hoverInfo.cell.nearestStore.name}
            </div>
          )}
          <div className="tooltip-hint">Click for 15-min walk isochrone</div>
        </div>
      )}

      {isoLoading && (
        <div className="iso-loading">
          <span className="spinner" />
          <span>Loading walking isochrone...</span>
        </div>
      )}
    </div>
  );
}

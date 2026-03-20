import type { StoreLocation, GridCell, AnalysisStats } from "../types";

const GRID_STEP = 0.004; // ~400m cells
const DESERT_THRESHOLD_M = 1609; // 1 mile (USDA standard)

/**
 * Haversine distance between two lat/lng points in meters.
 */
function haversineM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function classify(distanceM: number): GridCell["classification"] {
  if (distanceM <= 400) return "excellent";
  if (distanceM <= 800) return "good";
  if (distanceM <= 1200) return "moderate";
  if (distanceM <= DESERT_THRESHOLD_M) return "moderate";
  if (distanceM <= 3218) return "desert";
  return "severe";
}

/**
 * Generate a grid of cells over the analysis area and compute distance to nearest store.
 */
export function generateGrid(
  centerLat: number,
  centerLng: number,
  stores: StoreLocation[],
  radiusM: number = 8000,
): GridCell[] {
  // Convert radius to approximate degrees
  const latRange = radiusM / 111000;
  const lngRange = radiusM / (111000 * Math.cos((centerLat * Math.PI) / 180));

  const minLat = centerLat - latRange;
  const maxLat = centerLat + latRange;
  const minLng = centerLng - lngRange;
  const maxLng = centerLng + lngRange;

  const cells: GridCell[] = [];

  for (let lat = minLat; lat <= maxLat; lat += GRID_STEP) {
    for (let lng = minLng; lng <= maxLng; lng += GRID_STEP) {
      // Only include cells within circular radius
      const distFromCenter = haversineM(centerLat, centerLng, lat, lng);
      if (distFromCenter > radiusM) continue;

      let minDist = Infinity;
      let nearest: StoreLocation | null = null;

      for (const store of stores) {
        const d = haversineM(lat, lng, store.lat, store.lng);
        if (d < minDist) {
          minDist = d;
          nearest = store;
        }
      }

      cells.push({
        lng,
        lat,
        distanceToStore: stores.length > 0 ? minDist : 5000,
        classification: stores.length > 0 ? classify(minDist) : "severe",
        nearestStore: nearest,
      });
    }
  }

  return cells;
}

/**
 * Compute summary statistics for the analysis.
 */
export function computeStats(
  stores: StoreLocation[],
  grid: GridCell[],
): AnalysisStats {
  const totalCells = grid.length;
  const desertCells = grid.filter(
    (c) => c.classification === "desert" || c.classification === "severe",
  ).length;
  const excellentCells = grid.filter(
    (c) => c.classification === "excellent",
  ).length;
  const goodCells = grid.filter((c) => c.classification === "good").length;
  const moderateCells = grid.filter(
    (c) => c.classification === "moderate",
  ).length;
  const severeCells = grid.filter((c) => c.classification === "severe").length;

  const avgDistance =
    totalCells > 0
      ? grid.reduce((sum, c) => sum + c.distanceToStore, 0) / totalCells
      : 0;

  return {
    storeCount: stores.length,
    totalCells,
    desertCells,
    desertPercent:
      totalCells > 0 ? Math.round((desertCells / totalCells) * 100) : 0,
    avgDistance: Math.round(avgDistance),
    excellentPercent:
      totalCells > 0 ? Math.round((excellentCells / totalCells) * 100) : 0,
    goodPercent:
      totalCells > 0 ? Math.round((goodCells / totalCells) * 100) : 0,
    moderatePercent:
      totalCells > 0 ? Math.round((moderateCells / totalCells) * 100) : 0,
    severePercent:
      totalCells > 0 ? Math.round((severeCells / totalCells) * 100) : 0,
  };
}

export { GRID_STEP };

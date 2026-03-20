export interface GeoJSONFeature {
  type: "Feature";
  geometry: {
    type: string;
    coordinates: number[] | number[][] | number[][][] | number[][][][];
  };
  properties: Record<string, unknown>;
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export interface StoreLocation {
  lng: number;
  lat: number;
  name: string;
  type: string;
}

export interface GridCell {
  lng: number;
  lat: number;
  distanceToStore: number;
  classification: "excellent" | "good" | "moderate" | "desert" | "severe";
  nearestStore: StoreLocation | null;
}

export interface CityResult {
  name: string;
  lng: number;
  lat: number;
  bbox?: [number, number, number, number];
}

export interface AnalysisResult {
  city: CityResult;
  stores: StoreLocation[];
  grid: GridCell[];
  stats: AnalysisStats;
}

export interface AnalysisStats {
  storeCount: number;
  totalCells: number;
  desertCells: number;
  desertPercent: number;
  avgDistance: number;
  excellentPercent: number;
  goodPercent: number;
  moderatePercent: number;
  severePercent: number;
}

export type LoadingStage =
  | "idle"
  | "geocoding"
  | "finding-stores"
  | "analyzing"
  | "rendering"
  | "complete"
  | "error";

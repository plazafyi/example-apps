export interface GeoJSONFeature {
  type: "Feature";
  geometry: {
    type: string;
    coordinates: number[] | number[][] | number[][][] | number[][][][];
  };
  properties: Record<string, string | number | boolean | null | undefined>;
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export interface GeocodeResult {
  name: string;
  lat: number;
  lng: number;
}

export interface CategoryDefinition {
  name: string;
  weight: number;
  tags: string[];
}

export interface CategoryScore {
  name: string;
  weight: number;
  score: number;
  weightedScore: number;
  counts: {
    near: number;
    medium: number;
    far: number;
    total: number;
  };
}

export interface WalkabilityReport {
  address: string;
  resolvedName: string;
  lat: number;
  lng: number;
  categories: CategoryScore[];
  totalScore: number;
  rating: string;
}

export type DistanceZone = "near" | "medium" | "far";

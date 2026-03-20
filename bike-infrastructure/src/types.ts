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

export interface BikeLaneInfo {
  count: number;
  types: Record<string, number>;
}

export interface BikeParkingInfo {
  count: number;
  totalCapacity: number;
  coveredCount: number;
}

export interface RepairInfo {
  repairStations: number;
  bikeShops: number;
  total: number;
}

export interface BikeSharingInfo {
  count: number;
  operators: Record<string, number>;
}

export interface BarrierInfo {
  busyRoadsWithoutBikeInfra: number;
}

export interface SignalInfo {
  bikeSignals: number;
}

export interface AuditResult {
  name: string;
  lat: number;
  lng: number;
  lanes: BikeLaneInfo;
  parking: BikeParkingInfo;
  repair: RepairInfo;
  sharing: BikeSharingInfo;
  barriers: BarrierInfo;
  signals: SignalInfo;
}

export interface CategoryBreakdown {
  name: string;
  maxPoints: number;
  score: number;
  detail: string;
}

export interface ScoredAudit {
  audit: AuditResult;
  categories: CategoryBreakdown[];
  totalScore: number;
  rating: string;
}

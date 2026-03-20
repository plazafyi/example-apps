import { geocode, overpassQuery } from "./plaza.js";
import type {
  AuditResult,
  BikeLaneInfo,
  BikeParkingInfo,
  RepairInfo,
  BikeSharingInfo,
  BarrierInfo,
  SignalInfo,
  GeoJSONFeature,
} from "./types.js";

const RADIUS = 1000;

function buildAroundQuery(body: string): string {
  return `[out:json];(${body});out body;`;
}

function around(lat: number, lng: number): string {
  return `around:${RADIUS},${lat},${lng}`;
}

async function queryBikeLanes(lat: number, lng: number): Promise<BikeLaneInfo> {
  const a = around(lat, lng);
  const query = buildAroundQuery(
    [
      `way["highway"="cycleway"](${a})`,
      `way["cycleway"~"lane|track|shared_lane"](${a})`,
      `way["bicycle"="designated"](${a})`,
    ].join(";"),
  );

  const result = await overpassQuery(query);
  const features = result.features || [];

  const types: Record<string, number> = {};
  for (const f of features) {
    let laneType = "cycleway";
    if (f.properties.cycleway) {
      laneType = String(f.properties.cycleway);
    } else if (f.properties.highway === "cycleway") {
      laneType = "dedicated cycleway";
    } else if (f.properties.bicycle === "designated") {
      laneType = "designated route";
    }
    types[laneType] = (types[laneType] || 0) + 1;
  }

  return { count: features.length, types };
}

async function queryBikeParking(
  lat: number,
  lng: number,
): Promise<BikeParkingInfo> {
  const a = around(lat, lng);
  const query = buildAroundQuery(
    `node["amenity"="bicycle_parking"](${a});way["amenity"="bicycle_parking"](${a})`,
  );

  const result = await overpassQuery(query);
  const features = result.features || [];

  let totalCapacity = 0;
  let coveredCount = 0;

  for (const f of features) {
    const cap = f.properties.capacity;
    if (cap !== undefined && cap !== null) {
      const parsed = parseInt(String(cap), 10);
      if (!isNaN(parsed)) totalCapacity += parsed;
    }
    if (f.properties.covered === "yes" || f.properties.shelter === "yes") {
      coveredCount++;
    }
  }

  return { count: features.length, totalCapacity, coveredCount };
}

async function queryRepair(lat: number, lng: number): Promise<RepairInfo> {
  const a = around(lat, lng);
  const query = buildAroundQuery(
    `node["amenity"="bicycle_repair_station"](${a});node["shop"="bicycle"](${a});way["shop"="bicycle"](${a})`,
  );

  const result = await overpassQuery(query);
  const features = result.features || [];

  let repairStations = 0;
  let bikeShops = 0;

  for (const f of features) {
    if (f.properties.amenity === "bicycle_repair_station") {
      repairStations++;
    } else if (f.properties.shop === "bicycle") {
      bikeShops++;
    }
  }

  return { repairStations, bikeShops, total: repairStations + bikeShops };
}

async function queryBikeSharing(
  lat: number,
  lng: number,
): Promise<BikeSharingInfo> {
  const a = around(lat, lng);
  const query = buildAroundQuery(
    `node["amenity"="bicycle_rental"](${a});way["amenity"="bicycle_rental"](${a})`,
  );

  const result = await overpassQuery(query);
  const features = result.features || [];

  const operators: Record<string, number> = {};
  for (const f of features) {
    const op = String(
      f.properties.operator || f.properties.network || "Unknown",
    );
    operators[op] = (operators[op] || 0) + 1;
  }

  return { count: features.length, operators };
}

async function queryBarriers(lat: number, lng: number): Promise<BarrierInfo> {
  // Count busy roads, subtract those with bike infra
  const a = around(lat, lng);
  const busyQuery = buildAroundQuery(
    `way["highway"~"primary|secondary|trunk"](${a})`,
  );
  const bikeOnBusyQuery = buildAroundQuery(
    [
      `way["highway"~"primary|secondary|trunk"]["cycleway"~"lane|track|shared_lane"](${a})`,
      `way["highway"~"primary|secondary|trunk"]["bicycle"="designated"](${a})`,
    ].join(";"),
  );

  const [busyResult, bikeOnBusyResult] = await Promise.all([
    overpassQuery(busyQuery).catch(() => ({
      type: "FeatureCollection" as const,
      features: [] as GeoJSONFeature[],
    })),
    overpassQuery(bikeOnBusyQuery).catch(() => ({
      type: "FeatureCollection" as const,
      features: [] as GeoJSONFeature[],
    })),
  ]);

  const busyCount = (busyResult.features || []).length;
  const bikeOnBusyCount = (bikeOnBusyResult.features || []).length;

  return {
    busyRoadsWithoutBikeInfra: Math.max(0, busyCount - bikeOnBusyCount),
  };
}

async function querySignals(lat: number, lng: number): Promise<SignalInfo> {
  const a = around(lat, lng);
  const query = buildAroundQuery(
    `node["highway"="traffic_signals"]["traffic_signals:bicycle"="yes"](${a});node["highway"="traffic_signals"]["bicycle"="designated"](${a})`,
  );

  const result = await overpassQuery(query);
  return { bikeSignals: (result.features || []).length };
}

export async function runAudit(address: string): Promise<AuditResult> {
  const location = await geocode(address);
  const { lat, lng, name } = location;

  console.log(`  Auditing: ${name} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  console.log("  Running 6 infrastructure queries...");

  const [lanes, parking, repair, sharing, barriers, signals] =
    await Promise.all([
      queryBikeLanes(lat, lng),
      queryBikeParking(lat, lng),
      queryRepair(lat, lng),
      queryBikeSharing(lat, lng),
      queryBarriers(lat, lng),
      querySignals(lat, lng),
    ]);

  return {
    name,
    lat,
    lng,
    lanes,
    parking,
    repair,
    sharing,
    barriers,
    signals,
  };
}

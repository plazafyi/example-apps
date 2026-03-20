import type { GeoJSONFeatureCollection, GeocodeResult } from "./types.js";

const PLAZA_BASE = "https://api.plaza.fyi/v1";

function getApiKey(): string {
  const key = process.env.PLAZA_API_KEY;
  if (!key) {
    console.error("Error: PLAZA_API_KEY environment variable is required");
    process.exit(1);
  }
  return key;
}

function getHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${getApiKey()}`,
    "Content-Type": "application/json",
  };
}

export async function geocode(query: string): Promise<GeocodeResult> {
  const url = `${PLAZA_BASE}/geocode?q=${encodeURIComponent(query)}&limit=1`;
  const res = await fetch(url, { headers: getHeaders() });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Geocode failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as GeoJSONFeatureCollection;

  if (!data.features || data.features.length === 0) {
    throw new Error(`Address not found: ${query}`);
  }

  const feature = data.features[0];
  const coords = feature.geometry.coordinates as number[];
  const name =
    (feature.properties.name as string) ||
    (feature.properties.display_name as string) ||
    query;

  return {
    name,
    lng: coords[0],
    lat: coords[1],
  };
}

export async function overpassQuery(
  query: string,
): Promise<GeoJSONFeatureCollection> {
  const res = await fetch(`${PLAZA_BASE}/overpass`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ query }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Overpass query failed (${res.status}): ${text}`);
  }

  return (await res.json()) as GeoJSONFeatureCollection;
}

export async function getIsochrone(
  lat: number,
  lng: number,
  minutes: string,
  profile: string,
): Promise<GeoJSONFeatureCollection> {
  const url = `${PLAZA_BASE}/isochrone?lat=${lat}&lng=${lng}&contours_minutes=${minutes}&profile=${profile}`;
  const res = await fetch(url, { headers: getHeaders() });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Isochrone failed (${res.status}): ${text}`);
  }

  return (await res.json()) as GeoJSONFeatureCollection;
}

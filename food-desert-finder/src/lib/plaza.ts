import type {
  GeoJSONFeatureCollection,
  CityResult,
  StoreLocation,
} from "../types";

const BASE_URL = "https://api.plaza.fyi/v1";

function getApiKey(): string {
  const key = import.meta.env.VITE_PLAZA_API_KEY;
  if (!key) throw new Error("Missing VITE_PLAZA_API_KEY environment variable");
  return key;
}

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer ${getApiKey()}`,
    "Content-Type": "application/json",
  };
}

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: headers() });
  if (!res.ok) {
    const text = await res.text().catch(() => "Unknown error");
    throw new Error(`Plaza API error (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

/**
 * Geocode a city name, returning the top result.
 */
export async function geocodeCity(query: string): Promise<CityResult> {
  const data = await fetchJSON<GeoJSONFeatureCollection>(
    `${BASE_URL}/geocode?q=${encodeURIComponent(query)}&limit=1&layer=admin`,
  );

  if (!data.features || data.features.length === 0) {
    throw new Error(`No results found for "${query}"`);
  }

  const feature = data.features[0];
  const coords = feature.geometry.coordinates as number[];
  const props = feature.properties;
  const name =
    (props.name as string) || (props.display_name as string) || query;

  // Extract bbox if available
  const bbox = props.bbox as [number, number, number, number] | undefined;

  return { name, lng: coords[0], lat: coords[1], bbox };
}

/**
 * Query grocery stores near a location using Overpass QL.
 * Uses full-planet coverage via Plaza's Overpass endpoint.
 */
export async function findGroceryStores(
  lat: number,
  lng: number,
  radiusM: number = 8000,
): Promise<StoreLocation[]> {
  const query = `
[out:json];
(
  node["shop"="supermarket"](around:${radiusM},${lat},${lng});
  node["shop"="grocery"](around:${radiusM},${lat},${lng});
  node["shop"="greengrocer"](around:${radiusM},${lat},${lng});
  way["shop"="supermarket"](around:${radiusM},${lat},${lng});
  way["shop"="grocery"](around:${radiusM},${lat},${lng});
);
out center;
  `.trim();

  const data = await fetchJSON<GeoJSONFeatureCollection>(
    `${BASE_URL}/overpass`,
    {
      method: "POST",
      body: JSON.stringify({ query }),
    },
  );

  if (!data.features) return [];

  return data.features.map((f) => {
    const coords = f.geometry.coordinates as number[];
    const props = f.properties;
    return {
      lng: coords[0],
      lat: coords[1],
      name: (props.name as string) || "Unnamed store",
      type: (props.shop as string) || "supermarket",
    };
  });
}

/**
 * Fetch a 15-minute walking isochrone from a point.
 */
export async function fetchIsochrone(
  lat: number,
  lng: number,
): Promise<GeoJSONFeatureCollection> {
  return fetchJSON<GeoJSONFeatureCollection>(
    `${BASE_URL}/isochrone?lat=${lat}&lng=${lng}&contours_minutes=15&profile=foot`,
  );
}

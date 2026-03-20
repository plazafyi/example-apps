const BASE_URL = "https://api.plaza.fyi/v1";
const API_KEY = import.meta.env.VITE_PLAZA_API_KEY;

function headers() {
  return {
    Authorization: `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  };
}

export async function geocode(address) {
  const params = new URLSearchParams({ q: address, limit: "1" });
  const res = await fetch(`${BASE_URL}/geocode?${params}`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`Geocode failed: ${res.status}`);
  const data = await res.json();
  if (!data.features || data.features.length === 0) {
    throw new Error("Address not found");
  }
  const [lng, lat] = data.features[0].geometry.coordinates;
  const name = data.features[0].properties?.label || address;
  return { lat, lng, name };
}

export async function findCafes(lat, lng) {
  const query = `node["amenity"="cafe"]["outdoor_seating"="yes"](around:800,${lat},${lng}); out body;`;
  const res = await fetch(`${BASE_URL}/overpass`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Overpass failed: ${res.status}`);
  const data = await res.json();
  return (data.features || []).map((f) => ({
    id: f.id || f.properties?.osm_id || Math.random().toString(36).slice(2),
    name: f.properties?.name || "Unnamed Cafe",
    lat: f.geometry.coordinates[1],
    lng: f.geometry.coordinates[0],
    cuisine: f.properties?.cuisine || null,
    phone: f.properties?.phone || null,
  }));
}

export async function getWalkTimes(originLat, originLng, cafes) {
  if (cafes.length === 0) return [];
  const destinations = cafes.map((c) => [c.lat, c.lng]);
  const res = await fetch(`${BASE_URL}/matrix`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      origins: [[originLat, originLng]],
      destinations,
      profile: "foot",
      annotations: ["duration", "distance"],
    }),
  });
  if (!res.ok) throw new Error(`Matrix failed: ${res.status}`);
  const data = await res.json();
  const durations = data.durations[0];
  const distances = data.distances[0];
  return cafes.map((cafe, i) => ({
    ...cafe,
    walkSeconds: durations[i],
    walkMinutes: Math.round(durations[i] / 60),
    distanceMeters: distances[i],
  }));
}

const BASE_URL = "https://api.plaza.fyi/v1";

function headers(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

export async function geocode(address, apiKey) {
  const params = new URLSearchParams({ q: address, limit: "1" });
  const res = await fetch(`${BASE_URL}/geocode?${params}`, {
    headers: headers(apiKey),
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

export async function getIsochrones(lat, lng, apiKey) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    contours_minutes: "10,20,30",
    profile: "car",
  });
  const res = await fetch(`${BASE_URL}/isochrone?${params}`, {
    headers: headers(apiKey),
  });
  if (!res.ok) throw new Error(`Isochrone failed: ${res.status}`);
  return res.json();
}

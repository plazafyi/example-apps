"""Plaza API client for road-trip-planner."""

import os
from typing import Any

import httpx

BASE_URL = "https://api.plaza.fyi/v1"


def _headers() -> dict[str, str]:
    key = os.environ.get("PLAZA_API_KEY", "")
    return {"Authorization": f"Bearer {key}"}


async def geocode(client: httpx.AsyncClient, query: str) -> dict[str, Any]:
    """Geocode a place name. Returns the first feature or raises."""
    resp = await client.get(
        f"{BASE_URL}/geocode",
        params={"q": query, "limit": 1},
        headers=_headers(),
    )
    resp.raise_for_status()
    data = resp.json()
    features = data.get("features", [])
    if not features:
        raise ValueError(f"No geocode results for '{query}'")
    feat = features[0]
    coords = feat["geometry"]["coordinates"]  # [lng, lat]
    name = feat.get("properties", {}).get("display_name", query)
    return {"name": name, "lat": coords[1], "lng": coords[0]}


async def optimize_waypoints(
    client: httpx.AsyncClient,
    waypoints: list[list[float]],
    profile: str = "car",
    roundtrip: bool = False,
) -> list[int]:
    """Optimize visit order. Returns list of waypoint indices in optimal order."""
    resp = await client.post(
        f"{BASE_URL}/optimize",
        json={"waypoints": waypoints, "profile": profile, "roundtrip": roundtrip},
        headers=_headers(),
    )
    resp.raise_for_status()
    data = resp.json()
    features = data.get("features", [])
    order = sorted(features, key=lambda f: f["properties"]["waypoint_index"])
    return [f["properties"]["waypoint_index"] for f in order]


async def route(
    client: httpx.AsyncClient,
    origin: dict[str, float],
    destination: dict[str, float],
    profile: str = "car",
) -> dict[str, Any]:
    """Route between two points. Returns geometry + distance/duration."""
    resp = await client.post(
        f"{BASE_URL}/route",
        json={
            "origin": {"lat": origin["lat"], "lng": origin["lng"]},
            "destination": {"lat": destination["lat"], "lng": destination["lng"]},
            "profile": profile,
        },
        headers=_headers(),
    )
    resp.raise_for_status()
    data = resp.json()
    props = data.get("properties", {})
    return {
        "geometry": data.get("geometry"),
        "distance_m": props.get("distance_m", 0),
        "duration_s": props.get("duration_s", 0),
    }


async def find_pois_along_route(
    client: httpx.AsyncClient,
    bbox: dict[str, float],
) -> list[dict[str, Any]]:
    """Find points of interest within a bounding box using Overpass QL."""
    s, w, n, e = bbox["south"], bbox["west"], bbox["north"], bbox["east"]
    query = f"""
[bbox:{s},{w},{n},{e}];
(
  node["tourism"="viewpoint"]({s},{w},{n},{e});
  node["boundary"="national_park"]({s},{w},{n},{e});
  node["tourism"="museum"]({s},{w},{n},{e});
  node["historic"]({s},{w},{n},{e});
  node["waterway"="waterfall"]({s},{w},{n},{e});
  node["natural"="peak"]["name"]({s},{w},{n},{e});
);
out body;
""".strip()
    resp = await client.post(
        f"{BASE_URL}/overpass",
        json={"query": query},
        headers=_headers(),
    )
    resp.raise_for_status()
    data = resp.json()
    pois: list[dict[str, Any]] = []
    seen_names: set[str] = set()
    for feat in data.get("features", []):
        props = feat.get("properties", {})
        tags = props.get("tags", props)
        name = tags.get("name", "")
        if not name or name in seen_names:
            continue
        seen_names.add(name)
        coords = feat["geometry"]["coordinates"]
        poi_type = (
            tags.get("tourism")
            or tags.get("historic")
            or tags.get("boundary")
            or tags.get("waterway")
            or tags.get("natural")
            or "poi"
        )
        pois.append(
            {
                "name": name,
                "type": poi_type,
                "lat": coords[1],
                "lng": coords[0],
            }
        )
    return pois


def route_bbox(geometry: dict[str, Any], buffer_km: float = 10.0) -> dict[str, float]:
    """Compute bounding box from a route geometry with a buffer in km."""
    coords = geometry.get("coordinates", [])
    if not coords:
        return {"south": 0, "west": 0, "north": 0, "east": 0}
    lngs = [c[0] for c in coords]
    lats = [c[1] for c in coords]
    # ~0.009 degrees per km at mid-latitudes
    buf = buffer_km * 0.009
    return {
        "south": round(min(lats) - buf, 6),
        "west": round(min(lngs) - buf, 6),
        "north": round(max(lats) + buf, 6),
        "east": round(max(lngs) + buf, 6),
    }

"""Plaza API client for real-estate-commute."""

import os
from typing import Any

import httpx

BASE_URL = "https://api.plaza.fyi/v1"


def _headers() -> dict[str, str]:
    key = os.environ.get("PLAZA_API_KEY", "")
    return {"Authorization": f"Bearer {key}"}


async def geocode(client: httpx.AsyncClient, query: str) -> dict[str, Any]:
    """Geocode an address. Returns {name, lat, lng}."""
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


async def distance_matrix(
    client: httpx.AsyncClient,
    origins: list[list[float]],
    destinations: list[list[float]],
    profile: str = "car",
) -> dict[str, Any]:
    """Compute distance matrix. Returns {durations: [[s]], distances: [[m]]}."""
    resp = await client.post(
        f"{BASE_URL}/matrix",
        json={
            "origins": origins,
            "destinations": destinations,
            "profile": profile,
            "annotations": ["duration", "distance"],
        },
        headers=_headers(),
    )
    resp.raise_for_status()
    return resp.json()


async def isochrone(
    client: httpx.AsyncClient,
    lat: float,
    lng: float,
    contours_minutes: int = 30,
    profile: str = "car",
) -> dict[str, Any]:
    """Get isochrone polygon. Returns GeoJSON FeatureCollection."""
    resp = await client.get(
        f"{BASE_URL}/isochrone",
        params={
            "lat": lat,
            "lng": lng,
            "contours_minutes": contours_minutes,
            "profile": profile,
        },
        headers=_headers(),
    )
    resp.raise_for_status()
    return resp.json()

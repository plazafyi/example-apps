"""Plaza API client for geocoding, Overpass QL, and isochrone queries."""

import os
import sys
import httpx

BASE_URL = "https://api.plaza.fyi/v1"
_api_key: str | None = None


def _get_api_key() -> str:
    global _api_key
    if _api_key is None:
        _api_key = os.environ.get("PLAZA_API_KEY")
        if not _api_key:
            print("Error: PLAZA_API_KEY environment variable is not set.")
            print("Get a free key at https://plaza.fyi and export it:")
            print('  export PLAZA_API_KEY="your_key_here"')
            sys.exit(1)
    return _api_key


def _headers() -> dict[str, str]:
    return {
        "Authorization": f"Bearer {_get_api_key()}",
        "Content-Type": "application/json",
    }


def _check_response(resp: httpx.Response, label: str) -> None:
    if resp.status_code != 200:
        print(f"Error: {label} failed (HTTP {resp.status_code})")
        try:
            body = resp.json()
            if "error" in body:
                print(f"  {body['error']}")
        except Exception:
            print(f"  {resp.text[:200]}")
        sys.exit(1)


def geocode(query: str) -> dict:
    """Geocode a location. Returns the first GeoJSON Feature."""
    resp = httpx.get(
        f"{BASE_URL}/geocode",
        params={"q": query, "limit": 1},
        headers=_headers(),
        timeout=15.0,
    )
    _check_response(resp, f"Geocode '{query}'")
    fc = resp.json()
    features = fc.get("features", [])
    if not features:
        print(f"Error: No results found for '{query}'.")
        sys.exit(1)
    return features[0]


def overpass(query: str) -> dict:
    """Execute an Overpass QL query. Returns a GeoJSON FeatureCollection."""
    resp = httpx.post(
        f"{BASE_URL}/overpass",
        json={"query": query},
        headers=_headers(),
        timeout=30.0,
    )
    _check_response(resp, "Overpass query")
    return resp.json()


def isochrone(
    lat: float, lng: float, contours_minutes: int = 5, profile: str = "car"
) -> dict:
    """Get a driving isochrone. Returns a GeoJSON FeatureCollection."""
    resp = httpx.get(
        f"{BASE_URL}/isochrone",
        params={
            "lat": lat,
            "lng": lng,
            "contours_minutes": contours_minutes,
            "profile": profile,
        },
        headers=_headers(),
        timeout=30.0,
    )
    _check_response(resp, f"Isochrone ({lat:.4f}, {lng:.4f})")
    return resp.json()

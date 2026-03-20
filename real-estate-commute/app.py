"""Real Estate Commute Comparator — FastAPI app powered by Plaza API."""

from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import plaza_client


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient(timeout=30.0)
    yield
    await app.state.http.aclose()


class CompareRequest(BaseModel):
    work_address: str
    neighborhoods: list[str]


class NeighborhoodResult(BaseModel):
    name: str
    lat: float
    lng: float
    drive_duration_s: float
    drive_distance_m: float
    cycle_duration_s: float
    cycle_distance_m: float
    within_isochrone: bool


class CompareResponse(BaseModel):
    workplace: dict[str, Any]
    neighborhoods: list[NeighborhoodResult]
    isochrone: dict[str, Any]


app = FastAPI(lifespan=lifespan)


def _point_in_polygon(lat: float, lng: float, geojson: dict[str, Any]) -> bool:
    """Simple ray-casting check if a point is inside an isochrone polygon."""
    features = geojson.get("features", [])
    for feat in features:
        geom = feat.get("geometry", {})
        gtype = geom.get("type", "")
        rings: list[list[list[float]]] = []
        if gtype == "Polygon":
            rings = geom.get("coordinates", [])
        elif gtype == "MultiPolygon":
            for poly in geom.get("coordinates", []):
                rings.extend(poly)
        for ring in rings:
            if _ray_cast(lng, lat, ring):
                return True
    return False


def _ray_cast(x: float, y: float, ring: list[list[float]]) -> bool:
    """Ray casting algorithm for point-in-polygon."""
    n = len(ring)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside


@app.post("/api/compare")
async def compare_commutes(req: CompareRequest) -> CompareResponse:
    if not req.work_address.strip():
        raise HTTPException(400, "Work address is required")
    if len(req.neighborhoods) < 1:
        raise HTTPException(400, "At least one neighborhood is required")
    if len(req.neighborhoods) > 20:
        raise HTTPException(400, "Maximum 20 neighborhoods")

    client = app.state.http

    # 1. Geocode workplace
    try:
        workplace = await plaza_client.geocode(client, req.work_address)
    except Exception as exc:
        raise HTTPException(400, f"Could not geocode work address: {exc}")

    # 2. Geocode neighborhoods
    hoods: list[dict[str, Any]] = []
    for name in req.neighborhoods:
        name = name.strip()
        if not name:
            continue
        try:
            geo = await plaza_client.geocode(client, name)
            geo["input_name"] = name
            hoods.append(geo)
        except Exception as exc:
            raise HTTPException(400, f"Could not geocode '{name}': {exc}")

    if not hoods:
        raise HTTPException(400, "No valid neighborhoods provided")

    # 3. Distance matrix: neighborhoods -> work (driving)
    origins = [[h["lat"], h["lng"]] for h in hoods]
    destinations = [[workplace["lat"], workplace["lng"]]]

    try:
        drive_matrix = await plaza_client.distance_matrix(
            client, origins, destinations, profile="car"
        )
    except Exception as exc:
        raise HTTPException(502, f"Driving matrix failed: {exc}")

    # 4. Distance matrix: neighborhoods -> work (cycling)
    try:
        cycle_matrix = await plaza_client.distance_matrix(
            client, origins, destinations, profile="bicycle"
        )
    except Exception:
        # Cycling might not be available — use zeros
        cycle_matrix = {
            "durations": [[0.0] for _ in hoods],
            "distances": [[0.0] for _ in hoods],
        }

    # 5. Isochrone from workplace
    try:
        iso = await plaza_client.isochrone(
            client,
            workplace["lat"],
            workplace["lng"],
            contours_minutes=30,
            profile="car",
        )
    except Exception as exc:
        raise HTTPException(502, f"Isochrone failed: {exc}")

    # 6. Build results
    results: list[NeighborhoodResult] = []
    for i, hood in enumerate(hoods):
        drive_dur = drive_matrix.get("durations", [[0.0]])[i][0]
        drive_dist = drive_matrix.get("distances", [[0.0]])[i][0]
        cycle_dur = cycle_matrix.get("durations", [[0.0]])[i][0]
        cycle_dist = cycle_matrix.get("distances", [[0.0]])[i][0]
        within = _point_in_polygon(hood["lat"], hood["lng"], iso)

        results.append(
            NeighborhoodResult(
                name=hood["input_name"],
                lat=hood["lat"],
                lng=hood["lng"],
                drive_duration_s=drive_dur or 0.0,
                drive_distance_m=drive_dist or 0.0,
                cycle_duration_s=cycle_dur or 0.0,
                cycle_distance_m=cycle_dist or 0.0,
                within_isochrone=within,
            )
        )

    # Sort by drive duration
    results.sort(key=lambda n: n.drive_duration_s)

    return CompareResponse(
        workplace={
            "name": req.work_address,
            "lat": workplace["lat"],
            "lng": workplace["lng"],
        },
        neighborhoods=results,
        isochrone=iso,
    )


# Mount static files last
app.mount("/", StaticFiles(directory="static", html=True), name="static")

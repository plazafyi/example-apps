"""Road Trip Planner — FastAPI app powered by Plaza API."""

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


api = FastAPI(lifespan=lifespan)


class PlanRequest(BaseModel):
    cities: list[str]


class LegResult(BaseModel):
    origin: str
    destination: str
    distance_km: float
    duration_hr: float
    route_geometry: dict[str, Any]
    pois: list[dict[str, Any]]


class PlanResponse(BaseModel):
    ordered_cities: list[str]
    legs: list[LegResult]
    total_distance_km: float
    total_duration_hr: float


@api.post("/api/plan")
async def plan_trip(req: PlanRequest) -> PlanResponse:
    if len(req.cities) < 2:
        raise HTTPException(400, "Need at least 2 cities")
    if len(req.cities) > 20:
        raise HTTPException(400, "Maximum 20 cities")

    client = api.state.http

    # 1. Geocode all cities
    geocoded: list[dict[str, Any]] = []
    for city in req.cities:
        try:
            geo = await plaza_client.geocode(client, city)
            geo["input_name"] = city
            geocoded.append(geo)
        except Exception as exc:
            raise HTTPException(400, f"Could not geocode '{city}': {exc}")

    # 2. Optimize visit order
    waypoints = [[g["lat"], g["lng"]] for g in geocoded]
    try:
        order = await plaza_client.optimize_waypoints(client, waypoints)
    except Exception:
        # Fallback: keep original order
        order = list(range(len(geocoded)))

    ordered = [geocoded[i] for i in order]

    # 3. Route each leg and find POIs
    legs: list[LegResult] = []
    total_dist = 0.0
    total_dur = 0.0

    for i in range(len(ordered) - 1):
        origin = ordered[i]
        dest = ordered[i + 1]

        # Route
        try:
            rt = await plaza_client.route(client, origin, dest)
        except Exception as exc:
            raise HTTPException(502, f"Routing failed: {exc}")

        dist_km = rt["distance_m"] / 1000
        dur_hr = rt["duration_s"] / 3600
        total_dist += dist_km
        total_dur += dur_hr

        # POIs along this leg
        pois: list[dict[str, Any]] = []
        if rt["geometry"]:
            bbox = plaza_client.route_bbox(rt["geometry"], buffer_km=10.0)
            try:
                pois = await plaza_client.find_pois_along_route(client, bbox)
            except Exception:
                pois = []  # Non-critical, continue without POIs

        legs.append(
            LegResult(
                origin=origin["input_name"],
                destination=dest["input_name"],
                distance_km=round(dist_km, 1),
                duration_hr=round(dur_hr, 2),
                route_geometry=rt["geometry"] or {},
                pois=pois,
            )
        )

    return PlanResponse(
        ordered_cities=[g["input_name"] for g in ordered],
        legs=legs,
        total_distance_km=round(total_dist, 1),
        total_duration_hr=round(total_dur, 2),
    )


# Serve static files (must be last — catches all unmatched routes)
app = FastAPI(lifespan=lifespan)

# Mount the API routes
app.post("/api/plan")(plan_trip)

# Mount static files
app.mount("/", StaticFiles(directory="static", html=True), name="static")

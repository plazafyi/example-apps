# Road Trip Planner

A web app that optimizes multi-city road trips using the [Plaza API](https://plaza.fyi). Enter a list of cities and get an optimized route with driving directions, distances, durations, and points of interest along the way — all displayed on an interactive Leaflet map.

## Prerequisites

- Python 3.11+
- A Plaza API key (get one at [plaza.fyi](https://plaza.fyi))

## Install & Run

```bash
export PLAZA_API_KEY="your-api-key"
pip install fastapi uvicorn httpx
uvicorn app:app --reload
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

## How It Works

1. Enter cities (one per line) and click "Plan Trip"
2. The server geocodes each city, optimizes visit order, routes each leg, and finds POIs along the route
3. Results show on an interactive map with color-coded legs and a summary panel

## Plaza API Endpoints Used

- `GET /v1/geocode` — convert city names to coordinates
- `POST /v1/optimize` — find optimal visit order
- `POST /v1/route` — driving directions between each pair
- `POST /v1/overpass` — find viewpoints, museums, historic sites, and natural features along the route

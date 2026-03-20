# Food Desert Finder

**3D visualization of grocery access in any city on Earth, powered by full-planet OpenStreetMap data.**

![Food Desert Finder Screenshot](screenshot.png)

Red columns rise from the map where groceries are hardest to reach. The taller the column, the further residents must travel. Click any column to see a 15-minute walking isochrone. Search any city in the world -- from Detroit to Lagos to Tokyo -- and see real food access patterns in seconds.

## Prerequisites

- Node.js 18+
- A [Plaza](https://plaza.fyi) API key

## Setup

```bash
git clone <repo-url>
cd food-desert-finder
cp .env.example .env
# Edit .env and add your Plaza API key
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and search for a city.

## How it works

1. **Geocode** the city using Plaza's geocoding API
2. **Find every grocery store** within 8km using Plaza's Overpass QL endpoint -- querying the full OpenStreetMap planet dataset in real time
3. **Generate a grid** of ~400m cells across the search area
4. **Calculate distance** from each cell to the nearest store using haversine
5. **Render 3D columns** with deck.gl: green (close) through red (far) with height proportional to distance
6. **Click any cell** to fetch a 15-minute walking isochrone from Plaza's routing engine

## Features

- Full-planet coverage: search any city in the world, not just pre-indexed metros
- 3D extruded columns showing food access at a glance
- USDA food desert threshold (1 mile / 1609m) built into the classification
- Interactive tooltips with distance and store name
- Walking isochrone overlay on click
- Stats panel with store count, desert percentage, and access distribution
- Dark theme with glassmorphism UI
- Smooth camera transitions between cities

## Plaza APIs used

| API | Purpose |
|-----|---------|
| `GET /v1/geocode` | City name to coordinates |
| `POST /v1/overpass` | Find grocery stores via Overpass QL (full planet) |
| `GET /v1/isochrone` | 15-minute walking isochrone |

This demo only works because Plaza serves the complete OpenStreetMap planet dataset through a standard Overpass QL interface. No pre-processing, no regional extracts, no tile generation -- just query any location on Earth and get results in real time.

## Tech stack

- [Vite](https://vite.dev) + React + TypeScript
- [deck.gl](https://deck.gl) for 3D data visualization
- [MapLibre GL JS](https://maplibre.org) for the base map
- [Plaza](https://plaza.fyi) for geospatial data APIs

## License

MIT

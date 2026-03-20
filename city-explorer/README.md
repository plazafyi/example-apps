# City Explorer

An Express-powered dashboard that queries the [Plaza API](https://plaza.fyi) for city statistics -- amenity counts, landmarks, and shop breakdowns -- and renders them in a browser-based dashboard.

## What it does

Enter any city name and get a visual breakdown of:
- **Amenities** -- restaurants, cafes, schools, hospitals, parks, and more (14 categories)
- **Landmarks** -- museums, monuments, and tourist attractions
- **Shops** -- total count with a breakdown by type

All data comes from OpenStreetMap via the Plaza geospatial API.

## Prerequisites

- Node.js 18+
- A Plaza API key (get one at [plaza.fyi](https://plaza.fyi))

## Setup

```bash
# Clone and install
cd city-explorer
npm install

# Set your API key
export PLAZA_API_KEY=your_key_here

# Start the server
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. Type a city name into the search bar (e.g. "Portland", "Tokyo", "Berlin")
2. Click **Explore**
3. Browse the results: stat cards, amenity bars, landmark list, and shop grid

## How it works

The Express server acts as a proxy to the Plaza API:

1. **Geocodes** the city name to get coordinates
2. Runs **Overpass QL queries** against Plaza to count amenities within 5km
3. Fetches **landmarks** (tourism tags) and **shops** in the same radius
4. Returns structured JSON to the frontend, which renders everything client-side

## Tutorial

See the [Plaza documentation](https://docs.plaza.fyi) for more on the Overpass QL query language and available API endpoints.

# Walkability Score

A TypeScript CLI that calculates a walkability score (0-100) for any address using the [Plaza API](https://plaza.fyi). It geocodes your address, queries nearby amenities via Overpass QL, applies distance decay scoring, and prints a detailed report.

## What it does

For a given address, the tool:

1. Geocodes the address to coordinates
2. Queries 6 amenity categories within a 1200m radius (grocery, transit, dining, parks, schools, errands)
3. Buckets each amenity by walking distance (5min/10min/15min zones)
4. Applies distance decay (closer = higher weight) and diminishing returns
5. Outputs a weighted composite score with per-category breakdown

## Score ratings

| Score | Rating |
|-------|--------|
| 90-100 | Walker's Paradise |
| 70-89 | Very Walkable |
| 50-69 | Somewhat Walkable |
| 25-49 | Car-Dependent |
| 0-24 | Almost All Errands Require a Car |

## Prerequisites

- Node.js 18+
- A Plaza API key (get one at [plaza.fyi](https://plaza.fyi))

## Setup

```bash
cd walkability-score
npm install
export PLAZA_API_KEY=your_key_here
```

## Usage

```bash
npx tsx src/index.ts "350 5th Ave, New York, NY"
npx tsx src/index.ts "Pioneer Courthouse Square, Portland, OR"
npx tsx src/index.ts "Shibuya, Tokyo"
```

## How it works

The scoring algorithm uses 6 weighted categories:

- **Grocery** (20%) -- supermarkets, convenience stores, greengrocers
- **Transit** (20%) -- bus stops, train stations, tram stops
- **Dining** (15%) -- restaurants, cafes, fast food, bars
- **Parks** (15%) -- parks, playgrounds, gardens
- **Schools** (15%) -- schools, kindergartens, libraries, colleges
- **Errands** (15%) -- banks, pharmacies, post offices, laundry, doctors

Amenities within 400m (5-min walk) count 3x, 800m (10-min) count 2x, and 1200m (15-min) count 1x. Each category uses diminishing returns so the 50th restaurant matters less than the 1st.

## Tutorial

See the [Plaza documentation](https://docs.plaza.fyi) for more on the Overpass QL query language and available API endpoints.

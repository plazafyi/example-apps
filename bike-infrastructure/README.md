# Bike Infrastructure

A TypeScript CLI that audits the bike-friendliness of any neighborhood using the [Plaza API](https://plaza.fyi). It counts bike lanes, parking, repair stations, bike-share docks, and bike signals, then calculates a composite score from 0-100. Optionally compare two neighborhoods side by side.

## What it does

For a given neighborhood, the tool:

1. Geocodes the address to coordinates
2. Runs 6 Overpass QL queries within a 1km radius to assess bike infrastructure
3. Scores each category and computes a weighted total
4. Prints a detailed report with per-category breakdown
5. If two addresses are given, prints a side-by-side comparison

## Scoring breakdown

| Category | Max Points | What it measures |
|----------|-----------|-----------------|
| Bike Lanes | 35 | Cycleways, shared lanes, designated routes |
| Bike Parking | 20 | Parking locations, capacity, covered spots |
| Repair & Shops | 15 | Repair stations and bicycle shops |
| Bike Sharing | 15 | Rental docks grouped by operator |
| Bike Signals | 10 | Bike-specific traffic signals |
| Busy Road Penalty | -5 | Major roads without any bike infrastructure |

## Prerequisites

- Node.js 18+
- A Plaza API key (get one at [plaza.fyi](https://plaza.fyi))

## Setup

```bash
cd bike-infrastructure
npm install
export PLAZA_API_KEY=your_key_here
```

## Usage

Audit a single neighborhood:

```bash
npx tsx src/index.ts "Williamsburg, Brooklyn"
```

Compare two neighborhoods:

```bash
npx tsx src/index.ts "Williamsburg, Brooklyn" "Midtown Manhattan"
```

More examples:

```bash
npx tsx src/index.ts "Amsterdam Centrum"
npx tsx src/index.ts "Capitol Hill, Seattle" "Ballard, Seattle"
```

## How it works

The tool runs 6 Overpass QL queries per neighborhood:

1. **Bike lanes** -- `highway=cycleway`, `cycleway~lane|track|shared_lane`, `bicycle=designated`
2. **Bike parking** -- `amenity=bicycle_parking` with capacity and covered status
3. **Repair** -- `amenity=bicycle_repair_station` and `shop=bicycle`
4. **Bike sharing** -- `amenity=bicycle_rental` grouped by operator/network
5. **Barriers** -- Busy roads (primary/secondary/trunk) without bike infrastructure
6. **Signals** -- Bike-specific traffic signals

## Tutorial

See the [Plaza documentation](https://docs.plaza.fyi) for more on the Overpass QL query language and available API endpoints.

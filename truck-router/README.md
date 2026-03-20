# Truck Route Planner

Plan a truck route between two cities, then scan the corridor for low bridges, weight restrictions, and truck stops using the [Plaza API](https://plaza.fyi).

## Prerequisites

- Python 3.11+
- A Plaza API key (free at [plaza.fyi](https://plaza.fyi))

## Install

```bash
pip install httpx
```

## Run

```bash
export PLAZA_API_KEY="your_key_here"
python main.py "Chicago, IL" "Detroit, MI" 4.1
```

The third argument is your truck height in meters (default: 4.0m).

## What it does

1. Geocodes both cities via the Plaza geocoding API
2. Calculates a driving route between them
3. Builds a bounding box around the route corridor (5km buffer)
4. Queries OpenStreetMap data through Plaza's Overpass QL endpoint for:
   - **Low bridges** — any `maxheight` tag below your truck height
   - **Weight restrictions** — roads with `maxweight` tags
   - **Truck stops** — fuel stations tagged `hgv=yes`
5. Prints a formatted report with hazard warnings

## Example output

```
============================================================
  TRUCK ROUTE PLANNER
============================================================
  From: Chicago, IL
  To:   Detroit, MI
  Truck height: 4.1m

Geocoding 'Chicago, IL'...
  -> Chicago (41.8781, -87.6298)

Calculating route...
  Distance: 453.2 km (281.6 mi)
  Duration: 4h 22m

============================================================
  LOW BRIDGES
============================================================
  Found 2 bridge(s) below 4.1m:

  !! 1. Railroad Overpass
       Height: 3.8m (12'6")
       BLOCKED — truck is 0.30m too tall
```

## Tutorial

See the full walkthrough: [Building a Truck Route Scanner](https://plaza.fyi/tutorials/truck-router)

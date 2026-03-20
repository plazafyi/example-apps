# Emergency Coverage Analyzer

Find all fire stations in a city, generate driving isochrones from each, calculate coverage, and output an interactive HTML map using the [Plaza API](https://plaza.fyi).

## Prerequisites

- Python 3.11+
- A Plaza API key (free at [plaza.fyi](https://plaza.fyi))

## Install

```bash
pip install httpx folium
```

## Run

```bash
export PLAZA_API_KEY="your_key_here"
python main.py "Portland, Oregon"
```

With a custom response time (default is 5 minutes per NFPA 1710):

```bash
python main.py "Austin, TX" 8
```

This generates a `portland_oregon_fire_coverage.html` file you can open in any browser.

## What it does

1. Geocodes the city to find its center coordinates
2. Queries OpenStreetMap via Plaza's Overpass QL endpoint for all fire stations within 12km
3. Generates a 5-minute driving isochrone from each station using Plaza's isochrone API
4. Samples a grid of points across the city to calculate what percentage falls within at least one isochrone
5. Builds an interactive Folium map with:
   - Green semi-transparent isochrone polygons showing coverage areas
   - Red markers for each fire station (click for name/operator)
   - Red grid cells highlighting coverage gaps
   - Layer toggle controls for each overlay
6. Rates the city's coverage: Excellent (90%+), Good (75%+), Moderate (60%+), Poor (40%+), or Critical

## NFPA 1710

The National Fire Protection Association standard 1710 recommends a 5-minute travel time for the first arriving engine company. This tool uses that as the default isochrone contour.

## Tutorial

See the full walkthrough: [Building an Emergency Coverage Analyzer](https://plaza.fyi/tutorials/emergency-coverage)

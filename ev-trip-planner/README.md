# EV Trip Planner

Plan EV charging stops along a driving route. Given an origin, destination, and your vehicle's range, this tool finds charging stations along the route and plans where to stop.

## Prerequisites

- Go 1.21+
- A Plaza API key (sign up at [plaza.fyi](https://plaza.fyi))

## Setup

```bash
export PLAZA_API_KEY="your-api-key"
```

## Usage

```bash
go run . <origin> <destination> [range_km]
```

The range defaults to 250 km if not specified.

### Examples

```bash
go run . "San Francisco" "Los Angeles" 300
go run . "New York" "Boston" 400
go run . "Portland" "Seattle" 250
```

## Build

```bash
go build -o ev-trip-planner .
./ev-trip-planner "San Francisco" "Los Angeles" 300
```

## How It Works

1. **Geocode** origin and destination using the Plaza Geocode API
2. **Route** between the two points using the Plaza Route API
3. **Sample** points every 30 km along the route geometry
4. **Search** for EV charging stations near each sample point using Overpass QL
5. **Deduplicate** chargers found from overlapping search radii
6. **Plan** stops using a greedy algorithm: charge when range drops below 40%, never arrive below 15%
7. **Display** the trip plan with charger details (operator, connectors, power output)

## Tutorial

See the full tutorial at [plaza.fyi/docs/tutorials/ev-trip-planner](https://plaza.fyi/docs/tutorials/ev-trip-planner).

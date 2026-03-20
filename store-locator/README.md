# Store Locator

Find all locations of a brand near you, sorted by drive time. Uses the Plaza API to geocode your location, search OpenStreetMap for matching stores, and calculate driving distances.

## Prerequisites

- Go 1.21+
- A Plaza API key (sign up at [plaza.fyi](https://plaza.fyi))

## Setup

```bash
export PLAZA_API_KEY="your-api-key"
```

## Usage

```bash
go run . <brand> <location>
```

### Examples

```bash
go run . "Whole Foods" "Brooklyn, NY"
go run . "Starbucks" "San Francisco, CA"
go run . "Target" "Chicago, IL"
```

## Build

```bash
go build -o store-locator .
./store-locator "Whole Foods" "Brooklyn, NY"
```

## How It Works

1. **Geocode** your location to coordinates using the Plaza Geocode API
2. **Search** OpenStreetMap via Overpass QL for stores matching the brand within 25km
3. **Calculate** drive times from your location to each store using the Plaza Distance Matrix API
4. **Sort** and display results by drive time in a formatted table

## Tutorial

See the full tutorial at [plaza.fyi/docs/tutorials/store-locator](https://plaza.fyi/docs/tutorials/store-locator).

# Real Estate Commute Comparator

A web app that compares commute times from multiple neighborhoods to your workplace using the [Plaza API](https://plaza.fyi). Get driving and cycling times, distance matrix results, and a 30-minute driving isochrone to see which neighborhoods keep you closest to work.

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

1. Enter your work address and one or more neighborhoods
2. The server geocodes all locations, computes driving and cycling distance matrices, and generates a 30-minute driving isochrone from your workplace
3. Results are displayed in a sortable comparison table with color-coded commute times

## Plaza API Endpoints Used

- `GET /v1/geocode` — convert addresses to coordinates
- `POST /v1/matrix` — driving and cycling distance matrices
- `GET /v1/isochrone` — 30-minute driving isochrone from workplace

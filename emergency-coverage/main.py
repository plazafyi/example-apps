"""Emergency Coverage Analyzer — fire station isochrone coverage mapping."""

import sys

import plaza
from coverage import (
    city_bounds,
    extract_polygons,
    calculate_coverage,
    coverage_rating,
)
from map_builder import build_map


def extract_station_coords(feature: dict) -> tuple[float, float] | None:
    """Get lat/lng from a GeoJSON feature."""
    geom = feature.get("geometry", {})
    geom_type = geom.get("type", "")
    coords = geom.get("coordinates", [])

    if geom_type == "Point" and coords:
        return (coords[1], coords[0])
    elif geom_type == "Polygon" and coords and coords[0]:
        # Centroid approximation: average of ring coordinates
        ring = coords[0]
        avg_lng = sum(c[0] for c in ring) / len(ring)
        avg_lat = sum(c[1] for c in ring) / len(ring)
        return (avg_lat, avg_lng)
    elif geom_type == "LineString" and coords:
        mid = len(coords) // 2
        return (coords[mid][1], coords[mid][0])
    return None


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python main.py <city> [minutes]")
        print('Example: python main.py "Portland, Oregon"')
        print('         python main.py "Austin, TX" 8')
        sys.exit(1)

    city_name = sys.argv[1]
    contour_minutes = int(sys.argv[2]) if len(sys.argv) > 2 else 5

    print(f"{'=' * 60}")
    print("  EMERGENCY COVERAGE ANALYZER")
    print(f"{'=' * 60}")
    print(f"  City: {city_name}")
    print(f"  Response time standard: {contour_minutes} min (NFPA 1710)")
    print()

    # 1. Geocode the city
    print(f"Geocoding '{city_name}'...")
    city_feature = plaza.geocode(city_name)
    city_coords = city_feature["geometry"]["coordinates"]
    center_lat, center_lng = city_coords[1], city_coords[0]
    print(f"  Center: {center_lat:.4f}, {center_lng:.4f}")

    # 2. Find fire stations
    print("\nSearching for fire stations...")
    query = (
        f'node["amenity"="fire_station"](around:12000,{center_lat},{center_lng}); '
        f'way["amenity"="fire_station"](around:12000,{center_lat},{center_lng}); '
        f'relation["amenity"="fire_station"](around:12000,{center_lat},{center_lng});'
    )
    fc = plaza.overpass(query)
    raw_stations = fc.get("features", [])

    stations = []
    for f in raw_stations:
        coords = extract_station_coords(f)
        if coords is None:
            continue
        tags = f.get("properties", {})
        stations.append(
            {
                "name": tags.get("name", "Fire Station"),
                "operator": tags.get("operator", ""),
                "lat": coords[0],
                "lng": coords[1],
            }
        )

    print(f"  Found {len(stations)} fire station(s)")

    if not stations:
        print("\nNo fire stations found. Try a larger city or check the city name.")
        sys.exit(1)

    for i, s in enumerate(stations, 1):
        label = s["name"]
        if s["operator"]:
            label += f" ({s['operator']})"
        print(f"  {i:>3}. {label}")

    # 3. Generate isochrones
    print(f"\nGenerating {contour_minutes}-minute isochrones...")
    isochrone_geojsons = []
    all_polygons = []

    for i, s in enumerate(stations, 1):
        print(f"  [{i}/{len(stations)}] {s['name']}...", end=" ", flush=True)
        try:
            iso_fc = plaza.isochrone(s["lat"], s["lng"], contour_minutes)
            isochrone_geojsons.append(iso_fc)
            polys = extract_polygons(iso_fc)
            all_polygons.extend(polys)
            print(f"OK ({len(polys)} polygon(s))")
        except SystemExit:
            raise
        except Exception as e:
            print(f"SKIP ({e})")

    if not all_polygons:
        print("\nNo isochrones generated. Cannot calculate coverage.")
        sys.exit(1)

    # 4. Calculate coverage
    print("\nCalculating coverage...")
    bounds = city_bounds(center_lat, center_lng, radius_km=8.0)
    pct, covered, uncovered = calculate_coverage(bounds, all_polygons, step=0.003)
    rating = coverage_rating(pct)

    print(f"  Grid points: {len(covered) + len(uncovered)}")
    print(f"  Covered: {len(covered)}")
    print(f"  Uncovered: {len(uncovered)}")

    # 5. Build map
    print("\nBuilding map...")
    m = build_map(
        center_lat=center_lat,
        center_lng=center_lng,
        stations=stations,
        isochrone_geojsons=isochrone_geojsons,
        uncovered_points=uncovered,
        city_name=city_name,
        coverage_pct=pct,
        contour_minutes=contour_minutes,
    )

    safe_name = city_name.lower().replace(" ", "_").replace(",", "")
    filename = f"{safe_name}_fire_coverage.html"
    m.save(filename)
    print(f"  Saved: {filename}")

    # 6. Report
    print(f"\n{'=' * 60}")
    print("  COVERAGE REPORT")
    print(f"{'=' * 60}")
    print(f"  City:           {city_name}")
    print(f"  Fire stations:  {len(stations)}")
    print(f"  Drive time:     {contour_minutes} min")
    print(f"  Coverage:       {pct:.1f}%")
    print(f"  Rating:         {rating}")
    print()

    if pct >= 90:
        print("  This city meets NFPA 1710 standards for fire response coverage.")
    elif pct >= 75:
        print(
            "  Good coverage overall, but some areas exceed the response time target."
        )
    elif pct >= 60:
        print("  Moderate coverage. Several neighborhoods lack timely fire response.")
    elif pct >= 40:
        print("  Poor coverage. Significant portions of the city are underserved.")
    else:
        print("  Critical gap in fire response coverage. Immediate action recommended.")

    print(f"\n  Open {filename} in a browser to explore the interactive map.")
    print()


if __name__ == "__main__":
    main()

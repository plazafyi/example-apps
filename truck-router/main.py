"""Truck Route Planner — scan corridors for low bridges, weight limits, and truck stops."""

import sys

import plaza
from scanner import (
    bbox_from_route,
    scan_low_bridges,
    scan_weight_limits,
    scan_truck_stops,
)


def print_divider(title: str) -> None:
    print(f"\n{'=' * 60}")
    print(f"  {title}")
    print(f"{'=' * 60}")


def main() -> None:
    if len(sys.argv) < 3:
        print("Usage: python main.py <origin> <destination> [truck_height_m]")
        print('Example: python main.py "Chicago, IL" "Detroit, MI" 4.1')
        sys.exit(1)

    origin_name = sys.argv[1]
    dest_name = sys.argv[2]
    truck_height = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0

    print_divider("TRUCK ROUTE PLANNER")
    print(f"  From: {origin_name}")
    print(f"  To:   {dest_name}")
    print(f"  Truck height: {truck_height}m")

    # 1. Geocode both endpoints
    print(f"\nGeocoding '{origin_name}'...")
    origin = plaza.geocode(origin_name)
    origin_coords = origin["geometry"]["coordinates"]
    origin_label = origin.get("properties", {}).get("display_name", origin_name)
    print(f"  -> {origin_label} ({origin_coords[1]:.4f}, {origin_coords[0]:.4f})")

    print(f"\nGeocoding '{dest_name}'...")
    dest = plaza.geocode(dest_name)
    dest_coords = dest["geometry"]["coordinates"]
    dest_label = dest.get("properties", {}).get("display_name", dest_name)
    print(f"  -> {dest_label} ({dest_coords[1]:.4f}, {dest_coords[0]:.4f})")

    # 2. Get route
    print("\nCalculating route...")
    route_result = plaza.route(
        origin_coords[1],
        origin_coords[0],
        dest_coords[1],
        dest_coords[0],
    )

    # Extract route feature
    if route_result.get("type") == "FeatureCollection":
        route_feature = route_result["features"][0]
    else:
        route_feature = route_result

    props = route_feature.get("properties", {})
    distance_km = props.get("distance", 0) / 1000 if props.get("distance") else None
    duration_min = props.get("duration", 0) / 60 if props.get("duration") else None

    if distance_km and duration_min:
        print(f"  Distance: {distance_km:.1f} km ({distance_km * 0.621371:.1f} mi)")
        print(f"  Duration: {int(duration_min // 60)}h {int(duration_min % 60)}m")

    # 3. Build scan corridor
    bbox = bbox_from_route(route_feature)
    print(f"\nScanning corridor ({5}km buffer around route)...")

    # 4. Scan for low bridges
    print_divider("LOW BRIDGES")
    bridges = scan_low_bridges(bbox, truck_height)
    if bridges:
        print(f"  Found {len(bridges)} bridge(s) below {truck_height}m:\n")
        for i, b in enumerate(bridges, 1):
            marker = "!!" if b["height_m"] < truck_height - 0.3 else "! "
            print(f"  {marker} {i}. {b['name']}")
            print(f"       Height: {b['height_display']} (tag: {b['raw_tag']})")
            if b["lat"] and b["lng"]:
                print(f"       Location: {b['lat']:.5f}, {b['lng']:.5f}")
            clearance = truck_height - b["height_m"]
            if clearance > 0:
                print(f"       BLOCKED — truck is {clearance:.2f}m too tall")
            print()
    else:
        print("  No low bridges found in corridor. Route appears clear.")

    # 5. Scan for weight limits
    print_divider("WEIGHT RESTRICTIONS")
    weights = scan_weight_limits(bbox)
    if weights:
        print(f"  Found {len(weights)} weight-restricted road(s):\n")
        for i, w in enumerate(weights, 1):
            print(f"  {i}. {w['name']}")
            print(f"     Limit: {w['weight_display']} (tag: {w['raw_tag']})")
            if w["lat"] and w["lng"]:
                print(f"     Location: {w['lat']:.5f}, {w['lng']:.5f}")
            print()
    else:
        print("  No weight restrictions found in corridor.")

    # 6. Scan for truck stops
    print_divider("TRUCK STOPS")
    stops = scan_truck_stops(bbox)
    if stops:
        print(f"  Found {len(stops)} truck stop(s):\n")
        for i, s in enumerate(stops, 1):
            label = s["name"]
            if s["brand"]:
                label += f" ({s['brand']})"
            print(f"  {i}. {label}")
            if s["amenities"]:
                print(f"     Amenities: {', '.join(s['amenities'])}")
            if s["lat"] and s["lng"]:
                print(f"     Location: {s['lat']:.5f}, {s['lng']:.5f}")
            print()
    else:
        print("  No truck stops found in corridor.")

    # 7. Summary
    print_divider("SUMMARY")
    if bridges:
        print(f"  WARNING: {len(bridges)} low bridge(s) detected!")
        worst = bridges[0]
        print(f"  Lowest clearance: {worst['height_display']} at {worst['name']}")
    else:
        print("  No height restrictions in corridor.")

    if weights:
        print(
            f"  {len(weights)} weight-restricted road(s) — check limits before transit."
        )
    else:
        print("  No weight restrictions in corridor.")

    print(f"  {len(stops)} truck stop(s) along route.")
    print()


if __name__ == "__main__":
    main()

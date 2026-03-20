"""Grid sampling and coverage calculation for isochrone analysis."""

import math


def city_bounds(
    center_lat: float, center_lng: float, radius_km: float = 8.0
) -> tuple[float, float, float, float]:
    """Calculate rough city bounds as (south, west, north, east) from center + radius."""
    lat_offset = radius_km / 111.0
    lng_offset = radius_km / (111.0 * math.cos(math.radians(center_lat)))
    return (
        center_lat - lat_offset,
        center_lng - lng_offset,
        center_lat + lat_offset,
        center_lng + lng_offset,
    )


def generate_grid(
    bounds: tuple[float, float, float, float], step: float = 0.003
) -> list[tuple[float, float]]:
    """Generate a grid of sample points within the bounds.

    Args:
        bounds: (south, west, north, east)
        step: Grid spacing in degrees (~300m at mid-latitudes)

    Returns:
        List of (lat, lng) tuples.
    """
    south, west, north, east = bounds
    points = []
    lat = south
    while lat <= north:
        lng = west
        while lng <= east:
            points.append((lat, lng))
            lng += step
        lat += step
    return points


def point_in_polygon(lat: float, lng: float, polygon: list[list[float]]) -> bool:
    """Ray casting point-in-polygon test.

    Args:
        lat: Test point latitude.
        lng: Test point longitude.
        polygon: List of [lng, lat] coordinate pairs forming a closed ring.

    Returns:
        True if the point is inside the polygon.
    """
    n = len(polygon)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i][0], polygon[i][1]  # lng, lat
        xj, yj = polygon[j][0], polygon[j][1]
        if ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / (yj - yi) + xi
        ):
            inside = not inside
        j = i
    return inside


def point_in_any_isochrone(
    lat: float, lng: float, isochrone_polygons: list[list[list[float]]]
) -> bool:
    """Check if a point falls inside any of the isochrone polygons."""
    for polygon in isochrone_polygons:
        if point_in_polygon(lat, lng, polygon):
            return True
    return False


def extract_polygons(isochrone_fc: dict) -> list[list[list[float]]]:
    """Extract polygon coordinate rings from an isochrone GeoJSON FeatureCollection."""
    polygons = []
    for feature in isochrone_fc.get("features", []):
        geom = feature.get("geometry", {})
        geom_type = geom.get("type", "")
        coords = geom.get("coordinates", [])

        if geom_type == "Polygon":
            # Outer ring only
            if coords:
                polygons.append(coords[0])
        elif geom_type == "MultiPolygon":
            for poly in coords:
                if poly:
                    polygons.append(poly[0])
    return polygons


def calculate_coverage(
    bounds: tuple[float, float, float, float],
    all_polygons: list[list[list[float]]],
    step: float = 0.003,
) -> tuple[float, list[tuple[float, float]], list[tuple[float, float]]]:
    """Calculate coverage percentage using grid sampling.

    Returns:
        (coverage_pct, covered_points, uncovered_points)
    """
    grid = generate_grid(bounds, step)
    if not grid:
        return 0.0, [], []

    covered = []
    uncovered = []

    for lat, lng in grid:
        if point_in_any_isochrone(lat, lng, all_polygons):
            covered.append((lat, lng))
        else:
            uncovered.append((lat, lng))

    total = len(grid)
    pct = (len(covered) / total * 100) if total > 0 else 0.0
    return pct, covered, uncovered


def coverage_rating(pct: float) -> str:
    """Rate the coverage level."""
    if pct >= 90:
        return "Excellent"
    elif pct >= 75:
        return "Good"
    elif pct >= 60:
        return "Moderate"
    elif pct >= 40:
        return "Poor"
    else:
        return "Critical"

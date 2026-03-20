"""Scan a route corridor for hazards relevant to trucks."""

from parser import parse_height, parse_weight, meters_to_display
import plaza


def bbox_from_route(
    route_feature: dict, buffer_km: float = 5.0
) -> tuple[float, float, float, float]:
    """Build a bounding box around route coordinates with a buffer.

    Returns (south, west, north, east) for Overpass QL bbox format.
    """
    geometry = route_feature.get("geometry", {})
    coords = geometry.get("coordinates", [])

    if not coords:
        # Try nested (MultiLineString)
        if geometry.get("type") == "MultiLineString":
            coords = [c for segment in coords for c in segment]

    # Flatten if LineString
    if coords and isinstance(coords[0], (int, float)):
        coords = [coords]

    lngs = [c[0] for c in coords]
    lats = [c[1] for c in coords]

    min_lat, max_lat = min(lats), max(lats)
    min_lng, max_lng = min(lngs), max(lngs)

    # Buffer in degrees (~1 degree lat = 111km)
    lat_buf = buffer_km / 111.0
    lng_buf = buffer_km / (111.0 * 0.7)  # rough cos(mid-lat) correction

    return (
        min_lat - lat_buf,
        min_lng - lng_buf,
        max_lat + lat_buf,
        max_lng + lng_buf,
    )


def _bbox_str(bbox: tuple[float, float, float, float]) -> str:
    """Format bbox as Overpass QL string: south,west,north,east."""
    return f"{bbox[0]:.6f},{bbox[1]:.6f},{bbox[2]:.6f},{bbox[3]:.6f}"


def scan_low_bridges(
    bbox: tuple[float, float, float, float], truck_height: float
) -> list[dict]:
    """Find bridges with height restrictions below the truck height."""
    bb = _bbox_str(bbox)
    query = f'way["maxheight"]({bb}); node["maxheight"]({bb});'

    fc = plaza.overpass(query)
    features = fc.get("features", [])

    hazards = []
    for f in features:
        tags = f.get("properties", {})
        raw = tags.get("maxheight", "")
        height = parse_height(raw)
        if height is not None and height < truck_height:
            name = tags.get("name", "Unnamed")
            coords = _feature_coords(f)
            hazards.append(
                {
                    "name": name,
                    "height_m": height,
                    "height_display": meters_to_display(height),
                    "raw_tag": raw,
                    "lat": coords[1] if coords else None,
                    "lng": coords[0] if coords else None,
                }
            )

    hazards.sort(key=lambda h: h["height_m"])
    return hazards


def scan_weight_limits(bbox: tuple[float, float, float, float]) -> list[dict]:
    """Find roads with weight restrictions."""
    bb = _bbox_str(bbox)
    query = f'way["maxweight"]({bb});'

    fc = plaza.overpass(query)
    features = fc.get("features", [])

    restrictions = []
    for f in features:
        tags = f.get("properties", {})
        raw = tags.get("maxweight", "")
        weight = parse_weight(raw)
        if weight is not None:
            name = tags.get("name", tags.get("ref", "Unnamed road"))
            coords = _feature_coords(f)
            restrictions.append(
                {
                    "name": name,
                    "weight_t": weight,
                    "weight_display": f"{weight:.1f}t",
                    "raw_tag": raw,
                    "lat": coords[1] if coords else None,
                    "lng": coords[0] if coords else None,
                }
            )

    restrictions.sort(key=lambda r: r["weight_t"])
    return restrictions


def scan_truck_stops(bbox: tuple[float, float, float, float]) -> list[dict]:
    """Find truck-friendly fuel stations."""
    bb = _bbox_str(bbox)
    query = (
        f'node["amenity"="fuel"]["hgv"="yes"]({bb}); '
        f'way["amenity"="fuel"]["hgv"="yes"]({bb});'
    )

    fc = plaza.overpass(query)
    features = fc.get("features", [])

    stops = []
    for f in features:
        tags = f.get("properties", {})
        name = tags.get("name", "Truck Stop")
        brand = tags.get("brand", "")
        coords = _feature_coords(f)

        amenities = []
        if tags.get("shower") == "yes":
            amenities.append("shower")
        if tags.get("restaurant") == "yes" or tags.get("food") == "yes":
            amenities.append("restaurant")
        if tags.get("parking") == "yes" or tags.get("hgv:parking") == "yes":
            amenities.append("parking")

        stops.append(
            {
                "name": name,
                "brand": brand,
                "amenities": amenities,
                "lat": coords[1] if coords else None,
                "lng": coords[0] if coords else None,
            }
        )

    return stops


def _feature_coords(feature: dict) -> list[float] | None:
    """Extract representative coordinates from a GeoJSON feature."""
    geom = feature.get("geometry", {})
    geom_type = geom.get("type", "")
    coords = geom.get("coordinates", [])

    if geom_type == "Point":
        return coords
    elif geom_type == "LineString" and coords:
        # Midpoint of the line
        mid = len(coords) // 2
        return coords[mid]
    elif geom_type == "Polygon" and coords and coords[0]:
        # First coordinate of outer ring
        return coords[0][0]
    return None

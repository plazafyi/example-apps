"""Build an interactive Folium map with isochrone layers."""

import folium


def build_map(
    center_lat: float,
    center_lng: float,
    stations: list[dict],
    isochrone_geojsons: list[dict],
    uncovered_points: list[tuple[float, float]],
    city_name: str,
    coverage_pct: float,
    contour_minutes: int,
    grid_step: float = 0.003,
) -> folium.Map:
    """Build a Folium map with fire station coverage layers.

    Args:
        center_lat: Map center latitude.
        center_lng: Map center longitude.
        stations: List of station dicts with name, lat, lng, operator keys.
        isochrone_geojsons: List of raw isochrone GeoJSON FeatureCollections.
        uncovered_points: List of (lat, lng) tuples for uncovered grid cells.
        city_name: City name for the title.
        coverage_pct: Coverage percentage for the title.
        contour_minutes: Isochrone contour in minutes.
        grid_step: Grid cell size in degrees.

    Returns:
        A folium.Map object ready to save.
    """
    m = folium.Map(
        location=[center_lat, center_lng],
        zoom_start=12,
        tiles="cartodbpositron",
    )

    # Isochrone layer
    iso_group = folium.FeatureGroup(name=f"{contour_minutes}-min Isochrones", show=True)
    for iso_fc in isochrone_geojsons:
        folium.GeoJson(
            iso_fc,
            style_function=lambda feature: {
                "fillColor": "#22c55e",
                "color": "#16a34a",
                "weight": 1,
                "fillOpacity": 0.25,
            },
        ).add_to(iso_group)
    iso_group.add_to(m)

    # Station markers layer
    station_group = folium.FeatureGroup(name="Fire Stations", show=True)
    for s in stations:
        popup_html = f"<b>{s['name']}</b>"
        if s.get("operator"):
            popup_html += f"<br>Operator: {s['operator']}"

        folium.CircleMarker(
            location=[s["lat"], s["lng"]],
            radius=7,
            color="#dc2626",
            fill=True,
            fill_color="#dc2626",
            fill_opacity=0.9,
            popup=folium.Popup(popup_html, max_width=200),
        ).add_to(station_group)
    station_group.add_to(m)

    # Uncovered gaps layer
    if uncovered_points:
        gap_group = folium.FeatureGroup(name="Coverage Gaps", show=True)
        half = grid_step / 2
        for lat, lng in uncovered_points:
            folium.Rectangle(
                bounds=[
                    [lat - half, lng - half],
                    [lat + half, lng + half],
                ],
                color="#ef4444",
                fill=True,
                fill_color="#ef4444",
                fill_opacity=0.3,
                weight=0,
            ).add_to(gap_group)
        gap_group.add_to(m)

    # Layer control
    folium.LayerControl(collapsed=False).add_to(m)

    # Title
    title_html = f"""
    <div style="position: fixed; top: 10px; left: 60px; z-index: 1000;
         background: white; padding: 10px 16px; border-radius: 8px;
         box-shadow: 0 2px 6px rgba(0,0,0,0.15); font-family: system-ui, sans-serif;">
        <b>{city_name} Fire Station Coverage</b><br>
        <span style="font-size: 13px; color: #555;">
            {len(stations)} stations | {coverage_pct:.1f}% covered ({contour_minutes}-min drive)
        </span>
    </div>
    """
    m.get_root().html.add_child(folium.Element(title_html))

    return m

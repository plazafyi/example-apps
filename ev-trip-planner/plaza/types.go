package plaza

import "encoding/json"

// FeatureCollection is a GeoJSON FeatureCollection.
type FeatureCollection struct {
	Type     string    `json:"type"`
	Features []Feature `json:"features"`
}

// Feature is a GeoJSON Feature.
type Feature struct {
	Type       string          `json:"type"`
	Geometry   Geometry        `json:"geometry"`
	Properties json.RawMessage `json:"properties"`
}

// Geometry is a GeoJSON Geometry.
type Geometry struct {
	Type        string          `json:"type"`
	Coordinates json.RawMessage `json:"coordinates"`
}

// RouteRequest is the request body for the route API.
type RouteRequest struct {
	Origin      LatLng `json:"origin"`
	Destination LatLng `json:"destination"`
	Profile     string `json:"profile"`
}

// LatLng is a coordinate pair.
type LatLng struct {
	Lat float64 `json:"lat"`
	Lng float64 `json:"lng"`
}

// OverpassRequest is the request body for the Overpass API.
type OverpassRequest struct {
	Query string `json:"query"`
}

// RouteProperties holds properties from a route response.
type RouteProperties struct {
	DistanceM float64 `json:"distance_m"`
	DurationS float64 `json:"duration_s"`
}

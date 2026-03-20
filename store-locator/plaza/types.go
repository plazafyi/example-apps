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

// MatrixRequest is the request body for the distance matrix API.
type MatrixRequest struct {
	Origins      [][]float64 `json:"origins"`
	Destinations [][]float64 `json:"destinations"`
	Profile      string      `json:"profile"`
	Annotations  []string    `json:"annotations"`
}

// MatrixResponse is the response from the distance matrix API.
type MatrixResponse struct {
	Durations [][]float64 `json:"durations"`
	Distances [][]float64 `json:"distances"`
}

// OverpassRequest is the request body for the Overpass API.
type OverpassRequest struct {
	Query string `json:"query"`
}

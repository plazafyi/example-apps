package plaza

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

const baseURL = "https://api.plaza.fyi/v1"

// Client is a Plaza API client.
type Client struct {
	apiKey     string
	httpClient *http.Client
}

// NewClient creates a new Plaza API client.
func NewClient(apiKey string) *Client {
	return &Client{
		apiKey:     apiKey,
		httpClient: &http.Client{},
	}
}

func (c *Client) doRequest(req *http.Request) ([]byte, error) {
	req.Header.Set("Authorization", "Bearer "+c.apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("reading response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API error (status %d): %s", resp.StatusCode, string(body))
	}

	return body, nil
}

// Geocode geocodes a location string and returns [lat, lng].
func (c *Client) Geocode(query string) (float64, float64, error) {
	u := fmt.Sprintf("%s/geocode?q=%s&limit=1", baseURL, url.QueryEscape(query))

	req, err := http.NewRequest("GET", u, nil)
	if err != nil {
		return 0, 0, fmt.Errorf("creating request: %w", err)
	}

	body, err := c.doRequest(req)
	if err != nil {
		return 0, 0, fmt.Errorf("geocode: %w", err)
	}

	var fc FeatureCollection
	if err := json.Unmarshal(body, &fc); err != nil {
		return 0, 0, fmt.Errorf("parsing geocode response: %w", err)
	}

	if len(fc.Features) == 0 {
		return 0, 0, fmt.Errorf("no geocode results for %q", query)
	}

	var coords []float64
	if err := json.Unmarshal(fc.Features[0].Geometry.Coordinates, &coords); err != nil {
		return 0, 0, fmt.Errorf("parsing coordinates: %w", err)
	}

	if len(coords) < 2 {
		return 0, 0, fmt.Errorf("invalid coordinates in geocode response")
	}

	// GeoJSON is [lng, lat]
	return coords[1], coords[0], nil
}

// Route gets a driving route between two points. Returns the route feature with geometry and properties.
func (c *Client) Route(originLat, originLng, destLat, destLng float64) (*Feature, *RouteProperties, error) {
	routeReq := RouteRequest{
		Origin:      LatLng{Lat: originLat, Lng: originLng},
		Destination: LatLng{Lat: destLat, Lng: destLng},
		Profile:     "car",
	}

	reqBody, err := json.Marshal(routeReq)
	if err != nil {
		return nil, nil, fmt.Errorf("marshaling route request: %w", err)
	}

	req, err := http.NewRequest("POST", baseURL+"/route", bytes.NewReader(reqBody))
	if err != nil {
		return nil, nil, fmt.Errorf("creating request: %w", err)
	}

	body, err := c.doRequest(req)
	if err != nil {
		return nil, nil, fmt.Errorf("route: %w", err)
	}

	var feature Feature
	if err := json.Unmarshal(body, &feature); err != nil {
		return nil, nil, fmt.Errorf("parsing route response: %w", err)
	}

	var props RouteProperties
	if err := json.Unmarshal(feature.Properties, &props); err != nil {
		return nil, nil, fmt.Errorf("parsing route properties: %w", err)
	}

	return &feature, &props, nil
}

// GetRouteCoordinates extracts the coordinate array from a route feature's LineString geometry.
func GetRouteCoordinates(feature *Feature) ([][]float64, error) {
	var coords [][]float64
	if err := json.Unmarshal(feature.Geometry.Coordinates, &coords); err != nil {
		return nil, fmt.Errorf("parsing route coordinates: %w", err)
	}
	return coords, nil
}

// Charger represents an EV charging station from OSM.
type Charger struct {
	Name           string
	Lat            float64
	Lng            float64
	Operator       string
	Sockets        string
	Power          string
	DistAlongRoute float64 // km from start of route
}

// FindChargers searches for EV charging stations near a point.
func (c *Client) FindChargers(lat, lng float64) ([]Charger, error) {
	query := fmt.Sprintf(
		`node["amenity"="charging_station"](around:5000,%f,%f); out body;`,
		lat, lng,
	)

	reqBody, err := json.Marshal(OverpassRequest{Query: query})
	if err != nil {
		return nil, fmt.Errorf("marshaling overpass request: %w", err)
	}

	req, err := http.NewRequest("POST", baseURL+"/overpass", bytes.NewReader(reqBody))
	if err != nil {
		return nil, fmt.Errorf("creating request: %w", err)
	}

	body, err := c.doRequest(req)
	if err != nil {
		return nil, fmt.Errorf("overpass: %w", err)
	}

	var fc FeatureCollection
	if err := json.Unmarshal(body, &fc); err != nil {
		return nil, fmt.Errorf("parsing overpass response: %w", err)
	}

	var chargers []Charger
	for _, f := range fc.Features {
		var coords []float64
		if err := json.Unmarshal(f.Geometry.Coordinates, &coords); err != nil || len(coords) < 2 {
			continue
		}

		var props map[string]interface{}
		if err := json.Unmarshal(f.Properties, &props); err != nil {
			continue
		}

		ch := Charger{
			Name:     stringTag(props, "name"),
			Lng:      coords[0],
			Lat:      coords[1],
			Operator: stringTag(props, "operator"),
			Sockets:  parseSockets(props),
			Power:    stringTag(props, "charging_station:output"),
		}

		if ch.Name == "" {
			ch.Name = ch.Operator
		}
		if ch.Name == "" {
			ch.Name = "Charging Station"
		}

		chargers = append(chargers, ch)
	}

	return chargers, nil
}

func stringTag(props map[string]interface{}, key string) string {
	if v, ok := props[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func parseSockets(props map[string]interface{}) string {
	socketTypes := []struct {
		tag  string
		name string
	}{
		{"socket:type2_combo", "CCS"},
		{"socket:chademo", "CHAdeMO"},
		{"socket:type2", "Type 2"},
	}

	var sockets []string
	for _, st := range socketTypes {
		if v := stringTag(props, st.tag); v != "" {
			sockets = append(sockets, fmt.Sprintf("%s (%s)", st.name, v))
		}
	}

	if len(sockets) == 0 {
		return "Unknown"
	}

	result := sockets[0]
	for i := 1; i < len(sockets); i++ {
		result += ", " + sockets[i]
	}
	return result
}

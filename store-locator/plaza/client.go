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

// Geocode geocodes a location string and returns the first result's coordinates as [lat, lng].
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

	// GeoJSON is [lng, lat], return as lat, lng
	return coords[1], coords[0], nil
}

// Store represents a found store location.
type Store struct {
	Name      string
	Lat       float64
	Lng       float64
	Address   string
	DriveTime float64 // seconds
	Distance  float64 // meters
}

// FindStores finds stores matching the brand near the given coordinates using Overpass QL.
func (c *Client) FindStores(brand string, lat, lng float64) ([]Store, error) {
	query := fmt.Sprintf(
		`node["brand"~"%s",i](around:25000,%f,%f); way["brand"~"%s",i](around:25000,%f,%f); out body;`,
		brand, lat, lng, brand, lat, lng,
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

	var stores []Store
	for _, f := range fc.Features {
		var props map[string]interface{}
		if err := json.Unmarshal(f.Properties, &props); err != nil {
			continue
		}

		s := Store{
			Name: stringTag(props, "name"),
		}

		// Parse coordinates based on geometry type
		coords, err := extractCentroid(f.Geometry)
		if err != nil {
			continue
		}
		s.Lng = coords[0]
		s.Lat = coords[1]

		// Build address from OSM tags
		s.Address = buildAddress(props)

		stores = append(stores, s)
	}

	return stores, nil
}

// GetMatrix fetches drive times and distances from one origin to multiple destinations.
func (c *Client) GetMatrix(originLat, originLng float64, stores []Store) (*MatrixResponse, error) {
	destinations := make([][]float64, len(stores))
	for i, s := range stores {
		destinations[i] = []float64{s.Lat, s.Lng}
	}

	matReq := MatrixRequest{
		Origins:      [][]float64{{originLat, originLng}},
		Destinations: destinations,
		Profile:      "car",
		Annotations:  []string{"duration", "distance"},
	}

	reqBody, err := json.Marshal(matReq)
	if err != nil {
		return nil, fmt.Errorf("marshaling matrix request: %w", err)
	}

	req, err := http.NewRequest("POST", baseURL+"/matrix", bytes.NewReader(reqBody))
	if err != nil {
		return nil, fmt.Errorf("creating request: %w", err)
	}

	body, err := c.doRequest(req)
	if err != nil {
		return nil, fmt.Errorf("matrix: %w", err)
	}

	var matResp MatrixResponse
	if err := json.Unmarshal(body, &matResp); err != nil {
		return nil, fmt.Errorf("parsing matrix response: %w", err)
	}

	return &matResp, nil
}

func stringTag(props map[string]interface{}, key string) string {
	if v, ok := props[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func buildAddress(props map[string]interface{}) string {
	num := stringTag(props, "addr:housenumber")
	street := stringTag(props, "addr:street")
	city := stringTag(props, "addr:city")

	addr := ""
	if num != "" && street != "" {
		addr = num + " " + street
	} else if street != "" {
		addr = street
	}

	if city != "" {
		if addr != "" {
			addr += ", " + city
		} else {
			addr = city
		}
	}

	return addr
}

// extractCentroid returns [lng, lat] from a geometry. For polygons, it averages coordinates.
func extractCentroid(g Geometry) ([]float64, error) {
	switch g.Type {
	case "Point":
		var coords []float64
		if err := json.Unmarshal(g.Coordinates, &coords); err != nil {
			return nil, err
		}
		if len(coords) < 2 {
			return nil, fmt.Errorf("invalid point coordinates")
		}
		return coords, nil

	case "Polygon":
		var rings [][][]float64
		if err := json.Unmarshal(g.Coordinates, &rings); err != nil {
			return nil, err
		}
		if len(rings) == 0 || len(rings[0]) == 0 {
			return nil, fmt.Errorf("empty polygon")
		}
		var sumLng, sumLat float64
		for _, coord := range rings[0] {
			sumLng += coord[0]
			sumLat += coord[1]
		}
		n := float64(len(rings[0]))
		return []float64{sumLng / n, sumLat / n}, nil

	case "LineString":
		var coords [][]float64
		if err := json.Unmarshal(g.Coordinates, &coords); err != nil {
			return nil, err
		}
		if len(coords) == 0 {
			return nil, fmt.Errorf("empty linestring")
		}
		var sumLng, sumLat float64
		for _, coord := range coords {
			sumLng += coord[0]
			sumLat += coord[1]
		}
		n := float64(len(coords))
		return []float64{sumLng / n, sumLat / n}, nil

	default:
		return nil, fmt.Errorf("unsupported geometry type: %s", g.Type)
	}
}

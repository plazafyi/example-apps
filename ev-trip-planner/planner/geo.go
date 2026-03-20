package planner

import "math"

const earthRadiusKm = 6371.0

// Haversine returns the distance in km between two lat/lng points.
func Haversine(lat1, lng1, lat2, lng2 float64) float64 {
	dLat := toRad(lat2 - lat1)
	dLng := toRad(lng2 - lng1)

	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(toRad(lat1))*math.Cos(toRad(lat2))*
			math.Sin(dLng/2)*math.Sin(dLng/2)

	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return earthRadiusKm * c
}

func toRad(deg float64) float64 {
	return deg * math.Pi / 180
}

// SamplePoint represents a point along a route with its cumulative distance from the start.
type SamplePoint struct {
	Lat    float64
	Lng    float64
	DistKm float64 // cumulative distance from route start
}

// SampleRoute samples points along a route geometry every intervalKm kilometers.
// Coordinates are in GeoJSON format: [lng, lat].
func SampleRoute(coords [][]float64, intervalKm float64) []SamplePoint {
	if len(coords) == 0 {
		return nil
	}

	var samples []SamplePoint
	cumulativeDist := 0.0
	nextSampleDist := intervalKm

	// Add origin
	samples = append(samples, SamplePoint{
		Lat:    coords[0][1],
		Lng:    coords[0][0],
		DistKm: 0,
	})

	for i := 1; i < len(coords); i++ {
		prevLat, prevLng := coords[i-1][1], coords[i-1][0]
		curLat, curLng := coords[i][1], coords[i][0]
		segDist := Haversine(prevLat, prevLng, curLat, curLng)

		prevDist := cumulativeDist
		cumulativeDist += segDist

		// Emit sample points along this segment
		for nextSampleDist <= cumulativeDist {
			frac := (nextSampleDist - prevDist) / segDist
			interpLat := prevLat + frac*(curLat-prevLat)
			interpLng := prevLng + frac*(curLng-prevLng)

			samples = append(samples, SamplePoint{
				Lat:    interpLat,
				Lng:    interpLng,
				DistKm: nextSampleDist,
			})
			nextSampleDist += intervalKm
		}
	}

	return samples
}

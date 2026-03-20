package planner

import (
	"fmt"
	"math"

	"github.com/plazafyi/example-apps/ev-trip-planner/plaza"
)

// ChargingStop represents a planned charging stop along the route.
type ChargingStop struct {
	Charger         plaza.Charger
	DistFromStartKm float64
	RemainingRange  float64 // range when arriving at this stop (km)
}

// TripPlan is the complete EV trip plan.
type TripPlan struct {
	OriginName      string
	DestName        string
	TotalDistanceKm float64
	TotalDurationS  float64
	Stops           []ChargingStop
	FinalRangeKm    float64 // remaining range at destination
}

// DeduplicateChargers removes chargers at the same location (within 50m).
func DeduplicateChargers(chargers []plaza.Charger) []plaza.Charger {
	var result []plaza.Charger
	seen := make(map[string]bool)

	for _, c := range chargers {
		// Round to ~100m precision for dedup
		key := fmt.Sprintf("%.4f,%.4f", c.Lat, c.Lng)
		if !seen[key] {
			seen[key] = true
			result = append(result, c)
		}
	}
	return result
}

// PlanStops uses a greedy algorithm to decide where to charge along the route.
// It stops when remaining range drops below stopThreshold (40% of maxRange).
// It ensures we never arrive anywhere below buffer (15% of maxRange).
func PlanStops(
	chargers []plaza.Charger,
	routeCoords [][]float64,
	totalDistKm float64,
	maxRangeKm float64,
) []ChargingStop {
	if totalDistKm <= maxRangeKm*0.85 {
		// Can make it without stopping
		return nil
	}

	bufferKm := maxRangeKm * 0.15
	stopThreshold := maxRangeKm * 0.40

	// Tag each charger with its distance along the route
	taggedChargers := tagChargersWithRouteDistance(chargers, routeCoords)

	var stops []ChargingStop
	currentRange := maxRangeKm
	lastStopDist := 0.0

	for currentRange-totalDistKm+lastStopDist < bufferKm {
		// Find the farthest charger we can reach before hitting stopThreshold
		var bestCharger *plaza.Charger
		var bestDist float64

		for i := range taggedChargers {
			c := &taggedChargers[i]
			if c.DistAlongRoute <= lastStopDist {
				continue // already passed
			}

			legDist := c.DistAlongRoute - lastStopDist
			arrivalRange := currentRange - legDist

			if arrivalRange < bufferKm {
				continue // can't reach safely
			}

			// Pick the farthest reachable charger that we should stop at
			if arrivalRange <= stopThreshold && (bestCharger == nil || c.DistAlongRoute > bestDist) {
				bestCharger = c
				bestDist = c.DistAlongRoute
			}
		}

		// If no charger found in the stopThreshold zone, pick the farthest reachable one
		if bestCharger == nil {
			for i := range taggedChargers {
				c := &taggedChargers[i]
				if c.DistAlongRoute <= lastStopDist {
					continue
				}
				legDist := c.DistAlongRoute - lastStopDist
				arrivalRange := currentRange - legDist
				if arrivalRange >= bufferKm && (bestCharger == nil || c.DistAlongRoute > bestDist) {
					bestCharger = c
					bestDist = c.DistAlongRoute
				}
			}
		}

		if bestCharger == nil {
			// No reachable charger found; break to avoid infinite loop
			break
		}

		legDist := bestDist - lastStopDist
		arrivalRange := currentRange - legDist

		stops = append(stops, ChargingStop{
			Charger:         *bestCharger,
			DistFromStartKm: bestDist,
			RemainingRange:  arrivalRange,
		})

		// After charging, assume full charge
		currentRange = maxRangeKm
		lastStopDist = bestDist
	}

	return stops
}

// tagChargersWithRouteDistance finds the closest point on the route for each charger
// and sets DistAlongRoute.
func tagChargersWithRouteDistance(chargers []plaza.Charger, routeCoords [][]float64) []plaza.Charger {
	if len(routeCoords) < 2 {
		return chargers
	}

	// Precompute cumulative distances along route
	cumDist := make([]float64, len(routeCoords))
	for i := 1; i < len(routeCoords); i++ {
		cumDist[i] = cumDist[i-1] + Haversine(
			routeCoords[i-1][1], routeCoords[i-1][0],
			routeCoords[i][1], routeCoords[i][0],
		)
	}

	result := make([]plaza.Charger, len(chargers))
	copy(result, chargers)

	for i := range result {
		minDist := math.MaxFloat64
		bestIdx := 0

		for j := range routeCoords {
			d := Haversine(result[i].Lat, result[i].Lng, routeCoords[j][1], routeCoords[j][0])
			if d < minDist {
				minDist = d
				bestIdx = j
			}
		}

		result[i].DistAlongRoute = cumDist[bestIdx]
	}

	return result
}

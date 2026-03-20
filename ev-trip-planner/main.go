package main

import (
	"fmt"
	"math"
	"os"
	"strconv"
	"strings"

	"github.com/plazafyi/example-apps/ev-trip-planner/planner"
	"github.com/plazafyi/example-apps/ev-trip-planner/plaza"
)

const (
	defaultRangeKm   = 250.0
	sampleIntervalKm = 30.0
)

func main() {
	if len(os.Args) < 3 {
		fmt.Fprintf(os.Stderr, "Usage: %s <origin> <destination> [range_km]\n", os.Args[0])
		fmt.Fprintf(os.Stderr, "Example: %s \"San Francisco\" \"Los Angeles\" 300\n", os.Args[0])
		os.Exit(1)
	}

	origin := os.Args[1]
	destination := os.Args[2]
	rangeKm := defaultRangeKm

	if len(os.Args) >= 4 {
		r, err := strconv.ParseFloat(os.Args[3], 64)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Error: invalid range %q (must be a number in km)\n", os.Args[3])
			os.Exit(1)
		}
		rangeKm = r
	}

	apiKey := os.Getenv("PLAZA_API_KEY")
	if apiKey == "" {
		fmt.Fprintln(os.Stderr, "Error: PLAZA_API_KEY environment variable is required")
		os.Exit(1)
	}

	client := plaza.NewClient(apiKey)

	// Step 1: Geocode origin and destination
	fmt.Printf("Geocoding %q...\n", origin)
	originLat, originLng, err := client.Geocode(origin)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error geocoding origin: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("  Origin: %.4f, %.4f\n", originLat, originLng)

	fmt.Printf("Geocoding %q...\n", destination)
	destLat, destLng, err := client.Geocode(destination)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error geocoding destination: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("  Destination: %.4f, %.4f\n\n", destLat, destLng)

	// Step 2: Get driving route
	fmt.Println("Getting driving route...")
	routeFeature, routeProps, err := client.Route(originLat, originLng, destLat, destLng)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error getting route: %v\n", err)
		os.Exit(1)
	}

	totalDistKm := routeProps.DistanceM / 1000
	fmt.Printf("  Route: %.0f km, %s\n\n", totalDistKm, formatDuration(routeProps.DurationS))

	// Step 3: Sample points along the route
	routeCoords, err := plaza.GetRouteCoordinates(routeFeature)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error parsing route geometry: %v\n", err)
		os.Exit(1)
	}

	samples := planner.SampleRoute(routeCoords, sampleIntervalKm)
	fmt.Printf("Searching for charging stations along %d sample points...\n", len(samples))

	// Step 4: Find chargers near each sample point
	var allChargers []plaza.Charger
	for i, sp := range samples {
		chargers, err := client.FindChargers(sp.Lat, sp.Lng)
		if err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: search failed at sample %d: %v\n", i, err)
			continue
		}
		allChargers = append(allChargers, chargers...)
	}

	// Step 5: Deduplicate
	allChargers = planner.DeduplicateChargers(allChargers)
	fmt.Printf("Found %d unique charging stations.\n\n", len(allChargers))

	if len(allChargers) == 0 {
		fmt.Println("No charging stations found along the route.")
		fmt.Println("You may need to plan an alternative route or charge before departing.")
		os.Exit(0)
	}

	// Step 6: Plan charging stops
	stops := planner.PlanStops(allChargers, routeCoords, totalDistKm, rangeKm)

	// Step 7: Print the plan
	printPlan(planner.TripPlan{
		OriginName:      origin,
		DestName:        destination,
		TotalDistanceKm: totalDistKm,
		TotalDurationS:  routeProps.DurationS,
		Stops:           stops,
		FinalRangeKm:    calculateFinalRange(stops, totalDistKm, rangeKm),
	})
}

func calculateFinalRange(stops []planner.ChargingStop, totalDistKm, rangeKm float64) float64 {
	if len(stops) == 0 {
		return rangeKm - totalDistKm
	}
	lastStop := stops[len(stops)-1]
	remainingLeg := totalDistKm - lastStop.DistFromStartKm
	return rangeKm - remainingLeg // full charge at last stop
}

func printPlan(plan planner.TripPlan) {
	sep := strings.Repeat("=", 70)
	thin := strings.Repeat("-", 70)

	fmt.Println(sep)
	fmt.Println("  EV TRIP PLAN")
	fmt.Println(sep)
	fmt.Printf("  From:     %s\n", plan.OriginName)
	fmt.Printf("  To:       %s\n", plan.DestName)
	fmt.Printf("  Distance: %.0f km\n", plan.TotalDistanceKm)
	fmt.Printf("  Duration: %s\n", formatDuration(plan.TotalDurationS))
	fmt.Printf("  Stops:    %d charging stop(s)\n", len(plan.Stops))
	fmt.Println(thin)

	if len(plan.Stops) == 0 {
		fmt.Println()
		fmt.Println("  No charging stops needed! You can make it on a single charge.")
		fmt.Printf("  Estimated range at arrival: %.0f km\n", plan.FinalRangeKm)
		fmt.Println(sep)
		return
	}

	prevDist := 0.0
	for i, stop := range plan.Stops {
		legDist := stop.DistFromStartKm - prevDist
		fmt.Println()
		fmt.Printf("  STOP %d — %.0f km from start (%.0f km leg)\n", i+1, stop.DistFromStartKm, legDist)
		fmt.Printf("  Name:      %s\n", stop.Charger.Name)
		if stop.Charger.Operator != "" && stop.Charger.Operator != stop.Charger.Name {
			fmt.Printf("  Operator:  %s\n", stop.Charger.Operator)
		}
		fmt.Printf("  Sockets:   %s\n", stop.Charger.Sockets)
		if stop.Charger.Power != "" {
			fmt.Printf("  Power:     %s\n", stop.Charger.Power)
		}
		fmt.Printf("  Location:  %.4f, %.4f\n", stop.Charger.Lat, stop.Charger.Lng)
		fmt.Printf("  Arriving:  ~%.0f km range remaining\n", stop.RemainingRange)
		prevDist = stop.DistFromStartKm
	}

	finalLeg := plan.TotalDistanceKm - prevDist
	fmt.Println()
	fmt.Println(thin)
	fmt.Printf("  FINAL LEG: %.0f km to destination\n", finalLeg)
	fmt.Printf("  Estimated range at arrival: %.0f km\n", plan.FinalRangeKm)
	fmt.Println(sep)
}

func formatDuration(seconds float64) string {
	totalMin := int(math.Round(seconds / 60))
	h := totalMin / 60
	m := totalMin % 60
	if h > 0 {
		return fmt.Sprintf("%dh %dm", h, m)
	}
	return fmt.Sprintf("%d min", m)
}

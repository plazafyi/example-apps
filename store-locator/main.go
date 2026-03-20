package main

import (
	"fmt"
	"math"
	"os"
	"sort"
	"strings"

	"github.com/plazafyi/example-apps/store-locator/plaza"
)

func main() {
	if len(os.Args) < 3 {
		fmt.Fprintf(os.Stderr, "Usage: %s <brand> <location>\n", os.Args[0])
		fmt.Fprintf(os.Stderr, "Example: %s \"Whole Foods\" \"Brooklyn, NY\"\n", os.Args[0])
		os.Exit(1)
	}

	brand := os.Args[1]
	location := os.Args[2]

	apiKey := os.Getenv("PLAZA_API_KEY")
	if apiKey == "" {
		fmt.Fprintln(os.Stderr, "Error: PLAZA_API_KEY environment variable is required")
		os.Exit(1)
	}

	client := plaza.NewClient(apiKey)

	// Step 1: Geocode the location
	fmt.Printf("Geocoding %q...\n", location)
	lat, lng, err := client.Geocode(location)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error geocoding location: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("Found: %.4f, %.4f\n\n", lat, lng)

	// Step 2: Find stores via Overpass QL
	fmt.Printf("Searching for %q within 25km...\n", brand)
	stores, err := client.FindStores(brand, lat, lng)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error finding stores: %v\n", err)
		os.Exit(1)
	}

	if len(stores) == 0 {
		fmt.Printf("No %q locations found near %s.\n", brand, location)
		os.Exit(0)
	}
	fmt.Printf("Found %d locations.\n\n", len(stores))

	// Step 3: Get drive times via distance matrix
	fmt.Println("Calculating drive times...")
	matrix, err := client.GetMatrix(lat, lng, stores)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error getting distance matrix: %v\n", err)
		os.Exit(1)
	}

	// Attach drive times and distances to stores
	if len(matrix.Durations) > 0 && len(matrix.Distances) > 0 {
		for i := range stores {
			if i < len(matrix.Durations[0]) {
				stores[i].DriveTime = matrix.Durations[0][i]
			}
			if i < len(matrix.Distances[0]) {
				stores[i].Distance = matrix.Distances[0][i]
			}
		}
	}

	// Step 4: Sort by drive time
	sort.Slice(stores, func(i, j int) bool {
		return stores[i].DriveTime < stores[j].DriveTime
	})

	// Step 5: Print results table
	fmt.Println()
	printTable(stores, brand, location)
}

func printTable(stores []plaza.Store, brand, location string) {
	fmt.Printf("%s locations near %s (sorted by drive time)\n", brand, location)
	fmt.Println(strings.Repeat("=", 80))
	fmt.Printf("%-4s %-28s %-28s %8s %8s\n", "#", "Name", "Address", "Time", "Dist")
	fmt.Println(strings.Repeat("-", 80))

	for i, s := range stores {
		name := truncate(s.Name, 26)
		addr := truncate(s.Address, 26)
		if addr == "" {
			addr = fmt.Sprintf("%.4f, %.4f", s.Lat, s.Lng)
		}

		driveTime := formatDuration(s.DriveTime)
		dist := formatDistance(s.Distance)

		fmt.Printf("%-4d %-28s %-28s %8s %8s\n", i+1, name, addr, driveTime, dist)
	}

	fmt.Println(strings.Repeat("=", 80))
	fmt.Printf("Total: %d locations\n", len(stores))
}

func formatDuration(seconds float64) string {
	if seconds <= 0 {
		return "--"
	}
	mins := int(math.Round(seconds / 60))
	if mins < 60 {
		return fmt.Sprintf("%d min", mins)
	}
	h := mins / 60
	m := mins % 60
	return fmt.Sprintf("%dh %dm", h, m)
}

func formatDistance(meters float64) string {
	if meters <= 0 {
		return "--"
	}
	km := meters / 1000
	if km < 1 {
		return fmt.Sprintf("%dm", int(meters))
	}
	return fmt.Sprintf("%.1f km", km)
}

func truncate(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen-1] + "…"
}

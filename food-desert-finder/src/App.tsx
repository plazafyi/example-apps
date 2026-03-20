import { useState, useCallback } from "react";
import DeckMap from "./components/DeckMap";
import SearchBar from "./components/SearchBar";
import StatsPanel from "./components/StatsPanel";
import Legend from "./components/Legend";
import { geocodeCity, findGroceryStores } from "./lib/plaza";
import { generateGrid, computeStats } from "./lib/analysis";
import type {
  AnalysisResult,
  LoadingStage,
  GridCell,
  StoreLocation,
} from "./types";
import "./App.css";

export default function App() {
  const [stage, setStage] = useState<LoadingStage>("idle");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [grid, setGrid] = useState<GridCell[]>([]);
  const [stores, setStores] = useState<StoreLocation[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = useCallback(async (query: string) => {
    setError(null);
    setStage("geocoding");

    try {
      const city = await geocodeCity(query);
      setCenter([city.lng, city.lat]);
      setStage("finding-stores");

      const foundStores = await findGroceryStores(city.lat, city.lng);
      setStores(foundStores);
      setStage("analyzing");

      const gridCells = generateGrid(city.lat, city.lng, foundStores);
      setGrid(gridCells);
      setStage("rendering");

      const stats = computeStats(foundStores, gridCells);
      setResult({ city, stores: foundStores, grid: gridCells, stats });
      setStage("complete");
    } catch (err) {
      console.error("Analysis failed:", err);
      setError(err instanceof Error ? err.message : "Analysis failed");
      setStage("error");
    }
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <h1 className="brand-title">
            <span className="brand-icon">&#x1F30D;</span>
            Food Desert Finder
          </h1>
          <span className="brand-tag">
            Powered by{" "}
            <a href="https://plaza.fyi" target="_blank" rel="noopener">
              Plaza
            </a>
          </span>
        </div>
        <SearchBar onSearch={handleSearch} stage={stage} />
      </header>

      <main className="app-main">
        <DeckMap center={center} grid={grid} stores={stores} />

        {result && (
          <StatsPanel cityName={result.city.name} stats={result.stats} />
        )}

        {(grid.length > 0 || stage === "idle") && <Legend />}

        {error && (
          <div className="error-banner">
            <span>&#x26A0;&#xFE0F; {error}</span>
            <button onClick={() => setError(null)} className="error-dismiss">
              &times;
            </button>
          </div>
        )}

        {stage === "idle" && !result && (
          <div className="hero-overlay">
            <div className="hero-content">
              <h2>Visualize grocery access in any city on Earth</h2>
              <p>
                Search for a city to see 3D food desert analysis using real-time
                OpenStreetMap data from Plaza's full-planet Overpass QL API.
              </p>
              <p className="hero-subtext">
                Red columns indicate food deserts. Click any column for a
                15-minute walking isochrone.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

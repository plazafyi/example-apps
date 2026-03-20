import { useState } from "react";
import type { LoadingStage } from "../types";

interface SearchBarProps {
  onSearch: (query: string) => void;
  stage: LoadingStage;
}

const STAGE_MESSAGES: Record<LoadingStage, string> = {
  idle: "",
  geocoding: "Geocoding city...",
  "finding-stores": "Searching for grocery stores across the planet...",
  analyzing: "Analyzing food access patterns...",
  rendering: "Building visualization...",
  complete: "",
  error: "Something went wrong",
};

const EXAMPLE_CITIES = [
  "Detroit",
  "Tokyo",
  "Lagos",
  "London",
  "Mexico City",
  "Mumbai",
];

export default function SearchBar({ onSearch, stage }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const isLoading =
    stage !== "idle" && stage !== "complete" && stage !== "error";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && !isLoading) {
      onSearch(query.trim());
    }
  };

  return (
    <div className="search-container">
      <form onSubmit={handleSubmit} className="search-form">
        <div className="search-input-wrapper">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any city in the world..."
            className="search-input"
            disabled={isLoading}
          />
          <button
            type="submit"
            className="search-button"
            disabled={isLoading || !query.trim()}
          >
            {isLoading ? <span className="spinner" /> : "Analyze"}
          </button>
        </div>
      </form>

      {isLoading && (
        <div className="loading-status">
          <div className="loading-dots">
            <span />
            <span />
            <span />
          </div>
          <span>{STAGE_MESSAGES[stage]}</span>
        </div>
      )}

      {stage === "idle" && (
        <div className="example-cities">
          <span className="example-label">Try:</span>
          {EXAMPLE_CITIES.map((city) => (
            <button
              key={city}
              className="example-chip"
              onClick={() => {
                setQuery(city);
                onSearch(city);
              }}
            >
              {city}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

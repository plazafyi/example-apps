import { useState, useCallback } from "react";
import CafeMap from "./components/CafeMap.jsx";
import CafeList from "./components/CafeList.jsx";
import { geocode, findCafes, getWalkTimes } from "./lib/plaza.js";

export default function App() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [center, setCenter] = useState(null);
  const [cafes, setCafes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!address.trim()) return;

    setLoading(true);
    setError(null);
    setCafes([]);
    setSelectedId(null);

    try {
      const location = await geocode(address);
      setCenter(location);

      const nearbyCafes = await findCafes(location.lat, location.lng);
      if (nearbyCafes.length === 0) {
        setError("No cafes with outdoor seating found within 800m.");
        setLoading(false);
        return;
      }

      const cafesWithTimes = await getWalkTimes(
        location.lat,
        location.lng,
        nearbyCafes,
      );
      setCafes(cafesWithTimes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = useCallback((id) => {
    setSelectedId(id);
  }, []);

  return (
    <div className="app">
      <CafeMap
        center={center}
        cafes={cafes}
        selectedId={selectedId}
        onSelect={handleSelect}
      />
      <div className="panel">
        <h1>Cafe Finder</h1>
        <p className="subtitle">
          Find cafes with outdoor seating near any address
        </p>
        <form onSubmit={handleSearch}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Enter an address..."
            disabled={loading}
          />
          <button type="submit" disabled={loading || !address.trim()}>
            {loading ? "Searching..." : "Search"}
          </button>
        </form>
        {error && <div className="error">{error}</div>}
        <CafeList
          cafes={cafes}
          selectedId={selectedId}
          onSelect={handleSelect}
        />
      </div>
    </div>
  );
}

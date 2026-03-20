const express = require("express");
const path = require("path");

const app = express();
const PORT = 3000;

const PLAZA_API_KEY = process.env.PLAZA_API_KEY;
const PLAZA_BASE = "https://api.plaza.fyi/v1";

if (!PLAZA_API_KEY) {
  console.error("Error: PLAZA_API_KEY environment variable is required");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${PLAZA_API_KEY}`,
  "Content-Type": "application/json",
};

async function plazaGet(endpoint) {
  const res = await fetch(`${PLAZA_BASE}${endpoint}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Plaza API error ${res.status}: ${text}`);
  }
  return res.json();
}

async function plazaOverpass(query) {
  const res = await fetch(`${PLAZA_BASE}/overpass`, {
    method: "POST",
    headers,
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Plaza Overpass error ${res.status}: ${text}`);
  }
  return res.json();
}

const AMENITY_CATEGORIES = [
  { label: "Restaurants", tag: "restaurant" },
  { label: "Cafes", tag: "cafe" },
  { label: "Bars & Pubs", tag: "bar|pub" },
  { label: "Fast Food", tag: "fast_food" },
  { label: "Schools", tag: "school" },
  { label: "Universities", tag: "university" },
  { label: "Hospitals", tag: "hospital" },
  { label: "Pharmacies", tag: "pharmacy" },
  { label: "Parks", tag: "park" },
  { label: "Libraries", tag: "library" },
  { label: "Places of Worship", tag: "place_of_worship" },
  { label: "Banks", tag: "bank" },
  { label: "Post Offices", tag: "post_office" },
  { label: "Fuel Stations", tag: "fuel" },
];

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/city", async (req, res) => {
  const cityName = req.query.name;
  if (!cityName) {
    return res.status(400).json({ error: "Missing 'name' query parameter" });
  }

  try {
    // 1. Geocode the city
    const geoResult = await plazaGet(
      `/geocode?q=${encodeURIComponent(cityName)}&limit=1&layer=admin`
    );

    if (
      !geoResult.features ||
      geoResult.features.length === 0
    ) {
      return res.status(404).json({ error: `City not found: ${cityName}` });
    }

    const feature = geoResult.features[0];
    const [lng, lat] = feature.geometry.coordinates;
    const resolvedName =
      feature.properties.name || feature.properties.display_name || cityName;

    // 2. Count amenities via Overpass
    const amenityPromises = AMENITY_CATEGORIES.map(async (cat) => {
      const tags = cat.tag.split("|");
      const tagFilter = tags
        .map((t) => `["amenity"="${t}"]`)
        .join("");
      // For parks, use leisure instead of amenity
      let query;
      if (cat.tag === "park") {
        query = `[out:json];(node["leisure"="park"](around:5000,${lat},${lng});way["leisure"="park"](around:5000,${lat},${lng}););out count;`;
      } else {
        query = `[out:json];(node${tagFilter}(around:5000,${lat},${lng});way${tagFilter}(around:5000,${lat},${lng}););out count;`;
      }
      try {
        const result = await plazaOverpass(query);
        const count = result.features ? result.features.length : 0;
        return { label: cat.label, count };
      } catch {
        return { label: cat.label, count: 0 };
      }
    });

    // 3. Find landmarks
    const landmarkQuery = `[out:json];(node["tourism"~"attraction|museum|monument"](around:5000,${lat},${lng});way["tourism"~"attraction|museum|monument"](around:5000,${lat},${lng}););out body 50;`;
    const landmarkPromise = plazaOverpass(landmarkQuery).catch(() => ({
      features: [],
    }));

    // 4. Analyze shops
    const shopQuery = `[out:json];(node["shop"](around:5000,${lat},${lng});way["shop"](around:5000,${lat},${lng}););out body;`;
    const shopPromise = plazaOverpass(shopQuery).catch(() => ({
      features: [],
    }));

    const [amenities, landmarkResult, shopResult] = await Promise.all([
      Promise.all(amenityPromises),
      landmarkPromise,
      shopPromise,
    ]);

    // Process landmarks
    const landmarks = (landmarkResult.features || [])
      .map((f) => ({
        name: f.properties.name || "Unnamed",
        type: f.properties.tourism || "attraction",
      }))
      .filter((l) => l.name !== "Unnamed")
      .slice(0, 30);

    // Process shops
    const shopFeatures = shopResult.features || [];
    const shopBreakdown = {};
    for (const f of shopFeatures) {
      const type = f.properties.shop || "other";
      shopBreakdown[type] = (shopBreakdown[type] || 0) + 1;
    }
    const breakdown = Object.entries(shopBreakdown)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    res.json({
      city: resolvedName,
      lat,
      lng,
      amenities,
      landmarks,
      shops: {
        total: shopFeatures.length,
        breakdown,
      },
    });
  } catch (err) {
    console.error("Error processing city:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`City Explorer running at http://localhost:${PORT}`);
});

module.exports = server;

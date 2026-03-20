import type {
  CategoryDefinition,
  CategoryScore,
  DistanceZone,
  GeoJSONFeature,
  WalkabilityReport,
} from "./types.js";
import { geocode, overpassQuery } from "./plaza.js";

// Zone radii in meters
const ZONE_RADII: Record<DistanceZone, number> = {
  near: 400, // ~5 min walk
  medium: 800, // ~10 min walk
  far: 1200, // ~15 min walk
};

// Distance decay multipliers
const ZONE_MULTIPLIERS: Record<DistanceZone, number> = {
  near: 3,
  medium: 2,
  far: 1,
};

const CATEGORIES: CategoryDefinition[] = [
  {
    name: "Grocery",
    weight: 20,
    tags: [
      "shop=supermarket",
      "shop=convenience",
      "shop=grocery",
      "shop=greengrocer",
    ],
  },
  {
    name: "Transit",
    weight: 20,
    tags: [
      "highway=bus_stop",
      "public_transport=stop_position",
      "railway=station",
      "railway=tram_stop",
      "amenity=bus_station",
    ],
  },
  {
    name: "Dining",
    weight: 15,
    tags: [
      "amenity=restaurant",
      "amenity=cafe",
      "amenity=fast_food",
      "amenity=bar",
    ],
  },
  {
    name: "Parks",
    weight: 15,
    tags: [
      "leisure=park",
      "leisure=playground",
      "leisure=garden",
      "leisure=nature_reserve",
    ],
  },
  {
    name: "Schools",
    weight: 15,
    tags: [
      "amenity=school",
      "amenity=kindergarten",
      "amenity=library",
      "amenity=college",
    ],
  },
  {
    name: "Errands",
    weight: 15,
    tags: [
      "amenity=bank",
      "amenity=pharmacy",
      "amenity=post_office",
      "shop=laundry",
      "amenity=doctors",
      "amenity=dentist",
    ],
  },
];

function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function classifyZone(distance: number): DistanceZone | null {
  if (distance <= ZONE_RADII.near) return "near";
  if (distance <= ZONE_RADII.medium) return "medium";
  if (distance <= ZONE_RADII.far) return "far";
  return null;
}

function buildOverpassQuery(lat: number, lng: number, tags: string[]): string {
  const radius = ZONE_RADII.far;
  const unions = tags
    .map((tag) => {
      const [key, value] = tag.split("=");
      return `node["${key}"="${value}"](around:${radius},${lat},${lng});`;
    })
    .join("");

  return `[out:json];(${unions});out body;`;
}

function getFeatureCoords(feature: GeoJSONFeature): [number, number] | null {
  if (feature.geometry.type === "Point") {
    const coords = feature.geometry.coordinates as number[];
    return [coords[1], coords[0]]; // [lat, lng]
  }
  return null;
}

function scoreCategoryRaw(weightedCount: number): number {
  // Diminishing returns: each additional amenity contributes less
  // Score = 100 * (1 - e^(-weightedCount / scale))
  const scale = 15;
  return Math.min(100, 100 * (1 - Math.exp(-weightedCount / scale)));
}

function getRating(score: number): string {
  if (score >= 90) return "Walker's Paradise";
  if (score >= 70) return "Very Walkable";
  if (score >= 50) return "Somewhat Walkable";
  if (score >= 25) return "Car-Dependent";
  return "Almost All Errands Require a Car";
}

export async function calculateWalkability(
  address: string,
): Promise<WalkabilityReport> {
  // Geocode the address
  const location = await geocode(address);
  const { lat, lng, name: resolvedName } = location;

  // Query all categories in parallel
  const categoryResults = await Promise.all(
    CATEGORIES.map(async (cat) => {
      const query = buildOverpassQuery(lat, lng, cat.tags);
      try {
        const result = await overpassQuery(query);
        return { category: cat, features: result.features || [] };
      } catch {
        return { category: cat, features: [] as GeoJSONFeature[] };
      }
    }),
  );

  // Score each category
  const categoryScores: CategoryScore[] = categoryResults.map(
    ({ category, features }) => {
      const counts = { near: 0, medium: 0, far: 0, total: 0 };

      for (const feature of features) {
        const coords = getFeatureCoords(feature);
        if (!coords) continue;

        const distance = haversineDistance(lat, lng, coords[0], coords[1]);
        const zone = classifyZone(distance);
        if (zone) {
          counts[zone]++;
          counts.total++;
        }
      }

      // Weighted count with distance decay
      const weightedCount =
        counts.near * ZONE_MULTIPLIERS.near +
        counts.medium * ZONE_MULTIPLIERS.medium +
        counts.far * ZONE_MULTIPLIERS.far;

      const score = scoreCategoryRaw(weightedCount);
      const weightedScore = (score * category.weight) / 100;

      return {
        name: category.name,
        weight: category.weight,
        score: Math.round(score),
        weightedScore,
        counts,
      };
    },
  );

  const totalScore = Math.round(
    categoryScores.reduce((sum, c) => sum + c.weightedScore, 0),
  );

  return {
    address,
    resolvedName,
    lat,
    lng,
    categories: categoryScores,
    totalScore,
    rating: getRating(totalScore),
  };
}

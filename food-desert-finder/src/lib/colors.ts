/**
 * Color scale for food access visualization.
 * Green (excellent) -> Yellow (moderate) -> Red (desert) -> Dark red (severe)
 */

type RGB = [number, number, number];

const EXCELLENT: RGB = [34, 197, 94]; // #22c55e
const GOOD: RGB = [132, 204, 22]; // #84cc16
const MODERATE: RGB = [234, 179, 8]; // #eab308
const DESERT: RGB = [239, 68, 68]; // #ef4444
const SEVERE: RGB = [153, 27, 27]; // #991b1b

function lerp(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/**
 * Get color for a given distance to nearest store.
 * 0m = bright green, 800m = yellow, 1609m = red, 3000m+ = dark red
 */
export function getAccessColor(distanceM: number): RGB {
  if (distanceM <= 400) return EXCELLENT;
  if (distanceM <= 800) return lerp(EXCELLENT, GOOD, (distanceM - 400) / 400);
  if (distanceM <= 1200) return lerp(GOOD, MODERATE, (distanceM - 800) / 400);
  if (distanceM <= 1609)
    return lerp(MODERATE, DESERT, (distanceM - 1200) / 409);
  if (distanceM <= 3218) return lerp(DESERT, SEVERE, (distanceM - 1609) / 1609);
  return SEVERE;
}

/**
 * Get column elevation for a given distance. Taller = worse access.
 */
export function getElevation(distanceM: number): number {
  const maxHeight = 2000;
  const normalized = Math.min(distanceM / 3500, 1);
  // Exponential curve so deserts really pop
  return normalized * normalized * maxHeight + 20;
}

export const LEGEND_STOPS = [
  { label: "< 400m", color: "rgb(34, 197, 94)", description: "Excellent" },
  { label: "400-800m", color: "rgb(132, 204, 22)", description: "Good" },
  { label: "800-1200m", color: "rgb(234, 179, 8)", description: "Moderate" },
  {
    label: "1200-1609m",
    color: "rgb(239, 68, 68)",
    description: "Food desert",
  },
  { label: "> 1 mile", color: "rgb(153, 27, 27)", description: "Severe" },
];

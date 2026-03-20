import type { AuditResult, CategoryBreakdown, ScoredAudit } from "./types.js";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function scoreLanes(audit: AuditResult): CategoryBreakdown {
  const maxPoints = 35;
  // Scoring: up to 35 points. 20+ bike lanes = full score, diminishing returns
  const raw = Math.min(1, audit.lanes.count / 20);
  const score = Math.round(raw * maxPoints);

  const typeEntries = Object.entries(audit.lanes.types)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t, c]) => `${t}: ${c}`)
    .join(", ");

  return {
    name: "Bike Lanes",
    maxPoints,
    score,
    detail: `${audit.lanes.count} routes found${typeEntries ? ` (${typeEntries})` : ""}`,
  };
}

function scoreParking(audit: AuditResult): CategoryBreakdown {
  const maxPoints = 20;
  // 30+ parking spots = full score
  const raw = Math.min(1, audit.parking.count / 30);
  const score = Math.round(raw * maxPoints);

  const details: string[] = [`${audit.parking.count} locations`];
  if (audit.parking.totalCapacity > 0) {
    details.push(`${audit.parking.totalCapacity} total capacity`);
  }
  if (audit.parking.coveredCount > 0) {
    details.push(`${audit.parking.coveredCount} covered`);
  }

  return {
    name: "Bike Parking",
    maxPoints,
    score,
    detail: details.join(", "),
  };
}

function scoreRepair(audit: AuditResult): CategoryBreakdown {
  const maxPoints = 15;
  // 5+ repair/shop locations = full score
  const raw = Math.min(1, audit.repair.total / 5);
  const score = Math.round(raw * maxPoints);

  return {
    name: "Repair & Shops",
    maxPoints,
    score,
    detail: `${audit.repair.repairStations} repair stations, ${audit.repair.bikeShops} bike shops`,
  };
}

function scoreSharing(audit: AuditResult): CategoryBreakdown {
  const maxPoints = 15;
  // 10+ sharing docks = full score
  const raw = Math.min(1, audit.sharing.count / 10);
  const score = Math.round(raw * maxPoints);

  const ops = Object.entries(audit.sharing.operators)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([op, c]) => `${op}: ${c}`)
    .join(", ");

  return {
    name: "Bike Sharing",
    maxPoints,
    score,
    detail: `${audit.sharing.count} docks${ops ? ` (${ops})` : ""}`,
  };
}

function scoreSignals(audit: AuditResult): CategoryBreakdown {
  const maxPoints = 10;
  // 5+ bike signals = full score
  const raw = Math.min(1, audit.signals.bikeSignals / 5);
  const score = Math.round(raw * maxPoints);

  return {
    name: "Bike Signals",
    maxPoints,
    score,
    detail: `${audit.signals.bikeSignals} bike-specific traffic signals`,
  };
}

function scoreBarriers(audit: AuditResult): CategoryBreakdown {
  const maxPoints = -5;
  // Penalty: more busy roads without bike infra = worse
  // 20+ unprotected busy roads = full penalty
  const raw = Math.min(1, audit.barriers.busyRoadsWithoutBikeInfra / 20);
  const score = -Math.round(raw * 5);

  return {
    name: "Busy Road Penalty",
    maxPoints,
    score,
    detail: `${audit.barriers.busyRoadsWithoutBikeInfra} busy roads without bike infrastructure`,
  };
}

function getRating(score: number): string {
  if (score >= 80) return "Excellent Bike Infrastructure";
  if (score >= 60) return "Good Bike Infrastructure";
  if (score >= 40) return "Moderate Bike Infrastructure";
  if (score >= 20) return "Below Average";
  return "Poor Bike Infrastructure";
}

export function scoreAudit(audit: AuditResult): ScoredAudit {
  const categories: CategoryBreakdown[] = [
    scoreLanes(audit),
    scoreParking(audit),
    scoreRepair(audit),
    scoreSharing(audit),
    scoreSignals(audit),
    scoreBarriers(audit),
  ];

  const rawTotal = categories.reduce((sum, c) => sum + c.score, 0);
  const totalScore = clamp(rawTotal, 0, 100);

  return {
    audit,
    categories,
    totalScore,
    rating: getRating(totalScore),
  };
}

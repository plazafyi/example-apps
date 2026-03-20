import { calculateWalkability } from "./scorer.js";
import type { WalkabilityReport } from "./types.js";

function printBar(value: number, maxWidth: number = 30): string {
  const filled = Math.round((value / 100) * maxWidth);
  return "\u2588".repeat(filled) + "\u2591".repeat(maxWidth - filled);
}

function formatReport(report: WalkabilityReport): string {
  const lines: string[] = [];

  lines.push("");
  lines.push("=".repeat(60));
  lines.push("  WALKABILITY REPORT");
  lines.push("=".repeat(60));
  lines.push("");
  lines.push(`  Address:  ${report.resolvedName}`);
  lines.push(`  Location: ${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}`);
  lines.push("");
  lines.push("-".repeat(60));
  lines.push("  CATEGORY BREAKDOWN");
  lines.push("-".repeat(60));
  lines.push("");

  for (const cat of report.categories) {
    const label = cat.name.padEnd(10);
    const bar = printBar(cat.score, 25);
    const scoreStr = String(cat.score).padStart(3);
    const weightStr = `(wt: ${cat.weight})`;
    lines.push(`  ${label} ${bar} ${scoreStr}/100  ${weightStr}`);

    const { near, medium, far } = cat.counts;
    lines.push(
      `             5min: ${near}  10min: ${medium}  15min: ${far}  total: ${cat.counts.total}`,
    );
    lines.push("");
  }

  lines.push("-".repeat(60));
  lines.push("");

  const scoreBar = printBar(report.totalScore, 30);
  lines.push(`  WALKABILITY SCORE: ${report.totalScore}/100`);
  lines.push(`  ${scoreBar}`);
  lines.push("");
  lines.push(`  Rating: ${report.rating}`);
  lines.push("");
  lines.push("=".repeat(60));

  return lines.join("\n");
}

async function main(): Promise<void> {
  const address = process.argv.slice(2).join(" ");

  if (!address) {
    console.error("Usage: npx tsx src/index.ts <address>");
    console.error('Example: npx tsx src/index.ts "350 5th Ave, New York, NY"');
    process.exit(1);
  }

  if (!process.env.PLAZA_API_KEY) {
    console.error("Error: PLAZA_API_KEY environment variable is required");
    process.exit(1);
  }

  console.log(`\nAnalyzing walkability for: ${address}`);
  console.log("Fetching data from Plaza API...\n");

  const report = await calculateWalkability(address);
  console.log(formatReport(report));
}

main().catch((err: Error) => {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
});

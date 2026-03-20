import { runAudit } from "./audit.js";
import { scoreAudit } from "./scorer.js";
import type { ScoredAudit } from "./types.js";

function printBar(value: number, max: number, width: number = 20): string {
  const effectiveMax = Math.abs(max);
  const effectiveValue = Math.abs(value);
  const filled =
    effectiveMax > 0 ? Math.round((effectiveValue / effectiveMax) * width) : 0;
  if (value < 0) {
    return (
      "\u2591".repeat(width - filled) + "\u2588".repeat(filled) + " (penalty)"
    );
  }
  return "\u2588".repeat(filled) + "\u2591".repeat(width - filled);
}

function formatSingleReport(scored: ScoredAudit): string {
  const lines: string[] = [];
  const { audit, categories, totalScore, rating } = scored;

  lines.push("");
  lines.push("=".repeat(64));
  lines.push(`  BIKE INFRASTRUCTURE AUDIT: ${audit.name}`);
  lines.push("=".repeat(64));
  lines.push(`  Location: ${audit.lat.toFixed(5)}, ${audit.lng.toFixed(5)}`);
  lines.push(`  Radius: 1000m`);
  lines.push("");

  for (const cat of categories) {
    const label = cat.name.padEnd(20);
    const bar = printBar(cat.score, cat.maxPoints);
    const pts =
      cat.score >= 0 ? `${cat.score}/${cat.maxPoints}` : `${cat.score}`;
    lines.push(`  ${label} ${bar}  ${pts.padStart(6)}`);
    lines.push(`  ${"".padEnd(20)} ${cat.detail}`);
    lines.push("");
  }

  lines.push("-".repeat(64));
  const totalBar = printBar(totalScore, 100, 30);
  lines.push(`  TOTAL SCORE: ${totalScore}/100`);
  lines.push(`  ${totalBar}`);
  lines.push(`  Rating: ${rating}`);
  lines.push("=".repeat(64));

  return lines.join("\n");
}

function formatComparison(a: ScoredAudit, b: ScoredAudit): string {
  const lines: string[] = [];

  lines.push("");
  lines.push("=".repeat(72));
  lines.push("  BIKE INFRASTRUCTURE COMPARISON");
  lines.push("=".repeat(72));
  lines.push("");

  // Header
  const nameA =
    a.audit.name.length > 22 ? a.audit.name.substring(0, 22) : a.audit.name;
  const nameB =
    b.audit.name.length > 22 ? b.audit.name.substring(0, 22) : b.audit.name;

  lines.push(
    `  ${"Category".padEnd(20)} ${nameA.padEnd(24)} ${nameB.padEnd(24)} Winner`,
  );
  lines.push("  " + "-".repeat(68));

  // Build parallel category maps
  const catMapA = new Map(a.categories.map((c) => [c.name, c]));
  const catMapB = new Map(b.categories.map((c) => [c.name, c]));

  for (const catA of a.categories) {
    const catB = catMapB.get(catA.name);
    if (!catB) continue;

    const scoreA =
      catA.score >= 0 ? `${catA.score}/${catA.maxPoints}` : `${catA.score}`;
    const scoreB =
      catB.score >= 0 ? `${catB.score}/${catB.maxPoints}` : `${catB.score}`;

    let winner = "Tie";
    if (catA.name === "Busy Road Penalty") {
      // Lower penalty is better
      if (catA.score > catB.score) winner = nameA;
      else if (catB.score > catA.score) winner = nameB;
    } else {
      if (catA.score > catB.score) winner = nameA;
      else if (catB.score > catA.score) winner = nameB;
    }

    lines.push(
      `  ${catA.name.padEnd(20)} ${scoreA.padEnd(24)} ${scoreB.padEnd(24)} ${winner}`,
    );
  }

  lines.push("  " + "-".repeat(68));

  const totalA = `${a.totalScore}/100`;
  const totalB = `${b.totalScore}/100`;
  let overallWinner = "Tie";
  if (a.totalScore > b.totalScore) overallWinner = nameA;
  else if (b.totalScore > a.totalScore) overallWinner = nameB;

  lines.push(
    `  ${"TOTAL".padEnd(20)} ${totalA.padEnd(24)} ${totalB.padEnd(24)} ${overallWinner}`,
  );
  lines.push("");
  lines.push(`  ${nameA}: ${a.rating}`);
  lines.push(`  ${nameB}: ${b.rating}`);
  lines.push("=".repeat(72));

  return lines.join("\n");
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("Usage:");
    console.error('  npx tsx src/index.ts "Williamsburg, Brooklyn"');
    console.error(
      '  npx tsx src/index.ts "Williamsburg, Brooklyn" "Midtown Manhattan"',
    );
    process.exit(1);
  }

  if (!process.env.PLAZA_API_KEY) {
    console.error("Error: PLAZA_API_KEY environment variable is required");
    process.exit(1);
  }

  const address1 = args[0];
  const address2 = args.length > 1 ? args[1] : null;

  console.log("\nBike Infrastructure Audit");
  console.log("Fetching data from Plaza API...\n");

  if (address2) {
    // Run both audits in parallel
    const [audit1, audit2] = await Promise.all([
      runAudit(address1),
      runAudit(address2),
    ]);

    const scored1 = scoreAudit(audit1);
    const scored2 = scoreAudit(audit2);

    // Print individual reports
    console.log(formatSingleReport(scored1));
    console.log(formatSingleReport(scored2));

    // Print comparison
    console.log(formatComparison(scored1, scored2));
  } else {
    const audit = await runAudit(address1);
    const scored = scoreAudit(audit);
    console.log(formatSingleReport(scored));
  }
}

main().catch((err: Error) => {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
});

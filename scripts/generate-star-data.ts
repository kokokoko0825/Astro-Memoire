/**
 * Star Data Generation Script
 *
 * Downloads HYG Database v4 and processes it into an optimized JSON format
 * for the Astro-Memoire app.
 *
 * Usage: npx tsx scripts/generate-star-data.ts
 */

import { parse } from "csv-parse/sync";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";
const HYG_URL =
  "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv";
const OUTPUT_PATH = path.join(__dirname, "../assets/data/stars.json");
const MAX_MAGNITUDE = 6.5; // Naked eye limit (~9,000 stars)

interface HygRow {
  id: string;
  hip: string;
  proper: string;
  ra: string;
  dec: string;
  mag: string;
  spect: string;
  ci: string; // B-V color index
  con: string;
}

interface StarEntry {
  id: number;
  hip: number | null;
  ra: number; // degrees (0-360)
  dec: number; // degrees (-90 to +90)
  mag: number;
  spect: string;
  bv: number | null;
  con: string;
  name: string | null;
}

function download(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const makeRequest = (targetUrl: string, redirectCount = 0) => {
      if (redirectCount > 5) {
        reject(new Error("Too many redirects"));
        return;
      }
      const protocol = targetUrl.startsWith("https") ? https : require("http");
      protocol
        .get(targetUrl, (res: any) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            makeRequest(res.headers.location, redirectCount + 1);
            return;
          }
          if (res.statusCode !== 200) {
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
          res.on("error", reject);
        })
        .on("error", reject);
    };
    makeRequest(url);
  });
}

async function main() {
  console.log("Downloading HYG Database v4.1...");
  const csv = await download(HYG_URL);
  console.log(`Downloaded ${(csv.length / 1024 / 1024).toFixed(1)}MB`);

  console.log("Parsing CSV...");
  const records: HygRow[] = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  console.log(`Parsed ${records.length} total records`);

  console.log(`Filtering to magnitude <= ${MAX_MAGNITUDE}...`);
  const stars: StarEntry[] = [];

  for (const row of records) {
    const mag = parseFloat(row.mag);
    if (isNaN(mag) || mag > MAX_MAGNITUDE) continue;

    const raHours = parseFloat(row.ra);
    const dec = parseFloat(row.dec);
    if (isNaN(raHours) || isNaN(dec)) continue;

    // Convert RA from decimal hours (0-24) to degrees (0-360)
    const raDeg = raHours * 15.0;

    const hip = row.hip ? parseInt(row.hip, 10) : null;
    const bv = row.ci ? parseFloat(row.ci) : null;

    stars.push({
      id: parseInt(row.id, 10),
      hip: hip && !isNaN(hip) ? hip : null,
      ra: Math.round(raDeg * 10000) / 10000, // 4 decimal places
      dec: Math.round(dec * 10000) / 10000,
      mag: Math.round(mag * 100) / 100,
      spect: (row.spect || "").substring(0, 2),
      bv: bv !== null && !isNaN(bv) ? Math.round(bv * 1000) / 1000 : null,
      con: row.con || "",
      name: row.proper || null,
    });
  }

  // Sort by magnitude (brightest first)
  stars.sort((a, b) => a.mag - b.mag);

  console.log(`Filtered to ${stars.length} stars (mag <= ${MAX_MAGNITUDE})`);

  // Statistics
  const named = stars.filter((s) => s.name).length;
  const withHip = stars.filter((s) => s.hip).length;
  const constellations = new Set(stars.map((s) => s.con).filter(Boolean));

  console.log(`  Named stars: ${named}`);
  console.log(`  With HIP ID: ${withHip}`);
  console.log(`  Constellations represented: ${constellations.size}`);
  console.log(`  Brightest: mag ${stars[0].mag} (${stars[0].name})`);
  console.log(`  Faintest: mag ${stars[stars.length - 1].mag}`);

  // Ensure output directory exists
  const outputDir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Write JSON
  const json = JSON.stringify(stars);
  fs.writeFileSync(OUTPUT_PATH, json, "utf-8");
  console.log(
    `\nWritten to ${OUTPUT_PATH} (${(json.length / 1024).toFixed(0)}KB)`
  );
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});

/**
 * Constellation Data Generation Script
 *
 * Downloads constellation line data from d3-celestial and processes it
 * into a simplified format for the Astro-Memoire app.
 *
 * Usage: npx tsx scripts/generate-constellation-data.ts
 */

import * as fs from "fs";
import * as path from "path";
import * as https from "https";

const CONSTELLATION_LINES_URL =
  "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.lines.json";
const OUTPUT_PATH = path.join(
  __dirname,
  "../assets/data/constellation-lines.json"
);

interface GeoJSONFeature {
  type: string;
  id: string;
  properties: {
    n: string; // Name
    [key: string]: any;
  };
  geometry: {
    type: string;
    coordinates: number[][][] | number[][]; // MultiLineString or LineString
  };
}

interface GeoJSONCollection {
  type: string;
  features: GeoJSONFeature[];
}

interface ConstellationLine {
  id: string;
  lines: number[][]; // Array of polylines: [ra1, dec1, ra2, dec2, ...]
}

function download(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const makeRequest = (targetUrl: string, redirectCount = 0) => {
      if (redirectCount > 5) {
        reject(new Error("Too many redirects"));
        return;
      }
      https
        .get(targetUrl, (res) => {
          if (
            res.statusCode &&
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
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

/**
 * Convert GeoJSON longitude (-180 to 180) to RA in degrees (0 to 360).
 * In d3-celestial, longitude = RA but inverted and shifted.
 * The coordinates use: longitude = -RA (in degrees), latitude = Dec
 */
function lonToRA(lon: number): number {
  // d3-celestial uses longitude where positive = West
  // RA increases East, so negate
  let ra = -lon;
  if (ra < 0) ra += 360;
  return Math.round(ra * 10000) / 10000;
}

async function main() {
  console.log("Downloading constellation line data from d3-celestial...");
  const json = await download(CONSTELLATION_LINES_URL);
  const data: GeoJSONCollection = JSON.parse(json);

  console.log(
    `Downloaded ${data.features.length} constellation line features`
  );

  const constellations: ConstellationLine[] = [];

  for (const feature of data.features) {
    const id = feature.id;
    const lines: number[][] = [];

    if (feature.geometry.type === "MultiLineString") {
      const coords = feature.geometry.coordinates as number[][][];
      for (const lineCoords of coords) {
        const polyline: number[] = [];
        for (const [lon, lat] of lineCoords) {
          polyline.push(lonToRA(lon));
          polyline.push(Math.round(lat * 10000) / 10000); // Dec
        }
        lines.push(polyline);
      }
    } else if (feature.geometry.type === "LineString") {
      const coords = feature.geometry.coordinates as number[][];
      const polyline: number[] = [];
      for (const [lon, lat] of coords) {
        polyline.push(lonToRA(lon));
        polyline.push(Math.round(lat * 10000) / 10000);
      }
      lines.push(polyline);
    }

    if (lines.length > 0) {
      constellations.push({ id, lines });
    }
  }

  // Sort alphabetically by ID
  constellations.sort((a, b) => a.id.localeCompare(b.id));

  console.log(`Processed ${constellations.length} constellations`);

  // Statistics
  let totalLines = 0;
  let totalPoints = 0;
  for (const c of constellations) {
    totalLines += c.lines.length;
    for (const line of c.lines) {
      totalPoints += line.length / 2;
    }
  }
  console.log(`  Total line segments: ${totalLines}`);
  console.log(`  Total points: ${totalPoints}`);

  // Ensure output directory
  const outputDir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Write JSON
  const output = JSON.stringify(constellations);
  fs.writeFileSync(OUTPUT_PATH, output, "utf-8");
  console.log(
    `\nWritten to ${OUTPUT_PATH} (${(output.length / 1024).toFixed(0)}KB)`
  );
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});

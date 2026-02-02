/**
 * @module lib/data/loader
 *
 * Loads star catalogue, constellation-line, constellation-name, and
 * star-name data from bundled JSON assets and converts them into the
 * runtime representations used by the rendering pipeline.
 *
 * All data is loaded once and cached in module-level singletons.
 * Callers obtain references through the getter functions
 * ({@link getStarCatalog}, {@link getConstellationLines}, etc.).
 *
 * The star catalogue is stored as a Structure-of-Arrays (SoA)
 * {@link StarCatalog} backed by TypedArrays for cache-friendly,
 * GC-free iteration in the hot rendering loop.
 */

import type { StarCatalog } from '@/lib/astronomy/pipeline';

// ---------------------------------------------------------------------------
// Public interfaces
// ---------------------------------------------------------------------------

/**
 * A single constellation's stick-figure line data.
 *
 * Each entry in {@link lines} is a polyline encoded as a flat number array:
 *
 *   `[ra1, dec1, ra2, dec2, ra3, dec3, ...]`
 *
 * where RA and Dec are in degrees (J2000.0). A constellation may have
 * several disjoint polylines (e.g. Orion's belt vs. body).
 */
export interface ConstellationLine {
  /** IAU three-letter abbreviation (e.g. "Ori"). */
  id: string;
  /** Array of polylines; each polyline is a flat `[ra, dec, ...]` array. */
  lines: number[][];
}

/**
 * Constellation display name in English and Japanese.
 */
export interface ConstellationNameEntry {
  /** IAU three-letter abbreviation (e.g. "Ori"). */
  id: string;
  /** English name (e.g. "Orion"). */
  en: string;
  /** Japanese name (e.g. "オリオン座"). */
  ja: string;
}

/**
 * Named star display name in English and Japanese.
 */
export interface StarNameEntry {
  /** Hipparcos catalogue number. */
  hip: number;
  /** English proper name (e.g. "Sirius"). */
  en: string;
  /** Japanese name (e.g. "シリウス"). */
  ja: string;
}

// ---------------------------------------------------------------------------
// Module-level singletons
// ---------------------------------------------------------------------------

/** Cached SoA star catalogue (TypedArray-backed). */
let catalog: StarCatalog | null = null;

/** Cached constellation stick-figure lines. */
let constellationLines: ConstellationLine[] | null = null;

/** Cached constellation display names. */
let constellationNames: ConstellationNameEntry[] | null = null;

/** Cached star display names. */
let starNames: StarNameEntry[] | null = null;

// ---------------------------------------------------------------------------
// Raw JSON row type (matches generate-star-data.ts output)
// ---------------------------------------------------------------------------

/**
 * Shape of a single entry in `stars.json` as produced by the
 * `generate-star-data.ts` script.
 */
interface RawStarRow {
  id: number;
  hip: number | null;
  ra: number;   // degrees (0-360)
  dec: number;  // degrees (-90 to +90)
  mag: number;
  spect: string;
  bv: number | null;
  con: string;  // IAU abbreviation or ""
  name: string | null;
}

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------

/**
 * Load all bundled data assets and build runtime data structures.
 *
 * This function is **idempotent** -- subsequent calls are no-ops.
 * It uses synchronous `require()` which is resolved at bundle time by
 * Metro / webpack, so the JSON payloads are embedded in the JS bundle
 * and no network requests are made.
 *
 * Processing steps:
 * 1. Load raw JSON arrays via `require()`.
 * 2. Build a constellation abbreviation -> index lookup.
 * 3. Build a HIP id -> star-name index lookup.
 * 4. Populate TypedArrays for the SoA {@link StarCatalog}.
 * 5. Commit all singletons.
 *
 * @throws {Error} If the star data JSON is empty or cannot be parsed.
 */
export async function loadStarCatalog(): Promise<void> {
  if (catalog !== null) return; // already loaded

  // ----- 1. Load raw JSON assets via require() -----
  // Metro resolves these at build time; the JSON is embedded in the bundle.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rawStars: RawStarRow[] = require('@/assets/data/stars.json');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rawConLines: ConstellationLine[] = require('@/assets/data/constellation-lines.json');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rawConNames: ConstellationNameEntry[] = require('@/assets/data/constellation-names.json');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rawStarNames: StarNameEntry[] = require('@/assets/data/star-names.json');

  if (!rawStars || rawStars.length === 0) {
    throw new Error('Star catalogue data is empty or missing');
  }

  // ----- 2. Build constellation abbreviation -> index lookup -----
  const conAbbrevToIdx = new Map<string, number>();
  for (let i = 0; i < rawConNames.length; i++) {
    conAbbrevToIdx.set(rawConNames[i].id, i);
  }

  // ----- 3. Build HIP id -> star-name index lookup -----
  const hipToNameIdx = new Map<number, number>();
  for (let i = 0; i < rawStarNames.length; i++) {
    hipToNameIdx.set(rawStarNames[i].hip, i);
  }

  // ----- 4. Populate SoA TypedArrays -----
  const count = rawStars.length;

  const ra = new Float32Array(count);
  const dec = new Float32Array(count);
  const mag = new Float32Array(count);
  const bv = new Float32Array(count);
  const hip = new Int32Array(count);
  const conIdx = new Uint8Array(count);
  const nameIdx = new Int16Array(count);

  for (let i = 0; i < count; i++) {
    const row = rawStars[i];

    ra[i] = row.ra;
    dec[i] = row.dec;
    mag[i] = row.mag;

    // B-V colour index: store NaN when unavailable so downstream code
    // can test with `isNaN()` without a separate validity array.
    bv[i] = row.bv !== null && row.bv !== undefined ? row.bv : NaN;

    // Hipparcos ID: 0 = no HIP entry (pipeline convention).
    hip[i] = row.hip !== null && row.hip !== undefined ? row.hip : 0;

    // Constellation index: 255 = unassigned (fits in Uint8 and matches
    // the pipeline convention for "no constellation").
    const cIdx = row.con ? conAbbrevToIdx.get(row.con) : undefined;
    conIdx[i] = cIdx !== undefined ? cIdx : 255;

    // Star-name index: -1 = unnamed (pipeline convention).
    const nIdx = row.hip ? hipToNameIdx.get(row.hip) : undefined;
    nameIdx[i] = nIdx !== undefined ? nIdx : -1;
  }

  // ----- 5. Commit singletons -----
  catalog = { count, ra, dec, mag, bv, hip, conIdx, nameIdx };
  constellationLines = rawConLines;
  constellationNames = rawConNames;
  starNames = rawStarNames;
}

// ---------------------------------------------------------------------------
// Getters
// ---------------------------------------------------------------------------

/**
 * Return the loaded SoA star catalogue.
 *
 * @throws {Error} If {@link loadStarCatalog} has not been called yet.
 */
export function getStarCatalog(): StarCatalog {
  if (catalog === null) {
    throw new Error(
      'Star catalogue not loaded. Call loadStarCatalog() before accessing data.',
    );
  }
  return catalog;
}

/**
 * Return the loaded constellation stick-figure lines.
 *
 * @throws {Error} If {@link loadStarCatalog} has not been called yet.
 */
export function getConstellationLines(): ConstellationLine[] {
  if (constellationLines === null) {
    throw new Error(
      'Constellation lines not loaded. Call loadStarCatalog() first.',
    );
  }
  return constellationLines;
}

/**
 * Return the loaded constellation display names (English + Japanese).
 *
 * @throws {Error} If {@link loadStarCatalog} has not been called yet.
 */
export function getConstellationNames(): ConstellationNameEntry[] {
  if (constellationNames === null) {
    throw new Error(
      'Constellation names not loaded. Call loadStarCatalog() first.',
    );
  }
  return constellationNames;
}

/**
 * Return the loaded star display names (English + Japanese).
 *
 * @throws {Error} If {@link loadStarCatalog} has not been called yet.
 */
export function getStarNames(): StarNameEntry[] {
  if (starNames === null) {
    throw new Error(
      'Star names not loaded. Call loadStarCatalog() first.',
    );
  }
  return starNames;
}

/**
 * @module search/engine
 * Search engine for celestial objects: stars, constellations, planets,
 * the Moon, and the Sun.
 *
 * Supports both English and Japanese queries with katakana-to-hiragana
 * normalisation for fuzzy Japanese matching.
 */

// ---------------------------------------------------------------------------
// Public interfaces
// ---------------------------------------------------------------------------

export interface SearchResult {
  type: 'star' | 'constellation' | 'planet' | 'moon' | 'sun';
  /** Key/identifier */
  id: string;
  /** Display name in current language */
  name: string;
  /** Alt in degrees (current position) */
  alt: number;
  /** Az in degrees (current position) */
  az: number;
  /** Visual magnitude (for sorting) */
  magnitude: number;
}

export interface SearchableData {
  starNames: Array<{ hip: number; name_ja: string; name_en: string }>;
  constellationNames: Array<{ abbr: string; name_ja: string; name_en: string }>;
  /** Precomputed star positions: [alt0, az0, alt1, az1, ...] */
  starPositions: Float32Array;
  /** Star catalog magnitudes for sorting */
  starMagnitudes: Float32Array;
  /** Mapping from hip ID to star index */
  hipToIndex: Map<number, number>;
  /** Planet/moon/sun bodies with their current positions */
  solarSystemBodies: Array<{
    name: string;
    alt: number;
    az: number;
    magnitude: number;
  }>;
}

// ---------------------------------------------------------------------------
// Built-in planet/body name map
// ---------------------------------------------------------------------------

const PLANET_NAMES: Record<string, { ja: string; en: string }> = {
  Mercury: { ja: '水星', en: 'Mercury' },
  Venus: { ja: '金星', en: 'Venus' },
  Mars: { ja: '火星', en: 'Mars' },
  Jupiter: { ja: '木星', en: 'Jupiter' },
  Saturn: { ja: '土星', en: 'Saturn' },
  Uranus: { ja: '天王星', en: 'Uranus' },
  Neptune: { ja: '海王星', en: 'Neptune' },
  Moon: { ja: '月', en: 'Moon' },
  Sun: { ja: '太陽', en: 'Sun' },
};

// ---------------------------------------------------------------------------
// Query normalisation
// ---------------------------------------------------------------------------

/**
 * Normalises a search query for matching:
 * - Trims leading/trailing whitespace
 * - Converts to lowercase
 * - Converts katakana to hiragana (for unified Japanese matching)
 *
 * Katakana range U+30A1..U+30F6 maps to hiragana U+3041..U+3096 by
 * subtracting 0x60 from each code point.
 */
export function normalizeQuery(query: string): string {
  const trimmed = query.trim().toLowerCase();
  let result = '';
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    // Katakana U+30A1 (12449) .. U+30F6 (12534)
    if (code >= 0x30a1 && code <= 0x30f6) {
      result += String.fromCharCode(code - 0x60);
    } else {
      result += trimmed[i];
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Body type derived from the PLANET_NAMES key. */
function bodyType(
  name: string,
): 'planet' | 'moon' | 'sun' {
  if (name === 'Moon') return 'moon';
  if (name === 'Sun') return 'sun';
  return 'planet';
}

interface ScoredResult extends SearchResult {
  /** true when the match is a prefix match (sorts higher). */
  _prefix: boolean;
}

// ---------------------------------------------------------------------------
// Main search function
// ---------------------------------------------------------------------------

/**
 * Search across stars, constellations, and solar-system bodies.
 *
 * Matching strategy:
 *  - Both prefix and "contains" matching are supported.
 *  - Prefix matches are ranked above contains matches.
 *  - Within each group results are sorted by magnitude (brightest first).
 *
 * @param query      - User-entered search string
 * @param data       - Precomputed searchable data bundle
 * @param language   - Display language ('ja' or 'en')
 * @param maxResults - Maximum number of results to return (default 20)
 * @returns Sorted array of {@link SearchResult}
 */
export function searchCelestialObjects(
  query: string,
  data: SearchableData,
  language: 'ja' | 'en',
  maxResults: number = 20,
): SearchResult[] {
  const normalised = normalizeQuery(query);
  if (normalised.length === 0) return [];

  const scored: ScoredResult[] = [];

  // --- Star names ---
  for (const star of data.starNames) {
    const nameJa = normalizeQuery(star.name_ja);
    const nameEn = normalizeQuery(star.name_en);

    const isPrefix = nameJa.startsWith(normalised) || nameEn.startsWith(normalised);
    const isContains =
      !isPrefix && (nameJa.includes(normalised) || nameEn.includes(normalised));

    if (isPrefix || isContains) {
      const idx = data.hipToIndex.get(star.hip);
      let alt = 0;
      let az = 0;
      let magnitude = 99;

      if (idx !== undefined) {
        alt = data.starPositions[idx * 2];
        az = data.starPositions[idx * 2 + 1];
        magnitude = data.starMagnitudes[idx];
      }

      scored.push({
        type: 'star',
        id: `HIP${star.hip}`,
        name: language === 'ja' ? star.name_ja : star.name_en,
        alt,
        az,
        magnitude,
        _prefix: isPrefix,
      });
    }
  }

  // --- Constellation names ---
  for (const con of data.constellationNames) {
    const nameJa = normalizeQuery(con.name_ja);
    const nameEn = normalizeQuery(con.name_en);

    const isPrefix = nameJa.startsWith(normalised) || nameEn.startsWith(normalised);
    const isContains =
      !isPrefix && (nameJa.includes(normalised) || nameEn.includes(normalised));

    if (isPrefix || isContains) {
      // Constellations don't have a single position / magnitude;
      // use 0 alt/az and magnitude 0 so they sort prominently.
      scored.push({
        type: 'constellation',
        id: con.abbr,
        name: language === 'ja' ? con.name_ja : con.name_en,
        alt: 0,
        az: 0,
        magnitude: 0,
        _prefix: isPrefix,
      });
    }
  }

  // --- Solar-system bodies (planets, Moon, Sun) ---
  for (const [key, names] of Object.entries(PLANET_NAMES)) {
    const nameJa = normalizeQuery(names.ja);
    const nameEn = normalizeQuery(names.en);

    const isPrefix = nameJa.startsWith(normalised) || nameEn.startsWith(normalised);
    const isContains =
      !isPrefix && (nameJa.includes(normalised) || nameEn.includes(normalised));

    if (isPrefix || isContains) {
      // Look up live position from solarSystemBodies
      const body = data.solarSystemBodies.find((b) => b.name === key);
      const alt = body?.alt ?? 0;
      const az = body?.az ?? 0;
      const magnitude = body?.magnitude ?? 0;

      scored.push({
        type: bodyType(key),
        id: key,
        name: language === 'ja' ? names.ja : names.en,
        alt,
        az,
        magnitude,
        _prefix: isPrefix,
      });
    }
  }

  // --- Sort: prefix first, then by magnitude (brightest = lowest value) ---
  scored.sort((a, b) => {
    if (a._prefix !== b._prefix) return a._prefix ? -1 : 1;
    return a.magnitude - b.magnitude;
  });

  // Strip internal scoring field and trim to maxResults
  return scored.slice(0, maxResults).map(({ _prefix, ...rest }) => rest);
}

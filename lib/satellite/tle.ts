import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TLEEntry {
  name: string;
  line1: string;
  line2: string;
  noradId: string;
}

export type SatelliteGroup = 'stations' | 'starlink' | 'visual';

const TLE_URLS: Record<SatelliteGroup, string> = {
  stations:
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  starlink:
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle',
  visual:
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle',
};

const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export const FEATURED_SATELLITES: Record<string, string> = {
  ISS: '25544',
  Hubble: '20580',
  Tiangong: '48274',
};

/**
 * Parse raw 3-line TLE text into an array of TLEEntry objects.
 *
 * The format repeats in groups of three lines:
 *   Line 0 – common name (free-form text)
 *   Line 1 – first TLE line  (starts with "1 ")
 *   Line 2 – second TLE line (starts with "2 ")
 *
 * The NORAD catalogue number is extracted from line1 characters 2-6 (trimmed).
 */
export function parseTLE(raw: string): TLEEntry[] {
  const lines = raw
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);

  const entries: TLEEntry[] = [];

  for (let i = 0; i + 2 < lines.length; i += 3) {
    const name = lines[i].trim();
    const line1 = lines[i + 1];
    const line2 = lines[i + 2];
    const noradId = line1.substring(2, 7).trim();

    entries.push({ name, line1, line2, noradId });
  }

  return entries;
}

/**
 * Return cached TLE data for `group` only when the cache is younger than 24 h.
 */
export async function getCachedTLE(
  group: SatelliteGroup,
): Promise<TLEEntry[] | null> {
  try {
    const tsRaw = await AsyncStorage.getItem(`tle-cache-${group}-ts`);
    if (!tsRaw) return null;

    const ts = Number(tsRaw);
    if (Date.now() - ts > CACHE_MAX_AGE_MS) return null;

    const dataRaw = await AsyncStorage.getItem(`tle-cache-${group}`);
    if (!dataRaw) return null;

    return JSON.parse(dataRaw) as TLEEntry[];
  } catch {
    return null;
  }
}

/**
 * Fetch TLE data for a satellite group from CelesTrak.
 *
 * Results are cached in AsyncStorage.  If the cache is less than 24 hours old
 * the network request is skipped entirely.  If the fetch fails, stale cached
 * data is returned when available.
 */
export async function fetchTLEData(
  group: SatelliteGroup,
): Promise<TLEEntry[]> {
  // Return fresh cache when available.
  const cached = await getCachedTLE(group);
  if (cached) return cached;

  try {
    const response = await fetch(TLE_URLS[group]);
    if (!response.ok) {
      throw new Error(`CelesTrak responded with status ${response.status}`);
    }

    const raw = await response.text();
    const entries = parseTLE(raw);

    // Persist to cache (fire-and-forget – errors are non-fatal).
    await AsyncStorage.setItem(
      `tle-cache-${group}`,
      JSON.stringify(entries),
    );
    await AsyncStorage.setItem(
      `tle-cache-${group}-ts`,
      String(Date.now()),
    );

    return entries;
  } catch {
    // On network failure fall back to any previously cached data, even if
    // it is older than 24 hours.
    try {
      const dataRaw = await AsyncStorage.getItem(`tle-cache-${group}`);
      if (dataRaw) return JSON.parse(dataRaw) as TLEEntry[];
    } catch {
      // Storage read failed – nothing we can do.
    }

    return [];
  }
}

/**
 * Fetch the "stations" group and return only the featured satellites
 * (ISS, Hubble, Tiangong) matched by NORAD ID.
 */
export async function getFeaturedTLE(): Promise<TLEEntry[]> {
  const entries = await fetchTLEData('stations');
  const featuredIds = new Set(Object.values(FEATURED_SATELLITES));
  return entries.filter((e) => featuredIds.has(e.noradId));
}

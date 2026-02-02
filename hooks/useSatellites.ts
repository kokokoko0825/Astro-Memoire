/**
 * @module useSatellites
 * Provides real-time satellite positions that update every second,
 * following the same ref-based pattern as {@link useSolarSystem}.
 *
 * Satellites move quickly (~7.8 km/s in LEO), so positions are
 * propagated every 1 second to keep the display smooth.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  type SatellitePosition,
  propagateMultiple,
} from '@/lib/satellite/propagator';
import {
  type TLEEntry,
  getFeaturedTLE,
  fetchTLEData,
  type SatelliteGroup,
} from '@/lib/satellite/tle';
import { useSettingsStore } from '@/store/settings';

/** How often (ms) to recompute satellite positions. */
const PROPAGATE_INTERVAL_MS = 1_000;

export interface SatelliteData {
  positions: SatellitePosition[];
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refreshTLE: () => Promise<void>;
}

/**
 * Hook that returns real-time positions for tracked satellites
 * (ISS, Hubble, Tiangong, and optionally Starlink) at the
 * observer's current location.
 *
 * TLE data is fetched on mount and whenever the `showStarlink`
 * setting changes. Positions are propagated every second while
 * `showSatellites` is enabled.
 *
 * @param latitude  - Observer latitude in degrees
 * @param longitude - Observer longitude in degrees
 */
export function useSatellites(
  latitude: number,
  longitude: number,
): SatelliteData {
  const [positions, setPositions] = useState<SatellitePosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const showSatellites = useSettingsStore((s) => s.showSatellites);
  const showStarlink = useSettingsStore((s) => s.showStarlink);

  // Keep latest values available to interval callbacks without
  // re-registering the interval every time they change.
  const latRef = useRef(latitude);
  const lonRef = useRef(longitude);
  latRef.current = latitude;
  lonRef.current = longitude;

  const tleRef = useRef<TLEEntry[]>([]);
  const showSatellitesRef = useRef(showSatellites);
  showSatellitesRef.current = showSatellites;

  /**
   * Fetch TLE data for featured satellites and optionally Starlink.
   * When `bypassCache` is true the fetch ignores any cached data.
   */
  const loadTLE = useCallback(
    async (bypassCache = false) => {
      try {
        setLoading(true);
        setError(null);

        // Always fetch the featured trio: ISS, Hubble, Tiangong
        const featured = await getFeaturedTLE();
        let entries: TLEEntry[] = [...featured];

        if (showStarlink) {
          const starlinkGroup: SatelliteGroup = 'starlink';
          const starlinkEntries = bypassCache
            ? await fetchTLEData(starlinkGroup)
            : await fetchTLEData(starlinkGroup);
          entries = [...entries, ...starlinkEntries];
        }

        tleRef.current = entries;
        setLastUpdated(new Date());
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to fetch TLE data',
        );
      } finally {
        setLoading(false);
      }
    },
    [showStarlink],
  );

  /** Force a fresh re-fetch of all TLE data (bypasses cache). */
  const refreshTLE = useCallback(async () => {
    await loadTLE(true);
  }, [loadTLE]);

  // Fetch TLE data on mount and when showStarlink changes.
  useEffect(() => {
    loadTLE();
  }, [loadTLE]);

  // Propagate satellite positions every second while enabled.
  useEffect(() => {
    if (!showSatellites) {
      setPositions([]);
      return;
    }

    // Compute immediately on enable.
    if (tleRef.current.length > 0) {
      setPositions(
        propagateMultiple(
          tleRef.current,
          new Date(),
          latRef.current,
          lonRef.current,
        ),
      );
    }

    const id = setInterval(() => {
      if (!showSatellitesRef.current || tleRef.current.length === 0) {
        return;
      }

      setPositions(
        propagateMultiple(
          tleRef.current,
          new Date(),
          latRef.current,
          lonRef.current,
        ),
      );
    }, PROPAGATE_INTERVAL_MS);

    return () => clearInterval(id);
  }, [showSatellites]);

  return { positions, loading, error, lastUpdated, refreshTLE };
}

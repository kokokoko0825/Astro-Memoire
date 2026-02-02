/**
 * @module useStarCatalog
 * Provides the loaded star catalog and pre-computed horizontal (Alt/Az)
 * positions for all stars at the observer's current location and time.
 *
 * - Reads the SoA catalog via {@link getStarCatalog} (loaded at app startup).
 * - Recomputes positions approximately once per second using the batch
 *   {@link computeStarPositions} from the rendering pipeline.
 * - Returns an interleaved Float32Array [alt, az, alt, az, ...] that
 *   the rendering layer can consume directly.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getStarCatalog,
  getConstellationLines,
  getConstellationNames,
  getStarNames,
  type ConstellationLine,
  type ConstellationNameEntry,
  type StarNameEntry,
} from '@/lib/data/loader';
import type { StarCatalog } from '@/lib/astronomy/pipeline';
import { computeStarPositions } from '@/lib/astronomy/pipeline';
import { calculateLST } from '@/lib/astronomy/sidereal';

/** How often (ms) to recompute star positions. */
const RECOMPUTE_INTERVAL_MS = 1000;

export interface StarCatalogResult {
  /** The SoA star catalog backed by TypedArrays. */
  catalog: StarCatalog;
  /**
   * Interleaved Float32Array of horizontal positions for every star:
   *   [alt_0, az_0, alt_1, az_1, ...alt_{N-1}, az_{N-1}]
   * where N = catalog.count.
   *
   * Index mapping: for star at index `i`, altitude = positions[i*2],
   * azimuth = positions[i*2 + 1].
   */
  positions: Float32Array;
  /** Constellation stick-figure line definitions. */
  constellationLines: ConstellationLine[];
  /** Bilingual constellation name entries. */
  constellationNames: ConstellationNameEntry[];
  /** Named-star label entries. */
  starNames: StarNameEntry[];
}

/**
 * Computes all star positions for the current time and observer location.
 * Wraps the pipeline's batch function with an LST calculation.
 */
function recompute(
  catalog: StarCatalog,
  latitude: number,
  longitude: number,
): Float32Array {
  const lst = calculateLST(new Date(), longitude);
  return computeStarPositions(catalog, lst, latitude);
}

/**
 * Hook that provides the star catalog along with pre-computed
 * horizontal positions that update approximately once per second.
 *
 * @param latitude  - Observer latitude in degrees
 * @param longitude - Observer longitude in degrees
 */
export function useStarCatalog(
  latitude: number,
  longitude: number,
): StarCatalogResult {
  // These are loaded once at startup and never change.
  const catalog = useMemo(() => getStarCatalog(), []);
  const constellationLines = useMemo(() => getConstellationLines(), []);
  const constellationNames = useMemo(() => getConstellationNames(), []);
  const starNames = useMemo(() => getStarNames(), []);

  // Initial position computation.
  const [positions, setPositions] = useState<Float32Array>(
    () => recompute(catalog, latitude, longitude),
  );

  // Keep latest lat/lon available to the interval callback without
  // re-registering the interval every time they change.
  const latRef = useRef(latitude);
  const lonRef = useRef(longitude);
  latRef.current = latitude;
  lonRef.current = longitude;

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;

  useEffect(() => {
    // Recompute immediately when location changes meaningfully.
    setPositions(recompute(catalogRef.current, latitude, longitude));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  useEffect(() => {
    const id = setInterval(() => {
      setPositions(
        recompute(catalogRef.current, latRef.current, lonRef.current),
      );
    }, RECOMPUTE_INTERVAL_MS);

    return () => clearInterval(id);
  }, []);

  return {
    catalog,
    positions,
    constellationLines,
    constellationNames,
    starNames,
  };
}

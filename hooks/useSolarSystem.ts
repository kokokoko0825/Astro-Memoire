/**
 * @module useSolarSystem
 * Provides real-time solar system body positions that update on a fixed
 * interval, following the same ref-based pattern as {@link useStarCatalog}.
 *
 * Recomputes every 10 seconds -- frequent enough to track planetary motion
 * and rise/set events while keeping CPU usage low.
 */

import { useEffect, useRef, useState } from 'react';
import {
  computeSolarSystemBodies,
  type SolarSystemBody,
} from '@/lib/astronomy/bodies';

/** How often (ms) to recompute solar system body positions. */
const RECOMPUTE_INTERVAL_MS = 10_000;

/**
 * Hook that returns positions and metadata for all major solar system
 * bodies (planets, Moon, Sun) at the observer's current location.
 *
 * The positions are recomputed immediately when the observer coordinates
 * change and on a 10-second interval to track celestial motion.
 *
 * @param latitude  - Observer latitude in degrees
 * @param longitude - Observer longitude in degrees
 */
export function useSolarSystem(
  latitude: number,
  longitude: number,
): SolarSystemBody[] {
  const [bodies, setBodies] = useState<SolarSystemBody[]>(() =>
    computeSolarSystemBodies(new Date(), latitude, longitude),
  );

  // Keep latest coordinates available to the interval callback without
  // re-registering the interval every time they change.
  const latRef = useRef(latitude);
  const lonRef = useRef(longitude);
  latRef.current = latitude;
  lonRef.current = longitude;

  useEffect(() => {
    // Recompute immediately when location changes meaningfully.
    setBodies(computeSolarSystemBodies(new Date(), latitude, longitude));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  useEffect(() => {
    const id = setInterval(() => {
      setBodies(
        computeSolarSystemBodies(new Date(), latRef.current, lonRef.current),
      );
    }, RECOMPUTE_INTERVAL_MS);

    return () => clearInterval(id);
  }, []);

  return bodies;
}

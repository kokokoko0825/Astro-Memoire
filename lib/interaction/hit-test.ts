/**
 * @module interaction/hit-test
 * Determines which celestial object the user tapped on by finding the
 * nearest object within a configurable pixel threshold.
 */

import { projectToScreen } from '@/lib/astronomy/projection';
import type { SolarSystemBody } from '@/lib/astronomy/bodies';
import type { StarCatalog } from '@/lib/astronomy/pipeline';
import type { SatellitePosition } from '@/lib/satellite/propagator';

/** Maximum tap distance in pixels to register a hit. */
const HIT_THRESHOLD_PX = 30;

export interface HitTestTarget {
  type: 'star' | 'planet' | 'moon' | 'sun' | 'satellite';
  /** Identifier: HIP number for stars, body name for planets/moon/sun, NORAD ID for satellites */
  id: string;
  /** Index in star catalog (for stars only) */
  starIndex?: number;
  /** Solar system body data (for planets/moon/sun only) */
  body?: SolarSystemBody;
  /** Satellite position data (for satellites only) */
  satellite?: SatellitePosition;
  /** Screen x position */
  screenX: number;
  /** Screen y position */
  screenY: number;
  /** Distance from tap point in pixels */
  distance: number;
}

/**
 * Finds the closest celestial object to the tap position.
 *
 * @param tapX       - Tap x coordinate in pixels
 * @param tapY       - Tap y coordinate in pixels
 * @param catalog    - Star catalog (SoA)
 * @param positions  - Star positions [alt0, az0, alt1, az1, ...]
 * @param solarBodies    - Solar system bodies array
 * @param satellitePositions - Satellite positions array (optional)
 * @param centerAz   - View center azimuth degrees
 * @param centerAlt  - View center altitude degrees
 * @param fov        - Field of view degrees
 * @param screenWidth
 * @param screenHeight
 * @returns The nearest target within threshold, or null
 */
export function hitTest(
  tapX: number,
  tapY: number,
  catalog: StarCatalog,
  positions: Float32Array,
  solarBodies: SolarSystemBody[],
  centerAz: number,
  centerAlt: number,
  fov: number,
  screenWidth: number,
  screenHeight: number,
  satellitePositions: SatellitePosition[] = [],
): HitTestTarget | null {
  let closest: HitTestTarget | null = null;
  let minDist = HIT_THRESHOLD_PX;

  // Check solar system bodies first (they are fewer and usually more interesting)
  for (const body of solarBodies) {
    const screen = projectToScreen(body.az, body.alt, centerAz, centerAlt, fov, screenWidth, screenHeight);
    if (!screen.visible) continue;

    const dist = Math.hypot(screen.x - tapX, screen.y - tapY);
    if (dist < minDist) {
      minDist = dist;
      closest = {
        type: body.name === 'Moon' ? 'moon' : body.name === 'Sun' ? 'sun' : 'planet',
        id: body.name,
        body,
        screenX: screen.x,
        screenY: screen.y,
        distance: dist,
      };
    }
  }

  // Check satellites
  for (const sat of satellitePositions) {
    if (!sat.visible) continue;
    const screen = projectToScreen(sat.az, sat.alt, centerAz, centerAlt, fov, screenWidth, screenHeight);
    if (!screen.visible) continue;

    const dist = Math.hypot(screen.x - tapX, screen.y - tapY);
    if (dist < minDist) {
      minDist = dist;
      closest = {
        type: 'satellite',
        id: `SAT${sat.noradId}`,
        satellite: sat,
        screenX: screen.x,
        screenY: screen.y,
        distance: dist,
      };
    }
  }

  // Check stars
  const count = catalog.count;
  for (let i = 0; i < count; i++) {
    const alt = positions[i * 2];
    const az = positions[i * 2 + 1];

    // Quick cull: skip stars below horizon
    if (alt < -2) continue;

    const screen = projectToScreen(az, alt, centerAz, centerAlt, fov, screenWidth, screenHeight);
    if (!screen.visible) continue;

    const dist = Math.hypot(screen.x - tapX, screen.y - tapY);
    if (dist < minDist) {
      minDist = dist;
      closest = {
        type: 'star',
        id: `HIP${catalog.hip[i]}`,
        starIndex: i,
        screenX: screen.x,
        screenY: screen.y,
        distance: dist,
      };
    }
  }

  return closest;
}

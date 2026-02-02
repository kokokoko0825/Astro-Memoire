/**
 * @module coordinates
 * Coordinate transformation between the equatorial and horizontal
 * (alt-azimuth) reference frames.
 */

import { degToRad, radToDeg, normalizeAngle } from './utils';

/** Result of an equatorial-to-horizontal coordinate conversion. */
export interface HorizontalCoordinates {
  /** Altitude (elevation) in degrees, from -90 (nadir) to +90 (zenith). */
  altitude: number;
  /** Azimuth in degrees, 0 = North, 90 = East, 180 = South, 270 = West. */
  azimuth: number;
}

/**
 * Converts equatorial coordinates (Right Ascension / Declination) to
 * horizontal coordinates (Altitude / Azimuth) for a given observer.
 *
 * Uses the `atan2`-based approach for full-quadrant correctness and
 * numerical stability near the poles and horizon.
 *
 * **Azimuth convention**: 0 = North, measured clockwise through East.
 *
 * @param ra       - Right ascension in degrees (0 to 360)
 * @param dec      - Declination in degrees (-90 to +90)
 * @param lst      - Local sidereal time in degrees (0 to 360)
 * @param latitude - Observer geographic latitude in degrees (-90 to +90)
 * @returns The horizontal coordinates (altitude and azimuth in degrees)
 */
export function equatorialToHorizontal(
  ra: number,
  dec: number,
  lst: number,
  latitude: number,
): HorizontalCoordinates {
  // Hour angle = LST - RA (all in degrees, then convert to radians)
  const haRad = degToRad(lst - ra);
  const decRad = degToRad(dec);
  const latRad = degToRad(latitude);

  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinHA = Math.sin(haRad);
  const cosHA = Math.cos(haRad);

  // Altitude via atan2 for numerical stability
  const sinAlt = sinDec * sinLat + cosDec * cosLat * cosHA;
  const altitude = radToDeg(Math.asin(Math.max(-1, Math.min(1, sinAlt))));

  // Azimuth via atan2 (numerator: -cosDec * sinHA, denominator: sinDec * cosLat - cosDec * sinLat * cosHA)
  // This gives azimuth measured from North, clockwise through East.
  const x = sinDec * cosLat - cosDec * sinLat * cosHA; // North component
  const y = -cosDec * sinHA; // East component
  const azimuth = normalizeAngle(radToDeg(Math.atan2(y, x)));

  return { altitude, azimuth };
}

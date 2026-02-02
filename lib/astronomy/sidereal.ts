/**
 * @module sidereal
 * Sidereal time calculations for determining the orientation of the
 * celestial sphere relative to Earth at a given moment.
 */

import { normalizeAngle } from './utils';

/**
 * Converts a JavaScript UTC Date to a Julian Date.
 *
 * The Julian Date is a continuous count of days since the beginning of
 * the Julian Period (January 1, 4713 BC in the proleptic Julian calendar).
 *
 * @param date - A JavaScript Date object (interpreted as UTC)
 * @returns The Julian Date as a floating-point number
 */
export function toJulianDate(date: Date): number {
  // Unix epoch (1970-01-01T00:00:00Z) corresponds to JD 2440587.5
  return date.getTime() / 86_400_000 + 2_440_587.5;
}

/**
 * Calculates Greenwich Mean Sidereal Time (GMST) using the IAU 1982 formula.
 *
 * The computation follows the expression given in the *Explanatory Supplement
 * to the Astronomical Almanac* (Seidelmann 1992), which relates GMST to
 * centuries of Universal Time elapsed since J2000.0 (JD 2451545.0):
 *
 *   GMST(seconds) = 67310.54841
 *                  + (876600h + 8640184.812866) * T
 *                  + 0.093104 * T^2
 *                  - 6.2e-6 * T^3
 *
 * where T is Julian centuries of UT1 from J2000.0.
 *
 * @param date - A JavaScript Date object (interpreted as UTC)
 * @returns GMST in degrees, normalized to [0, 360)
 */
export function calculateGMST(date: Date): number {
  const jd = toJulianDate(date);

  // Julian centuries since J2000.0 (JD 2451545.0)
  const T = (jd - 2_451_545.0) / 36525.0;

  // GMST in seconds of time at 0h UT1, then converted to the given UT1 instant
  // Using the IAU 1982 formula (Seidelmann 1992)
  let gmstSeconds =
    67_310.548_41 +
    (876_600 * 3600 + 8_640_184.812_866) * T +
    0.093_104 * T * T -
    6.2e-6 * T * T * T;

  // Convert seconds of time to degrees (360 degrees = 86400 seconds)
  const gmstDeg = (gmstSeconds / 86_400) * 360;

  return normalizeAngle(gmstDeg);
}

/**
 * Calculates the Local Sidereal Time (LST) for a given date and observer longitude.
 *
 * LST = GMST + observer longitude (east-positive convention).
 *
 * @param date - A JavaScript Date object (interpreted as UTC)
 * @param longitude - Observer longitude in degrees (east-positive, -180 to +180)
 * @returns LST in degrees, normalized to [0, 360)
 */
export function calculateLST(date: Date, longitude: number): number {
  const gmst = calculateGMST(date);
  return normalizeAngle(gmst + longitude);
}

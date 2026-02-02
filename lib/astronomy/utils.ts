/**
 * @module utils
 * Core math utility functions for astronomical calculations.
 */

/**
 * Converts degrees to radians.
 * @param deg - Angle in degrees
 * @returns Angle in radians
 */
export function degToRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Converts radians to degrees.
 * @param rad - Angle in radians
 * @returns Angle in degrees
 */
export function radToDeg(rad: number): number {
  return rad * (180 / Math.PI);
}

/**
 * Normalizes an angle to the range [0, 360).
 * @param deg - Angle in degrees (any value)
 * @returns Angle normalized to [0, 360)
 */
export function normalizeAngle(deg: number): number {
  const result = deg % 360;
  return result < 0 ? result + 360 : result;
}

/**
 * Computes the shortest angular difference between two angles,
 * correctly handling the 0/360 wrap-around.
 *
 * The result is in the range (-180, 180].
 * A positive value means `b` is clockwise from `a`;
 * a negative value means `b` is counter-clockwise from `a`.
 *
 * @param a - First angle in degrees
 * @param b - Second angle in degrees
 * @returns Shortest signed angular difference in degrees (-180, 180]
 */
export function angleDifference(a: number, b: number): number {
  let diff = normalizeAngle(b - a);
  if (diff > 180) {
    diff -= 360;
  }
  return diff;
}

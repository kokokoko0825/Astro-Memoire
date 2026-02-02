/**
 * @module lib/sensors/orientation
 *
 * Shared types for device orientation data used across the sensor layer.
 *
 * Coordinate conventions:
 * - **Azimuth**: 0-360 degrees, measured clockwise from geographic North.
 * - **Altitude**: -90 to +90 degrees, where 0 is the horizon and +90 is the
 *   zenith (straight up).
 */

/**
 * Direction the device is pointing at on the celestial sphere.
 */
export interface SkyDirection {
  /** Compass heading: 0 = North, 90 = East, 180 = South, 270 = West. */
  azimuth: number;
  /** Elevation angle: 0 = horizon, +90 = zenith, -90 = nadir. */
  altitude: number;
}

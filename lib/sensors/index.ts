/**
 * @module lib/sensors
 *
 * Sensor integration layer for Astro-Memoire.
 *
 * Re-exports low-pass filtering, orientation types, and the manual fallback
 * controller used when hardware sensors are unavailable.
 */

export { LowPassFilter, angleDifference } from './filters';
export type { SkyDirection } from './orientation';
export type { ManualControl } from './fallback';
export { createManualControl } from './fallback';

/**
 * @module astronomy
 * Astronomical calculation library for the Astro-Memoire star-gazing app.
 *
 * Re-exports all public functions and interfaces from the sub-modules.
 */

// Math utilities
export { degToRad, radToDeg, normalizeAngle, angleDifference } from './utils';

// Sidereal time
export { toJulianDate, calculateGMST, calculateLST } from './sidereal';

// Coordinate transformations
export { equatorialToHorizontal } from './coordinates';
export type { HorizontalCoordinates } from './coordinates';

// Screen projection
export { projectToScreen } from './projection';
export type { ScreenPoint } from './projection';

// Solar system bodies
export { PLANET_COLORS, getPlanetDisplayRadius } from './bodies';
export type { SolarSystemBody } from './bodies';

// Batch processing pipeline
export {
  computeStarPositions,
  projectVisibleStars,
  starRadius,
  bvToRgb,
  starAlpha,
} from './pipeline';
export type { StarCatalog, VisibleStar } from './pipeline';

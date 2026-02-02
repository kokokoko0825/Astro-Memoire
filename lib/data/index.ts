/**
 * @module lib/data
 *
 * Data loading and access layer for Astro-Memoire.
 *
 * Re-exports the star catalogue loader, constellation data, and star-name
 * types and accessors from the {@link loader} module.
 */

export type {
  ConstellationLine,
  ConstellationNameEntry,
  StarNameEntry,
} from './loader';

export {
  loadStarCatalog,
  getStarCatalog,
  getConstellationLines,
  getConstellationNames,
  getStarNames,
} from './loader';

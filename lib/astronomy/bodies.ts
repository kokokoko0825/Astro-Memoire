/**
 * @module bodies
 * Solar system body position calculation engine.
 *
 * Uses the `astronomy-engine` package to compute real-time equatorial and
 * horizontal positions, rise/set times, and visual magnitudes for all major
 * solar system bodies (planets, Moon, Sun).
 */

import {
  Body,
  Observer,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  SearchRiseSet,
} from 'astronomy-engine';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

/** Position and visibility data for a single solar system body. */
export interface SolarSystemBody {
  /** Body identifier (e.g. 'Mercury', 'Moon', 'Sun'). */
  name: string;
  /** Right ascension in degrees (0-360). */
  ra: number;
  /** Declination in degrees (-90 to +90). */
  dec: number;
  /** Altitude (elevation) in degrees, from -90 to +90. */
  alt: number;
  /** Azimuth in degrees, 0 = North, measured clockwise through East. */
  az: number;
  /** Apparent visual magnitude. */
  magnitude: number;
  /** Next rise time, or null if the body does not rise within 1 day. */
  riseTime: Date | null;
  /** Next set time, or null if the body does not set within 1 day. */
  setTime: Date | null;
  /** Moon phase angle in degrees (0-360), or null for non-Moon bodies. */
  phase: number | null;
  /** Moon illumination fraction (0-1), or null for non-Moon bodies. */
  illuminationFraction: number | null;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** The seven major planets (excluding Earth). */
const PLANET_BODIES: Body[] = [
  Body.Mercury,
  Body.Venus,
  Body.Mars,
  Body.Jupiter,
  Body.Saturn,
  Body.Uranus,
  Body.Neptune,
];

/**
 * Display colours for solar system bodies (packed 24-bit RGB, 0xRRGGBB).
 * Chosen to approximate each body's characteristic visual appearance.
 */
export const PLANET_COLORS: Record<string, number> = {
  Mercury: 0xbbbbbb,
  Venus: 0xffffc8,
  Mars: 0xff6b4a,
  Jupiter: 0xd4a76a,
  Saturn: 0xead6a6,
  Uranus: 0xafe4e4,
  Neptune: 0x5b8cff,
  Moon: 0xfff8dc,
  Sun: 0xffdd44,
};

/** Approximate apparent magnitude of the Moon (near full). */
const MOON_MAGNITUDE = -12.7;

/** Apparent magnitude of the Sun. */
const SUN_MAGNITUDE = -26.7;

// ---------------------------------------------------------------------------
// Computation
// ---------------------------------------------------------------------------

/**
 * Computes equatorial/horizontal positions and metadata for all major
 * solar system bodies at the given instant and observer location.
 *
 * @param date      - The observation date/time
 * @param latitude  - Observer latitude in degrees (-90 to +90)
 * @param longitude - Observer longitude in degrees (-180 to +180)
 * @returns An array of {@link SolarSystemBody} entries (planets + Moon + Sun)
 */
export function computeSolarSystemBodies(
  date: Date,
  latitude: number,
  longitude: number,
): SolarSystemBody[] {
  const observer = new Observer(latitude, longitude, 0);

  const allBodies: Body[] = [...PLANET_BODIES, Body.Moon, Body.Sun];
  const result: SolarSystemBody[] = [];

  for (const body of allBodies) {
    // Equatorial coordinates (of-date, with aberration correction)
    const eq = Equator(body, date, observer, true, true);
    const raDeg = eq.ra * 15; // hours -> degrees
    const decDeg = eq.dec;

    // Horizontal coordinates with atmospheric refraction
    const hor = Horizon(date, observer, eq.ra, eq.dec, 'normal');

    // Visual magnitude
    let magnitude: number;
    if (body === Body.Moon) {
      magnitude = MOON_MAGNITUDE;
    } else if (body === Body.Sun) {
      magnitude = SUN_MAGNITUDE;
    } else {
      magnitude = Illumination(body, date).mag;
    }

    // Rise / set times (search up to 1 day ahead)
    const riseAstro = SearchRiseSet(body, observer, +1, date, 1);
    const setAstro = SearchRiseSet(body, observer, -1, date, 1);

    // Moon-specific phase data
    let phase: number | null = null;
    let illuminationFraction: number | null = null;

    if (body === Body.Moon) {
      phase = MoonPhase(date);
      illuminationFraction = Illumination(Body.Moon, date).phase_fraction;
    }

    result.push({
      name: body as string,
      ra: raDeg,
      dec: decDeg,
      alt: hor.altitude,
      az: hor.azimuth,
      magnitude,
      riseTime: riseAstro?.date ?? null,
      setTime: setAstro?.date ?? null,
      phase,
      illuminationFraction,
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Visual helpers
// ---------------------------------------------------------------------------

/**
 * Returns a display radius in pixels for a planet based on its apparent
 * visual magnitude and the current field of view.
 *
 * Brighter bodies (lower magnitude) receive a larger radius. The result
 * is scaled inversely with FOV so planets remain prominent when zoomed out.
 *
 * @param magnitude - Apparent visual magnitude of the body
 * @param fov       - Current horizontal field of view in degrees
 * @returns Radius in pixels, clamped to a sensible range
 */
export function getPlanetDisplayRadius(magnitude: number, fov: number): number {
  return Math.max(1.5, Math.min(8, 3.5 - magnitude * 0.4)) * (60 / fov);
}

/**
 * @module pipeline
 * High-performance batch processing pipeline for transforming an entire star
 * catalogue from equatorial coordinates to on-screen positions every frame.
 *
 * The pipeline is split into two stages with different update cadences:
 *
 * 1. **`computeStarPositions`** (~1 Hz) -- converts every star's RA/Dec to
 *    Alt/Az for the current sidereal time and observer latitude.  The result
 *    is a flat `Float32Array` laid out as [alt0, az0, alt1, az1, ...].
 *
 * 2. **`projectVisibleStars`** (every frame, ~60 Hz) -- performs stereographic
 *    projection, frustum culling, and visual-attribute computation.  Only
 *    stars that land on (or near) the screen are returned.
 *
 * Data is stored in Structure-of-Arrays (SoA) format for cache-friendly
 * iteration and compatibility with future SIMD / WebAssembly paths.
 */

import { degToRad, radToDeg, normalizeAngle } from './utils';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

/**
 * Structure-of-Arrays representation of a star catalogue.
 *
 * Using typed arrays keeps memory compact and iteration cache-friendly.
 * Each index `i` (0 <= i < count) describes a single star.
 */
export interface StarCatalog {
  /** Number of stars in the catalogue. */
  count: number;
  /** Right ascension in degrees (0-360). */
  ra: Float32Array;
  /** Declination in degrees (-90 to +90). */
  dec: Float32Array;
  /** Apparent visual magnitude. */
  mag: Float32Array;
  /** B-V colour index. */
  bv: Float32Array;
  /** Hipparcos catalogue number (-1 if unavailable). */
  hip: Int32Array;
  /** Constellation index (0-87, or 255 if unassigned). */
  conIdx: Uint8Array;
  /** Index into a separate name table (-1 if the star has no common name). */
  nameIdx: Int16Array;
}

/**
 * A star that has been projected onto the screen and is ready for rendering.
 */
export interface VisibleStar {
  /** Index into the {@link StarCatalog} arrays. */
  index: number;
  /** Screen x coordinate in pixels. */
  x: number;
  /** Screen y coordinate in pixels. */
  y: number;
  /** Rendered radius in pixels. */
  radius: number;
  /**
   * Packed 24-bit RGB colour (0xRRGGBB).
   * Extract channels: r = (color >> 16) & 0xff, etc.
   */
  color: number;
  /** Opacity in the range [0, 1]. */
  alpha: number;
}

// ---------------------------------------------------------------------------
// Stage 1 -- Equatorial to Horizontal (batch, ~1 Hz)
// ---------------------------------------------------------------------------

/**
 * Batch-converts every star in the catalogue from equatorial (RA/Dec) to
 * horizontal (Alt/Az) coordinates for a given Local Sidereal Time and
 * observer latitude.
 *
 * The returned `Float32Array` has length `2 * stars.count` and is laid out as:
 *
 *   [alt_0, az_0, alt_1, az_1, ..., alt_{n-1}, az_{n-1}]
 *
 * where altitudes and azimuths are in **degrees**.
 *
 * This function is designed to be called approximately once per second;
 * at 60 fps the result can be reused across many frames because the
 * sidereal sky rotates slowly (~0.004 deg/sec).
 *
 * @param stars    - The star catalogue (SoA)
 * @param lst      - Local Sidereal Time in degrees (0-360)
 * @param latitude - Observer geographic latitude in degrees
 * @returns A Float32Array of interleaved [alt, az] pairs in degrees
 */
export function computeStarPositions(
  stars: StarCatalog,
  lst: number,
  latitude: number,
): Float32Array {
  const n = stars.count;
  const out = new Float32Array(n * 2);

  const latRad = degToRad(latitude);
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);

  const raArr = stars.ra;
  const decArr = stars.dec;

  for (let i = 0; i < n; i++) {
    const haRad = degToRad(lst - raArr[i]);
    const decRad = degToRad(decArr[i]);

    const sinDec = Math.sin(decRad);
    const cosDec = Math.cos(decRad);
    const cosHA = Math.cos(haRad);
    const sinHA = Math.sin(haRad);

    // Altitude
    const sinAlt = sinDec * sinLat + cosDec * cosLat * cosHA;
    const alt = radToDeg(Math.asin(Math.max(-1, Math.min(1, sinAlt))));

    // Azimuth (atan2-based, N=0, E=90)
    const x = sinDec * cosLat - cosDec * sinLat * cosHA;
    const y = -cosDec * sinHA;
    const az = normalizeAngle(radToDeg(Math.atan2(y, x)));

    out[i * 2] = alt;
    out[i * 2 + 1] = az;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Stage 2 -- Projection + Visual Attributes (every frame, ~60 Hz)
// ---------------------------------------------------------------------------

/** Margin in pixels around the screen for smooth star entry/exit. */
const MARGIN_PX = 50;

/**
 * Projects all stars onto the screen and returns only those that are visible.
 *
 * This is the hot path of the rendering pipeline and is called every frame.
 * It performs:
 *   1. Fast angular-distance frustum culling
 *   2. Stereographic projection to screen coordinates
 *   3. Visual attribute computation (radius, colour, alpha)
 *
 * @param positions   - Interleaved [alt, az] Float32Array from {@link computeStarPositions}
 * @param catalog     - The star catalogue (SoA), used for magnitude and B-V
 * @param centerAz    - Centre of the viewport azimuth in degrees
 * @param centerAlt   - Centre of the viewport altitude in degrees
 * @param fov         - Horizontal field of view in degrees
 * @param screenW     - Screen width in pixels
 * @param screenH     - Screen height in pixels
 * @returns An array of {@link VisibleStar} objects for stars on-screen
 */
export function projectVisibleStars(
  positions: Float32Array,
  catalog: StarCatalog,
  centerAz: number,
  centerAlt: number,
  fov: number,
  screenW: number,
  screenH: number,
  maxMagnitude?: number,
): VisibleStar[] {
  const n = catalog.count;
  const result: VisibleStar[] = [];

  const fovRad = degToRad(fov);
  const cAzRad = degToRad(centerAz);
  const cAltRad = degToRad(centerAlt);

  const sinCAlt = Math.sin(cAltRad);
  const cosCAlt = Math.cos(cAltRad);
  const sinCAz = Math.sin(cAzRad);
  const cosCAz = Math.cos(cAzRad);

  // Centre direction vector (East, North, Up)
  const cx = cosCAlt * sinCAz;
  const cy = cosCAlt * cosCAz;
  const cz = sinCAlt;

  // Frustum culling radius (diagonal half-FOV + margin in angular terms)
  const aspect = screenH / screenW;
  const halfDiagFov =
    0.5 * Math.sqrt(fovRad * fovRad + (fovRad * aspect) * (fovRad * aspect));
  const marginAngle = (MARGIN_PX / screenW) * fovRad;
  const cullCos = Math.cos(halfDiagFov + marginAngle); // cosine of cull radius

  // Tangent-plane basis vectors (same logic as projection.ts)
  const dot = cz;
  let upx = -dot * cx;
  let upy = -dot * cy;
  let upz = 1 - dot * cz;
  const upLen = Math.sqrt(upx * upx + upy * upy + upz * upz);
  if (upLen < 1e-12) {
    upx = 0;
    upy = 1;
    upz = 0;
  } else {
    upx /= upLen;
    upy /= upLen;
    upz /= upLen;
  }
  const rx = cy * upz - cz * upy;
  const ry = cz * upx - cx * upz;
  const rz = cx * upy - cy * upx;

  // Projection scale
  const scale = screenW / (2 * Math.tan(fovRad / 2));
  const halfW = screenW / 2;
  const halfH = screenH / 2;

  for (let i = 0; i < n; i++) {
    const mag = catalog.mag[i];
    if (maxMagnitude !== undefined && mag > maxMagnitude) {
      continue;
    }

    const alt = positions[i * 2];
    const az = positions[i * 2 + 1];

    // Skip stars below the horizon (with a small margin for refraction)
    if (alt < -2) continue;

    const altRad = degToRad(alt);
    const azRad = degToRad(az);

    const sinAlt = Math.sin(altRad);
    const cosAlt = Math.cos(altRad);
    const sinAz = Math.sin(azRad);
    const cosAz = Math.cos(azRad);

    // Star direction vector
    const sx = cosAlt * sinAz;
    const sy = cosAlt * cosAz;
    const sz = sinAlt;

    // Fast frustum cull via dot product (cos of angular separation)
    const cosSep = sx * cx + sy * cy + sz * cz;
    if (cosSep < cullCos) continue;

    // Reject hemisphere behind camera
    if (cosSep <= 0) continue;

    // Stereographic projection
    const k = 2.0 / (1.0 + cosSep);
    const px = k * (sx * rx + sy * ry + sz * rz);
    const py = k * (sx * upx + sy * upy + sz * upz);

    const screenX = halfW + px * scale;
    const screenY = halfH - py * scale;

    // Bounds check with margin
    if (
      screenX < -MARGIN_PX ||
      screenX > screenW + MARGIN_PX ||
      screenY < -MARGIN_PX ||
      screenY > screenH + MARGIN_PX
    ) {
      continue;
    }

    const bv = catalog.bv[i];
    const rgb = bvToRgb(bv);

    result.push({
      index: i,
      x: screenX,
      y: screenY,
      radius: starRadius(mag),
      color: (rgb.r << 16) | (rgb.g << 8) | rgb.b,
      alpha: starAlpha(mag),
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Visual attribute helpers
// ---------------------------------------------------------------------------

/**
 * Maps a star's apparent visual magnitude to a rendered radius in pixels
 * using a logarithmic scale.
 *
 * Reference points:
 *   - magnitude -1.5 (e.g. Sirius) -> 4 px
 *   - magnitude  6.0 (naked-eye limit) -> 0.5 px
 *
 * The formula is: radius = a * 10^(-b * mag)
 * Solved from the two reference points above.
 *
 * @param magnitude - Apparent visual magnitude
 * @returns Radius in pixels (clamped to [0.3, 5])
 */
export function starRadius(magnitude: number): number {
  // Solve: 4 = a * 10^(-b * -1.5) and 0.5 = a * 10^(-b * 6)
  // => 4 / 0.5 = 10^(b * (6 + 1.5)) => 8 = 10^(7.5b) => b = log10(8) / 7.5
  // => a = 4 / 10^(b * 1.5)
  const b = Math.log10(8) / 7.5; // ~0.12041
  const a = 4 / Math.pow(10, b * 1.5); // ~2.6939
  const r = a * Math.pow(10, -b * magnitude);
  return Math.max(0.3, Math.min(5, r));
}

/**
 * Converts a B-V colour index to an approximate sRGB colour.
 *
 * Spectral class mapping (approximate):
 *   - B-V < -0.1 : O/B stars (blue-white)
 *   - B-V  ~ 0.0 : A stars   (white)
 *   - B-V  ~ 0.3 : F stars   (yellow-white)
 *   - B-V  ~ 0.6 : G stars   (yellow, like the Sun)
 *   - B-V  ~ 0.9 : K stars   (orange)
 *   - B-V  > 1.4 : M stars   (red)
 *
 * Uses a piecewise polynomial fit to the Planck blackbody locus
 * projected into sRGB, following the approach of Mitchell Charity
 * (http://www.vendian.org/mncharity/dir3/starcolor/).
 *
 * @param bv - B-V colour index (typically -0.4 to +2.0)
 * @returns An object with `r`, `g`, `b` channels in [0, 255]
 */
export function bvToRgb(bv: number): { r: number; g: number; b: number } {
  // Clamp B-V to the valid range
  const t = Math.max(-0.4, Math.min(2.0, bv));

  let r: number;
  let g: number;
  let b: number;

  // --- Red channel ---
  if (t < 0.0) {
    // Hot blue-white stars: ramp red from ~0.6 up to 1.0
    r = 0.61 + 0.39 * (t + 0.4) / 0.4;
  } else if (t < 0.4) {
    // White to yellow-white
    r = 1.0;
  } else {
    r = 1.0;
  }

  // --- Green channel ---
  if (t < 0.0) {
    g = 0.70 + 0.30 * (t + 0.4) / 0.4;
  } else if (t < 0.4) {
    g = 1.0 - 0.1 * (t / 0.4);
  } else if (t < 1.5) {
    g = 0.9 - 0.5 * ((t - 0.4) / 1.1);
  } else {
    g = 0.4 - 0.15 * ((t - 1.5) / 0.5);
    g = Math.max(0.25, g);
  }

  // --- Blue channel ---
  if (t < -0.1) {
    b = 1.0;
  } else if (t < 0.4) {
    b = 1.0 - 1.0 * ((t + 0.1) / 0.5);
    b = Math.max(0.0, b);
  } else {
    b = 0.0;
  }

  // Convert from [0,1] to [0,255] and clamp
  const clamp = (v: number) => Math.round(Math.max(0, Math.min(255, v * 255)));
  return { r: clamp(r), g: clamp(g), b: clamp(b) };
}

/**
 * Maps a star's apparent visual magnitude to an opacity (alpha) value.
 *
 * Bright stars (mag <= 1) are fully opaque (1.0); dim stars at the
 * naked-eye limit (mag ~6) fade to 0.3.
 *
 * @param magnitude - Apparent visual magnitude
 * @returns Opacity in the range [0.3, 1.0]
 */
export function starAlpha(magnitude: number): number {
  if (magnitude <= 1.0) return 1.0;
  if (magnitude >= 6.0) return 0.3;
  // Linear interpolation between the two limits
  return 1.0 - 0.7 * ((magnitude - 1.0) / 5.0);
}

/**
 * @module projection
 * Stereographic projection of sky coordinates onto a 2D screen,
 * with frustum culling for rendering performance.
 */

import { degToRad } from './utils';

/** Result of projecting a sky position onto the screen. */
export interface ScreenPoint {
  /** Horizontal pixel coordinate (0 = left edge). */
  x: number;
  /** Vertical pixel coordinate (0 = top edge). */
  y: number;
  /** Whether the point falls within the visible screen area (including margin). */
  visible: boolean;
}

/**
 * Computes the angular separation between two points on the celestial sphere
 * using the Vincenty formula (numerically stable at all distances).
 *
 * All inputs are in **radians**.
 *
 * @param az1  - Azimuth of point 1
 * @param alt1 - Altitude of point 1
 * @param az2  - Azimuth of point 2
 * @param alt2 - Altitude of point 2
 * @returns Angular separation in radians
 */
function angularSeparation(
  az1: number,
  alt1: number,
  az2: number,
  alt2: number,
): number {
  const dAz = az2 - az1;
  const sinAlt1 = Math.sin(alt1);
  const cosAlt1 = Math.cos(alt1);
  const sinAlt2 = Math.sin(alt2);
  const cosAlt2 = Math.cos(alt2);
  const cosDaz = Math.cos(dAz);
  const sinDaz = Math.sin(dAz);

  const num1 = cosAlt2 * sinDaz;
  const num2 = cosAlt1 * sinAlt2 - sinAlt1 * cosAlt2 * cosDaz;
  const numerator = Math.sqrt(num1 * num1 + num2 * num2);
  const denominator = sinAlt1 * sinAlt2 + cosAlt1 * cosAlt2 * cosDaz;

  return Math.atan2(numerator, denominator);
}

/** Margin in pixels added around the screen edges for smooth star entry/exit. */
const MARGIN_PX = 50;

/**
 * Projects a point from horizontal (alt/az) sky coordinates onto the 2D screen
 * using a **stereographic projection** centred on the current look direction.
 *
 * Stereographic projection preserves angles (it is conformal) and maps circles
 * on the sphere to circles on the plane, making it well-suited for star charts.
 *
 * A fast angular-separation pre-check (frustum culling) rejects points that are
 * clearly outside the field of view before the full projection math runs.
 * A 50 px margin around the screen boundary is used so that stars appear/disappear
 * smoothly rather than popping in and out.
 *
 * @param az           - Star azimuth in degrees
 * @param alt          - Star altitude in degrees
 * @param centerAz     - Centre of the viewport azimuth in degrees
 * @param centerAlt    - Centre of the viewport altitude in degrees
 * @param fov          - Field of view in degrees (horizontal span)
 * @param screenWidth  - Screen width in pixels
 * @param screenHeight - Screen height in pixels
 * @returns A {@link ScreenPoint} with pixel coordinates and visibility flag
 */
export function projectToScreen(
  az: number,
  alt: number,
  centerAz: number,
  centerAlt: number,
  fov: number,
  screenWidth: number,
  screenHeight: number,
): ScreenPoint {
  // Convert all angles to radians
  const azRad = degToRad(az);
  const altRad = degToRad(alt);
  const cAzRad = degToRad(centerAz);
  const cAltRad = degToRad(centerAlt);
  const fovRad = degToRad(fov);

  // --- Frustum culling ---
  // Diagonal FOV is roughly sqrt(2) * horizontal FOV for a 1:1 aspect ratio;
  // for arbitrary aspect ratios we use the true diagonal, then add the margin
  // expressed in angular terms.
  const aspect = screenHeight / screenWidth;
  const halfDiagFov =
    0.5 * Math.sqrt(fovRad * fovRad + (fovRad * aspect) * (fovRad * aspect));
  const marginAngle = (MARGIN_PX / screenWidth) * fovRad;
  const cullRadius = halfDiagFov + marginAngle;

  const sep = angularSeparation(cAzRad, cAltRad, azRad, altRad);
  if (sep > cullRadius) {
    return { x: 0, y: 0, visible: false };
  }

  // Also reject anything behind the projection hemisphere (> 90 deg away)
  if (sep > Math.PI * 0.5) {
    return { x: 0, y: 0, visible: false };
  }

  // --- Stereographic projection ---
  // Compute Cartesian direction vectors for the star and the centre.
  const sinAlt = Math.sin(altRad);
  const cosAlt = Math.cos(altRad);
  const sinAz = Math.sin(azRad);
  const cosAz = Math.cos(azRad);

  const sinCAlt = Math.sin(cAltRad);
  const cosCAlt = Math.cos(cAltRad);
  const sinCAz = Math.sin(cAzRad);
  const cosCAz = Math.cos(cAzRad);

  // Star direction in (East, North, Up) frame:
  //   x = cos(alt) * sin(az)   (East)
  //   y = cos(alt) * cos(az)   (North)
  //   z = sin(alt)              (Up)
  const sx = cosAlt * sinAz;
  const sy = cosAlt * cosAz;
  const sz = sinAlt;

  // Centre direction
  const cx = cosCAlt * sinCAz;
  const cy = cosCAlt * cosCAz;
  const cz = sinCAlt;

  // Build a local tangent-plane basis centred on the look direction.
  // "right" = cross(centre, up) normalised  (screen +X = right on screen)
  // "up"    = cross(right, centre)           (screen -Y = up on screen)
  // However, we want the screen up direction to correspond roughly to the
  // zenith direction projected onto the tangent plane.

  // Local up vector in the tangent plane (project world-up onto the plane
  // perpendicular to the centre vector, then normalise).
  const dot = cz; // centre . (0,0,1) = cz
  let upx = -dot * cx;
  let upy = -dot * cy;
  let upz = 1 - dot * cz;
  const upLen = Math.sqrt(upx * upx + upy * upy + upz * upz);
  if (upLen < 1e-12) {
    // Looking straight up or down; fall back to North as "up"
    upx = 0;
    upy = 1;
    upz = 0;
  } else {
    upx /= upLen;
    upy /= upLen;
    upz /= upLen;
  }

  // Right = centre x up (cross product)
  const rx = cy * upz - cz * upy;
  const ry = cz * upx - cx * upz;
  const rz = cx * upy - cy * upx;

  // Dot product star . centre
  const cosSep = sx * cx + sy * cy + sz * cz;

  // Stereographic projection scale factor: k = 2 / (1 + cos(angular sep))
  const k = 2.0 / (1.0 + cosSep);

  // Project onto tangent plane
  const px = k * (sx * rx + sy * ry + sz * rz); // right component
  const py = k * (sx * upx + sy * upy + sz * upz); // up component

  // Convert from normalised tangent-plane coords to pixels.
  // The horizontal FOV maps to screenWidth pixels.
  // For stereographic projection, the tangent-plane extent for a half-FOV of
  // theta is 2 * tan(theta/2), so the full extent is 4 * tan(fov/2).
  // However, we use the simpler relation: scale = screenWidth / (2 * tan(fov/2))
  // which maps the half-FOV to half the screen width.
  const scale = screenWidth / (2 * Math.tan(fovRad / 2));

  const screenX = screenWidth / 2 + px * scale;
  // Screen Y is inverted (positive up in sky = negative in screen coords)
  const screenY = screenHeight / 2 - py * scale;

  // Check visibility with margin
  const visible =
    screenX >= -MARGIN_PX &&
    screenX <= screenWidth + MARGIN_PX &&
    screenY >= -MARGIN_PX &&
    screenY <= screenHeight + MARGIN_PX;

  return { x: screenX, y: screenY, visible };
}

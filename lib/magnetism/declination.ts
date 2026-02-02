/**
 * Small wrapper to compute magnetic declination (magnetic -> true) for a
 * given latitude/longitude and date. Tries to dynamically import the
 * 'geomagnetism' package if available; otherwise falls back to 0°.
 *
 * This module intentionally uses a best-effort dynamic import so that the
 * app can run without the optional dependency. To get accurate results,
 * install `npm install geomagnetism` (or yarn/pnpm equivalent).
 */

export async function getMagneticDeclination(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
): Promise<number> {
  try {
    // Dynamically import the geomagnetism package if present.
    // Known package APIs vary; attempt the most common patterns.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const geom = await import('geomagnetism');

    // Common usage provided by the 'geomagnetism' package:
    //   const g = geom.point([lat, lon, alt], date);
    //   g.decl (declination in degrees)
    if (geom && typeof geom.point === 'function') {
      try {
        // Some packages expect [lat, lon, alt]
        const out: any = geom.point([latitude, longitude, 0], date);
        if (out && typeof out.decl === 'number') return out.decl;
      } catch (e) {
        // ignore and try other shapes
      }
    }

    // Fallback: some packages expose a direct function name
    if (geom && typeof (geom as any).declination === 'function') {
      try {
        const decl = (geom as any).declination(latitude, longitude, date);
        if (typeof decl === 'number') return decl;
      } catch (e) {
        // ignore
      }
    }
  } catch (err) {
    // Module not available or import failed; fall through
  }

  // Last resort: return 0 (no correction)
  return 0;
}

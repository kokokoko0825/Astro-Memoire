import {
  twoline2satrec,
  propagate,
  gstime,
  eciToEcf,
  ecfToLookAngles,
  eciToGeodetic,
  degreesToRadians,
} from 'satellite.js';
import type {
  SatRec,
  EciVec3,
  Kilometer,
  PositionAndVelocity,
} from 'satellite.js';

import type { TLEEntry } from './tle';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SatellitePosition {
  name: string;
  noradId: string;
  /** Altitude / elevation in degrees (0 = horizon, 90 = zenith) */
  alt: number;
  /** Azimuth in degrees (0 = North, clockwise) */
  az: number;
  /** Distance from observer in km */
  range: number;
  /** Sub-satellite point latitude in degrees */
  latitude: number;
  /** Sub-satellite point longitude in degrees */
  longitude: number;
  /** Satellite height above Earth surface in km */
  heightKm: number;
  /** Whether the satellite is above the observer's horizon (alt > 0) */
  visible: boolean;
}

export interface SatellitePass {
  startTime: Date;
  endTime: Date;
  maxElevation: number;
  maxElevationTime: Date;
}

// ---------------------------------------------------------------------------
// Module-level SatRec cache (keyed by NORAD ID)
// ---------------------------------------------------------------------------

const satrecCache = new Map<string, SatRec>();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Create (or retrieve from cache) a `SatRec` from a TLE entry.
 */
export function initSatRec(tle: TLEEntry): SatRec {
  const cached = satrecCache.get(tle.noradId);
  if (cached) return cached;

  const satrec = twoline2satrec(tle.line1, tle.line2);
  satrecCache.set(tle.noradId, satrec);
  return satrec;
}

/**
 * Propagate a single satellite to a given date and compute its position
 * relative to an observer on the ground.
 *
 * Returns `null` when propagation fails (e.g. decayed satellite).
 */
export function propagateSatellite(
  satrec: SatRec,
  tle: TLEEntry,
  date: Date,
  observerLat: number,
  observerLon: number,
  observerAltKm: number = 0,
): SatellitePosition | null {
  // --- SGP4 propagation ---------------------------------------------------
  const positionAndVelocity = propagate(satrec, date) as PositionAndVelocity | null;
  if (!positionAndVelocity) return null;

  const positionEci = positionAndVelocity.position;
  if (!positionEci || typeof positionEci === 'boolean') return null;

  // --- Reference frames ----------------------------------------------------
  const gmst = gstime(date);

  // ECI -> ECF
  const positionEcf = eciToEcf(positionEci as EciVec3<Kilometer>, gmst);

  // Observer geodetic location (radians + km)
  const observerGeo = {
    longitude: degreesToRadians(observerLon),
    latitude: degreesToRadians(observerLat),
    height: observerAltKm as Kilometer,
  };

  // Look angles (azimuth, elevation, rangeSat) – all in radians except range in km
  const lookAngles = ecfToLookAngles(observerGeo, positionEcf);

  const azDeg = radToDeg(lookAngles.azimuth as unknown as number);
  const altDeg = radToDeg(lookAngles.elevation as unknown as number);
  const rangeKm = lookAngles.rangeSat as unknown as number;

  // --- Sub-satellite point -------------------------------------------------
  const geodetic = eciToGeodetic(positionEci as EciVec3<Kilometer>, gmst);
  const latDeg = radToDeg(geodetic.latitude as unknown as number);
  let lonDeg = radToDeg(geodetic.longitude as unknown as number);
  // Normalise longitude to [-180, 180]
  if (lonDeg > 180) lonDeg -= 360;
  const heightKm = geodetic.height as unknown as number;

  return {
    name: tle.name,
    noradId: tle.noradId,
    alt: altDeg,
    az: azDeg,
    range: rangeKm,
    latitude: latDeg,
    longitude: lonDeg,
    heightKm,
    visible: altDeg > 0,
  };
}

/**
 * Propagate an array of TLE entries and return their current positions
 * relative to an observer, sorted by elevation (highest first).
 *
 * Entries that fail propagation are silently excluded.
 */
export function propagateMultiple(
  tleEntries: TLEEntry[],
  date: Date,
  observerLat: number,
  observerLon: number,
): SatellitePosition[] {
  const positions: SatellitePosition[] = [];

  for (const tle of tleEntries) {
    const satrec = initSatRec(tle);
    const pos = propagateSatellite(satrec, tle, date, observerLat, observerLon);
    if (pos) positions.push(pos);
  }

  // Sort by altitude/elevation descending (highest in sky first).
  positions.sort((a, b) => b.alt - a.alt);
  return positions;
}

/**
 * Predict visible passes of a satellite over a given time window.
 *
 * A "pass" begins when the satellite rises above 10 deg elevation and ends
 * when it drops below 10 deg again.  The function steps through time in
 * 30-second increments and records start, end, and maximum elevation for
 * each pass.
 *
 * Returns at most 10 passes.
 */
export function predictPasses(
  tle: TLEEntry,
  observerLat: number,
  observerLon: number,
  startDate: Date,
  hours: number,
): SatellitePass[] {
  const STEP_MS = 30 * 1000; // 30 seconds
  const ELEVATION_THRESHOLD = 10; // degrees
  const MAX_PASSES = 10;

  const satrec = initSatRec(tle);
  const endTime = startDate.getTime() + hours * 60 * 60 * 1000;
  const passes: SatellitePass[] = [];

  let inPass = false;
  let passStart = new Date();
  let maxEl = 0;
  let maxElTime = new Date();

  for (
    let t = startDate.getTime();
    t <= endTime;
    t += STEP_MS
  ) {
    const currentDate = new Date(t);
    const pos = propagateSatellite(
      satrec,
      tle,
      currentDate,
      observerLat,
      observerLon,
    );

    const elevation = pos ? pos.alt : -90;

    if (!inPass && elevation >= ELEVATION_THRESHOLD) {
      // Pass begins
      inPass = true;
      passStart = currentDate;
      maxEl = elevation;
      maxElTime = currentDate;
    } else if (inPass && elevation >= ELEVATION_THRESHOLD) {
      // Still in pass – track maximum elevation
      if (elevation > maxEl) {
        maxEl = elevation;
        maxElTime = currentDate;
      }
    } else if (inPass && elevation < ELEVATION_THRESHOLD) {
      // Pass ends
      inPass = false;
      passes.push({
        startTime: passStart,
        endTime: currentDate,
        maxElevation: maxEl,
        maxElevationTime: maxElTime,
      });

      if (passes.length >= MAX_PASSES) break;
    }
  }

  // If we're still in a pass when the window ends, close it out.
  if (inPass && passes.length < MAX_PASSES) {
    passes.push({
      startTime: passStart,
      endTime: new Date(endTime),
      maxElevation: maxEl,
      maxElevationTime: maxElTime,
    });
  }

  return passes;
}

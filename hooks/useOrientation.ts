/**
 * @module useOrientation
 * Sensor-fusion hook that uses react-native-reanimated's useAnimatedSensor
 * to produce a smoothed (azimuth, altitude, fieldRotation) orientation.
 *
 * - Uses SensorType.ROTATION for fused gyro+accel+magnetometer data.
 * - All orientation math is quaternion-based (no Euler angles = no gimbal lock).
 * - Near zenith/nadir, azimuth is derived from the phone's top direction
 *   instead of the camera direction to remain stable.
 * - fieldRotation captures the 3rd rotational DOF (device roll) as the angle
 *   between "sky up" and "screen up" in the view plane, eliminating the
 *   singularity that caused violent spinning at the poles.
 * - Falls back gracefully when sensors are unavailable (web / simulator).
 * - On iOS, uses XMagneticNorthZVertical reference frame for compass-aligned heading.
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { Platform } from 'react-native';
import {
  useAnimatedSensor,
  SensorType,
  IOSReferenceFrame,
  useAnimatedReaction,
  runOnJS,
} from 'react-native-reanimated';
import * as Location from 'expo-location';
import { LowPassFilter, angleDifference } from '@/lib/sensors/filters';
import { useAppStore } from '@/store/app';

/** Smoothing factor for the azimuth (angular) low-pass filter. */
const AZIMUTH_ALPHA = 0.08;

/** Smoothing factor for the altitude (linear) low-pass filter. */
const ALTITUDE_ALPHA = 0.10;

/**
 * Smoothing factor for the field rotation (angular) low-pass filter.
 * Lower than az/alt because phone roll changes slowly and the field
 * rotation atan2 is more sensitive to quaternion noise.
 */
const FIELD_ROT_ALPHA = 0.05;

/** Minimum delta (deg) for azimuth/altitude to trigger a state update. */
const MIN_UPDATE_DELTA_DEG = 0.5;

/** Minimum delta (deg) for field rotation to trigger a state update. */
const MIN_FIELD_ROT_DELTA_DEG = 1.0;

/** Degrees-per-radian constant. */
const RAD2DEG = 180 / Math.PI;

/** Sensor update interval in ms (~20 Hz). */
const SENSOR_INTERVAL_MS = 50;

/**
 * Altitude (deg) at which we start blending camera-azimuth with
 * phone-top-azimuth to avoid atan2 instability near the poles.
 */
const ZENITH_BLEND_START = 70;

/** Altitude (deg) at which we fully use phone-top-azimuth. */
const ZENITH_BLEND_END = 85;

/**
 * Altitude (deg) above which azimuth is frozen to avoid instability at
 * the zenith/nadir where azimuth is mathematically undefined.
 */
const AZIMUTH_FREEZE_ALT = 88;

export interface OrientationResult {
  /** Compass heading / azimuth in degrees [0, 360). 0 = North. */
  azimuth: number;
  /** Device tilt / altitude in degrees [-90, 90]. 0 = horizon, 90 = zenith. */
  altitude: number;
  /** Field rotation in degrees (-180, 180]. Angle between "sky up" and "screen up". */
  fieldRotation: number;
}

/**
 * Provides the current device orientation (azimuth, altitude, fieldRotation)
 * derived from hardware sensors via react-native-reanimated's useAnimatedSensor.
 * When sensors are unavailable the hook returns the last known values
 * from the app store (which may be updated via manual gesture controls).
 */
export function useOrientation(): OrientationResult {
  const setViewDirection = useAppStore((s) => s.setViewDirection);
  const setSensorAvailable = useAppStore((s) => s.setSensorAvailable);
  const storeAzimuth = useAppStore((s) => s.azimuth);
  const storeAltitude = useAppStore((s) => s.altitude);
  const storeFieldRotation = useAppStore((s) => s.fieldRotation);
  // Stored magnetic declination (degrees) to convert magnetic->true headings.
  const magneticDeclination = useAppStore((s) => s.magneticDeclination);

  const [azimuth, setAzimuth] = useState(storeAzimuth);
  const [altitude, setAltitude] = useState(storeAltitude);
  const [fieldRotation, setFieldRotation] = useState(storeFieldRotation);

  // Filters are created once and persist across re-renders.
  const azFilter = useRef(new LowPassFilter(AZIMUTH_ALPHA, true)).current;
  const altFilter = useRef(new LowPassFilter(ALTITUDE_ALPHA, false)).current;
  const frFilter = useRef(new LowPassFilter(FIELD_ROT_ALPHA, true)).current;

  const lastAzRef = useRef(storeAzimuth);
  const lastAltRef = useRef(storeAltitude);
  const lastFrRef = useRef(storeFieldRotation);
  const headingRef = useRef<number | null>(null);

  useEffect(() => {
    lastAzRef.current = storeAzimuth;
    lastAltRef.current = storeAltitude;
    lastFrRef.current = storeFieldRotation;
  }, [storeAzimuth, storeAltitude, storeFieldRotation]);

  // --- Reanimated rotation sensor ---
  const rotationSensor = useAnimatedSensor(SensorType.ROTATION, {
    interval: SENSOR_INTERVAL_MS,
    adjustToInterfaceOrientation: true,
    // Prefer a true-north reference on iOS when available; otherwise fall back
    // to magnetic-north. On Android this option is ignored.
    iosReferenceFrame:
      Platform.OS === 'ios'
        ? IOSReferenceFrame.XTrueNorthZVertical
        : IOSReferenceFrame.XMagneticNorthZVertical,
  });

  // Notify the rest of the app whether sensors are available.
  useEffect(() => {
    setSensorAvailable(rotationSensor.isAvailable);
  }, [rotationSensor.isAvailable, setSensorAvailable]);

  // JS-thread callback invoked from the worklet via runOnJS.
  const processSensorData = useCallback(
    (qw: number, qx: number, qy: number, qz: number) => {
      // ================================================================
      // Quaternion → world vectors
      // ================================================================
      //
      // Reference frame (XMagneticNorthZVertical):
      //   World X = magnetic North, Y = East, Z = Up  (right-handed)
      //
      // The quaternion represents the rotation FROM the reference frame
      // TO the device frame:  v_device = R * v_reference
      //
      // To convert a device-frame vector to the world frame we use the
      // inverse (transpose):  v_world = R^T * v_device
      //
      // R^T columns = R rows, so for device vector v we pick the
      // corresponding ROW of R:
      //
      // R = [1-2(y²+z²)  2(xy-wz)   2(xz+wy)]
      //     [2(xy+wz)    1-2(x²+z²) 2(yz-wx)]
      //     [2(xz-wy)    2(yz+wx)   1-2(x²+y²)]
      //
      // where w=qw, x=qx, y=qy, z=qz.
      // ================================================================

      // --- Camera direction: device [0, 0, -1] → world = -(R row 2) ---
      const camN  = -(2 * (qx * qz - qw * qy));
      const camE  = -(2 * (qy * qz + qw * qx));
      const camUp = -(1 - 2 * (qx * qx + qy * qy));

      // --- Screen up: device [0, 1, 0] → world = R row 1 ---
      const topN  = 2 * (qx * qy + qw * qz);
      const topE  = 1 - 2 * (qx * qx + qz * qz);
      const topUp = 2 * (qy * qz - qw * qx);

      // --- Altitude: asin of vertical component ---
      const rawAlt = Math.asin(Math.max(-1, Math.min(1, camUp))) * RAD2DEG;
      const absAlt = Math.abs(rawAlt);

      // --- Azimuth ---
      // Near the horizon the camera's horizontal projection is strong and
      // stable.  Near the zenith / nadir the projection shrinks to ~0 and
      // atan2 becomes noisy.  In that region we use the phone's "top"
      // direction (device +Y) instead, which always has a strong horizontal
      // component when the phone is nearly flat.
      let rawAz: number;
      if (absAlt >= AZIMUTH_FREEZE_ALT) {
        // At (near) zenith/nadir the azimuth is undefined; freeze it.
        rawAz = lastAzRef.current;
      } else {
        const camAz = Math.atan2(camE, camN) * RAD2DEG;

        if (absAlt <= ZENITH_BLEND_START) {
          rawAz = camAz;
        } else {
          let topAz = Math.atan2(topE, topN) * RAD2DEG;
          if (rawAlt < 0) topAz += 180;

          if (absAlt >= ZENITH_BLEND_END) {
            rawAz = topAz;
          } else {
            const t =
              (absAlt - ZENITH_BLEND_START) /
              (ZENITH_BLEND_END - ZENITH_BLEND_START);
            rawAz = camAz + t * angleDifference(camAz, topAz);
          }
        }
      }

      rawAz = ((rawAz % 360) + 360) % 360;

      // ================================================================
      // Field rotation: 3rd rotational DOF
      // ================================================================
      //
      // The (azimuth, altitude) pair defines where the camera points on
      // the celestial sphere, but not how the phone is rolled around
      // that viewing axis.  fieldRotation captures the roll as the
      // signed angle between:
      //   - skyRef:  a "sky up" reference projected onto the view plane
      //   - screenUp: device +Y (topN, topE, topUp) in the view plane
      //
      // Near the horizon, skyRef = world Up [0,0,1] projected ⊥ to cam.
      // Near the zenith/nadir this projection → 0, so we blend toward
      // world North [1,0,0] (flipped at nadir for consistency).
      // ================================================================

      // Project world Up [0,0,1] perpendicular to cam direction.
      // proj(v, cam) = v − (v·cam) * cam
      const dotUpCam = camUp; // [0,0,1] · cam
      let refN  = -dotUpCam * camN;
      let refE  = -dotUpCam * camE;
      let refUp = 1 - dotUpCam * camUp;
      let refLen = Math.sqrt(refN * refN + refE * refE + refUp * refUp);

      if (absAlt > ZENITH_BLEND_START) {
        // North reference: project world North [1,0,0] perpendicular to cam
        const dotNorthCam = camN; // [1,0,0] · cam
        let nRefN  = 1 - dotNorthCam * camN;
        let nRefE  = -dotNorthCam * camE;
        let nRefUp = -dotNorthCam * camUp;
        // At nadir the view is mirrored; flip reference for continuity
        if (rawAlt < 0) { nRefN = -nRefN; nRefE = -nRefE; nRefUp = -nRefUp; }
        const nRefLen = Math.sqrt(nRefN * nRefN + nRefE * nRefE + nRefUp * nRefUp);

        if (absAlt >= ZENITH_BLEND_END) {
          if (nRefLen > 1e-6) {
            refN = nRefN / nRefLen; refE = nRefE / nRefLen; refUp = nRefUp / nRefLen;
            refLen = 1;
          }
        } else {
          const t =
            (absAlt - ZENITH_BLEND_START) /
            (ZENITH_BLEND_END - ZENITH_BLEND_START);
          // Normalise both before blending
          if (refLen > 1e-6) { refN /= refLen; refE /= refLen; refUp /= refLen; }
          if (nRefLen > 1e-6) { nRefN /= nRefLen; nRefE /= nRefLen; nRefUp /= nRefLen; }
          refN  = refN * (1 - t) + nRefN * t;
          refE  = refE * (1 - t) + nRefE * t;
          refUp = refUp * (1 - t) + nRefUp * t;
          refLen = Math.sqrt(refN * refN + refE * refE + refUp * refUp);
          if (refLen > 1e-6) { refN /= refLen; refE /= refLen; refUp /= refLen; }
          refLen = 1;
        }
      }

      // Signed angle from skyRef to screenUp in the view plane.
      // cross = skyRef × screenUp; component along cam gives the sine.
      const cN  = refE * topUp - refUp * topE;
      const cE  = refUp * topN - refN  * topUp;
      const cUp = refN  * topE - refE  * topN;
      const crossDot = cN * camN + cE * camE + cUp * camUp;
      const refDot   = refN * topN + refE * topE + refUp * topUp;
      const rawFieldRot = Math.atan2(crossDot, refDot) * RAD2DEG;

      // ================================================================
      // Low-pass filtering and delta-gated state updates
      // ================================================================
      //
      // Position (az/alt) and field rotation are gated independently so
      // that noise in one channel cannot trigger spurious updates in the
      // other.  The store always receives the latest values from both
      // channels whenever either one triggers an update.
      // ================================================================
      const smoothAz  = azFilter.update(rawAz);
      const smoothAlt = altFilter.update(rawAlt);
      const smoothFr  = frFilter.update(rawFieldRot);
      // Normalise to (-180, 180]
      const normFr = ((smoothFr % 360) + 540) % 360 - 180;

      // Apply stored magnetic declination to convert (magnetic -> true)
      // If the sensor reference frame is already true-north this will be
      // a no-op (magneticDeclination should be zero in that case).
      const smoothAzTrue = ((smoothAz + magneticDeclination) % 360 + 360) % 360;

      const deltaAz = Math.abs(
        ((smoothAzTrue - lastAzRef.current + 540) % 360) - 180,
      );
      const deltaAlt = Math.abs(smoothAlt - lastAltRef.current);
      const deltaFr  = Math.abs(
        ((normFr - lastFrRef.current + 540) % 360) - 180,
      );

      const posChanged = deltaAz >= MIN_UPDATE_DELTA_DEG || deltaAlt >= MIN_UPDATE_DELTA_DEG;
      const rotChanged = deltaFr >= MIN_FIELD_ROT_DELTA_DEG;

      if (posChanged || rotChanged) {
        if (posChanged) {
          lastAzRef.current  = smoothAzTrue;
          lastAltRef.current = smoothAlt;
          setAzimuth(smoothAzTrue);
          setAltitude(smoothAlt);
        }
        if (rotChanged) {
          lastFrRef.current = normFr;
          setFieldRotation(normFr);
        }
        setViewDirection(
          lastAzRef.current,
          lastAltRef.current,
          lastFrRef.current,
        );
      }
    },
    [azFilter, altFilter, frFilter, setAzimuth, setAltitude, setFieldRotation, setViewDirection, magneticDeclination],
  );

  // React to sensor value changes on the UI thread and bridge to JS thread.
  useAnimatedReaction(
    () => {
      const v = rotationSensor.sensor.value;
      return { qw: v.qw, qx: v.qx, qy: v.qy, qz: v.qz };
    },
    (current, previous) => {
      if (
        previous === null ||
        current.qw !== previous.qw ||
        current.qx !== previous.qx ||
        current.qy !== previous.qy ||
        current.qz !== previous.qz
      ) {
        runOnJS(processSensorData)(
          current.qw,
          current.qx,
          current.qy,
          current.qz,
        );
      }
    },
    [processSensorData],
  );

  // --- Fallback: OS compass heading when rotation sensor is unavailable ---
  useEffect(() => {
    if (rotationSensor.isAvailable) return;

    let headingSub: Location.LocationSubscription | null = null;

    async function startHeadingFallback() {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') return;

        headingSub = await Location.watchHeadingAsync((heading) => {
          // Prefer trueHeading when available; otherwise use magHeading
          // and apply stored magnetic declination.
          const hasTrue = Number.isFinite(heading.trueHeading);
          const hasMag = Number.isFinite(heading.magHeading);
          let next: number | undefined = undefined;
          if (hasTrue) next = heading.trueHeading as number;
          else if (hasMag) next = (heading.magHeading as number) + magneticDeclination;
          if (next === undefined || !Number.isFinite(next)) return;

          headingRef.current = next;

          const smoothAz = azFilter.update(next);
          const smoothAzTrue = ((smoothAz + magneticDeclination) % 360 + 360) % 360;
          const deltaAz = Math.abs(
            ((smoothAzTrue - lastAzRef.current + 540) % 360) - 180,
          );
          if (deltaAz >= MIN_UPDATE_DELTA_DEG) {
            lastAzRef.current = smoothAzTrue;
            setAzimuth(smoothAzTrue);
            setViewDirection(smoothAzTrue, lastAltRef.current);
          }
        });
      } catch {
        // Ignore heading failures.
      }
    }

    startHeadingFallback();

    return () => {
      headingSub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotationSensor.isAvailable]);

  // Reset filters on unmount.
  useEffect(() => {
    return () => {
      azFilter.reset();
      altFilter.reset();
      frFilter.reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { azimuth, altitude, fieldRotation };
}

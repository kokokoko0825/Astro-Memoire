import { create } from 'zustand';

export interface AppState {
  /** Field of view in degrees (range 10 - 120, default 60) */
  fov: number;
  /** Current view azimuth in degrees (0 - 360, 0 = North) */
  azimuth: number;
  /** Current view altitude in degrees (-90 to 90, 0 = horizon) */
  altitude: number;
  /** Field rotation in degrees (-180 to 180). Compensates for device roll. */
  fieldRotation: number;
  /** Observer latitude in degrees (-90 to 90) */
  latitude: number;
  /** Observer longitude in degrees (-180 to 180) */
  longitude: number;
  /** Local magnetic declination in degrees (magnetic -> true). Positive = magnetic east of true. */
  magneticDeclination: number;
  /** Whether the device orientation sensors have been calibrated */
  isCalibrated: boolean;
  /** Whether device orientation sensors (gyro + magnetometer) are available */
  sensorAvailable: boolean;
  /** Currently selected celestial body (for detail panel), or null */
  selectedBody: string | null;
  /** Navigation target (az/alt for arrow indicator), or null */
  navigationTarget: { az: number; alt: number } | null;

  setFov: (fov: number) => void;
  setViewDirection: (az: number, alt: number, fieldRot?: number) => void;
  setObserverLocation: (lat: number, lon: number) => void;
  setCalibrated: (calibrated: boolean) => void;
  setSensorAvailable: (available: boolean) => void;
  setSelectedBody: (body: string | null) => void;
  setNavigationTarget: (target: { az: number; alt: number } | null) => void;
  /** Set the local magnetic declination (degrees) used to correct headings. */
  setMagneticDeclination: (deg: number) => void;
}

/** Default location: Tokyo */
const DEFAULT_LATITUDE = 35.6762;
const DEFAULT_LONGITUDE = 139.6503;

export const useAppStore = create<AppState>()((set) => ({
  // --- defaults ---
  fov: 60,
  azimuth: 0,
  altitude: 45,
  fieldRotation: 0,
  latitude: DEFAULT_LATITUDE,
  longitude: DEFAULT_LONGITUDE,
  isCalibrated: false,
  sensorAvailable: false,
  selectedBody: null,
  navigationTarget: null,
  magneticDeclination: 0,

  // --- actions ---
  setFov: (fov) => set({ fov: Math.max(10, Math.min(120, fov)) }),

  setViewDirection: (az, alt, fieldRot?) =>
    set((state) => ({
      azimuth: ((az % 360) + 360) % 360,
      altitude: Math.max(-90, Math.min(90, alt)),
      fieldRotation: fieldRot !== undefined ? fieldRot : state.fieldRotation,
    })),

  setObserverLocation: (lat, lon) =>
    set({ latitude: lat, longitude: lon }),

  setCalibrated: (calibrated) => set({ isCalibrated: calibrated }),

  setSensorAvailable: (available) => set({ sensorAvailable: available }),

  setSelectedBody: (body) => set({ selectedBody: body }),

  setNavigationTarget: (target) => set({ navigationTarget: target }),

  setMagneticDeclination: (deg) => set({ magneticDeclination: deg }),
}));

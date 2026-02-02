import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface SettingsState {
  /** Display language */
  language: 'ja' | 'en';
  /** Whether to draw constellation lines on the sky canvas */
  showConstellationLines: boolean;
  /** Whether to display constellation name labels */
  showConstellationLabels: boolean;
  /** Whether to display individual star name labels */
  showStarLabels: boolean;
  /** Whether to display planets on the sky canvas */
  showPlanets: boolean;
  /** Whether to display the Moon on the sky canvas */
  showMoon: boolean;
  /** Whether to display the Sun indicator (twilight glow) */
  showSun: boolean;
  /** Whether to display satellites on the sky canvas */
  showSatellites: boolean;
  /** Whether to include Starlink satellites (many satellites, may affect performance) */
  showStarlink: boolean;
  /** Whether ISS pass notifications are enabled */
  issNotifications: boolean;
  /** Whether to determine location automatically (GPS) or from manual input */
  locationMode: 'auto' | 'manual';
  /** Manually-entered observer latitude (degrees, -90 to 90) */
  manualLatitude: number;
  /** Manually-entered observer longitude (degrees, -180 to 180) */
  manualLongitude: number;

  setLanguage: (lang: 'ja' | 'en') => void;
  toggleConstellationLines: () => void;
  toggleConstellationLabels: () => void;
  toggleStarLabels: () => void;
  togglePlanets: () => void;
  toggleMoon: () => void;
  toggleSun: () => void;
  toggleSatellites: () => void;
  toggleStarlink: () => void;
  toggleIssNotifications: () => void;
  setLocationMode: (mode: 'auto' | 'manual') => void;
  setManualLocation: (lat: number, lon: number) => void;
}

/** Default location: Tokyo */
const DEFAULT_LATITUDE = 35.6762;
const DEFAULT_LONGITUDE = 139.6503;

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      // --- defaults ---
      language: 'ja',
      showConstellationLines: true,
      showConstellationLabels: true,
      showStarLabels: true,
      showPlanets: true,
      showMoon: true,
      showSun: true,
      showSatellites: true,
      showStarlink: false,
      issNotifications: false,
      locationMode: 'auto',
      manualLatitude: DEFAULT_LATITUDE,
      manualLongitude: DEFAULT_LONGITUDE,

      // --- actions ---
      setLanguage: (lang) => set({ language: lang }),

      toggleConstellationLines: () =>
        set((s) => ({ showConstellationLines: !s.showConstellationLines })),

      toggleConstellationLabels: () =>
        set((s) => ({ showConstellationLabels: !s.showConstellationLabels })),

      toggleStarLabels: () =>
        set((s) => ({ showStarLabels: !s.showStarLabels })),

      togglePlanets: () => set((s) => ({ showPlanets: !s.showPlanets })),

      toggleMoon: () => set((s) => ({ showMoon: !s.showMoon })),

      toggleSun: () => set((s) => ({ showSun: !s.showSun })),

      toggleSatellites: () =>
        set((s) => ({ showSatellites: !s.showSatellites })),

      toggleStarlink: () => set((s) => ({ showStarlink: !s.showStarlink })),

      toggleIssNotifications: () =>
        set((s) => ({ issNotifications: !s.issNotifications })),

      setLocationMode: (mode) => set({ locationMode: mode }),

      setManualLocation: (lat, lon) =>
        set({ manualLatitude: lat, manualLongitude: lon }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

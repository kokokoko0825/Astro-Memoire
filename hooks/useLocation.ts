/**
 * @module useLocation
 * Provides the observer's geographic location for astronomical calculations.
 *
 * - In "auto" mode: requests GPS permission and uses expo-location with
 *   low accuracy to conserve battery.
 * - In "manual" mode: reads the manually-entered coordinates from the
 *   settings store.
 * - Falls back to the manual settings if permission is denied.
 * - Updates the app store so all consumers share the same location.
 */

import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { useSettingsStore } from '@/store/settings';
import { useAppStore } from '@/store/app';
import { getMagneticDeclination } from '@/lib/magnetism/declination';

export interface LocationResult {
  /** Observer latitude in degrees (-90 to 90). */
  latitude: number;
  /** Observer longitude in degrees (-180 to 180). */
  longitude: number;
}

/**
 * Returns the current observer location, respecting the user's
 * locationMode preference ("auto" or "manual").
 */
export function useLocation(): LocationResult {
  const locationMode = useSettingsStore((s) => s.locationMode);
  const manualLatitude = useSettingsStore((s) => s.manualLatitude);
  const manualLongitude = useSettingsStore((s) => s.manualLongitude);

  const setObserverLocation = useAppStore((s) => s.setObserverLocation);
  const latitude = useAppStore((s) => s.latitude);
  const longitude = useAppStore((s) => s.longitude);

  // Keep a ref to the location subscription so we can clean it up.
  const watchRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    // Clean up any previous subscription before (re-)subscribing.
    watchRef.current?.remove();
    watchRef.current = null;

    if (locationMode === 'manual') {
      setObserverLocation(manualLatitude, manualLongitude);
      return;
    }

    // --- Auto mode ---
    let cancelled = false;

    async function startWatching() {
      let status: Location.PermissionStatus = 'denied';
      try {
        const result = await Location.requestForegroundPermissionsAsync();
        status = result.status;
      } catch {
        status = 'denied';
      }

      if (status !== 'granted') {
        // Permission denied -- fall back to manual settings.
        if (!cancelled) {
          setObserverLocation(manualLatitude, manualLongitude);
        }
        return;
      }

      // Get an initial fix immediately so the sky draws in the right place.
      try {
        const initial = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Low,
        });
        if (!cancelled) {
          setObserverLocation(
            initial.coords.latitude,
            initial.coords.longitude,
          );
          // Compute magnetic declination for this initial location.
          (async () => {
            try {
              const decl = await getMagneticDeclination(
                initial.coords.latitude,
                initial.coords.longitude,
                new Date(),
              );
              useAppStore.getState().setMagneticDeclination(decl);
            } catch {
              /* ignore */
            }
          })();
        }
      } catch {
        // Silently fall back to manual if initial fix fails.
        if (!cancelled) {
          setObserverLocation(manualLatitude, manualLongitude);
        }
      }

      // Then watch for slow updates in the background.
      if (cancelled) return;

      try {
        const sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Low,
            // Only update when the user moves significantly.
            distanceInterval: 1000, // metres
          },
          (loc) => {
            if (!cancelled) {
              setObserverLocation(loc.coords.latitude, loc.coords.longitude);
                // Update magnetic declination on location updates (best-effort).
                (async () => {
                  try {
                    const decl = await getMagneticDeclination(
                      loc.coords.latitude,
                      loc.coords.longitude,
                      new Date(),
                    );
                    useAppStore.getState().setMagneticDeclination(decl);
                  } catch {
                    /* ignore */
                  }
                })();
            }
          },
        );

        if (cancelled) {
          sub.remove();
        } else {
          watchRef.current = sub;
        }
      } catch {
        // Watching failed -- the initial fix (or manual fallback) is enough.
      }
    }

    startWatching();

    return () => {
      cancelled = true;
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, [locationMode, manualLatitude, manualLongitude, setObserverLocation]);

  return { latitude, longitude };
}

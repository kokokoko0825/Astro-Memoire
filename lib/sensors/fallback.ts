/**
 * @module lib/sensors/fallback
 *
 * Manual sky-view control for environments where hardware sensors are
 * unavailable (web browsers without Device Orientation API, iOS Simulator,
 * Android emulator, etc.).
 *
 * The user drags / swipes on the screen to pan the sky view. Horizontal
 * drags rotate the azimuth and vertical drags adjust the altitude, scaled
 * by the current field-of-view so that the on-screen motion matches 1:1
 * with the rendered sky.
 */

/**
 * Manual sky-view control state and methods.
 *
 * Use {@link createManualControl} to obtain an instance.
 */
export interface ManualControl {
  /** Current azimuth in degrees [0, 360). */
  azimuth: number;
  /** Current altitude in degrees [-90, 90]. */
  altitude: number;

  /**
   * Update the view direction from a drag gesture delta.
   *
   * The mapping is designed so that dragging one full screen-width
   * rotates the view by exactly `fov` degrees in azimuth, and dragging
   * one full screen-height rotates by `fov` degrees in altitude.
   *
   * @param dx - Horizontal pixel delta (positive = drag right = view pans left).
   * @param dy - Vertical pixel delta (positive = drag down = view pans up).
   * @param fov - Current field-of-view in degrees.
   * @param screenWidth - Screen width in pixels (used to normalise dx/dy).
   */
  updateFromDrag: (
    dx: number,
    dy: number,
    fov: number,
    screenWidth: number,
  ) => void;

  /**
   * Reset the view to the initial direction (defaults to South, horizon).
   */
  reset: () => void;
}

/** Default initial azimuth: facing South (180 degrees). */
const DEFAULT_AZIMUTH = 180;

/** Default initial altitude: looking at the horizon (0 degrees). */
const DEFAULT_ALTITUDE = 45;

/**
 * Create a manual sky-view controller.
 *
 * @param initialAz - Starting azimuth in degrees. Defaults to 180 (South).
 * @param initialAlt - Starting altitude in degrees. Defaults to 45.
 * @returns A {@link ManualControl} instance.
 *
 * @example
 * ```ts
 * const ctrl = createManualControl();
 *
 * // In a pan-gesture handler:
 * ctrl.updateFromDrag(event.translationX, event.translationY, fov, screenWidth);
 * console.log(ctrl.azimuth, ctrl.altitude);
 * ```
 */
export function createManualControl(
  initialAz: number = DEFAULT_AZIMUTH,
  initialAlt: number = DEFAULT_ALTITUDE,
): ManualControl {
  const startAz = ((initialAz % 360) + 360) % 360;
  const startAlt = Math.max(-90, Math.min(90, initialAlt));

  const control: ManualControl = {
    azimuth: startAz,
    altitude: startAlt,

    updateFromDrag(
      dx: number,
      dy: number,
      fov: number,
      screenWidth: number,
    ): void {
      if (screenWidth <= 0 || fov <= 0) return;

      // Degrees per pixel: one full screen-width corresponds to `fov` degrees.
      const degPerPx = fov / screenWidth;

      // Dragging right (positive dx) should move the sky leftward,
      // which means the azimuth *decreases*. Negate for natural panning.
      control.azimuth -= dx * degPerPx;

      // Normalise azimuth to [0, 360)
      control.azimuth = ((control.azimuth % 360) + 360) % 360;

      // Dragging down (positive dy) should move the sky upward,
      // which means the altitude *increases*.
      control.altitude += dy * degPerPx;

      // Clamp altitude to [-90, 90]
      control.altitude = Math.max(-90, Math.min(90, control.altitude));
    },

    reset(): void {
      control.azimuth = startAz;
      control.altitude = startAlt;
    },
  };

  return control;
}

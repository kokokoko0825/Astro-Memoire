/**
 * @module lib/sensors/filters
 *
 * Low-pass filter utilities for smoothing noisy sensor data.
 * Designed for use with device orientation sensors (gyroscope, magnetometer)
 * where angular wrapping at the 0/360-degree boundary must be handled
 * correctly.
 */

/**
 * Compute the shortest signed angular difference between two angles.
 *
 * The result is always in the range (-180, 180], representing the minimal
 * rotation from angle `a` to angle `b`. This correctly handles the
 * 0/360-degree wrap-around boundary.
 *
 * @param a - First angle in degrees
 * @param b - Second angle in degrees
 * @returns Shortest signed difference (b - a), clamped to (-180, 180]
 *
 * @example
 * ```ts
 * angleDifference(350, 10);  // 20  (shortest path crosses 0)
 * angleDifference(10, 350);  // -20
 * angleDifference(90, 270);  // 180
 * ```
 */
export function angleDifference(a: number, b: number): number {
  let diff = ((b - a) % 360 + 540) % 360 - 180;
  return diff;
}

/**
 * Exponential moving average (EMA) filter with angular wrapping support.
 *
 * Standard EMA: `filtered = alpha * raw + (1 - alpha) * filtered`
 *
 * For angular values (e.g. compass heading), the filter uses
 * {@link angleDifference} to compute the shortest-path delta so that the
 * filter does not jump wildly when crossing the 0/360-degree boundary.
 *
 * @example
 * ```ts
 * const azFilter = new LowPassFilter(0.15);
 * // On each sensor update:
 * const smoothAz = azFilter.update(rawAzimuth);
 * ```
 */
export class LowPassFilter {
  /** Current filtered value, or `null` before the first sample. */
  private value: number | null = null;

  /**
   * @param alpha - Smoothing factor in (0, 1].
   *   Smaller values produce heavier smoothing (more lag, less noise).
   *   Typical range for orientation sensors: 0.08 - 0.25.
   *   Defaults to 0.15.
   * @param isAngular - When `true`, the filter wraps values across the
   *   0/360-degree boundary. Set to `false` for linear values like altitude.
   *   Defaults to `false`.
   */
  constructor(
    private readonly alpha: number = 0.15,
    private readonly isAngular: boolean = false,
  ) {}

  /**
   * Feed a new raw sample and return the filtered (smoothed) value.
   *
   * On the very first call the raw value is accepted as-is (no smoothing).
   *
   * @param rawValue - Unfiltered sensor reading (degrees for angular mode,
   *   arbitrary units otherwise).
   * @returns Smoothed value after applying the EMA.
   */
  update(rawValue: number): number {
    if (this.value === null) {
      this.value = rawValue;
      return rawValue;
    }

    if (this.isAngular) {
      // Use shortest angular path so the filter does not jump at 0/360
      const delta = angleDifference(this.value, rawValue);
      this.value = this.value + this.alpha * delta;
      // Normalise to [0, 360)
      this.value = ((this.value % 360) + 360) % 360;
    } else {
      // Standard linear EMA
      this.value = this.alpha * rawValue + (1 - this.alpha) * this.value;
    }

    return this.value;
  }

  /**
   * Return the current filtered value without feeding a new sample.
   * Returns `null` if no sample has been processed yet.
   */
  peek(): number | null {
    return this.value;
  }

  /**
   * Reset the filter state so the next {@link update} call will re-initialise
   * from the raw value.
   */
  reset(): void {
    this.value = null;
  }
}

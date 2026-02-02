/**
 * Sun indicator component using react-native-svg.
 * Shows a warm glow at the horizon during twilight.
 */

import React, { useMemo } from "react";
import { Circle, G } from "react-native-svg";
import { projectToScreen } from "@/lib/astronomy/projection";
import type { SolarSystemBody } from "@/lib/astronomy/bodies";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SunIndicatorProps {
  /** The Sun body, or null if not yet computed. */
  sun: SolarSystemBody | null;
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SunIndicator({
  sun,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
}: SunIndicatorProps) {
  const glow = useMemo(() => {
    if (!sun) return null;
    if (sun.alt > 0) return null;
    if (sun.alt <= -18) return null;

    const horizonPoint = projectToScreen(
      sun.az,
      0,
      centerAz,
      centerAlt,
      fov,
      screenWidth,
      screenHeight,
    );

    if (!horizonPoint.visible) return null;

    const intensity = 1 - Math.abs(sun.alt) / 18;

    return {
      x: horizonPoint.x,
      intensity,
    };
  }, [sun, centerAz, centerAlt, fov, screenWidth, screenHeight]);

  if (!glow) return null;

  return (
    <G>
      {[3, 2, 1, 0].map((i) => {
        const alpha = 0.03 * (4 - i) * glow.intensity;
        return (
          <Circle
            key={`sun-glow-${i}`}
            cx={glow.x}
            cy={screenHeight}
            r={40 + i * 30}
            fill={`rgba(255, 180, 80, ${alpha.toFixed(3)})`}
          />
        );
      })}
    </G>
  );
}

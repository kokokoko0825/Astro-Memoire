/**
 * Star rendering component using react-native-svg.
 * Renders visible stars with magnitude-based sizing and B-V color mapping.
 */

import React, { useMemo } from "react";
import { Circle, G } from "react-native-svg";
import type { StarCatalog } from "@/lib/astronomy/pipeline";
import { projectVisibleStars } from "@/lib/astronomy/pipeline";

interface StarRendererProps {
  catalog: StarCatalog;
  positions: Float32Array;
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
}

export function StarRenderer({
  catalog,
  positions,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
}: StarRendererProps) {
  const maxMagnitude = useMemo(() => {
    if (fov >= 100) return 3.5;
    if (fov >= 80) return 4.0;
    if (fov >= 60) return 4.7;
    return 5.5;
  }, [fov]);

  const visibleStars = useMemo(
    () =>
      projectVisibleStars(
        positions,
        catalog,
        centerAz,
        centerAlt,
        fov,
        screenWidth,
        screenHeight,
        maxMagnitude,
      ),
    [
      positions,
      catalog,
      centerAz,
      centerAlt,
      fov,
      screenWidth,
      screenHeight,
      maxMagnitude,
    ],
  );

  return (
    <G>
      {visibleStars.map((star) => {
        const r = (star.color >> 16) & 0xff;
        const g = (star.color >> 8) & 0xff;
        const b = star.color & 0xff;
        const fill = `rgba(${r}, ${g}, ${b}, ${star.alpha})`;

        return (
          <Circle
            key={`star-${star.index}`}
            cx={star.x}
            cy={star.y}
            r={star.radius}
            fill={fill}
          />
        );
      })}
    </G>
  );
}

/**
 * Navigation arrow that points toward a selected celestial object
 * when it is outside the current field of view.
 */

import React, { useMemo } from 'react';
import { Path } from 'react-native-svg';
import { projectToScreen } from '@/lib/astronomy/projection';
import { angleDifference } from '@/lib/astronomy/utils';

interface NavigationArrowProps {
  /** Target azimuth in degrees. */
  targetAz: number;
  /** Target altitude in degrees. */
  targetAlt: number;
  /** Centre of the viewport azimuth in degrees. */
  centerAz: number;
  /** Centre of the viewport altitude in degrees. */
  centerAlt: number;
  /** Field of view in degrees (horizontal span). */
  fov: number;
  /** Screen width in pixels. */
  screenWidth: number;
  /** Screen height in pixels. */
  screenHeight: number;
}

/** Arrow triangle size in pixels. */
const ARROW_SIZE = 20;

/** Margin from the screen edge where the arrow is drawn. */
const EDGE_MARGIN = 30;

/** Arrow colour (bright cyan). */
const ARROW_COLOR = 'rgba(100, 200, 255, 0.8)';

export function NavigationArrow({
  targetAz,
  targetAlt,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
}: NavigationArrowProps) {
  const pathD = useMemo(() => {
    const screen = projectToScreen(
      targetAz,
      targetAlt,
      centerAz,
      centerAlt,
      fov,
      screenWidth,
      screenHeight,
    );

    if (screen.visible) {
      return null;
    }

    const deltaAz = angleDifference(centerAz, targetAz);
    const deltaAlt = targetAlt - centerAlt;
    const angle = Math.atan2(-deltaAlt, deltaAz);

    const halfW = screenWidth / 2 - EDGE_MARGIN;
    const halfH = screenHeight / 2 - EDGE_MARGIN;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let t = Infinity;
    if (cosA !== 0) {
      const tx = halfW / Math.abs(cosA);
      if (tx < t) t = tx;
    }
    if (sinA !== 0) {
      const ty = halfH / Math.abs(sinA);
      if (ty < t) t = ty;
    }

    const cx = screenWidth / 2 + t * cosA;
    const cy = screenHeight / 2 + t * sinA;

    const half = ARROW_SIZE / 2;
    const tipX = cx + ARROW_SIZE * Math.cos(angle);
    const tipY = cy + ARROW_SIZE * Math.sin(angle);

    const perpAngle = angle + Math.PI / 2;
    const backX = cx - half * Math.cos(angle);
    const backY = cy - half * Math.sin(angle);

    const base1X = backX + half * Math.cos(perpAngle);
    const base1Y = backY + half * Math.sin(perpAngle);
    const base2X = backX - half * Math.cos(perpAngle);
    const base2Y = backY - half * Math.sin(perpAngle);

    return `M${tipX} ${tipY} L${base1X} ${base1Y} L${base2X} ${base2Y} Z`;
  }, [targetAz, targetAlt, centerAz, centerAlt, fov, screenWidth, screenHeight]);

  if (!pathD) return null;

  return <Path d={pathD} fill={ARROW_COLOR} />;
}

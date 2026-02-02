/**
 * Moon rendering component using react-native-svg.
 * Renders a stylised moon disc with a simple phase overlay and label.
 */

import React, { useMemo } from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { projectToScreen } from "@/lib/astronomy/projection";
import type { SolarSystemBody } from "@/lib/astronomy/bodies";
import { getPlanetDisplayRadius } from "@/lib/astronomy/bodies";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface MoonRendererProps {
  /** The Moon body, or null if not yet computed. */
  moon: SolarSystemBody | null;
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
  language: "ja" | "en";
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Moon colour -- a soft warm white (0xFFF8DC / cornsilk). */
const MOON_COLOR = "rgba(255, 248, 220, 1)";
/** Dark-side overlay colour. */
const DARK_COLOR = "rgba(0, 0, 17, 0.8)";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MoonRenderer({
  moon,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
  language,
}: MoonRendererProps) {
  const data = useMemo(() => {
    if (!moon) return null;

    const screen = projectToScreen(
      moon.az,
      moon.alt,
      centerAz,
      centerAlt,
      fov,
      screenWidth,
      screenHeight,
    );

    if (!screen.visible) return null;

    const radius = Math.max(4, getPlanetDisplayRadius(-12.7, fov));
    const litFraction = moon.illuminationFraction ?? 0.5;
    const offset = (0.5 - litFraction) * radius * 2;

    return {
      cx: screen.x,
      cy: screen.y,
      radius,
      offset,
      label: language === "ja" ? "月" : "Moon",
    };
  }, [moon, centerAz, centerAlt, fov, screenWidth, screenHeight, language]);

  if (!data) return null;

  return (
    <G>
      <Circle cx={data.cx} cy={data.cy} r={data.radius} fill={MOON_COLOR} />
      {Math.abs(data.offset) > 0.5 ? (
        <Circle
          cx={data.cx + data.offset}
          cy={data.cy}
          r={data.radius}
          fill={DARK_COLOR}
        />
      ) : null}
      <Circle
        cx={data.cx}
        cy={data.cy}
        r={data.radius * 2.5}
        fill="rgba(255, 248, 220, 0.08)"
      />
      <SvgText
        x={data.cx + 1}
        y={data.cy + data.radius + 11}
        fill="rgba(0, 0, 0, 0.5)"
        fontSize={10}
        textAnchor="middle"
      >
        {data.label}
      </SvgText>
      <SvgText
        x={data.cx}
        y={data.cy + data.radius + 10}
        fill="rgba(255, 255, 255, 0.8)"
        fontSize={10}
        textAnchor="middle"
      >
        {data.label}
      </SvgText>
    </G>
  );
}

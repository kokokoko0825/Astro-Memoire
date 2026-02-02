/**
 * Planet rendering component using react-native-svg.
 * Renders Mercury through Neptune on the sky canvas with colour-coded dots
 * and localised name labels.
 */

import React, { useMemo } from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { projectToScreen } from "@/lib/astronomy/projection";
import type { SolarSystemBody } from "@/lib/astronomy/bodies";
import { PLANET_COLORS, getPlanetDisplayRadius } from "@/lib/astronomy/bodies";

// ---------------------------------------------------------------------------
// Localised planet name map
// ---------------------------------------------------------------------------

const PLANET_NAMES: Record<string, { ja: string; en: string }> = {
  Mercury: { ja: "水星", en: "Mercury" },
  Venus: { ja: "金星", en: "Venus" },
  Mars: { ja: "火星", en: "Mars" },
  Jupiter: { ja: "木星", en: "Jupiter" },
  Saturn: { ja: "土星", en: "Saturn" },
  Uranus: { ja: "天王星", en: "Uranus" },
  Neptune: { ja: "海王星", en: "Neptune" },
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface PlanetRendererProps {
  /** All computed solar system bodies; only planets are rendered. */
  bodies: SolarSystemBody[];
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
  language: "ja" | "en";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PlanetRenderer({
  bodies,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
  language,
}: PlanetRendererProps) {
  const planets = useMemo(
    () => bodies.filter((b) => b.name !== "Moon" && b.name !== "Sun"),
    [bodies],
  );

  const visiblePlanets = useMemo(() => {
    return planets
      .map((planet) => {
        const screen = projectToScreen(
          planet.az,
          planet.alt,
          centerAz,
          centerAlt,
          fov,
          screenWidth,
          screenHeight,
        );
        if (!screen.visible) return null;
        return { planet, screen };
      })
      .filter(
        (entry): entry is { planet: SolarSystemBody; screen: { x: number; y: number } } =>
          entry !== null,
      );
  }, [planets, centerAz, centerAlt, fov, screenWidth, screenHeight]);

  return (
    <G>
      {visiblePlanets.map(({ planet, screen }) => {
        const radius = getPlanetDisplayRadius(planet.magnitude, fov);
        const colorHex = PLANET_COLORS[planet.name] ?? 0xcccccc;
        const r = (colorHex >> 16) & 0xff;
        const g = (colorHex >> 8) & 0xff;
        const b = colorHex & 0xff;

        const nameEntry = PLANET_NAMES[planet.name];
        const label =
          nameEntry && (language === "ja" ? nameEntry.ja : nameEntry.en);

        return (
          <G key={`planet-${planet.name}`}>
            <Circle
              cx={screen.x}
              cy={screen.y}
              r={radius * 2}
              fill={`rgba(${r}, ${g}, ${b}, 0.15)`}
            />
            <Circle
              cx={screen.x}
              cy={screen.y}
              r={radius}
              fill={`rgba(${r}, ${g}, ${b}, 1)`}
            />
            {label ? (
              <G>
                <SvgText
                  x={screen.x + 1}
                  y={screen.y + radius + 11}
                  fill="rgba(0, 0, 0, 0.5)"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
                <SvgText
                  x={screen.x}
                  y={screen.y + radius + 10}
                  fill="rgba(255, 255, 255, 0.8)"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              </G>
            ) : null}
          </G>
        );
      })}
    </G>
  );
}

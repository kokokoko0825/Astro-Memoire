/**
 * Satellite rendering component using react-native-svg.
 * Renders ISS, Hubble, Tiangong, and optionally Starlink satellites
 * on the sky canvas with distinct visual styles and labels.
 */

import React, { useMemo } from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { projectToScreen } from "@/lib/astronomy/projection";
import type { SatellitePosition } from "@/lib/satellite/propagator";

// ---------------------------------------------------------------------------
// Visual config
// ---------------------------------------------------------------------------

/** Satellite colour palette (packed 0xRRGGBB). */
const SATELLITE_COLORS: Record<string, number> = {
  ISS: 0xff8800,       // Orange
  Hubble: 0x66bbff,    // Light blue
  Tiangong: 0xffcc00,  // Gold
};
const DEFAULT_SATELLITE_COLOR = 0xaaaaaa; // Grey for Starlink / others

const SATELLITE_NAMES: Record<string, { ja: string; en: string }> = {
  ISS: { ja: "ISS (国際宇宙ステーション)", en: "ISS" },
  "ZARYA": { ja: "ISS", en: "ISS" },
  Hubble: { ja: "ハッブル宇宙望遠鏡", en: "Hubble" },
  "HST": { ja: "ハッブル", en: "Hubble" },
  Tiangong: { ja: "天宮", en: "Tiangong" },
  "CSS (TIANHE)": { ja: "天宮", en: "Tiangong" },
};

/** Featured NORAD IDs get larger dot + label. */
const FEATURED_NORAD_IDS = new Set(["25544", "20580", "48274"]);

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SatelliteRendererProps {
  positions: SatellitePosition[];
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

export function SatelliteRenderer({
  positions,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
  language,
}: SatelliteRendererProps) {
  const rendered = useMemo(() => {
    const entries = positions.map((sat) => {
      if (!sat.visible) return null;

      const screen = projectToScreen(
        sat.az,
        sat.alt,
        centerAz,
        centerAlt,
        fov,
        screenWidth,
        screenHeight,
      );

      if (!screen.visible) return null;

      const isFeatured = FEATURED_NORAD_IDS.has(sat.noradId);
      const colorHex =
        SATELLITE_COLORS[sat.name] ??
        SATELLITE_COLORS[
          Object.keys(SATELLITE_COLORS).find((k) =>
            sat.name.toUpperCase().includes(k.toUpperCase()),
          ) ?? ""
        ] ??
        DEFAULT_SATELLITE_COLOR;

      const r = (colorHex >> 16) & 0xff;
      const g = (colorHex >> 8) & 0xff;
      const b = colorHex & 0xff;

      const nameEntry =
        SATELLITE_NAMES[sat.name] ??
        SATELLITE_NAMES[
          Object.keys(SATELLITE_NAMES).find((k) =>
            sat.name.toUpperCase().includes(k.toUpperCase()),
          ) ?? ""
        ];
      const label = nameEntry
        ? nameEntry[language]
        : sat.name.substring(0, 12);

      return {
        sat,
        screen,
        isFeatured,
        color: { r, g, b },
        label,
      };
    });

    return entries.filter(
      (entry): entry is NonNullable<typeof entry> => entry !== null,
    );
  }, [positions, centerAz, centerAlt, fov, screenWidth, screenHeight, language]);

  return (
    <G>
      {rendered.map((entry) => {
        const { sat, screen, isFeatured, color, label } = entry;
        if (isFeatured) {
          const radius = 3.5;
          return (
            <G key={`sat-${sat.noradId}`}>
              <Circle
                cx={screen.x}
                cy={screen.y}
                r={radius * 3}
                fill={`rgba(${color.r}, ${color.g}, ${color.b}, 0.2)`}
              />
              <Circle
                cx={screen.x}
                cy={screen.y}
                r={radius}
                fill={`rgba(${color.r}, ${color.g}, ${color.b}, 1)`}
              />
              <SvgText
                x={screen.x + radius + 5}
                y={screen.y + 4}
                fill="rgba(0, 0, 0, 0.5)"
                fontSize={9}
              >
                {label}
              </SvgText>
              <SvgText
                x={screen.x + radius + 4}
                y={screen.y + 3}
                fill="rgba(255, 255, 255, 0.75)"
                fontSize={9}
              >
                {label}
              </SvgText>
            </G>
          );
        }

        return (
          <Circle
            key={`sat-${sat.noradId}`}
            cx={screen.x}
            cy={screen.y}
            r={1.2}
            fill={`rgba(${color.r}, ${color.g}, ${color.b}, 0.7)`}
          />
        );
      })}
    </G>
  );
}

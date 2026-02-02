/**
 * Label layer that renders constellation names and bright star names.
 */

import React, { useMemo } from "react";
import { G, Text as SvgText } from "react-native-svg";
import type { StarCatalog } from "@/lib/astronomy/pipeline";
import type {
  ConstellationLine,
  ConstellationNameEntry,
  StarNameEntry,
} from "@/lib/data/loader";
import { projectVisibleStars } from "@/lib/astronomy/pipeline";
import { equatorialToHorizontal, calculateLST } from "@/lib/astronomy";
import { projectToScreen } from "@/lib/astronomy/projection";

/** Only label stars brighter than this magnitude. */
const STAR_LABEL_MAG_LIMIT = 2.5;

interface LabelLayerProps {
  catalog: StarCatalog;
  positions: Float32Array;
  constellationLines: ConstellationLine[];
  constellationNames: ConstellationNameEntry[];
  starNames: StarNameEntry[];
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
  latitude: number;
  longitude: number;
  showConstellationLabels: boolean;
  showStarLabels: boolean;
  language: "ja" | "en";
}

export function LabelLayer({
  catalog,
  positions,
  constellationLines,
  constellationNames,
  starNames,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
  latitude,
  longitude,
  showConstellationLabels,
  showStarLabels,
  language,
}: LabelLayerProps) {
  const constellationLabels = useMemo(() => {
    if (!showConstellationLabels) return [];
    const now = new Date();
    const lst = calculateLST(now, longitude);

    const nameMap = new Map<string, string>();
    for (const entry of constellationNames) {
      nameMap.set(entry.id, language === "ja" ? entry.ja : entry.en);
    }

    const labels: Array<{ id: string; x: number; y: number; text: string }> =
      [];

    for (const constellation of constellationLines) {
      const name = nameMap.get(constellation.id);
      if (!name) continue;

      let sumX = 0;
      let sumY = 0;
      let count = 0;

      for (const polyline of constellation.lines) {
        for (let j = 0; j < polyline.length; j += 2) {
          const ra = polyline[j];
          const dec = polyline[j + 1];

          const { altitude, azimuth } = equatorialToHorizontal(
            ra,
            dec,
            lst,
            latitude,
          );

          const screen = projectToScreen(
            azimuth,
            altitude,
            centerAz,
            centerAlt,
            fov,
            screenWidth,
            screenHeight,
          );

          if (screen.visible) {
            sumX += screen.x;
            sumY += screen.y;
            count++;
          }
        }
      }

      if (count >= 2) {
        labels.push({
          id: constellation.id,
          x: sumX / count,
          y: sumY / count,
          text: name,
        });
      }
    }

    return labels;
  }, [
    constellationLines,
    constellationNames,
    showConstellationLabels,
    language,
    centerAz,
    centerAlt,
    fov,
    screenWidth,
    screenHeight,
    latitude,
    longitude,
  ]);

  const starLabels = useMemo(() => {
    if (!showStarLabels) return [];
    const visibleStars = projectVisibleStars(
      positions,
      catalog,
      centerAz,
      centerAlt,
      fov,
      screenWidth,
      screenHeight,
      STAR_LABEL_MAG_LIMIT,
    );

    const hipNameMap = new Map<number, string>();
    for (const entry of starNames) {
      hipNameMap.set(entry.hip, language === "ja" ? entry.ja : entry.en);
    }

    const labels: Array<{ id: number; x: number; y: number; text: string }> =
      [];

    for (const star of visibleStars) {
      const mag = catalog.mag[star.index];
      if (mag > STAR_LABEL_MAG_LIMIT) continue;

      const hip = catalog.hip[star.index];
      if (hip <= 0) continue;

      const name = hipNameMap.get(hip);
      if (!name) continue;

      labels.push({
        id: hip,
        x: star.x + star.radius + 3,
        y: star.y - 2,
        text: name,
      });
    }

    return labels;
  }, [
    catalog,
    positions,
    starNames,
    showStarLabels,
    language,
    centerAz,
    centerAlt,
    fov,
    screenWidth,
    screenHeight,
  ]);

  return (
    <G>
      {constellationLabels.map((label, index) => (
        <G key={`constellation-label-${label.id}-${index}`}>
          <SvgText
            x={label.x + 1}
            y={label.y + 1}
            fill="rgba(0, 0, 0, 0.6)"
            fontSize={11}
            textAnchor="middle"
          >
            {label.text}
          </SvgText>
          <SvgText
            x={label.x}
            y={label.y}
            fill="rgba(200, 220, 255, 0.7)"
            fontSize={11}
            textAnchor="middle"
          >
            {label.text}
          </SvgText>
        </G>
      ))}
      {starLabels.map((label) => (
        <G key={`star-label-${label.id}`}>
          <SvgText
            x={label.x + 1}
            y={label.y + 1}
            fill="rgba(0, 0, 0, 0.6)"
            fontSize={9}
          >
            {label.text}
          </SvgText>
          <SvgText
            x={label.x}
            y={label.y}
            fill="rgba(255, 255, 220, 0.6)"
            fontSize={9}
          >
            {label.text}
          </SvgText>
        </G>
      ))}
    </G>
  );
}

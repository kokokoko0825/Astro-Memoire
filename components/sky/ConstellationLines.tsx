/**
 * Constellation line renderer using react-native-svg.
 * Draws the stick-figure constellation lines for all 88 IAU constellations.
 */

import React, { useMemo } from "react";
import { G, Path } from "react-native-svg";
import type { ConstellationLine } from "@/lib/data/loader";
import { equatorialToHorizontal, calculateLST } from "@/lib/astronomy";
import { projectToScreen } from "@/lib/astronomy/projection";

interface ConstellationLinesProps {
  constellationLines: ConstellationLine[];
  centerAz: number;
  centerAlt: number;
  fov: number;
  screenWidth: number;
  screenHeight: number;
  latitude: number;
  longitude: number;
}

export function ConstellationLines({
  constellationLines,
  centerAz,
  centerAlt,
  fov,
  screenWidth,
  screenHeight,
  latitude,
  longitude,
}: ConstellationLinesProps) {
  const paths = useMemo(() => {
    const now = new Date();
    const lst = calculateLST(now, longitude);
    const result: string[] = [];

    for (const constellation of constellationLines) {
      for (const polyline of constellation.lines) {
        let d = "";
        let started = false;
        let prevVisible = false;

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
            if (!started) {
              d += `M${screen.x} ${screen.y}`;
              started = true;
            } else {
              d += ` L${screen.x} ${screen.y}`;
            }
            prevVisible = true;
          } else {
            if (prevVisible && d) {
              result.push(d);
              d = "";
              started = false;
            }
            prevVisible = false;
          }
        }

        if (d) {
          result.push(d);
        }
      }
    }

    return result;
  }, [
    constellationLines,
    centerAz,
    centerAlt,
    fov,
    screenWidth,
    screenHeight,
    latitude,
    longitude,
  ]);

  return (
    <G>
      {paths.map((d, idx) => (
        <Path
          key={`constellation-line-${idx}`}
          d={d}
          stroke="rgba(100, 150, 255, 0.35)"
          strokeWidth={1}
          fill="none"
        />
      ))}
    </G>
  );
}

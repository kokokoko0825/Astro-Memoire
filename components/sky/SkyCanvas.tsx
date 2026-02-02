/**
 * Main sky canvas component that renders stars, constellation lines, labels,
 * planets, moon, sun indicator, and navigation arrow using react-native-svg.
 */

import React from "react";
import { useWindowDimensions } from "react-native";
import Svg, { G } from "react-native-svg";
import { useSettingsStore } from "@/store/settings";
import { useAppStore } from "@/store/app";
import { useStarCatalog } from "@/hooks/useStarCatalog";
import { useOrientation } from "@/hooks/useOrientation";
import { useLocation } from "@/hooks/useLocation";
import { useSolarSystem } from "@/hooks/useSolarSystem";
import { useSatellites } from "@/hooks/useSatellites";
import { StarRenderer } from "./StarRenderer";
import { ConstellationLines } from "./ConstellationLines";
import { LabelLayer } from "./LabelLayer";
import { PlanetRenderer } from "./PlanetRenderer";
import { MoonRenderer } from "./MoonRenderer";
import { SunIndicator } from "./SunIndicator";
import { NavigationArrow } from "./NavigationArrow";
import { SatelliteRenderer } from "./SatelliteRenderer";

export function SkyCanvas() {
  const { width, height } = useWindowDimensions();
  const { azimuth, altitude, fieldRotation } = useOrientation();
  const { latitude, longitude } = useLocation();
  const fov = useAppStore((s) => s.fov);
  const navigationTarget = useAppStore((s) => s.navigationTarget);

  const showConstellationLines = useSettingsStore(
    (s) => s.showConstellationLines
  );
  const showConstellationLabels = useSettingsStore(
    (s) => s.showConstellationLabels
  );
  const showStarLabels = useSettingsStore((s) => s.showStarLabels);
  const showPlanets = useSettingsStore((s) => s.showPlanets);
  const showMoon = useSettingsStore((s) => s.showMoon);
  const showSun = useSettingsStore((s) => s.showSun);
  const showSatellites = useSettingsStore((s) => s.showSatellites);
  const language = useSettingsStore((s) => s.language);

  const { catalog, positions, constellationLines, constellationNames, starNames } =
    useStarCatalog(latitude, longitude);

  const solarBodies = useSolarSystem(latitude, longitude);
  const moonBody = solarBodies.find((b) => b.name === "Moon") ?? null;
  const sunBody = solarBodies.find((b) => b.name === "Sun") ?? null;
  const { positions: satellitePositions } = useSatellites(latitude, longitude);

  // Choose a sensible rotation pivot point. By default we rotate around the
  // screen centre. However, when the device is held portrait and the camera
  // is approximately horizontal (altitude near 0) rotating around the visual
  // centre can feel like the view spins around the phone middle. Moving the
  // pivot slightly up (near the camera optical region) gives a more
  // intuitive feeling for panning/roll in this posture.
  const isPortrait = height >= width;
  const cameraNearHorizontal = Math.abs(altitude) <= 10; // degrees
  const pivotX = width / 2;
  const pivotY = isPortrait && cameraNearHorizontal ? height * 0.33 : height / 2;

  return (
    <Svg
      width={width}
      height={height}
      style={{ flex: 1, backgroundColor: "#000011" }}
    >
      <G rotation={fieldRotation} originX={pivotX} originY={pivotY}>
        <StarRenderer
          catalog={catalog}
          positions={positions}
          centerAz={azimuth}
          centerAlt={altitude}
          fov={fov}
          screenWidth={width}
          screenHeight={height}
        />
        {showConstellationLines && (
          <ConstellationLines
            constellationLines={constellationLines}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
            latitude={latitude}
            longitude={longitude}
          />
        )}
        {(showConstellationLabels || showStarLabels) && (
          <LabelLayer
            catalog={catalog}
            positions={positions}
            constellationLines={constellationLines}
            constellationNames={constellationNames}
            starNames={starNames}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
            latitude={latitude}
            longitude={longitude}
            showConstellationLabels={showConstellationLabels}
            showStarLabels={showStarLabels}
            language={language}
          />
        )}
        {showPlanets && (
          <PlanetRenderer
            bodies={solarBodies}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
            language={language}
          />
        )}
        {showMoon && (
          <MoonRenderer
            moon={moonBody}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
            language={language}
          />
        )}
        {showSun && (
          <SunIndicator
            sun={sunBody}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
          />
        )}
        {showSatellites && satellitePositions.length > 0 && (
          <SatelliteRenderer
            positions={satellitePositions}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
            language={language}
          />
        )}
        {navigationTarget && (
          <NavigationArrow
            targetAz={navigationTarget.az}
            targetAlt={navigationTarget.alt}
            centerAz={azimuth}
            centerAlt={altitude}
            fov={fov}
            screenWidth={width}
            screenHeight={height}
          />
        )}
      </G>
    </Svg>
  );
}

/**
 * Main sky view screen.
 * Renders the star field with gesture support, overlay UI, and detail panel.
 */

import React, { useCallback } from "react";
import { View, StyleSheet, useWindowDimensions } from "react-native";
import { SkyCanvas } from "@/components/sky/SkyCanvas";
import { SkyGestureHandler } from "@/components/sky/SkyGestureHandler";
import { SkyOverlay } from "@/components/sky/SkyOverlay";
import { DetailPanel } from "@/components/detail/DetailPanel";
import { useAppStore } from "@/store/app";
import { useSettingsStore } from "@/store/settings";
import { useStarCatalog } from "@/hooks/useStarCatalog";
import { useLocation } from "@/hooks/useLocation";
import { useSolarSystem } from "@/hooks/useSolarSystem";
import { useSatellites } from "@/hooks/useSatellites";
import { hitTest, type HitTestTarget } from "@/lib/interaction/hit-test";

export default function SkyViewScreen() {
  const { width, height } = useWindowDimensions();
  const { latitude, longitude } = useLocation();
  const language = useSettingsStore((s) => s.language);
  const fov = useAppStore((s) => s.fov);
  const azimuth = useAppStore((s) => s.azimuth);
  const altitude = useAppStore((s) => s.altitude);
  const selectedBody = useAppStore((s) => s.selectedBody);
  const setSelectedBody = useAppStore((s) => s.setSelectedBody);

  const { catalog, positions, constellationNames, starNames } =
    useStarCatalog(latitude, longitude);
  const solarBodies = useSolarSystem(latitude, longitude);
  const { positions: satellitePositions } = useSatellites(latitude, longitude);

  // Find the currently selected target for the detail panel
  const selectedTarget: HitTestTarget | null = selectedBody
    ? (() => {
        // Check solar system bodies
        const body = solarBodies.find((b) => b.name === selectedBody);
        if (body) {
          return {
            type: body.name === "Moon" ? "moon" as const : body.name === "Sun" ? "sun" as const : "planet" as const,
            id: body.name,
            body,
            screenX: 0,
            screenY: 0,
            distance: 0,
          };
        }
        // Check satellites (selectedBody format: "SAT25544")
        if (selectedBody.startsWith("SAT")) {
          const noradId = selectedBody.replace("SAT", "");
          const sat = satellitePositions.find((s) => s.noradId === noradId);
          if (sat) {
            return {
              type: "satellite" as const,
              id: selectedBody,
              satellite: sat,
              screenX: 0,
              screenY: 0,
              distance: 0,
            };
          }
        }
        // Check stars (selectedBody format: "HIP12345")
        if (selectedBody.startsWith("HIP")) {
          const hip = parseInt(selectedBody.replace("HIP", ""), 10);
          for (let i = 0; i < catalog.count; i++) {
            if (catalog.hip[i] === hip) {
              return {
                type: "star" as const,
                id: selectedBody,
                starIndex: i,
                screenX: 0,
                screenY: 0,
                distance: 0,
              };
            }
          }
        }
        return null;
      })()
    : null;

  const handleTap = useCallback(
    (tapX: number, tapY: number) => {
      const result = hitTest(
        tapX,
        tapY,
        catalog,
        positions,
        solarBodies,
        azimuth,
        altitude,
        fov,
        width,
        height,
        satellitePositions
      );
      if (result) {
        setSelectedBody(result.id);
      } else {
        setSelectedBody(null);
      }
    },
    [catalog, positions, solarBodies, satellitePositions, azimuth, altitude, fov, width, height, setSelectedBody]
  );

  const handleCloseDetail = useCallback(() => {
    setSelectedBody(null);
  }, [setSelectedBody]);

  return (
    <View style={styles.container}>
      <SkyGestureHandler onTap={handleTap}>
        <SkyCanvas />
      </SkyGestureHandler>
      <SkyOverlay />
      <DetailPanel
        target={selectedTarget}
        catalog={catalog}
        starNames={starNames}
        constellationNames={constellationNames}
        language={language}
        onClose={handleCloseDetail}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000011",
  },
});

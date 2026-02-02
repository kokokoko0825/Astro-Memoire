/**
 * Semi-transparent overlay on top of the sky canvas.
 * Provides settings gear icon, search button, compass direction indicator,
 * and search bar / results.
 * Touch events pass through to the gesture handler beneath.
 */

import React, { useState, useCallback, useMemo } from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Settings, Search } from "lucide-react-native";
import { useAppStore } from "@/store/app";
import { useSettingsStore } from "@/store/settings";
import { useTranslation } from "@/hooks/useTranslation";
import { SearchBar } from "@/components/search/SearchBar";
import { SearchResults } from "@/components/search/SearchResults";
import {
  searchCelestialObjects,
  type SearchResult,
  type SearchableData,
} from "@/lib/search/engine";
import { useStarCatalog } from "@/hooks/useStarCatalog";
import { useLocation } from "@/hooks/useLocation";
import { useSolarSystem } from "@/hooks/useSolarSystem";

const COMPASS_LABELS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

function getCompassLabel(azimuth: number): string {
  const idx = Math.round(azimuth / 45) % 8;
  return COMPASS_LABELS[idx];
}

export function SkyOverlay() {
  const router = useRouter();
  const { t } = useTranslation();
  const azimuth = useAppStore((s) => s.azimuth);
  const altitude = useAppStore((s) => s.altitude);
  const fov = useAppStore((s) => s.fov);
  const setNavigationTarget = useAppStore((s) => s.setNavigationTarget);
  const language = useSettingsStore((s) => s.language);

  const { latitude, longitude } = useLocation();
  const { catalog, positions, constellationNames, starNames } =
    useStarCatalog(latitude, longitude);
  const solarBodies = useSolarSystem(latitude, longitude);

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);

  // Build HIP-to-index map for search
  const hipToIndex = useMemo(() => {
    const map = new Map<number, number>();
    for (let i = 0; i < catalog.count; i++) {
      const hip = catalog.hip[i];
      if (hip > 0) map.set(hip, i);
    }
    return map;
  }, [catalog]);

  const handleSearch = useCallback(
    (query: string) => {
      setSearchQuery(query);
      if (!query.trim()) {
        setSearchResults([]);
        return;
      }
      const data: SearchableData = {
        starNames: starNames.map((s) => ({
          hip: s.hip,
          name_ja: s.ja,
          name_en: s.en,
        })),
        constellationNames: constellationNames.map((c) => ({
          abbr: c.id,
          name_ja: c.ja,
          name_en: c.en,
        })),
        starPositions: positions,
        starMagnitudes: catalog.mag,
        hipToIndex,
        solarSystemBodies: solarBodies.map((b) => ({
          name: b.name,
          alt: b.alt,
          az: b.az,
          magnitude: b.magnitude,
        })),
      };
      setSearchResults(searchCelestialObjects(query, data, language));
    },
    [starNames, constellationNames, positions, catalog.mag, hipToIndex, solarBodies, language]
  );

  const handleSelectResult = useCallback(
    (result: SearchResult) => {
      setNavigationTarget({ az: result.az, alt: result.alt });
      setSearchVisible(false);
      setSearchQuery("");
      setSearchResults([]);
    },
    [setNavigationTarget]
  );

  const handleCloseSearch = useCallback(() => {
    setSearchVisible(false);
    setSearchQuery("");
    setSearchResults([]);
    setNavigationTarget(null);
  }, [setNavigationTarget]);

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Top bar */}
      <View style={styles.topBar} pointerEvents="box-none">
        {/* Compass + altitude info */}
        <View style={styles.infoContainer}>
          <Text style={styles.compassText}>
            {getCompassLabel(azimuth)} {Math.round(azimuth)}°
          </Text>
          <Text style={styles.altText}>
            Alt {Math.round(altitude)}° | FOV {Math.round(fov)}°
          </Text>
        </View>

        {/* Action buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => setSearchVisible(true)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Search size={22} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/settings")}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Settings size={22} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search bar and results */}
      <SearchBar
        visible={searchVisible}
        onSearch={handleSearch}
        onClose={handleCloseSearch}
        placeholder={t("search.placeholder")}
      />
      <SearchResults
        results={searchResults}
        onSelect={handleSelectResult}
        noResultsText={t("search.noResults")}
        query={searchQuery}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingTop: 54,
    paddingHorizontal: 16,
  },
  infoContainer: {
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  compassText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  altText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 11,
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
  },
  iconButton: {
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 20,
    padding: 10,
  },
});

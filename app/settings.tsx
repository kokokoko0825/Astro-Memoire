/**
 * Settings modal screen.
 * Provides language switching, display toggles, and location configuration.
 */

import React from "react";
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { X } from "lucide-react-native";
import { useSettingsStore } from "@/store/settings";
import { useTranslation } from "@/hooks/useTranslation";

export default function SettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const showConstellationLines = useSettingsStore(
    (s) => s.showConstellationLines
  );
  const toggleConstellationLines = useSettingsStore(
    (s) => s.toggleConstellationLines
  );
  const showConstellationLabels = useSettingsStore(
    (s) => s.showConstellationLabels
  );
  const toggleConstellationLabels = useSettingsStore(
    (s) => s.toggleConstellationLabels
  );
  const showStarLabels = useSettingsStore((s) => s.showStarLabels);
  const toggleStarLabels = useSettingsStore((s) => s.toggleStarLabels);
  const showPlanets = useSettingsStore((s) => s.showPlanets);
  const togglePlanets = useSettingsStore((s) => s.togglePlanets);
  const showMoon = useSettingsStore((s) => s.showMoon);
  const toggleMoon = useSettingsStore((s) => s.toggleMoon);
  const showSun = useSettingsStore((s) => s.showSun);
  const toggleSun = useSettingsStore((s) => s.toggleSun);
  const showSatellites = useSettingsStore((s) => s.showSatellites);
  const toggleSatellites = useSettingsStore((s) => s.toggleSatellites);
  const showStarlink = useSettingsStore((s) => s.showStarlink);
  const toggleStarlink = useSettingsStore((s) => s.toggleStarlink);
  const locationMode = useSettingsStore((s) => s.locationMode);
  const setLocationMode = useSettingsStore((s) => s.setLocationMode);
  const manualLatitude = useSettingsStore((s) => s.manualLatitude);
  const manualLongitude = useSettingsStore((s) => s.manualLongitude);
  const setManualLocation = useSettingsStore((s) => s.setManualLocation);

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t("settings.title")}</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <X size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Language */}
        <Text style={styles.sectionTitle}>{t("settings.language")}</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[
              styles.langButton,
              language === "ja" && styles.langButtonActive,
            ]}
            onPress={() => setLanguage("ja")}
          >
            <Text
              style={[
                styles.langText,
                language === "ja" && styles.langTextActive,
              ]}
            >
              {t("settings.languageJa")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.langButton,
              language === "en" && styles.langButtonActive,
            ]}
            onPress={() => setLanguage("en")}
          >
            <Text
              style={[
                styles.langText,
                language === "en" && styles.langTextActive,
              ]}
            >
              {t("settings.languageEn")}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Display */}
        <Text style={styles.sectionTitle}>{t("settings.display")}</Text>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>
            {t("settings.constellationLines")}
          </Text>
          <Switch
            value={showConstellationLines}
            onValueChange={toggleConstellationLines}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>
            {t("settings.constellationLabels")}
          </Text>
          <Switch
            value={showConstellationLabels}
            onValueChange={toggleConstellationLabels}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.starLabels")}</Text>
          <Switch
            value={showStarLabels}
            onValueChange={toggleStarLabels}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.planets")}</Text>
          <Switch
            value={showPlanets}
            onValueChange={togglePlanets}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.moon")}</Text>
          <Switch
            value={showMoon}
            onValueChange={toggleMoon}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.sunIndicator")}</Text>
          <Switch
            value={showSun}
            onValueChange={toggleSun}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.satellites")}</Text>
          <Switch
            value={showSatellites}
            onValueChange={toggleSatellites}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>{t("settings.starlink")}</Text>
          <Switch
            value={showStarlink}
            onValueChange={toggleStarlink}
            trackColor={{ false: "#333", true: "#4466aa" }}
            thumbColor="#fff"
          />
        </View>

        {/* Location */}
        <Text style={styles.sectionTitle}>{t("settings.location")}</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[
              styles.langButton,
              locationMode === "auto" && styles.langButtonActive,
            ]}
            onPress={() => setLocationMode("auto")}
          >
            <Text
              style={[
                styles.langText,
                locationMode === "auto" && styles.langTextActive,
              ]}
            >
              {t("settings.locationAuto")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.langButton,
              locationMode === "manual" && styles.langButtonActive,
            ]}
            onPress={() => setLocationMode("manual")}
          >
            <Text
              style={[
                styles.langText,
                locationMode === "manual" && styles.langTextActive,
              ]}
            >
              {t("settings.locationManual")}
            </Text>
          </TouchableOpacity>
        </View>

        {locationMode === "manual" && (
          <View style={styles.manualLocation}>
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>{t("settings.latitude")}</Text>
              <TextInput
                style={styles.input}
                value={String(manualLatitude)}
                onChangeText={(text) => {
                  const val = parseFloat(text);
                  if (!isNaN(val)) setManualLocation(val, manualLongitude);
                }}
                keyboardType="numeric"
                placeholderTextColor="#555"
              />
            </View>
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>{t("settings.longitude")}</Text>
              <TextInput
                style={styles.input}
                value={String(manualLongitude)}
                onChangeText={(text) => {
                  const val = parseFloat(text);
                  if (!isNaN(val)) setManualLocation(manualLatitude, val);
                }}
                keyboardType="numeric"
                placeholderTextColor="#555"
              />
            </View>
          </View>
        )}

        {/* About */}
        <Text style={styles.sectionTitle}>{t("settings.about")}</Text>
        <Text style={styles.aboutText}>
          {t("settings.version")}: 1.0.0
        </Text>
        <Text style={styles.aboutText}>
          {t("settings.attributionText")}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0A0A1A",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: 24,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  label: {
    color: "#fff",
    fontSize: 15,
  },
  langButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
  },
  langButtonActive: {
    backgroundColor: "#4466aa",
  },
  langText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 14,
    fontWeight: "500",
  },
  langTextActive: {
    color: "#fff",
  },
  manualLocation: {
    marginTop: 12,
    gap: 10,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  inputLabel: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 14,
    width: 50,
  },
  input: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: "#fff",
    fontSize: 14,
  },
  aboutText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 8,
  },
});

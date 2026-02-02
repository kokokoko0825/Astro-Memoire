/**
 * Bottom sheet panel that displays details about a selected celestial object.
 * Slides up from the bottom when a target is selected, and slides back down
 * when dismissed.
 *
 * Uses React Native's built-in Animated API for the slide animation.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
} from 'react-native';
import type { HitTestTarget } from '@/lib/interaction/hit-test';
import type { StarCatalog } from '@/lib/astronomy/pipeline';
import type { StarNameEntry, ConstellationNameEntry } from '@/lib/data/loader';
import type { SatellitePosition } from '@/lib/satellite/propagator';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface DetailPanelProps {
  target: HitTestTarget | null;
  catalog: StarCatalog;
  starNames: StarNameEntry[];
  constellationNames: ConstellationNameEntry[];
  language: 'ja' | 'en';
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Localisation maps
// ---------------------------------------------------------------------------

const BODY_NAMES: Record<string, { ja: string; en: string }> = {
  Mercury: { ja: '\u6C34\u661F', en: 'Mercury' },
  Venus: { ja: '\u91D1\u661F', en: 'Venus' },
  Mars: { ja: '\u706B\u661F', en: 'Mars' },
  Jupiter: { ja: '\u6728\u661F', en: 'Jupiter' },
  Saturn: { ja: '\u571F\u661F', en: 'Saturn' },
  Uranus: { ja: '\u5929\u738B\u661F', en: 'Uranus' },
  Neptune: { ja: '\u6D77\u738B\u661F', en: 'Neptune' },
  Moon: { ja: '\u6708', en: 'Moon' },
  Sun: { ja: '\u592A\u967D', en: 'Sun' },
};

const TYPE_LABELS: Record<string, { ja: string; en: string }> = {
  star: { ja: '\u6052\u661F', en: 'Star' },
  planet: { ja: '\u60D1\u661F', en: 'Planet' },
  moon: { ja: '\u885B\u661F', en: 'Moon' },
  sun: { ja: '\u6052\u661F', en: 'Sun' },
  satellite: { ja: '\u4EBA\u5DE5\u885B\u661F', en: 'Satellite' },
};

const SATELLITE_NAMES: Record<string, { ja: string; en: string }> = {
  '25544': { ja: 'ISS (\u56FD\u969B\u5B87\u5B99\u30B9\u30C6\u30FC\u30B7\u30E7\u30F3)', en: 'International Space Station' },
  '20580': { ja: '\u30CF\u30C3\u30D6\u30EB\u5B87\u5B99\u671B\u9060\u93E1', en: 'Hubble Space Telescope' },
  '48274': { ja: '\u5929\u5BAE (\u4E2D\u56FD\u5B87\u5B99\u30B9\u30C6\u30FC\u30B7\u30E7\u30F3)', en: 'Tiangong Space Station' },
};

const LABEL: Record<string, { ja: string; en: string }> = {
  magnitude: { ja: '\u7B49\u7D1A', en: 'Mag' },
  altitude: { ja: '\u9AD8\u5EA6', en: 'Alt' },
  azimuth: { ja: '\u65B9\u4F4D\u89D2', en: 'Az' },
  ra: { ja: '\u8D64\u7D4C', en: 'RA' },
  dec: { ja: '\u8D64\u7DEF', en: 'Dec' },
  rise: { ja: '\u51FA', en: 'Rise' },
  set: { ja: '\u6CA1', en: 'Set' },
  constellation: { ja: '\u661F\u5EA7', en: 'Const' },
  phase: { ja: '\u6708\u76F8', en: 'Phase' },
  illumination: { ja: '\u8F1D\u9762\u7387', en: 'Illum' },
  range: { ja: '\u8DDD\u96E2', en: 'Range' },
  height: { ja: '\u9AD8\u5EA6(km)', en: 'Height' },
  subPoint: { ja: '\u76F4\u4E0B\u70B9', en: 'Sub-point' },
};

// ---------------------------------------------------------------------------
// Panel height
// ---------------------------------------------------------------------------

const PANEL_HEIGHT = 280;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Formats right ascension from degrees to hours:minutes:seconds.
 * RA in degrees / 15 = hours.
 */
function formatRA(raDeg: number): string {
  const totalHours = raDeg / 15;
  const h = Math.floor(totalHours);
  const remainMinutes = (totalHours - h) * 60;
  const m = Math.floor(remainMinutes);
  const s = Math.round((remainMinutes - m) * 60);
  return `${h}h ${m}m ${s}s`;
}

/**
 * Formats declination in degrees with sign.
 */
function formatDec(decDeg: number): string {
  const sign = decDeg >= 0 ? '+' : '-';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const remainMinutes = (abs - d) * 60;
  const m = Math.floor(remainMinutes);
  const s = Math.round((remainMinutes - m) * 60);
  return `${sign}${d}d ${m}' ${s}"`;
}

/**
 * Formats a Date as HH:MM, or returns "--:--" if null.
 */
function formatTime(date: Date | null): string {
  if (!date) return '--:--';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Returns a moon phase description based on the phase angle (0-360 degrees).
 */
function getMoonPhaseDescription(
  phaseAngle: number,
  language: 'ja' | 'en',
): string {
  // Phase angle: 0=New, 90=First Quarter, 180=Full, 270=Third Quarter
  const JA: Record<string, string> = {
    new: '\u65B0\u6708',
    waxingCrescent: '\u4E09\u65E5\u6708',
    firstQuarter: '\u4E0A\u5F26\u306E\u6708',
    waxingGibbous: '\u5341\u65E5\u591C\u306E\u6708',
    full: '\u6E80\u6708',
    waningGibbous: '\u5341\u516D\u591C\u306E\u6708',
    thirdQuarter: '\u4E0B\u5F26\u306E\u6708',
    waningCrescent: '\u4E8C\u5341\u516D\u591C\u306E\u6708',
  };
  const EN: Record<string, string> = {
    new: 'New Moon',
    waxingCrescent: 'Waxing Crescent',
    firstQuarter: 'First Quarter',
    waxingGibbous: 'Waxing Gibbous',
    full: 'Full Moon',
    waningGibbous: 'Waning Gibbous',
    thirdQuarter: 'Third Quarter',
    waningCrescent: 'Waning Crescent',
  };

  const names = language === 'ja' ? JA : EN;

  if (phaseAngle < 22.5) return names.new;
  if (phaseAngle < 67.5) return names.waxingCrescent;
  if (phaseAngle < 112.5) return names.firstQuarter;
  if (phaseAngle < 157.5) return names.waxingGibbous;
  if (phaseAngle < 202.5) return names.full;
  if (phaseAngle < 247.5) return names.waningGibbous;
  if (phaseAngle < 292.5) return names.thirdQuarter;
  if (phaseAngle < 337.5) return names.waningCrescent;
  return names.new;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DetailPanel({
  target,
  catalog,
  starNames,
  constellationNames,
  language,
  onClose,
}: DetailPanelProps) {
  const translateY = useRef(new Animated.Value(PANEL_HEIGHT)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: target ? 0 : PANEL_HEIGHT,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [target, translateY]);

  // Build display data based on target type
  const content = buildContent(
    target,
    catalog,
    starNames,
    constellationNames,
    language,
  );

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateY }] }]}
      pointerEvents={target ? 'auto' : 'none'}
    >
      {/* Drag handle + close */}
      <View style={styles.header}>
        <View style={styles.dragHandle} />
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.closeText}>X</Text>
        </TouchableOpacity>
      </View>

      {content && (
        <>
          {/* Name and type */}
          <View style={styles.titleRow}>
            <Text style={styles.nameText}>{content.name}</Text>
            <Text style={styles.typeLabel}>{content.typeLabel}</Text>
          </View>

          {/* Info grid */}
          <View style={styles.grid}>
            <View style={styles.gridColumn}>
              <InfoItem label={content.labels.magnitude} value={content.magnitude} />
              <InfoItem label={content.labels.altitude} value={content.altitude} />
              <InfoItem label={content.labels.ra} value={content.ra} />
              <InfoItem label={content.labels.rise} value={content.rise} />
            </View>
            <View style={styles.gridColumn}>
              <InfoItem label={content.secondColumnTopLabel} value={content.secondColumnTopValue} />
              <InfoItem label={content.labels.azimuth} value={content.azimuth} />
              <InfoItem label={content.labels.dec} value={content.dec} />
              <InfoItem label={content.labels.set} value={content.set} />
            </View>
          </View>

          {/* Moon phase row */}
          {content.moonPhase && (
            <View style={styles.moonRow}>
              <InfoItem label={content.labels.phase} value={content.moonPhase} />
              <InfoItem label={content.labels.illumination} value={content.moonIllumination ?? ''} />
            </View>
          )}
        </>
      )}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Info item sub-component
// ---------------------------------------------------------------------------

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoItem}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Content builder
// ---------------------------------------------------------------------------

interface DisplayContent {
  name: string;
  typeLabel: string;
  magnitude: string;
  altitude: string;
  azimuth: string;
  ra: string;
  dec: string;
  rise: string;
  set: string;
  secondColumnTopLabel: string;
  secondColumnTopValue: string;
  moonPhase: string | null;
  moonIllumination: string | null;
  labels: {
    magnitude: string;
    altitude: string;
    azimuth: string;
    ra: string;
    dec: string;
    rise: string;
    set: string;
    phase: string;
    illumination: string;
  };
}

function buildContent(
  target: HitTestTarget | null,
  catalog: StarCatalog,
  starNames: StarNameEntry[],
  constellationNames: ConstellationNameEntry[],
  language: 'ja' | 'en',
): DisplayContent | null {
  if (!target) return null;

  const l = (key: string) => LABEL[key]?.[language] ?? key;
  const labels = {
    magnitude: l('magnitude'),
    altitude: l('altitude'),
    azimuth: l('azimuth'),
    ra: l('ra'),
    dec: l('dec'),
    rise: l('rise'),
    set: l('set'),
    phase: l('phase'),
    illumination: l('illumination'),
  };

  if (target.type === 'star') {
    return buildStarContent(target, catalog, starNames, constellationNames, language, labels);
  }
  if (target.type === 'satellite') {
    return buildSatelliteContent(target, language, labels);
  }
  return buildBodyContent(target, constellationNames, language, labels);
}

function buildStarContent(
  target: HitTestTarget,
  catalog: StarCatalog,
  starNames: StarNameEntry[],
  constellationNames: ConstellationNameEntry[],
  language: 'ja' | 'en',
  labels: DisplayContent['labels'],
): DisplayContent {
  const idx = target.starIndex ?? 0;

  // Extract HIP number from id (e.g. "HIP32349" -> 32349)
  const hipNumber = parseInt(target.id.replace('HIP', ''), 10);

  // Look up star name
  const nameEntry = starNames.find((s) => s.hip === hipNumber);
  const name = nameEntry
    ? nameEntry[language]
    : target.id;

  // Look up constellation name via conIdx
  const conIdx = catalog.conIdx[idx];
  let constellationName = '--';
  if (conIdx !== 255 && conIdx < constellationNames.length) {
    constellationName = constellationNames[conIdx][language];
  }

  const mag = catalog.mag[idx];
  const raDeg = catalog.ra[idx];
  const decDeg = catalog.dec[idx];

  return {
    name,
    typeLabel: TYPE_LABELS.star[language],
    magnitude: mag.toFixed(1),
    altitude: '--',
    azimuth: '--',
    ra: formatRA(raDeg),
    dec: formatDec(decDeg),
    rise: '--:--',
    set: '--:--',
    secondColumnTopLabel: LABEL.constellation[language],
    secondColumnTopValue: constellationName,
    moonPhase: null,
    moonIllumination: null,
    labels,
  };
}

function buildBodyContent(
  target: HitTestTarget,
  _constellationNames: ConstellationNameEntry[],
  language: 'ja' | 'en',
  labels: DisplayContent['labels'],
): DisplayContent {
  const body = target.body;
  if (!body) {
    return {
      name: target.id,
      typeLabel: TYPE_LABELS[target.type]?.[language] ?? '',
      magnitude: '--',
      altitude: '--',
      azimuth: '--',
      ra: '--',
      dec: '--',
      rise: '--:--',
      set: '--:--',
      secondColumnTopLabel: '--',
      secondColumnTopValue: '--',
      moonPhase: null,
      moonIllumination: null,
      labels,
    };
  }

  const bodyNameEntry = BODY_NAMES[body.name];
  const name = bodyNameEntry ? bodyNameEntry[language] : body.name;
  const typeLabel = TYPE_LABELS[target.type]?.[language] ?? '';

  let moonPhase: string | null = null;
  let moonIllumination: string | null = null;

  if (target.type === 'moon' && body.phase != null) {
    moonPhase = getMoonPhaseDescription(body.phase, language);
    moonIllumination =
      body.illuminationFraction != null
        ? `${(body.illuminationFraction * 100).toFixed(1)}%`
        : '--';
  }

  return {
    name,
    typeLabel,
    magnitude: body.magnitude.toFixed(1),
    altitude: `${body.alt.toFixed(1)}`,
    azimuth: `${body.az.toFixed(1)}`,
    ra: formatRA(body.ra),
    dec: formatDec(body.dec),
    rise: formatTime(body.riseTime),
    set: formatTime(body.setTime),
    secondColumnTopLabel: LABEL.magnitude[language],
    secondColumnTopValue: body.magnitude.toFixed(1),
    moonPhase,
    moonIllumination,
    labels,
  };
}

function buildSatelliteContent(
  target: HitTestTarget,
  language: 'ja' | 'en',
  labels: DisplayContent['labels'],
): DisplayContent {
  const sat = target.satellite;
  if (!sat) {
    return {
      name: target.id,
      typeLabel: TYPE_LABELS.satellite[language],
      magnitude: '--',
      altitude: '--',
      azimuth: '--',
      ra: '--',
      dec: '--',
      rise: '--:--',
      set: '--:--',
      secondColumnTopLabel: '--',
      secondColumnTopValue: '--',
      moonPhase: null,
      moonIllumination: null,
      labels,
    };
  }

  const nameEntry = SATELLITE_NAMES[sat.noradId];
  const name = nameEntry ? nameEntry[language] : sat.name;

  return {
    name,
    typeLabel: TYPE_LABELS.satellite[language],
    magnitude: '--',
    altitude: `${sat.alt.toFixed(1)}\u00B0`,
    azimuth: `${sat.az.toFixed(1)}\u00B0`,
    ra: `${sat.latitude.toFixed(2)}\u00B0`,
    dec: `${sat.longitude.toFixed(2)}\u00B0`,
    rise: `${sat.heightKm.toFixed(0)} km`,
    set: `${sat.range.toFixed(0)} km`,
    secondColumnTopLabel: LABEL.height[language],
    secondColumnTopValue: `${sat.heightKm.toFixed(0)} km`,
    moonPhase: null,
    moonIllumination: null,
    labels: {
      ...labels,
      ra: LABEL.subPoint[language] + ' Lat',
      dec: LABEL.subPoint[language] + ' Lon',
      rise: LABEL.height[language],
      set: LABEL.range[language],
    },
  };
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: PANEL_HEIGHT,
    backgroundColor: '#0A0A1E',
    borderTopWidth: 1,
    borderTopColor: 'rgba(100,150,255,0.3)',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  closeButton: {
    position: 'absolute',
    right: 0,
    top: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 8,
    marginBottom: 12,
  },
  nameText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    marginRight: 8,
  },
  typeLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 13,
  },
  grid: {
    flexDirection: 'row',
    flex: 1,
  },
  gridColumn: {
    flex: 1,
  },
  infoItem: {
    marginBottom: 8,
  },
  infoLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    marginBottom: 1,
  },
  infoValue: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  moonRow: {
    flexDirection: 'row',
    marginTop: 4,
    gap: 24,
  },
});

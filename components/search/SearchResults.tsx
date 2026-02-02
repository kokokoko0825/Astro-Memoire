/**
 * Search results overlay that displays a scrollable list of matched
 * celestial objects with type icons and visibility status.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import type { SearchResult } from '@/lib/search/engine';

interface SearchResultsProps {
  results: SearchResult[];
  onSelect: (result: SearchResult) => void;
  noResultsText: string;
  query: string;
}

// ---------------------------------------------------------------------------
// Icon / label helpers
// ---------------------------------------------------------------------------

/** Returns a text-character icon for each celestial object type. */
function typeIcon(type: SearchResult['type']): string {
  switch (type) {
    case 'star':
      return '\u2605'; // ★
    case 'planet':
      return '\u25CF'; // ●
    case 'constellation':
      return '\u25B3'; // △
    case 'moon':
      return '\u263D'; // ☽
    case 'sun':
      return '\u2600'; // ☀
    default:
      return '\u2605';
  }
}

/** Returns a human-readable type label. */
function typeLabel(type: SearchResult['type']): string {
  switch (type) {
    case 'star':
      return 'Star';
    case 'planet':
      return 'Planet';
    case 'constellation':
      return 'Constellation';
    case 'moon':
      return 'Moon';
    case 'sun':
      return 'Sun';
    default:
      return '';
  }
}

/** Colour for the type icon. */
function iconColor(type: SearchResult['type']): string {
  switch (type) {
    case 'star':
      return 'rgba(255, 255, 180, 0.9)';
    case 'planet':
      return 'rgba(255, 180, 100, 0.9)';
    case 'constellation':
      return 'rgba(100, 150, 255, 0.9)';
    case 'moon':
      return 'rgba(220, 220, 240, 0.9)';
    case 'sun':
      return 'rgba(255, 220, 80, 0.9)';
    default:
      return 'rgba(255, 255, 255, 0.7)';
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SearchResults({
  results,
  onSelect,
  noResultsText,
  query,
}: SearchResultsProps) {
  // Don't render anything when there is no active query
  if (query.trim().length === 0) return null;

  // Empty state
  if (results.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{noResultsText}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={results}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.6}
            onPress={() => onSelect(item)}
          >
            {/* Icon */}
            <Text style={[styles.icon, { color: iconColor(item.type) }]}>
              {typeIcon(item.type)}
            </Text>

            {/* Name + type label */}
            <View style={styles.textContainer}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.typeLabel}>{typeLabel(item.type)}</Text>
            </View>

            {/* Visibility indicator */}
            <Text
              style={[
                styles.visibility,
                item.alt > 0
                  ? styles.visibilityVisible
                  : styles.visibilityBelow,
              ]}
            >
              {item.alt > 0 ? 'visible' : 'below horizon'}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 106, // below SearchBar (54 top + 44 height + 8 gap)
    left: 16,
    right: 16,
    maxHeight: 300,
    backgroundColor: 'rgba(10, 10, 30, 0.92)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(100, 150, 255, 0.2)',
    overflow: 'hidden',
    zIndex: 99,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(100, 150, 255, 0.1)',
  },
  icon: {
    fontSize: 18,
    width: 28,
    textAlign: 'center',
  },
  textContainer: {
    flex: 1,
    marginLeft: 4,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  typeLabel: {
    color: 'rgba(200, 220, 255, 0.5)',
    fontSize: 11,
    marginTop: 1,
  },
  visibility: {
    fontSize: 11,
    marginLeft: 8,
  },
  visibilityVisible: {
    color: 'rgba(100, 255, 150, 0.8)',
  },
  visibilityBelow: {
    color: 'rgba(255, 120, 100, 0.6)',
  },
  emptyContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(200, 220, 255, 0.5)',
    fontSize: 13,
  },
});

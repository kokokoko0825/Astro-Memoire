/**
 * Search bar component for finding celestial objects.
 * Slides down from the top when visible, with debounced input.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import { Search, X } from 'lucide-react-native';

interface SearchBarProps {
  visible: boolean;
  onSearch: (query: string) => void;
  onClose: () => void;
  placeholder: string;
}

/** Debounce delay in milliseconds. */
const DEBOUNCE_MS = 200;

export function SearchBar({
  visible,
  onSearch,
  onClose,
  placeholder,
}: SearchBarProps) {
  const [text, setText] = useState('');
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const inputRef = useRef<TextInput>(null);

  // Animate slide in/out
  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: visible ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      if (visible) {
        inputRef.current?.focus();
      }
    });
  }, [visible, slideAnim]);

  const debouncedSearch = useCallback(
    (query: string) => {
      if (debounceTimer.current !== null) {
        clearTimeout(debounceTimer.current);
      }
      debounceTimer.current = setTimeout(() => {
        onSearch(query);
        debounceTimer.current = null;
      }, DEBOUNCE_MS);
    },
    [onSearch],
  );

  const handleChangeText = useCallback(
    (value: string) => {
      setText(value);
      debouncedSearch(value);
    },
    [debouncedSearch],
  );

  const handleClose = useCallback(() => {
    if (debounceTimer.current !== null) {
      clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    setText('');
    onSearch('');
    onClose();
  }, [onSearch, onClose]);

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });

  const opacity = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  if (!visible && text === '') {
    // Fully hidden and no residual state -- skip rendering entirely
    // for a minor perf win.
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { transform: [{ translateY }], opacity },
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <View style={styles.bar}>
        <Search size={18} color="rgba(200, 220, 255, 0.6)" style={styles.searchIcon} />
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={text}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(200, 220, 255, 0.35)"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <TouchableOpacity
          onPress={handleClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.closeButton}
        >
          <X size={18} color="rgba(200, 220, 255, 0.6)" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    zIndex: 100,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(100, 150, 255, 0.3)',
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    paddingVertical: 0,
  },
  closeButton: {
    marginLeft: 8,
    padding: 4,
  },
});

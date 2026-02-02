/**
 * Gesture handler for the sky view.
 * - Pinch-to-zoom: adjusts FOV (10 to 120 degrees)
 * - Drag pan: moves the view direction when sensors are unavailable
 * - Tap: triggers hit-test to select celestial objects
 */

import React, { useCallback, useRef } from "react";
import { StyleSheet, View } from "react-native";
import {
  PanGestureHandler,
  PinchGestureHandler,
  TapGestureHandler,
  State,
  type PanGestureHandlerGestureEvent,
  type PanGestureHandlerStateChangeEvent,
  type PinchGestureHandlerGestureEvent,
  type PinchGestureHandlerStateChangeEvent,
  type TapGestureHandlerStateChangeEvent,
} from "react-native-gesture-handler";
import { useAppStore } from "@/store/app";

interface SkyGestureHandlerProps {
  children: React.ReactNode;
  onTap?: (x: number, y: number) => void;
}

const MIN_FOV = 10;
const MAX_FOV = 120;

/** Degrees of sky rotation per pixel of drag. */
const DRAG_SENSITIVITY = 0.15;

export function SkyGestureHandler({ children, onTap }: SkyGestureHandlerProps) {
  const setFov = useAppStore((s) => s.setFov);
  const setViewDirection = useAppStore((s) => s.setViewDirection);
  const sensorAvailable = useAppStore((s) => s.sensorAvailable);

  // Track the FOV at pinch start so we can scale relative to it.
  const fovAtStartRef = useRef(useAppStore.getState().fov);
  const pinchRef = useRef<PinchGestureHandler>(null);
  const panRef = useRef<PanGestureHandler>(null);
  const tapRef = useRef<TapGestureHandler>(null);

  const handlePinchStateChange = useCallback(
    (event: PinchGestureHandlerStateChangeEvent) => {
      if (event.nativeEvent.state === State.BEGAN) {
        fovAtStartRef.current = useAppStore.getState().fov;
      }
    },
    [],
  );

  const handlePinchGesture = useCallback(
    (event: PinchGestureHandlerGestureEvent) => {
      const scale = event.nativeEvent.scale;
      const newFov = fovAtStartRef.current / scale;
      setFov(Math.max(MIN_FOV, Math.min(MAX_FOV, newFov)));
    },
    [setFov],
  );

  // Drag-to-pan only active when sensors are not available (web / simulator).
  const azAtStartRef = useRef(0);
  const altAtStartRef = useRef(0);

  const handlePanStateChange = useCallback(
    (event: PanGestureHandlerStateChangeEvent) => {
      if (event.nativeEvent.state === State.BEGAN) {
        const state = useAppStore.getState();
        azAtStartRef.current = state.azimuth;
        altAtStartRef.current = state.altitude;
      }
    },
    [],
  );

  const handlePanGesture = useCallback(
    (event: PanGestureHandlerGestureEvent) => {
      const { translationX, translationY } = event.nativeEvent;
      const az = azAtStartRef.current - translationX * DRAG_SENSITIVITY;
      const alt = altAtStartRef.current + translationY * DRAG_SENSITIVITY;
      setViewDirection(az, alt);
    },
    [setViewDirection],
  );

  // Tap gesture for selecting celestial objects
  const handleTapStateChange = useCallback(
    (event: TapGestureHandlerStateChangeEvent) => {
      if (event.nativeEvent.state === State.END && onTap) {
        onTap(event.nativeEvent.x, event.nativeEvent.y);
      }
    },
    [onTap],
  );

  return (
    <TapGestureHandler
      ref={tapRef}
      onHandlerStateChange={handleTapStateChange}
      waitFor={[panRef, pinchRef]}
    >
      <PanGestureHandler
        ref={panRef}
        enabled={!sensorAvailable}
        onGestureEvent={handlePanGesture}
        onHandlerStateChange={handlePanStateChange}
        simultaneousHandlers={[pinchRef]}
      >
        <PinchGestureHandler
          ref={pinchRef}
          onGestureEvent={handlePinchGesture}
          onHandlerStateChange={handlePinchStateChange}
          simultaneousHandlers={[panRef]}
        >
          <View style={styles.container}>{children}</View>
        </PinchGestureHandler>
      </PanGestureHandler>
    </TapGestureHandler>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

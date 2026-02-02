import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useCallback, useEffect, useState } from "react";
import { View, ActivityIndicator, Text, Pressable } from "react-native";
import { loadStarCatalog } from "@/lib/data/loader";

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      await loadStarCatalog();
      setIsReady(true);
    } catch (err) {
      setIsReady(false);
      setLoadError(
        err instanceof Error ? err.message : "Failed to load star catalog data.",
      );
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!isReady) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#000011",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {loadError ? (
          <>
            <Text
              style={{
                color: "#cbd5f5",
                fontSize: 16,
                marginBottom: 12,
                paddingHorizontal: 24,
                textAlign: "center",
              }}
            >
              {loadError}
            </Text>
            <Pressable
              onPress={loadData}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 8,
                backgroundColor: "#2a3a66",
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 14 }}>
                Retry loading data
              </Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator size="large" color="#4466aa" />
        )}
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" hidden />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#000011" },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="settings"
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}

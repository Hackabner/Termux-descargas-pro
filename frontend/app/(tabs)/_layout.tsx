import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { C, F } from "@/src/theme";

const TABS: { name: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { name: "index", label: "Panel", icon: "stats-chart" },
  { name: "clients", label: "Clientes", icon: "people" },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom || 10 }]}>
      <BlurView intensity={Platform.OS === "ios" ? 40 : 80} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.inner}>
        {state.routes.map((route: any, index: number) => {
          const meta = TABS.find((t) => t.name === route.name);
          if (!meta) return null;
          const focused = state.index === index;
          const onPress = () => {
            if (Platform.OS !== "web") Haptics.selectionAsync();
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tab}
              testID={`tab-${route.name}`}
            >
              <Ionicons
                name={focused ? meta.icon : (`${meta.icon}-outline` as any)}
                size={22}
                color={focused ? C.onSurface : C.onSurface3}
              />
              <Text style={[styles.label, { color: focused ? C.onSurface : C.onSurface3 }]}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <CustomTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="clients" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: Platform.OS === "web" ? "rgba(10,10,10,0.92)" : "transparent",
    overflow: "hidden",
  },
  inner: { flexDirection: "row", paddingTop: 10, paddingHorizontal: 12 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 4 },
  label: { fontFamily: F.semibold, fontSize: 11, letterSpacing: 0.3 },
});

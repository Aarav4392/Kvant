import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SideNav } from "@/src/components/SideNav";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors } from "@/src/theme";

export default function TabsLayout() {
  const { isWide } = useResponsive();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.bg }}>
      {isWide ? <SideNav /> : null}

      {/* minWidth:0 lets the content column shrink instead of overflowing. */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs
          // On desktop the SideNav replaces the bar entirely.
          tabBar={isWide ? () => null : undefined}
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.textPrimary,
            tabBarInactiveTintColor: colors.textSecondary,
            tabBarStyle: {
              backgroundColor: colors.surface,
              borderTopWidth: 2,
              borderTopColor: colors.border,
              // Grow with the home-indicator inset rather than clipping under it.
              height: 60 + insets.bottom,
              paddingBottom: Math.max(insets.bottom, 8),
              paddingTop: 6,
            },
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: "800",
              textTransform: "uppercase",
              letterSpacing: 0.5,
            },
            tabBarItemStyle: { paddingTop: 2 },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Home",
              tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="decks"
            options={{
              title: "Decks",
              tabBarIcon: ({ color, size }) => <Ionicons name="albums" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="tutor"
            options={{
              title: "Jackie",
              tabBarIcon: ({ color, size }) => <Ionicons name="sparkles" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: "Profile",
              tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}

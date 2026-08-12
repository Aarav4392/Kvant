import React from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { JackieBird } from "@/src/components/JackieBird";
import { NeoButton } from "@/src/components/NeoButton";
import { useBilling } from "@/src/contexts/BillingContext";
import { colors, radius, layout, web } from "@/src/theme";

const ITEMS = [
  { href: "/(tabs)", path: "/", label: "Home", icon: "home" },
  { href: "/(tabs)/decks", path: "/decks", label: "Decks", icon: "albums" },
  { href: "/(tabs)/tutor", path: "/tutor", label: "Jackie", icon: "sparkles" },
  { href: "/(tabs)/profile", path: "/profile", label: "Profile", icon: "person" },
] as const;

/**
 * The tabs group is stripped from the pathname, so the home tab can surface as
 * "/" or as the group itself depending on how it was reached.
 */
function isActive(pathname: string, path: string) {
  if (path === "/") return pathname === "/" || pathname === "/(tabs)" || pathname === "";
  return pathname === path;
}

function NavItem({
  label,
  icon,
  active,
  onPress,
  testID,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      style={({ pressed, ...state }) => {
        const hovered = Platform.OS === "web" && (state as { hovered?: boolean }).hovered;
        return [
          styles.item,
          active && styles.itemActive,
          !active && hovered && styles.itemHover,
          { transform: [{ translateX: pressed ? 1 : 0 }, { translateY: pressed ? 1 : 0 }] },
          web({ cursor: "pointer", transitionDuration: "120ms" }),
        ];
      }}
    >
      <Ionicons name={icon} size={20} color={colors.textPrimary} />
      <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Desktop navigation. Replaces the bottom tab bar above the `lg` breakpoint,
 * where a full-width bar of four icons wastes the screen and sits far from the
 * pointer's resting position.
 */
export function SideNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { isPro } = useBilling();

  return (
    <View style={[styles.nav, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.brand}>
        <JackieBird size={34} />
        <Text style={styles.brandText}>Kvant</Text>
      </View>

      <View style={styles.items}>
        {ITEMS.map((item) => (
          <NavItem
            key={item.href}
            label={item.label}
            icon={item.icon}
            active={isActive(pathname, item.path)}
            onPress={() => router.navigate(item.href)}
            testID={`sidenav-${item.label.toLowerCase()}`}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <NeoButton
          title="New Deck"
          small
          onPress={() => router.push("/create-deck")}
          icon={<Ionicons name="add" size={16} color={colors.textPrimary} />}
          testID="sidenav-new-deck"
        />
        {!isPro ? (
          <NeoButton
            title="Get Kvant+"
            small
            bg={colors.accent}
            onPress={() => router.push("/ace-plus")}
            testID="sidenav-upgrade"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    width: layout.sideNav,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    marginBottom: 28,
  },
  brandText: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: 0.5,
    fontStyle: "italic",
  },
  items: { flex: 1, gap: 8 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    minHeight: layout.touchTarget,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  itemHover: { backgroundColor: colors.muted },
  itemActive: {
    backgroundColor: colors.primary,
    borderColor: colors.border,
  },
  itemLabel: { fontWeight: "800", fontSize: 15, color: colors.textPrimary },
  itemLabelActive: { fontWeight: "900" },
  footer: { gap: 10 },
});

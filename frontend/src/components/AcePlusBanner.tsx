import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { NeoTouchable } from "@/src/components/NeoCard";
import { colors, pointer } from "@/src/theme";

type Props = {
  variant?: "default" | "compact" | "urgent";
  used?: number;
  limit?: number;
  testID?: string;
};

export function AcePlusBanner({ variant = "default", used, limit, testID }: Props) {
  const router = useRouter();
  const open = () => router.push("/ace-plus");

  if (variant === "urgent") {
    return (
      <NeoTouchable
        bg={colors.coral}
        onPress={open}
        accessibilityLabel="You hit your AI limit. Upgrade to Kvant Plus"
        style={{ marginBottom: 12 }}
        testID={testID || "ace-banner-urgent"}
      >
        <View style={styles.row}>
          <Text style={styles.emoji}>⚡</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              You hit your AI limit ({used}/{limit})
            </Text>
            <Text style={styles.subtitle}>Upgrade to Kvant+ for unlimited AI tutor →</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
        </View>
      </NeoTouchable>
    );
  }

  if (variant === "compact") {
    return (
      <Pressable
        onPress={open}
        style={[styles.compactWrap, pointer]}
        accessibilityRole="button"
        accessibilityLabel="Try Kvant Plus for unlimited AI"
        testID={testID || "ace-banner-compact"}
      >
        <View style={styles.compactInner}>
          <Text style={{ fontSize: 14, marginRight: 6 }}>✨</Text>
          <Text style={{ fontWeight: "900", color: colors.textPrimary, fontSize: 12 }}>
            Try Kvant+ — unlimited AI
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textPrimary} style={{ marginLeft: 4 }} />
        </View>
      </Pressable>
    );
  }

  return (
    <NeoTouchable
      bg={colors.accent}
      onPress={open}
      accessibilityLabel="Upgrade to Kvant Plus"
      style={{ marginBottom: 14 }}
      testID={testID || "ace-banner"}
    >
      <View style={styles.row}>
        <Text style={styles.emoji}>✨</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Upgrade to Kvant+</Text>
          <Text style={styles.subtitle}>Unlimited AI · longer recordings · from $4.99/mo</Text>
        </View>
        <View style={styles.cta}>
          <Text style={{ fontWeight: "900", color: colors.textPrimary, fontSize: 12 }}>Try Pro</Text>
        </View>
      </View>
    </NeoTouchable>
  );
}

const styles = StyleSheet.create({
  row: { padding: 14, minHeight: 64, flexDirection: "row", alignItems: "center", gap: 10 },
  emoji: { fontSize: 24 },
  title: { fontWeight: "900", color: colors.textPrimary },
  subtitle: { color: colors.textPrimary, fontSize: 12, marginTop: 2 },
  compactWrap: { alignSelf: "flex-start", marginBottom: 8, minHeight: 32, justifyContent: "center" },
  compactInner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cta: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 34,
    justifyContent: "center",
    borderRadius: 10,
  },
});

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { NeoCard } from "@/src/components/NeoCard";
import { colors } from "@/src/theme";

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
      <TouchableOpacity onPress={open} activeOpacity={0.85} style={{ marginBottom: 12 }} testID={testID || "ace-banner-urgent"}>
        <NeoCard bg={colors.coral}>
          <View style={{ padding: 14, flexDirection: "row", alignItems: "center" }}>
            <Text style={{ fontSize: 22, marginRight: 10 }}>⚡</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "900", color: colors.textPrimary }}>
                You hit your AI limit ({used}/{limit})
              </Text>
              <Text style={{ color: colors.textPrimary, fontSize: 12, marginTop: 2 }}>
                Upgrade to Kvant+ for unlimited AI tutor →
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
          </View>
        </NeoCard>
      </TouchableOpacity>
    );
  }

  if (variant === "compact") {
    return (
      <TouchableOpacity onPress={open} activeOpacity={0.85} style={styles.compactWrap} testID={testID || "ace-banner-compact"}>
        <View style={styles.compactInner}>
          <Text style={{ fontSize: 14, marginRight: 6 }}>✨</Text>
          <Text style={{ fontWeight: "900", color: colors.textPrimary, fontSize: 12 }}>
            Try Kvant+ — unlimited AI
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textPrimary} style={{ marginLeft: 4 }} />
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onPress={open} activeOpacity={0.85} style={{ marginBottom: 14 }} testID={testID || "ace-banner"}>
      <NeoCard bg={colors.accent}>
        <View style={{ padding: 14, flexDirection: "row", alignItems: "center" }}>
          <Text style={{ fontSize: 24, marginRight: 10 }}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "900", color: colors.textPrimary }}>Upgrade to Kvant+</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 12, marginTop: 2 }}>
              Unlimited AI · longer recordings · from $4.99/mo
            </Text>
          </View>
          <View style={styles.cta}>
            <Text style={{ fontWeight: "900", color: colors.textPrimary, fontSize: 12 }}>Try Pro</Text>
          </View>
        </View>
      </NeoCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  compactWrap: { alignSelf: "flex-start", marginBottom: 8 },
  compactInner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cta: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
});

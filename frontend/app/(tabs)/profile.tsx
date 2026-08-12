import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, RefreshControl } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";

import { useAuth } from "@/src/contexts/AuthContext";
import { useBilling } from "@/src/contexts/BillingContext";
import { api } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { Screen, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { confirmAction } from "@/src/lib/confirm";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, gridMin, layout } from "@/src/theme";

type Stats = {
  total_decks: number;
  total_cards: number;
  known_cards: number;
  mastery_percent: number;
  cards_studied_today: number;
  current_streak: number;
  longest_streak: number;
  daily_goal: number;
};

const StatTile = ({ label, value, bg }: { label: string; value: string; bg: string }) => (
  <NeoCard bg={bg}>
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  </NeoCard>
);

export default function Profile() {
  const { user, signOut } = useAuth();
  const { isPro } = useBilling();
  const router = useRouter();
  const { select } = useResponsive();
  const contentStyle = useContentStyle(layout.reading, { top: select({ xs: 8, md: 24 }) });
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setStats(await api.stats());
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleLogout = () => {
    // confirmAction falls back to window.confirm — Alert button callbacks
    // never fire on web, which left sign-out dead on desktop.
    confirmAction({
      title: "Sign out?",
      message: "You'll need to sign in again to reach your decks.",
      confirmText: "Sign out",
      destructive: true,
      onConfirm: async () => {
        await signOut();
        router.replace("/(auth)/login");
      },
    });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={contentStyle}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <Text style={[styles.title, { fontSize: select({ xs: 26, md: 32 }) }]}>Profile</Text>
        <View style={{ height: 20 }} />

        <NeoCard>
          <View style={{ padding: 20, alignItems: "center" }}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>
                  {(user?.name || "?").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.nameRow}>
              <Text style={styles.name}>{user?.name}</Text>
              {isPro ? (
                <View style={styles.proBadge}>
                  <Text style={styles.proBadgeText}>KVANT+ ✨</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
        </NeoCard>

        {!isPro ? (
          <>
            <View style={{ height: 16 }} />
            <AcePlusBanner />
          </>
        ) : null}

        <View style={{ height: 12 }} />
        <NeoButton
          title={isPro ? "Manage Kvant+" : "Get Kvant+ ✨"}
          onPress={() => router.push("/ace-plus")}
          bg={isPro ? colors.surface : colors.primary}
          testID="profile-aceplus-button"
        />

        <View style={{ height: 24 }} />
        <Text style={styles.section}>Your Stats</Text>
        {stats ? (
          <>
            {/* Two tiles per row on phones, four across on desktop. */}
            <AutoGrid min={gridMin.tile} gap={12}>
              <StatTile label="Streak" value={`🔥 ${stats.current_streak}`} bg={colors.primary} />
              <StatTile label="Mastery" value={`${stats.mastery_percent}%`} bg={colors.secondary} />
              <StatTile label="Decks" value={`${stats.total_decks}`} bg={colors.accent} />
              <StatTile label="Cards" value={`${stats.total_cards}`} bg={colors.coral} />
            </AutoGrid>
            <View style={{ height: 12 }} />
            <NeoCard>
              <View style={{ padding: 16 }}>
                <Text style={{ fontWeight: "800", color: colors.textPrimary }}>
                  Today: {stats.cards_studied_today} / {stats.daily_goal} cards
                </Text>
                <Text style={{ marginTop: 4, color: colors.textSecondary, fontSize: 13 }}>
                  Longest streak: {stats.longest_streak} day{stats.longest_streak === 1 ? "" : "s"} ·
                  Mastered {stats.known_cards} cards
                </Text>
              </View>
            </NeoCard>
          </>
        ) : (
          <Text style={{ color: colors.textSecondary }}>Loading stats…</Text>
        )}

        <View style={{ height: 28 }} />
        <NeoButton
          title="Sign out"
          onPress={handleLogout}
          bg={colors.coral}
          testID="profile-signout-button"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  section: { fontSize: 18, fontWeight: "900", color: colors.textPrimary, marginBottom: 12, letterSpacing: -0.3 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: 12,
  },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarInitial: { fontWeight: "900", fontSize: 28, color: colors.textPrimary },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  name: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  proBadge: {
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  proBadgeText: { fontSize: 10, fontWeight: "900", color: colors.textPrimary },
  email: { color: colors.textSecondary, marginTop: 4 },
  tile: { padding: 14, minHeight: 86, justifyContent: "center" },
  tileValue: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  tileLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: 1,
    marginTop: 4,
    textTransform: "uppercase",
  },
});

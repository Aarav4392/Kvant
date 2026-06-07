import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, Image, Alert, ScrollView, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { useAuth } from "@/src/contexts/AuthContext";
import { useBilling } from "@/src/contexts/BillingContext";
import { api } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { colors } from "@/src/theme";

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
  <View style={{ flex: 1 }}>
    <NeoCard bg={bg}>
      <View style={{ padding: 14, minHeight: 86 }}>
        <Text style={{ fontSize: 22, fontWeight: "900", color: colors.textPrimary }}>{value}</Text>
        <Text style={{ fontSize: 11, fontWeight: "800", color: colors.textPrimary, letterSpacing: 1, marginTop: 4, textTransform: "uppercase" }}>
          {label}
        </Text>
      </View>
    </NeoCard>
  </View>
);

export default function Profile() {
  const { user, signOut } = useAuth();
  const { isPro } = useBilling();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setStats(await api.stats());
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
        }
      >
        <Text style={styles.title}>Profile</Text>
        <View style={{ height: 20 }} />
        <NeoCard>
          <View style={{ padding: 20, alignItems: "center" }}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
                <Text style={{ fontWeight: "900", fontSize: 28, color: colors.textPrimary }}>
                  {(user?.name || "?").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={styles.name}>{user?.name}</Text>
              {isPro ? (
                <View style={{ marginLeft: 8, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                  <Text style={{ fontSize: 10, fontWeight: "900", color: colors.textPrimary }}>KVANT+ ✨</Text>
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
            <View style={{ flexDirection: "row", gap: 12 }}>
              <StatTile label="Streak" value={`🔥 ${stats.current_streak}`} bg={colors.primary} />
              <StatTile label="Mastery" value={`${stats.mastery_percent}%`} bg={colors.secondary} />
            </View>
            <View style={{ height: 12 }} />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <StatTile label="Decks" value={`${stats.total_decks}`} bg={colors.accent} />
              <StatTile label="Cards" value={`${stats.total_cards}`} bg={colors.coral} />
            </View>
            <View style={{ height: 12 }} />
            <NeoCard>
              <View style={{ padding: 16 }}>
                <Text style={{ fontWeight: "800", color: colors.textPrimary }}>
                  Today: {stats.cards_studied_today} / {stats.daily_goal} cards
                </Text>
                <Text style={{ marginTop: 4, color: colors.textSecondary, fontSize: 13 }}>
                  Longest streak: {stats.longest_streak} day{stats.longest_streak === 1 ? "" : "s"} · Mastered {stats.known_cards} cards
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  section: { fontSize: 18, fontWeight: "900", color: colors.textPrimary, marginBottom: 12, letterSpacing: -0.3 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: colors.border, marginBottom: 12 },
  name: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  email: { color: colors.textSecondary, marginTop: 4 },
});

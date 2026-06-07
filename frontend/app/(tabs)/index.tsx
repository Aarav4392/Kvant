import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

import { useAuth } from "@/src/contexts/AuthContext";
import { useBilling } from "@/src/contexts/BillingContext";
import { api, Deck } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { colors } from "@/src/theme";

// Jackie Logo - Simple red Twitter-style bird for header branding
const JackieLogo = ({ size = 28 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Ellipse cx="45" cy="50" rx="28" ry="24" fill="#E53935" />
    <Circle cx="30" cy="40" r="6" fill="#1A1A1A" />
    <Circle cx="32" cy="38" r="2" fill="white" />
    <Path d="M18 45 L5 35 L8 48 Z" fill="#C62828" />
    <Path d="M18 50 L3 50 L8 55 Z" fill="#E53935" />
    <Path d="M18 55 L5 65 L10 55 Z" fill="#C62828" />
    <Path d="M78 38 L92 42 L78 46 Z" fill="#FFB300" />
    <Ellipse cx="58" cy="60" rx="12" ry="8" fill="#C62828" />
  </Svg>
);

type Stats = {
  total_decks: number;
  total_cards: number;
  mastery_percent: number;
  cards_studied_today: number;
  current_streak: number;
  daily_goal: number;
};

const QuickAction = ({
  title,
  subtitle,
  icon,
  bg,
  onPress,
  testID,
}: {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  onPress: () => void;
  testID: string;
}) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ flex: 1 }} testID={testID}>
    <NeoCard bg={bg} style={{ flex: 1 }}>
      <View style={{ padding: 16, minHeight: 130 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
          }}
        >
          <Ionicons name={icon} size={22} color={colors.textPrimary} />
        </View>
        <Text style={{ fontWeight: "900", fontSize: 16, color: colors.textPrimary }}>{title}</Text>
        <Text style={{ color: colors.textSecondary, marginTop: 4, fontSize: 12 }}>{subtitle}</Text>
      </View>
    </NeoCard>
  </TouchableOpacity>
);

export default function Home() {
  const { user } = useAuth();
  const { isPro } = useBilling();
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, s] = await Promise.all([api.listDecks(), api.stats()]);
      setDecks(d);
      setStats(s);
    } catch (e) {
      // silent
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hello}>Hi, {user?.name?.split(" ")[0] || "Learner"} 👋</Text>
            <Text style={styles.subtle}>Let&apos;s level up your studies today.</Text>
          </View>
          <View style={styles.brandLogo}>
            <JackieLogo size={28} />
            <Text style={styles.brandText}>Kvant</Text>
          </View>
        </View>

        {stats ? (
          <View style={{ marginBottom: 22 }}>
            <NeoCard bg={colors.primary}>
              <View style={{ padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View>
                  <Text style={{ fontSize: 28, fontWeight: "900", color: colors.textPrimary }}>
                    🔥 {stats.current_streak} day{stats.current_streak === 1 ? "" : "s"}
                  </Text>
                  <Text style={{ color: colors.textPrimary, fontWeight: "700", marginTop: 2 }}>study streak</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: colors.textPrimary }}>
                    {stats.cards_studied_today} / {stats.daily_goal}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: "700" }}>cards today</Text>
                  <View style={styles.goalBarOuter}>
                    <View
                      style={[
                        styles.goalBarInner,
                        {
                          width: `${Math.min(100, Math.round((stats.cards_studied_today / Math.max(1, stats.daily_goal)) * 100))}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </NeoCard>
          </View>
        ) : null}

        {!isPro ? <AcePlusBanner /> : null}

        <Text style={styles.section}>Quick Actions</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <QuickAction
            title="Record Audio"
            subtitle="Lecture → Study Guide"
            icon="mic"
            bg={colors.coral}
            onPress={() => router.push("/record-audio")}
            testID="quick-record-audio"
          />
          <QuickAction
            title="Paste Notes"
            subtitle="Notes → Flashcards"
            icon="document-text"
            bg={colors.primary}
            onPress={() => router.push("/paste-notes")}
            testID="quick-paste-notes"
          />
        </View>
        <View style={{ height: 12 }} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <QuickAction
            title="Chat with Jackie"
            subtitle="Your AI study buddy"
            icon="sparkles"
            bg={colors.accent}
            onPress={() => router.push("/(tabs)/tutor")}
            testID="quick-ai-tutor"
          />
          <QuickAction
            title="New Deck"
            subtitle="Create flashcards"
            icon="add-circle"
            bg={colors.secondary}
            onPress={() => router.push("/create-deck")}
            testID="quick-new-deck"
          />
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 28 }}>
          <Text style={styles.section}>Recent Decks</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/decks")} testID="see-all-decks">
            <Text style={{ fontWeight: "800", color: colors.textPrimary }}>See all →</Text>
          </TouchableOpacity>
        </View>

        {decks.length === 0 ? (
          <NeoCard bg={colors.muted}>
            <View style={{ padding: 22, alignItems: "center" }}>
              <Ionicons name="albums-outline" size={32} color={colors.textSecondary} />
              <Text style={{ marginTop: 8, color: colors.textSecondary, textAlign: "center" }}>
                No decks yet. Create one or generate from notes/audio.
              </Text>
            </View>
          </NeoCard>
        ) : (
          decks.slice(0, 5).map((d) => (
            <TouchableOpacity
              key={d.id}
              activeOpacity={0.85}
              onPress={() => router.push(`/deck/${d.id}`)}
              style={{ marginBottom: 12 }}
              testID={`deck-row-${d.id}`}
            >
              <NeoCard bg={d.color}>
                <View style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={{ fontWeight: "900", fontSize: 16, color: colors.textPrimary }}>{d.title}</Text>
                    {d.subject ? (
                      <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12 }}>{d.subject}</Text>
                    ) : null}
                    <Text style={{ marginTop: 6, fontWeight: "700", color: colors.textPrimary }}>
                      {d.card_count} cards
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
                </View>
              </NeoCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 },
  hello: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  subtle: { color: colors.textSecondary, marginTop: 4 },
  section: { fontSize: 18, fontWeight: "900", color: colors.textPrimary, marginBottom: 12, letterSpacing: -0.3 },
  goalBarOuter: { width: 110, height: 8, marginTop: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999 },
  goalBarInner: { height: "100%", backgroundColor: colors.coral, borderRadius: 999 },
  brandLogo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandText: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: 0.5,
    fontStyle: "italic",
  },
});

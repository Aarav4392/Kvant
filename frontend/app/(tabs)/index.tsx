import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/src/contexts/AuthContext";
import { useBilling } from "@/src/contexts/BillingContext";
import { api, Deck } from "@/src/lib/api";
import { NeoCard, NeoTouchable } from "@/src/components/NeoCard";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { JackieBird } from "@/src/components/JackieBird";
import { Screen, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, gridMin, layout, pointer } from "@/src/theme";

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
  <NeoTouchable
    bg={bg}
    onPress={onPress}
    accessibilityLabel={`${title}. ${subtitle}`}
    testID={testID}
  >
    <View style={styles.quickAction}>
      <View style={styles.quickIcon}>
        <Ionicons name={icon} size={22} color={colors.textPrimary} />
      </View>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickSubtitle}>{subtitle}</Text>
    </View>
  </NeoTouchable>
);

const MiniStat = ({ label, value, bg }: { label: string; value: string; bg: string }) => (
  <NeoCard bg={bg}>
    <View style={styles.miniStat}>
      <Text style={styles.miniStatValue}>{value}</Text>
      <Text style={styles.miniStatLabel}>{label}</Text>
    </View>
  </NeoCard>
);

export default function Home() {
  const { user } = useAuth();
  const { isPro } = useBilling();
  const router = useRouter();
  const { isWide, select } = useResponsive();
  const contentStyle = useContentStyle(layout.wide, { top: select({ xs: 8, md: 24 }) });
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

  const helloSize = select({ xs: 26, sm: 28, md: 32, lg: 36 });
  const sectionSize = select({ xs: 18, md: 20 });
  // On desktop the sidebar already carries the brand.
  const showBrand = !isWide;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={contentStyle}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hello, { fontSize: helloSize }]}>
              Hi, {user?.name?.split(" ")[0] || "Learner"} 👋
            </Text>
            <Text style={styles.subtle}>Let&apos;s level up your studies today.</Text>
          </View>
          {showBrand ? (
            <View style={styles.brandLogo}>
              <JackieBird size={28} />
              <Text style={styles.brandText}>Kvant</Text>
            </View>
          ) : null}
        </View>

        {stats ? (
          <View style={{ marginBottom: 22, gap: 12 }}>
            <NeoCard bg={colors.primary}>
              <View style={styles.streakCard}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.streakValue}>
                    🔥 {stats.current_streak} day{stats.current_streak === 1 ? "" : "s"}
                  </Text>
                  <Text style={styles.streakLabel}>study streak</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.goalValue}>
                    {stats.cards_studied_today} / {stats.daily_goal}
                  </Text>
                  <Text style={styles.goalLabel}>cards today</Text>
                  <View style={styles.goalBarOuter}>
                    <View
                      style={[
                        styles.goalBarInner,
                        {
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stats.cards_studied_today / Math.max(1, stats.daily_goal)) * 100,
                            ),
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </NeoCard>

            <AutoGrid min={gridMin.tile} gap={12}>
              <MiniStat label="Decks" value={`${stats.total_decks}`} bg={colors.secondary} />
              <MiniStat label="Cards" value={`${stats.total_cards}`} bg={colors.accent} />
              <MiniStat label="Mastery" value={`${stats.mastery_percent}%`} bg={colors.surface} />
            </AutoGrid>
          </View>
        ) : null}

        {!isPro ? <AcePlusBanner /> : null}

        <Text style={[styles.section, { fontSize: sectionSize }]}>Quick Actions</Text>
        <AutoGrid min={gridMin.action} gap={12}>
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
        </AutoGrid>

        <View style={styles.sectionHeader}>
          <Text style={[styles.section, { fontSize: sectionSize, marginBottom: 0 }]}>Recent Decks</Text>
          <Pressable
            onPress={() => router.push("/(tabs)/decks")}
            style={[styles.seeAll, pointer]}
            testID="see-all-decks"
            accessibilityRole="link"
          >
            <Text style={styles.seeAllText}>See all →</Text>
          </Pressable>
        </View>

        {decks.length === 0 ? (
          <NeoCard bg={colors.muted}>
            <View style={styles.empty}>
              <Ionicons name="albums-outline" size={32} color={colors.textSecondary} />
              <Text style={styles.emptyText}>
                No decks yet. Create one or generate from notes/audio.
              </Text>
            </View>
          </NeoCard>
        ) : (
          <AutoGrid min={gridMin.card} gap={12}>
            {decks.slice(0, isWide ? 6 : 5).map((d) => (
              <NeoTouchable
                key={d.id}
                bg={d.color}
                onPress={() => router.push(`/deck/${d.id}`)}
                accessibilityLabel={`${d.title}, ${d.card_count} cards`}
                testID={`deck-row-${d.id}`}
              >
                <View style={styles.deckCard}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.deckTitle} numberOfLines={2}>
                      {d.title}
                    </Text>
                    {d.subject ? (
                      <Text style={styles.deckSubject} numberOfLines={1}>
                        {d.subject}
                      </Text>
                    ) : null}
                    <Text style={styles.deckCount}>{d.card_count} cards</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
                </View>
              </NeoTouchable>
            ))}
          </AutoGrid>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 22,
    gap: 12,
  },
  hello: { fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  subtle: { color: colors.textSecondary, marginTop: 4 },
  section: { fontWeight: "900", color: colors.textPrimary, marginBottom: 12, letterSpacing: -0.3 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 28,
    marginBottom: 12,
    gap: 12,
  },
  seeAll: { minHeight: 32, justifyContent: "center" },
  seeAllText: { fontWeight: "800", color: colors.textPrimary },

  streakCard: {
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  streakValue: { fontSize: 26, fontWeight: "900", color: colors.textPrimary },
  streakLabel: { color: colors.textPrimary, fontWeight: "700", marginTop: 2 },
  goalValue: { fontSize: 13, fontWeight: "800", color: colors.textPrimary },
  goalLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: "700" },
  goalBarOuter: {
    width: 110,
    height: 8,
    marginTop: 6,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    overflow: "hidden",
  },
  goalBarInner: { height: "100%", backgroundColor: colors.coral, borderRadius: 999 },

  miniStat: { padding: 14, minHeight: 76, justifyContent: "center" },
  miniStatValue: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  miniStatLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textSecondary,
    letterSpacing: 1,
    marginTop: 2,
    textTransform: "uppercase",
  },

  quickAction: { padding: 16, minHeight: 130 },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  quickTitle: { fontWeight: "900", fontSize: 16, color: colors.textPrimary },
  quickSubtitle: { color: colors.textSecondary, marginTop: 4, fontSize: 12 },

  deckCard: {
    padding: 16,
    minHeight: 104,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  deckTitle: { fontWeight: "900", fontSize: 16, color: colors.textPrimary },
  deckSubject: { color: colors.textSecondary, marginTop: 2, fontSize: 12 },
  deckCount: { marginTop: 6, fontWeight: "700", color: colors.textPrimary },

  empty: { padding: 22, alignItems: "center" },
  emptyText: { marginTop: 8, color: colors.textSecondary, textAlign: "center" },

  brandLogo: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandText: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: 0.5,
    fontStyle: "italic",
  },
});

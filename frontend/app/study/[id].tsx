import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, Alert, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { api, Card } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { IconButton } from "@/src/components/IconButton";
import { Screen, Bounded } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, pointer } from "@/src/theme";

const STUDY_MAX_WIDTH = 760;

export default function Study() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isWide, isShort, select } = useResponsive();
  const [cards, setCards] = useState<Card[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [stats, setStats] = useState({ known: 0, review: 0 });

  useEffect(() => {
    (async () => {
      try {
        const c = await api.listCards(id!);
        // Smart prioritization: unknown cards first, then known
        const sorted = [...c].sort((a, b) => Number(a.known) - Number(b.known));
        setCards(sorted);
        if (sorted.length === 0) setDone(true);
      } catch (e: any) {
        Alert.alert("Error", e.message);
      }
    })();
  }, [id]);

  const current = cards[idx];

  const next = (known: boolean) => {
    setStats((s) => (known ? { ...s, known: s.known + 1 } : { ...s, review: s.review + 1 }));
    if (current) {
      api.updateCard(current.id, { known }).catch(() => {});
    }
    setFlipped(false);
    if (idx + 1 >= cards.length) setDone(true);
    else setIdx(idx + 1);
  };

  // Keyboard shortcuts make desktop review far quicker than clicking through.
  const handlers = useRef({ next, flip: () => setFlipped((f) => !f), back: () => router.back(), done });
  handlers.current = { next, flip: () => setFlipped((f) => !f), back: () => router.back(), done };

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (handlers.current.done) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handlers.current.flip();
      } else if (e.key === "1") {
        handlers.current.next(false);
      } else if (e.key === "2") {
        handlers.current.next(true);
      } else if (e.key === "Escape") {
        handlers.current.back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (done) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={styles.doneTitle}>All done! 🎉</Text>
          <Text style={styles.doneSub}>
            {stats.known} known · {stats.review} to review
          </Text>
          <View style={{ height: 24 }} />
          <NeoButton title="Back to Deck" onPress={() => router.back()} testID="study-back-button" />
        </View>
      </Screen>
    );
  }

  if (!current) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={{ color: colors.textSecondary }}>Loading…</Text>
        </View>
      </Screen>
    );
  }

  const progress = ((idx + 1) / cards.length) * 100;
  const cardTextSize = select({ xs: 20, md: 24, lg: 26 });

  return (
    <Screen>
      <Bounded maxWidth={STUDY_MAX_WIDTH} style={styles.topRow}>
        <IconButton name="close" size={26} label="Exit study session" onPress={() => router.back()} testID="study-exit" />
        <Text style={styles.counter}>
          {idx + 1} / {cards.length}
        </Text>
        <View style={{ width: 44 }} />
      </Bounded>

      <Bounded maxWidth={STUDY_MAX_WIDTH}>
        <View style={styles.progressOuter}>
          <View style={[styles.progressInner, { width: `${progress}%` }]} />
        </View>
      </Bounded>

      <Pressable
        style={[styles.cardWrap, { paddingVertical: isShort ? 12 : 24, justifyContent: "center" }, pointer]}
        onPress={() => setFlipped((f) => !f)}
        accessibilityRole="button"
        accessibilityLabel={flipped ? "Show question" : "Show answer"}
        testID="study-card-tap"
      >
        <NeoCard
          bg={flipped ? colors.secondary : colors.surface}
          // Capped on desktop: a full-height card is mostly empty space.
          style={[styles.card, isWide && { maxHeight: 560 }]}
          surfaceStyle={{ flex: 1 }}
        >
          <View style={styles.cardInner}>
            <Text style={styles.label}>{flipped ? "ANSWER" : "QUESTION"}</Text>
            <Text style={[styles.cardText, { fontSize: cardTextSize, lineHeight: cardTextSize * 1.4 }]}>
              {flipped ? current.back : current.front}
            </Text>
            <Text style={styles.flipHint}>{isWide ? "Click or press Space to flip" : "Tap to flip"}</Text>
          </View>
        </NeoCard>
      </Pressable>

      <Bounded
        maxWidth={STUDY_MAX_WIDTH}
        style={[styles.bottomRow, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <NeoButton
          title="Review"
          onPress={() => next(false)}
          bg={colors.coral}
          style={{ flex: 1 }}
          icon={<Ionicons name="refresh" size={16} color={colors.textPrimary} />}
          testID="study-review-button"
        />
        <NeoButton
          title="Known"
          onPress={() => next(true)}
          bg={colors.secondary}
          style={{ flex: 1 }}
          icon={<Ionicons name="checkmark" size={16} color={colors.textPrimary} />}
          testID="study-known-button"
        />
      </Bounded>
      {isWide ? <Text style={styles.shortcuts}>Space flip · 1 review · 2 known · Esc exit</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, padding: 24, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  doneSub: { color: colors.textSecondary, marginTop: 8 },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  counter: { fontWeight: "800", color: colors.textPrimary },
  progressOuter: {
    height: 8,
    backgroundColor: colors.muted,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressInner: { height: "100%", backgroundColor: colors.primary },
  cardWrap: {
    flex: 1,
    width: "100%",
    maxWidth: STUDY_MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: 20,
  },
  card: { flex: 1 },
  cardInner: { flex: 1, padding: 24, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontWeight: "900", color: colors.textSecondary, letterSpacing: 2, marginBottom: 18 },
  cardText: { fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  flipHint: { marginTop: 18, color: colors.textSecondary, fontWeight: "700" },
  bottomRow: { flexDirection: "row", gap: 12, paddingTop: 4 },
  shortcuts: {
    textAlign: "center",
    color: colors.textSecondary,
    fontSize: 12,
    paddingBottom: 12,
  },
});

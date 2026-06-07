import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, Card } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { colors } from "@/src/theme";

export default function Study() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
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

  if (done) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={{ flex: 1, padding: 24, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 }}>All done! 🎉</Text>
          <Text style={{ color: colors.textSecondary, marginTop: 8 }}>
            {stats.known} known · {stats.review} to review
          </Text>
          <View style={{ height: 24 }} />
          <NeoButton title="Back to Deck" onPress={() => router.back()} testID="study-back-button" />
        </View>
      </SafeAreaView>
    );
  }

  if (!current) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.textSecondary }}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
  }

  const progress = ((idx + 1) / cards.length) * 100;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topRow}>
        <TouchableOpacity onPress={() => router.back()} testID="study-exit">
          <Ionicons name="close" size={28} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={{ fontWeight: "800", color: colors.textPrimary }}>
          {idx + 1} / {cards.length}
        </Text>
        <View style={{ width: 28 }} />
      </View>
      <View style={styles.progressOuter}>
        <View style={[styles.progressInner, { width: `${progress}%` }]} />
      </View>

      <TouchableOpacity
        style={{ flex: 1, padding: 24 }}
        activeOpacity={0.9}
        onPress={() => setFlipped((f) => !f)}
        testID="study-card-tap"
      >
        <NeoCard bg={flipped ? colors.secondary : colors.surface} style={{ flex: 1 }}>
          <View style={{ flex: 1, padding: 24, alignItems: "center", justifyContent: "center" }}>
            <Text style={styles.label}>{flipped ? "ANSWER" : "QUESTION"}</Text>
            <Text style={styles.cardText}>{flipped ? current.back : current.front}</Text>
            <Text style={{ marginTop: 18, color: colors.textSecondary, fontWeight: "700" }}>Tap to flip</Text>
          </View>
        </NeoCard>
      </TouchableOpacity>

      <View style={styles.bottomRow}>
        <NeoButton
          title="Review"
          onPress={() => next(false)}
          bg={colors.coral}
          style={{ flex: 1 }}
          icon={<Ionicons name="refresh" size={16} color={colors.textPrimary} />}
          testID="study-review-button"
        />
        <View style={{ width: 12 }} />
        <NeoButton
          title="Known"
          onPress={() => next(true)}
          bg={colors.secondary}
          style={{ flex: 1 }}
          icon={<Ionicons name="checkmark" size={16} color={colors.textPrimary} />}
          testID="study-known-button"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 12 },
  progressOuter: { height: 8, marginHorizontal: 20, backgroundColor: colors.muted, borderWidth: 2, borderColor: colors.border, borderRadius: 999 },
  progressInner: { height: "100%", backgroundColor: colors.primary, borderRadius: 999 },
  label: { fontSize: 11, fontWeight: "900", color: colors.textSecondary, letterSpacing: 2, marginBottom: 18 },
  cardText: { fontSize: 22, fontWeight: "800", color: colors.textPrimary, textAlign: "center", lineHeight: 30 },
  bottomRow: { flexDirection: "row", paddingHorizontal: 20, paddingBottom: 24, paddingTop: 4 },
});

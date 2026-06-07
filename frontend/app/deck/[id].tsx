import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity, Platform, KeyboardAvoidingView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, Card, Deck } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { NeoInput } from "@/src/components/NeoInput";
import { confirmAction } from "@/src/lib/confirm";
import { colors } from "@/src/theme";

export default function DeckDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [d, c] = await Promise.all([api.getDeck(id), api.listCards(id)]);
      setDeck(d);
      setCards(c);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const addCard = async () => {
    if (!front.trim() || !back.trim()) return;
    setAdding(true);
    try {
      const c = await api.addCard(id!, front.trim(), back.trim());
      setCards((cs) => [...cs, c]);
      setFront(""); setBack("");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setAdding(false);
    }
  };

  const remove = () => {
    confirmAction({
      title: "Delete deck?",
      message: "This will delete all its cards.",
      confirmText: "Delete",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.deleteDeck(id!);
          router.replace("/(tabs)/decks");
        } catch (e: any) {
          Alert.alert("Error", e.message);
        }
      },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} testID="deck-back">
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={remove} testID="deck-delete">
            <Ionicons name="trash" size={22} color={colors.coral} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0, paddingBottom: 120 }}>
          {deck ? (
            <NeoCard bg={deck.color}>
              <View style={{ padding: 18 }}>
                <Text style={{ fontSize: 24, fontWeight: "900", color: colors.textPrimary }}>{deck.title}</Text>
                {deck.subject ? <Text style={{ color: colors.textSecondary, marginTop: 2 }}>{deck.subject}</Text> : null}
                {deck.description ? <Text style={{ color: colors.textPrimary, marginTop: 8 }}>{deck.description}</Text> : null}
                <Text style={{ marginTop: 10, fontWeight: "800" }}>{cards.length} cards</Text>
              </View>
            </NeoCard>
          ) : null}

          <View style={{ height: 18 }} />
          <Text style={styles.section}>Add a card</Text>
          <NeoInput label="Front (Question)" value={front} onChangeText={setFront} placeholder="What is photosynthesis?" testID="card-front-input" />
          <View style={{ height: 10 }} />
          <NeoInput label="Back (Answer)" value={back} onChangeText={setBack} placeholder="Process by which..." testID="card-back-input" multiline />
          <View style={{ height: 12 }} />
          <NeoButton title="Add Card" onPress={addCard} loading={adding} small testID="add-card-button" />

          <View style={{ height: 22 }} />
          <Text style={styles.section}>Cards ({cards.length})</Text>
          {cards.length === 0 ? (
            <Text style={{ color: colors.textSecondary }}>No cards yet.</Text>
          ) : (
            cards.map((c) => (
              <View key={c.id} style={{ marginBottom: 12 }}>
                <NeoCard>
                  <View style={{ padding: 14 }}>
                    <Text style={{ fontWeight: "800", color: colors.textPrimary }}>{c.front}</Text>
                    <Text style={{ color: colors.textSecondary, marginTop: 6 }}>{c.back}</Text>
                  </View>
                </NeoCard>
              </View>
            ))
          )}
        </ScrollView>
        {cards.length > 0 ? (
          <View style={styles.footer}>
            <NeoButton title={`Study Now (${cards.length})`} onPress={() => router.push(`/study/${id}`)} testID="study-now-button" />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  section: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginBottom: 10 },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, paddingBottom: 22, backgroundColor: colors.bg, borderTopWidth: 2, borderTopColor: colors.border },
});

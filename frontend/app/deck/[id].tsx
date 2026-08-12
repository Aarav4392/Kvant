import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Platform, KeyboardAvoidingView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";

import { api, Card, Deck } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { NeoInput } from "@/src/components/NeoInput";
import { IconButton } from "@/src/components/IconButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, Bounded, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { confirmAction } from "@/src/lib/confirm";
import { colors, layout } from "@/src/theme";

export default function DeckDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isWide, select } = useResponsive();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [adding, setAdding] = useState(false);

  // Desktop gets the wide column so the form and the card list sit side by side.
  const maxWidth = select({ xs: layout.reading, lg: layout.wide });
  const contentStyle = useContentStyle(maxWidth, { top: 0, bottom: 120 });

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

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const addCard = async () => {
    if (!front.trim() || !back.trim()) return;
    setAdding(true);
    try {
      const c = await api.addCard(id!, front.trim(), back.trim());
      setCards((cs) => [...cs, c]);
      setFront("");
      setBack("");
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
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <AppHeader
          title={isWide ? deck?.title : undefined}
          onBack={() => router.back()}
          maxWidth={maxWidth}
          backTestID="deck-back"
          right={
            <IconButton
              name="trash"
              size={22}
              color={colors.coral}
              label="Delete deck"
              onPress={remove}
              testID="deck-delete"
            />
          }
        />

        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          {deck ? (
            <NeoCard bg={deck.color}>
              <View style={{ padding: 18 }}>
                <Text style={styles.deckTitle}>{deck.title}</Text>
                {deck.subject ? <Text style={styles.deckSubject}>{deck.subject}</Text> : null}
                {deck.description ? <Text style={styles.deckDescription}>{deck.description}</Text> : null}
                <Text style={styles.deckCount}>{cards.length} cards</Text>
              </View>
            </NeoCard>
          ) : null}

          <View style={[styles.columns, isWide && styles.columnsWide]}>
            <View style={isWide ? styles.formColumn : undefined}>
              <Text style={styles.section}>Add a card</Text>
              <NeoInput
                label="Front (Question)"
                value={front}
                onChangeText={setFront}
                placeholder="What is photosynthesis?"
                testID="card-front-input"
              />
              <View style={{ height: 10 }} />
              <NeoInput
                label="Back (Answer)"
                value={back}
                onChangeText={setBack}
                placeholder="Process by which..."
                testID="card-back-input"
                multiline
              />
              <View style={{ height: 12 }} />
              <NeoButton
                title="Add Card"
                onPress={addCard}
                loading={adding}
                disabled={!front.trim() || !back.trim()}
                small
                testID="add-card-button"
              />
            </View>

            <View style={isWide ? styles.listColumn : undefined}>
              <Text style={styles.section}>Cards ({cards.length})</Text>
              {cards.length === 0 ? (
                <Text style={{ color: colors.textSecondary }}>No cards yet.</Text>
              ) : (
                <AutoGrid min={240} gap={12}>
                  {cards.map((c) => (
                    <NeoCard key={c.id}>
                      <View style={{ padding: 14 }}>
                        <Text style={styles.cardFront}>{c.front}</Text>
                        <Text style={styles.cardBack}>{c.back}</Text>
                      </View>
                    </NeoCard>
                  ))}
                </AutoGrid>
              )}
            </View>
          </View>
        </ScrollView>

        {cards.length > 0 ? (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Bounded maxWidth={maxWidth}>
              <NeoButton
                title={`Study Now (${cards.length})`}
                onPress={() => router.push(`/study/${id}`)}
                testID="study-now-button"
              />
            </Bounded>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  deckTitle: { fontSize: 24, fontWeight: "900", color: colors.textPrimary },
  deckSubject: { color: colors.textSecondary, marginTop: 2 },
  deckDescription: { color: colors.textPrimary, marginTop: 8, lineHeight: 21 },
  deckCount: { marginTop: 10, fontWeight: "800", color: colors.textPrimary },
  section: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginBottom: 10 },
  columns: { marginTop: 18, gap: 22 },
  columnsWide: { flexDirection: "row", alignItems: "flex-start", gap: 32 },
  formColumn: { flex: 1, maxWidth: 380 },
  listColumn: { flex: 1.6 },
  cardFront: { fontWeight: "800", color: colors.textPrimary },
  cardBack: { color: colors.textSecondary, marginTop: 6 },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 12,
    backgroundColor: colors.bg,
    borderTopWidth: 2,
    borderTopColor: colors.border,
  },
});

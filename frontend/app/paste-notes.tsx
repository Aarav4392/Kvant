import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { api } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, radius, layout, web } from "@/src/theme";

export default function PasteNotes() {
  const router = useRouter();
  const { select } = useResponsive();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    title: string;
    summary: string;
    key_points: string[];
    flashcards: { front: string; back: string }[];
    deck_id?: string;
  } | null>(null);

  // Wider once there are generated results to lay out.
  const maxWidth = result ? layout.wide : layout.reading;
  const contentStyle = useContentStyle(maxWidth, { top: 12, bottom: 60 });

  const generate = async () => {
    if (text.trim().length < 20) {
      Alert.alert("Add more content", "Paste at least a paragraph.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const r = await api.generateFromText(text);
      setResult(r);
    } catch (e: any) {
      Alert.alert("Generation failed", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <AppHeader
          title="Paste Notes"
          onBack={() => router.back()}
          maxWidth={maxWidth}
          backTestID="paste-notes-back"
        />
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>
            Paste lecture notes, textbook content, or anything you want to study. AI will create a
            summary, key points, and flashcards.
          </Text>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder="Paste your notes here…"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.textarea,
              // Taller editor on desktop, where vertical space is cheap.
              { minHeight: select({ xs: 200, md: 260, lg: 300 }) },
              web({ outlineStyle: "none", resize: "vertical" }),
            ]}
            testID="paste-notes-input"
          />
          <View style={{ height: 14 }} />
          <NeoButton
            title="Generate Study Guide"
            onPress={generate}
            loading={loading}
            disabled={text.trim().length < 20}
            icon={<Ionicons name="sparkles" size={16} color={colors.textPrimary} />}
            testID="generate-button"
          />

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.textPrimary} />
              <Text style={styles.loadingText}>Generating with Claude Sonnet 4.5…</Text>
            </View>
          ) : null}

          {result ? (
            <View style={{ marginTop: 24 }}>
              <NeoCard bg={colors.secondary}>
                <View style={{ padding: 16 }}>
                  <Text style={styles.resultTitle}>{result.title}</Text>
                  <Text style={styles.resultSummary}>{result.summary}</Text>
                </View>
              </NeoCard>

              <View style={{ height: 16 }} />
              <Text style={styles.section}>Key Points</Text>
              {result.key_points.map((p, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{p}</Text>
                </View>
              ))}

              <View style={{ height: 16 }} />
              <Text style={styles.section}>Flashcards ({result.flashcards.length})</Text>
              <AutoGrid min={260} gap={12}>
                {result.flashcards.map((c, i) => (
                  <NeoCard key={i}>
                    <View style={{ padding: 14 }}>
                      <Text style={styles.cardFront}>{c.front}</Text>
                      <Text style={styles.cardBack}>{c.back}</Text>
                    </View>
                  </NeoCard>
                ))}
              </AutoGrid>

              <View style={{ height: 18 }} />
              {result.deck_id ? (
                <NeoButton
                  title="Open Deck"
                  onPress={() => router.replace(`/deck/${result.deck_id}`)}
                  testID="open-generated-deck"
                />
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.textSecondary, marginBottom: 10, lineHeight: 21, maxWidth: 620 },
  textarea: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    textAlignVertical: "top",
  },
  loadingBox: { marginTop: 20, alignItems: "center" },
  loadingText: { marginTop: 6, color: colors.textSecondary },
  resultTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  resultSummary: { marginTop: 8, color: colors.textPrimary, lineHeight: 22 },
  section: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginBottom: 10 },
  bulletRow: { flexDirection: "row", marginBottom: 8, maxWidth: 720 },
  bullet: { fontWeight: "900", color: colors.textPrimary, marginRight: 8 },
  bulletText: { color: colors.textPrimary, flex: 1, lineHeight: 22 },
  cardFront: { fontWeight: "800", color: colors.textPrimary },
  cardBack: { color: colors.textSecondary, marginTop: 6 },
});

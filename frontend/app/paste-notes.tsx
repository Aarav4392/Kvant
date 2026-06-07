import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { colors, radius } from "@/src/theme";

export default function PasteNotes() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    title: string;
    summary: string;
    key_points: string[];
    flashcards: { front: string; back: string }[];
    deck_id?: string;
  } | null>(null);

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
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} testID="paste-notes-back">
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Paste Notes</Text>
          <View style={{ width: 28 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.textSecondary, marginBottom: 10 }}>
            Paste lecture notes, textbook content, or anything you want to study. AI will create a summary, key points, and flashcards.
          </Text>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder="Paste your notes here…"
            placeholderTextColor={colors.textSecondary}
            style={styles.textarea}
            testID="paste-notes-input"
          />
          <View style={{ height: 14 }} />
          <NeoButton
            title="Generate Study Guide"
            onPress={generate}
            loading={loading}
            icon={<Ionicons name="sparkles" size={16} color={colors.textPrimary} />}
            testID="generate-button"
          />

          {loading ? (
            <View style={{ marginTop: 20, alignItems: "center" }}>
              <ActivityIndicator color={colors.textPrimary} />
              <Text style={{ marginTop: 6, color: colors.textSecondary }}>Generating with Claude Sonnet 4.5…</Text>
            </View>
          ) : null}

          {result ? (
            <View style={{ marginTop: 24 }}>
              <NeoCard bg={colors.secondary}>
                <View style={{ padding: 16 }}>
                  <Text style={{ fontSize: 18, fontWeight: "900", color: colors.textPrimary }}>{result.title}</Text>
                  <Text style={{ marginTop: 8, color: colors.textPrimary, lineHeight: 22 }}>{result.summary}</Text>
                </View>
              </NeoCard>

              <View style={{ height: 16 }} />
              <Text style={styles.section}>Key Points</Text>
              {result.key_points.map((p, i) => (
                <View key={i} style={{ flexDirection: "row", marginBottom: 8 }}>
                  <Text style={{ fontWeight: "900", color: colors.textPrimary, marginRight: 8 }}>•</Text>
                  <Text style={{ color: colors.textPrimary, flex: 1, lineHeight: 22 }}>{p}</Text>
                </View>
              ))}

              <View style={{ height: 16 }} />
              <Text style={styles.section}>Flashcards ({result.flashcards.length})</Text>
              {result.flashcards.map((c, i) => (
                <View key={i} style={{ marginBottom: 10 }}>
                  <NeoCard>
                    <View style={{ padding: 14 }}>
                      <Text style={{ fontWeight: "800", color: colors.textPrimary }}>{c.front}</Text>
                      <Text style={{ color: colors.textSecondary, marginTop: 6 }}>{c.back}</Text>
                    </View>
                  </NeoCard>
                </View>
              ))}

              <View style={{ height: 14 }} />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  title: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  textarea: {
    minHeight: 220,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    textAlignVertical: "top",
  },
  section: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginBottom: 10 },
});

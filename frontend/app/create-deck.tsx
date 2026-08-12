import React, { useState } from "react";
import { View, Text, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { api } from "@/src/lib/api";
import { NeoInput } from "@/src/components/NeoInput";
import { NeoButton } from "@/src/components/NeoButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, useContentStyle } from "@/src/components/Layout";
import { colors, layout, pointer } from "@/src/theme";

const SWATCHES = ["#FFD35A", "#A8E6CF", "#D1C4E9", "#FF8A65", "#FFFFFF"];

export default function CreateDeck() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [color, setColor] = useState(SWATCHES[0]);
  const [loading, setLoading] = useState(false);
  const contentStyle = useContentStyle(layout.form, { top: 12 });

  const submit = async () => {
    if (!title.trim()) {
      Alert.alert("Missing title");
      return;
    }
    setLoading(true);
    try {
      const d = await api.createDeck({ title: title.trim(), subject: subject.trim(), color });
      router.replace(`/deck/${d.id}`);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <AppHeader
          title="New Deck"
          onBack={() => router.back()}
          maxWidth={layout.form}
          backTestID="create-deck-back"
        />
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          <NeoInput
            label="Title"
            value={title}
            onChangeText={setTitle}
            placeholder="Biology 101"
            returnKeyType="next"
            testID="deck-title-input"
          />
          <View style={{ height: 12 }} />
          <NeoInput
            label="Subject (optional)"
            value={subject}
            onChangeText={setSubject}
            placeholder="Science"
            returnKeyType="done"
            onSubmitEditing={submit}
            testID="deck-subject-input"
          />
          <View style={{ height: 16 }} />
          <Text style={styles.label}>Color</Text>
          <View style={styles.swatches}>
            {SWATCHES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                accessibilityRole="button"
                accessibilityLabel={`Deck colour ${c}`}
                accessibilityState={{ selected: color === c }}
                style={[
                  styles.swatch,
                  { backgroundColor: c, borderWidth: color === c ? 4 : 2 },
                  pointer,
                ]}
                testID={`color-${c}`}
              >
                {color === c ? (
                  <Ionicons name="checkmark" size={20} color={colors.textPrimary} />
                ) : null}
              </Pressable>
            ))}
          </View>
          <View style={{ height: 26 }} />
          <NeoButton
            title="Create Deck"
            onPress={submit}
            loading={loading}
            disabled={!title.trim()}
            testID="create-deck-submit"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: "800", color: colors.textPrimary, marginBottom: 8 },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
});

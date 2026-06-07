import React, { useState } from "react";
import { View, Text, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { NeoInput } from "@/src/components/NeoInput";
import { NeoButton } from "@/src/components/NeoButton";
import { colors } from "@/src/theme";

const SWATCHES = ["#FFD35A", "#A8E6CF", "#D1C4E9", "#FF8A65", "#FFFFFF"];

export default function CreateDeck() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [color, setColor] = useState(SWATCHES[0]);
  const [loading, setLoading] = useState(false);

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
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} testID="create-deck-back">
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>New Deck</Text>
          <View style={{ width: 28 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <NeoInput label="Title" value={title} onChangeText={setTitle} placeholder="Biology 101" testID="deck-title-input" />
          <View style={{ height: 12 }} />
          <NeoInput label="Subject (optional)" value={subject} onChangeText={setSubject} placeholder="Science" testID="deck-subject-input" />
          <View style={{ height: 16 }} />
          <Text style={{ fontWeight: "800", color: colors.textPrimary, marginBottom: 8 }}>Color</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {SWATCHES.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setColor(c)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: c,
                  borderWidth: color === c ? 3 : 2,
                  borderColor: colors.border,
                }}
                testID={`color-${c}`}
              />
            ))}
          </View>
          <View style={{ height: 26 }} />
          <NeoButton title="Create Deck" onPress={submit} loading={loading} testID="create-deck-submit" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  title: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
});

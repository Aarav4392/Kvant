import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  ScrollView,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  useAudioRecorder,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from "expo-audio";
import * as DocumentPicker from "expo-document-picker";

import { api } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, layout, pointer } from "@/src/theme";

const MIN_DURATION_SEC = 2;

function fmt(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function RecordAudio() {
  const router = useRouter();
  const { select } = useResponsive();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<any>(null);
  const startedAtRef = useRef<number | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Results turn the page into a study guide, so give them the wider column.
  const maxWidth = result ? layout.wide : layout.reading;
  const contentStyle = useContentStyle(maxWidth, { top: 12, bottom: 60 });
  const recSize = select({ xs: 150, md: 176 });

  useEffect(() => {
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, []);

  const startTimer = () => {
    startedAtRef.current = Date.now();
    setElapsed(0);
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      if (startedAtRef.current) {
        setElapsed((Date.now() - startedAtRef.current) / 1000);
      }
    }, 200);
  };

  const stopTimer = () => {
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = null;
  };

  const startRec = async () => {
    try {
      if (Platform.OS !== "web") {
        const perm = await AudioModule.requestRecordingPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Microphone permission needed", "Please grant mic access in settings.");
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      startTimer();
    } catch (e: any) {
      Alert.alert("Recording failed", e.message);
    }
  };

  const stopAndProcess = async () => {
    try {
      const finalElapsed = startedAtRef.current ? (Date.now() - startedAtRef.current) / 1000 : 0;
      await recorder.stop();
      stopTimer();
      setRecording(false);
      if (finalElapsed < MIN_DURATION_SEC) {
        Alert.alert(
          "Recording too short",
          `Please record at least ${MIN_DURATION_SEC} seconds of clear speech.`,
        );
        return;
      }
      // Small delay to let the recorder finalize the file on web
      await new Promise((r) => setTimeout(r, 250));
      const uri = recorder.uri;
      if (!uri) {
        Alert.alert("No audio captured", "Try again and speak clearly into your mic.");
        return;
      }
      const mime = Platform.OS === "web" ? "audio/webm" : "audio/m4a";
      const name = Platform.OS === "web" ? "recording.webm" : "recording.m4a";
      await processAudio(uri, name, mime);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: "audio/*", copyToCacheDirectory: true });
    if (res.canceled) return;
    const f = res.assets[0];
    await processAudio(f.uri, f.name || "audio.m4a", f.mimeType || "audio/m4a");
  };

  const processAudio = async (uri: string, name: string, mimeType: string) => {
    setUploading(true);
    setResult(null);
    try {
      const normalizedUri =
        Platform.OS === "android" && !uri.startsWith("file://") ? `file://${uri}` : uri;
      const r = await api.transcribeAndGenerate(normalizedUri, name, mimeType);
      setResult(r);
    } catch (e: any) {
      Alert.alert("Couldn't generate study guide", e.message || "Try a longer, clearer clip.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Screen>
      <AppHeader
        title="Record Audio"
        onBack={() => router.back()}
        maxWidth={maxWidth}
        backTestID="record-back"
      />

      <ScrollView contentContainerStyle={contentStyle}>
        <Text style={styles.intro}>
          Record a lecture or paste an audio file. We&apos;ll transcribe (Whisper-1) and turn it into a study guide + flashcards.
        </Text>

        <View style={{ alignItems: "center", paddingVertical: 24 }}>
          <Pressable
            onPress={recording ? stopAndProcess : startRec}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel={recording ? "Stop recording" : "Start recording"}
            style={[{ opacity: uploading ? 0.6 : 1 }, pointer]}
            testID={recording ? "stop-record-button" : "start-record-button"}
          >
            <View style={[styles.recBtnShadow, { width: recSize, height: recSize, borderRadius: recSize / 2 }]} />
            <View
              style={[
                styles.recBtn,
                {
                  width: recSize,
                  height: recSize,
                  borderRadius: recSize / 2,
                  backgroundColor: recording ? colors.coral : colors.primary,
                },
              ]}
            >
              <Ionicons name={recording ? "stop" : "mic"} size={Math.round(recSize * 0.35)} color={colors.textPrimary} />
            </View>
          </Pressable>
          <Text style={styles.timer} testID="record-timer">
            {recording ? fmt(elapsed) : uploading ? "Processing…" : "00:00"}
          </Text>
          <Text style={{ marginTop: 4, color: colors.textSecondary, fontWeight: "700" }}>
            {uploading
              ? "Transcribing & generating…"
              : recording
              ? "Speak clearly. Tap again to stop."
              : `Tap to start (min ${MIN_DURATION_SEC}s)`}
          </Text>
        </View>

        <NeoButton
          title="Or Upload Audio File"
          onPress={pickFile}
          bg={colors.surface}
          icon={<Ionicons name="cloud-upload" size={16} color={colors.textPrimary} />}
          testID="upload-audio-button"
          small
        />

        {uploading ? (
          <View style={{ marginTop: 24, alignItems: "center" }}>
            <ActivityIndicator color={colors.textPrimary} />
            <Text style={{ marginTop: 6, color: colors.textSecondary }}>
              This can take 10–30 seconds for longer clips.
            </Text>
          </View>
        ) : null}

        {result ? (
          <View style={{ marginTop: 22 }}>
            {result.transcript ? (
              <NeoCard bg={colors.accent}>
                <View style={{ padding: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: "900", color: colors.textPrimary, letterSpacing: 1, marginBottom: 6 }}>
                    TRANSCRIPT
                  </Text>
                  <Text style={{ color: colors.textPrimary, lineHeight: 20 }} numberOfLines={6}>
                    {result.transcript}
                  </Text>
                </View>
              </NeoCard>
            ) : null}
            <View style={{ height: 12 }} />
            <NeoCard bg={colors.secondary}>
              <View style={{ padding: 16 }}>
                <Text style={{ fontSize: 18, fontWeight: "900", color: colors.textPrimary }}>{result.title}</Text>
                <Text style={{ marginTop: 8, color: colors.textPrimary, lineHeight: 22 }}>{result.summary}</Text>
              </View>
            </NeoCard>
            <View style={{ height: 14 }} />
            <Text style={styles.section}>Key Points</Text>
            {(result.key_points || []).map((p: string, i: number) => (
              <View key={i} style={{ flexDirection: "row", marginBottom: 8 }}>
                <Text style={{ fontWeight: "900", color: colors.textPrimary, marginRight: 8 }}>•</Text>
                <Text style={{ color: colors.textPrimary, flex: 1, lineHeight: 22 }}>{p}</Text>
              </View>
            ))}
            <View style={{ height: 14 }} />
            <Text style={styles.section}>Flashcards ({(result.flashcards || []).length})</Text>
            <AutoGrid min={260} gap={12}>
              {(result.flashcards || []).map((c: { front: string; back: string }, i: number) => (
                <NeoCard key={i}>
                  <View style={{ padding: 14 }}>
                    <Text style={{ fontWeight: "800", color: colors.textPrimary }}>{c.front}</Text>
                    <Text style={{ color: colors.textSecondary, marginTop: 6 }}>{c.back}</Text>
                  </View>
                </NeoCard>
              ))}
            </AutoGrid>
            <View style={{ height: 18 }} />
            <NeoButton
              title="Open Generated Deck"
              onPress={() => router.replace(`/deck/${result.deck_id}`)}
              testID="open-audio-deck"
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.textSecondary, marginBottom: 20, lineHeight: 21, maxWidth: 620 },
  recBtn: {
    borderWidth: 3,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  recBtnShadow: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: colors.border,
  },
  timer: { marginTop: 18, fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: 1, fontVariant: ["tabular-nums"] },
  section: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginBottom: 10 },
});

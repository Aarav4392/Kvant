import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { NeoButton } from "@/src/components/NeoButton";
import { NeoInput } from "@/src/components/NeoInput";
import { useAuth } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme";

export default function Signup() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    if (!email || !password || !name) {
      Alert.alert("Missing info", "Fill all fields");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Weak password", "Use at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await signUp(email.trim(), password, name.trim());
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Sign up failed", e.message || "Try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.tag}>Start learning smarter, faster.</Text>
          <View style={{ height: 28 }} />
          <View style={{ width: "100%", maxWidth: 420 }}>
            <NeoInput label="Name" value={name} onChangeText={setName} placeholder="Alex" testID="signup-name-input" />
            <View style={{ height: 12 }} />
            <NeoInput
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              testID="signup-email-input"
            />
            <View style={{ height: 12 }} />
            <NeoInput
              label="Password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              testID="signup-password-input"
            />
            <View style={{ height: 18 }} />
            <NeoButton title="Sign Up" onPress={handle} loading={loading} testID="signup-submit-button" />
            <View style={{ height: 18 }} />
            <TouchableOpacity onPress={() => router.back()} testID="goto-login">
              <Text style={styles.link}>
                Have an account? <Text style={styles.linkBold}>Sign in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 24, alignItems: "center", justifyContent: "center", flexGrow: 1 },
  title: { fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  tag: { color: colors.textSecondary, marginTop: 4, fontWeight: "600" },
  link: { color: colors.textSecondary, textAlign: "center" },
  linkBold: { color: colors.textPrimary, fontWeight: "800" },
});

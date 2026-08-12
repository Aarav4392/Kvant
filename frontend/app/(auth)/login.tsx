import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Pressable,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";

import { NeoButton } from "@/src/components/NeoButton";
import { NeoInput } from "@/src/components/NeoInput";
import { JackieBird } from "@/src/components/JackieBird";
import { Screen } from "@/src/components/Layout";
import { useAuth } from "@/src/contexts/AuthContext";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, pointer } from "@/src/theme";

export default function Login() {
  const router = useRouter();
  const { signIn, signInWithGoogle, user } = useAuth();
  const { isWide, isShort, gutter, select } = useResponsive();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (user) router.replace("/(tabs)");
  }, [user, router]);

  // Web: detect session_id in URL on mount
  useEffect(() => {
    if (Platform.OS === "web") {
      const hash = window.location.hash || "";
      const search = window.location.search || "";
      const sidMatch =
        hash.match(/session_id=([^&]+)/) || search.match(/session_id=([^&]+)/);
      if (sidMatch) {
        const sid = decodeURIComponent(sidMatch[1]);
        window.history.replaceState(null, "", window.location.pathname);
        handleGoogleSession(sid);
      }
    }
  }, []);

  const handleEmailLogin = async () => {
    if (!email || !password) {
      Alert.alert("Missing info", "Enter email and password");
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Login failed", e.message || "Try again");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSession = async (sid: string) => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle(sid);
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Google sign-in failed", e.message || "Try again");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogle = async () => {
    // Create proper redirect URL for each platform
    let redirectUrl: string;

    if (Platform.OS === "web") {
      redirectUrl = window.location.origin + "/(auth)/login";
    } else {
      // For mobile, use Linking.createURL which automatically handles:
      // - Expo Go: exp://...
      // - Dev builds: kvant://...
      // - Standalone: kvant://...
      redirectUrl = Linking.createURL("auth-callback");
      console.log("Mobile redirect URL:", redirectUrl);
    }

    const oauthBase = process.env.EXPO_PUBLIC_OAUTH_URL || "https://auth.emergentagent.com/";
    const authUrl = `${oauthBase}?redirect=${encodeURIComponent(redirectUrl)}`;
    console.log("Auth URL:", authUrl);

    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }

    // Mobile flow using WebBrowser
    setGoogleLoading(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      console.log("Auth result:", JSON.stringify(result));

      if (result.type === "success" && result.url) {
        // Parse session_id from the returned URL
        const url = result.url;
        console.log("Return URL:", url);
        let sessionId: string | null = null;

        // Try different parsing methods for session_id
        // Could be in query params or hash fragment
        const urlParts = url.split(/[?#]/);
        for (const part of urlParts) {
          const match = part.match(/session_id=([^&#]+)/);
          if (match && match[1]) {
            sessionId = decodeURIComponent(match[1]);
            break;
          }
        }

        console.log("Parsed session ID:", sessionId);

        if (sessionId) {
          await handleGoogleSession(sessionId);
          return;
        } else {
          Alert.alert("Google sign-in failed", "Could not retrieve session. Please try again.");
        }
      } else if (result.type === "cancel") {
        // User cancelled, no error needed
        console.log("User cancelled auth");
      } else if (result.type === "dismiss") {
        // User dismissed the browser
        console.log("User dismissed auth browser");
      } else {
        console.log("Auth not completed, result type:", result.type);
        Alert.alert("Google sign-in failed", "Authentication was not completed. Please try again.");
      }
    } catch (e: any) {
      console.log("Google auth error:", e);
      Alert.alert("Google sign-in failed", e.message || "An error occurred. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  // Desktop shows the mascot beside the form instead of stacking it on top.
  const mascotSize = select({ xs: isShort ? 90 : 120, md: 150, lg: 180 });

  const hero = (
    <View style={[styles.hero, isWide && styles.heroWide]}>
      <View style={styles.heroBackground}>
        <Image
          source={{
            uri: "https://images.unsplash.com/photo-1637099536974-22c1d38eed51?crop=entropy&cs=srgb&fm=jpg&q=85",
          }}
          style={styles.backgroundPattern}
          resizeMode="cover"
        />
        <View style={styles.heroOverlay} />
      </View>
      <JackieBird size={mascotSize} />
      <Text style={[styles.brand, { fontSize: select({ xs: 38, md: 46, lg: 54 }) }]} testID="brand-title">
        Kvant
      </Text>
      <Text style={[styles.tag, isWide && styles.tagWide]}>
        Flashcards • AI Tutor Jackie • Audio → Study Guide
      </Text>
    </View>
  );

  const form = (
    <View style={isWide ? styles.formWide : styles.form}>
      <NeoInput
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        testID="login-email-input"
      />
      <View style={{ height: 12 }} />
      <NeoInput
        label="Password"
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        returnKeyType="go"
        onSubmitEditing={handleEmailLogin}
        testID="login-password-input"
      />
      <View style={{ height: 18 }} />
      <NeoButton title="Sign In" onPress={handleEmailLogin} loading={loading} testID="login-submit-button" />
      <View style={{ height: 14 }} />
      <NeoButton
        title="Continue with Google"
        onPress={handleGoogle}
        loading={googleLoading}
        bg={colors.surface}
        icon={<Ionicons name="logo-google" size={18} color={colors.textPrimary} />}
        testID="login-google-button"
      />
      <View style={{ height: 18 }} />
      <Pressable onPress={() => router.push("/(auth)/signup")} style={pointer} testID="goto-signup">
        <Text style={styles.linkText}>
          New here? <Text style={styles.linkBold}>Create an account</Text>
        </Text>
      </Pressable>
    </View>
  );

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { padding: gutter }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.layout, isWide && styles.layoutWide]}>
            {hero}
            {form}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { alignItems: "center", justifyContent: "center", flexGrow: 1 },
  layout: { width: "100%", maxWidth: 460, alignItems: "center" },
  layoutWide: {
    maxWidth: 940,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 64,
  },
  hero: { alignItems: "center", marginBottom: 28, position: "relative" },
  heroWide: { flex: 1, marginBottom: 0, maxWidth: 420 },
  heroBackground: {
    position: "absolute",
    top: -50,
    left: -100,
    right: -100,
    height: 300,
    borderRadius: 20,
    overflow: "hidden",
  },
  backgroundPattern: { width: "100%", height: "100%", opacity: 0.15 },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg,
    opacity: 0.3,
  },
  brand: {
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: -1,
    marginTop: 8,
  },
  tag: { color: colors.textSecondary, marginTop: 4, fontWeight: "600", textAlign: "center" },
  tagWide: { fontSize: 16 },
  form: { width: "100%", maxWidth: 420 },
  // In the two-column desktop layout the form is a flex child, not full width.
  formWide: { flex: 1, maxWidth: 420 },
  linkText: { color: colors.textSecondary, textAlign: "center" },
  linkBold: { color: colors.textPrimary, fontWeight: "800" },
});

import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

import { NeoButton } from "@/src/components/NeoButton";
import { NeoInput } from "@/src/components/NeoInput";
import { useAuth } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme";

// Simple RED bird mascot (Jackie) - Twitter-style, facing right
const JackieBird = ({ size = 140 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    {/* Main body - simple oval facing right */}
    <Ellipse cx="45" cy="50" rx="28" ry="24" fill="#E53935" />
    {/* Head - overlapping circle */}
    <Circle cx="60" cy="38" r="20" fill="#E53935" />
    {/* Wing */}
    <Ellipse cx="35" cy="52" rx="15" ry="10" fill="#C62828" />
    {/* Tail feathers - pointing left */}
    <Path d="M18 45 L5 35 L8 48 Z" fill="#C62828" />
    <Path d="M18 50 L3 50 L8 55 Z" fill="#E53935" />
    <Path d="M18 55 L5 65 L10 55 Z" fill="#C62828" />
    {/* Beak - pointing right */}
    <Path d="M78 38 L92 42 L78 46 Z" fill="#FFB300" />
    {/* Eye - simple dot */}
    <Circle cx="70" cy="35" r="4" fill="#1A1A2E" />
    {/* Eye shine */}
    <Circle cx="71" cy="34" r="1.5" fill="white" />
    {/* Belly highlight */}
    <Ellipse cx="48" cy="55" rx="12" ry="10" fill="#EF5350" />
  </Svg>
);

export default function Login() {
  const router = useRouter();
  const { signIn, signInWithGoogle, user } = useAuth();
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
    
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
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

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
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
            <View style={styles.mascotContainer}>
              <JackieBird size={140} />
            </View>
            <Text style={styles.brand} testID="brand-title">Kvant</Text>
            <Text style={styles.tag}>Flashcards • AI Tutor Jackie • Audio → Study Guide</Text>
          </View>

          <View style={{ width: "100%", maxWidth: 420 }}>
            <NeoInput
              label="Email"
              autoCapitalize="none"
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
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              testID="login-password-input"
            />
            <View style={{ height: 18 }} />
            <NeoButton
              title="Sign In"
              onPress={handleEmailLogin}
              loading={loading}
              testID="login-submit-button"
            />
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
            <TouchableOpacity onPress={() => router.push("/(auth)/signup")} testID="goto-signup">
              <Text style={styles.linkText}>
                New here? <Text style={styles.linkBold}>Create an account</Text>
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
  hero: { alignItems: "center", marginBottom: 28, position: "relative" },
  heroBackground: {
    position: "absolute",
    top: -50,
    left: -100,
    right: -100,
    height: 300,
    borderRadius: 20,
    overflow: "hidden",
  },
  backgroundPattern: {
    width: "100%",
    height: "100%",
    opacity: 0.15,
  },
  heroOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    opacity: 0.3,
  },
  mascotContainer: { marginBottom: 12, zIndex: 1 },
  mascot: { width: 140, height: 140, marginBottom: 12, zIndex: 1 },
  brand: {
    fontSize: 40,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: -1,
    zIndex: 1,
  },
  tag: { color: colors.textSecondary, marginTop: 4, fontWeight: "600", textAlign: "center", zIndex: 1 },
  linkText: { color: colors.textSecondary, textAlign: "center" },
  linkBold: { color: colors.textPrimary, fontWeight: "800" },
});

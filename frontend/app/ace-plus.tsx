import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";

import { api, BillingStatus } from "@/src/lib/api";
import { NeoCard, NeoTouchable } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, AutoGrid, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { confirmAction } from "@/src/lib/confirm";
import { colors } from "@/src/theme";

const ACE_MAX_WIDTH = 940;

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";

const FEATURES = [
  { icon: "infinite", title: "Unlimited AI Tutor messages", subtitle: "No monthly cap on Claude Sonnet 4.5" },
  { icon: "mic", title: "25-min lecture recordings", subtitle: "Whisper-1 transcription, longer audio" },
  { icon: "sparkles", title: "Unlimited study guides", subtitle: "Generate from notes & audio as much as you want" },
  { icon: "color-palette", title: "Premium deck themes", subtitle: "Unlock exclusive color palettes" },
  { icon: "trending-up", title: "Advanced study analytics", subtitle: "Deep insights into mastery & retention" },
  { icon: "heart", title: "Support indie dev", subtitle: "Help us keep building" },
] as const;

export default function AcePlus() {
  const router = useRouter();
  const { isWide, select } = useResponsive();
  const contentStyle = useContentStyle(ACE_MAX_WIDTH, { top: 8 });
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [selected, setSelected] = useState<"monthly" | "yearly">("yearly");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await api.billingStatus());
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const successUrl =
        Platform.OS === "web" ? window.location.origin + "/(tabs)/profile" : "studyace://billing-success";
      const cancelUrl =
        Platform.OS === "web" ? window.location.origin + "/ace-plus" : "studyace://billing-cancel";
      const { url, mock } = await api.createCheckout(selected, successUrl, cancelUrl);
      const fullUrl = url.startsWith("http") ? url : `${BASE}${url}`;
      if (Platform.OS === "web") {
        // Open mock page in new window for visibility, then refresh status
        if (mock) {
          const w = window.open(fullUrl, "_blank", "width=420,height=520");
          // Poll for activation
          const start = Date.now();
          const poll = setInterval(async () => {
            const s = await api.billingStatus().catch(() => null);
            if (s?.is_pro || Date.now() - start > 30000) {
              clearInterval(poll);
              if (s?.is_pro) {
                setStatus(s);
                try { w?.close(); } catch {}
                Alert.alert("Welcome to Kvant+ ✨", "You're now a Pro subscriber!");
              }
            }
          }, 1500);
        } else {
          window.location.assign(fullUrl);
        }
      } else {
        const result = await WebBrowser.openBrowserAsync(fullUrl);
        // On native, refresh status when browser closes
        await load();
        if ((await api.billingStatus()).is_pro) {
          Alert.alert("Welcome to Ace+ ✨", "You're now a Pro subscriber!");
        }
      }
    } catch (e: any) {
      Alert.alert("Upgrade failed", e.message || "Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    confirmAction({
      title: "Cancel Kvant+?",
      message: "You'll keep access until your billing period ends.",
      confirmText: "Cancel subscription",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.cancelSubscription();
          await load();
          Alert.alert("Subscription canceled", "You can resubscribe anytime.");
        } catch (e: any) {
          Alert.alert("Error", e.message);
        }
      },
    });
  };

  const monthly = status?.pricing.monthly.amount_cents ?? 499;
  const yearly = status?.pricing.yearly.amount_cents ?? 3999;
  const isPro = !!status?.is_pro;

  return (
    <Screen>
      <AppHeader
        title="Kvant+"
        onBack={() => router.back()}
        maxWidth={ACE_MAX_WIDTH}
        backTestID="aceplus-back"
      />
      <ScrollView contentContainerStyle={contentStyle}>
        <NeoCard bg={colors.primary}>
          <View style={{ padding: select({ xs: 22, md: 32 }), alignItems: "center" }}>
            <Text style={{ fontSize: 36 }}>✨</Text>
            <Text style={[styles.bigTitle, { fontSize: select({ xs: 40, md: 52 }) }]}>Kvant+</Text>
            <Text style={styles.tagline}>Study smarter. Unlimited AI. No limits.</Text>
            {isPro ? (
              <View style={styles.activeBadge}>
                <Ionicons name="checkmark-circle" size={16} color={colors.textPrimary} />
                <Text style={{ fontWeight: "900", marginLeft: 6 }}>You&apos;re Kvant+</Text>
              </View>
            ) : null}
          </View>
        </NeoCard>

        <View style={{ height: 24 }} />
        <Text style={styles.section}>What you get</Text>
        {/* Single column on phones, two across once there's room. */}
        <AutoGrid min={280} gap={10}>
          {FEATURES.map((f) => (
            <NeoCard key={f.title}>
              <View style={{ padding: 14, flexDirection: "row", alignItems: "center" }}>
                <View style={styles.featIcon}>
                  <Ionicons name={f.icon as any} size={20} color={colors.textPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "900", color: colors.textPrimary }}>{f.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{f.subtitle}</Text>
                </View>
              </View>
            </NeoCard>
          ))}
        </AutoGrid>

        {!isPro ? (
          <>
            <View style={{ height: 24 }} />
            <Text style={styles.section}>Choose your plan</Text>
            {/* Plans sit side by side on desktop so they can be compared. */}
            <AutoGrid min={300} gap={12}>
              <NeoTouchable
                bg={selected === "yearly" ? colors.secondary : colors.surface}
                onPress={() => setSelected("yearly")}
                accessibilityLabel="Yearly plan"
                testID="select-yearly"
              >
                <View style={styles.planRow}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
                      <Text style={styles.planTitle}>Yearly</Text>
                      <View style={styles.savePill}>
                        <Text style={{ fontWeight: "900", fontSize: 11, color: colors.textPrimary }}>SAVE 33%</Text>
                      </View>
                    </View>
                    <Text style={styles.planPrice}>
                      ${(yearly / 100).toFixed(2)} <Text style={styles.planPer}>/ year</Text>
                    </Text>
                    <Text style={styles.planNote}>
                      Just ${(yearly / 100 / 12).toFixed(2)}/month — billed annually
                    </Text>
                  </View>
                  <Ionicons
                    name={selected === "yearly" ? "radio-button-on" : "radio-button-off"}
                    size={26}
                    color={colors.textPrimary}
                  />
                </View>
              </NeoTouchable>

              <NeoTouchable
                bg={selected === "monthly" ? colors.secondary : colors.surface}
                onPress={() => setSelected("monthly")}
                accessibilityLabel="Monthly plan"
                testID="select-monthly"
              >
                <View style={styles.planRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planTitle}>Monthly</Text>
                    <Text style={styles.planPrice}>
                      ${(monthly / 100).toFixed(2)} <Text style={styles.planPer}>/ month</Text>
                    </Text>
                    <Text style={styles.planNote}>Cancel anytime</Text>
                  </View>
                  <Ionicons
                    name={selected === "monthly" ? "radio-button-on" : "radio-button-off"}
                    size={26}
                    color={colors.textPrimary}
                  />
                </View>
              </NeoTouchable>
            </AutoGrid>

            <View style={{ height: 22 }} />
            <NeoButton
              title={loading ? "Opening checkout…" : `Subscribe — $${((selected === "yearly" ? yearly : monthly) / 100).toFixed(2)}`}
              onPress={handleUpgrade}
              loading={loading}
              icon={<Ionicons name="sparkles" size={16} color={colors.textPrimary} />}
              style={isWide ? styles.subscribeWide : undefined}
              testID="aceplus-subscribe"
            />
            <Text style={styles.fine}>
              Payment via Stripe — supports Apple Pay, Google Pay, and cards. Cancel anytime.
            </Text>
          </>
        ) : (
          <>
            <View style={{ height: 22 }} />
            <NeoCard bg={colors.secondary}>
              <View style={{ padding: 16 }}>
                <Text style={{ fontWeight: "900", color: colors.textPrimary }}>You&apos;re subscribed</Text>
                <Text style={{ color: colors.textPrimary, marginTop: 6 }}>
                  Plan: {status?.plan || "Kvant+"}
                  {status?.cancel_at_period_end ? " · Canceling at period end" : ""}
                </Text>
              </View>
            </NeoCard>
            <View style={{ height: 18 }} />
            <NeoButton
              title="Manage / Cancel"
              onPress={handleCancel}
              bg={colors.coral}
              style={isWide ? styles.subscribeWide : undefined}
              testID="aceplus-cancel"
            />
          </>
        )}
      </ScrollView>
      {loading && Platform.OS === "web" ? (
        <View style={styles.overlay}>
          <View style={{ backgroundColor: colors.surface, padding: 20, borderRadius: 16, borderWidth: 2, borderColor: colors.border, alignItems: "center" }}>
            <ActivityIndicator color={colors.textPrimary} />
            <Text style={{ marginTop: 8, fontWeight: "800" }}>Waiting for checkout…</Text>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bigTitle: { fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  tagline: { color: colors.textPrimary, fontWeight: "700", marginTop: 4, textAlign: "center" },
  activeBadge: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: colors.border, marginTop: 12 },
  section: { fontSize: 18, fontWeight: "900", color: colors.textPrimary, marginBottom: 12, letterSpacing: -0.3 },
  featIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.muted, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center", marginRight: 12 },
  planRow: {
    padding: 16,
    minHeight: 116,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  planTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  planPrice: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, marginTop: 4 },
  planPer: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  planNote: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  subscribeWide: { alignSelf: "center", minWidth: 340 },
  savePill: { marginLeft: 8, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  fine: { color: colors.textSecondary, fontSize: 12, marginTop: 12, textAlign: "center" },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "center", justifyContent: "center" },
});

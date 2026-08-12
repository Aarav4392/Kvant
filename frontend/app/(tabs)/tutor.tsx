import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ActivityIndicator,
  Animated,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "@/src/lib/api";
import { useBilling } from "@/src/contexts/BillingContext";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { JackieBird } from "@/src/components/JackieBird";
import { IconButton } from "@/src/components/IconButton";
import { Screen, Bounded } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, radius, layout, pointer, web } from "@/src/theme";
import { confirmAction } from "@/src/lib/confirm";

type Message = { role: "user" | "assistant"; text: string };
type Session = { session_id: string; preview: string; last_time: string; message_count: number };

// Far enough off-screen to hide the drawer at any phone width.
const DRAWER_HIDDEN = -360;

export default function Tutor() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => `s_${Date.now()}`);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const listRef = useRef<FlatList>(null);
  const slideAnim = useRef(new Animated.Value(DRAWER_HIDDEN)).current;

  const insets = useSafeAreaInsets();
  const { width, isCompact, select } = useResponsive();
  // Pin the conversation list only at xl: at lg the SideNav is already taking
  // 232px and a second fixed column would squeeze the transcript.
  const pinned = select({ xs: false, xl: true });
  const drawerWidth = Math.min(300, Math.max(240, width * 0.82));

  const { isPro, used, limit, refresh } = useBilling();
  // limit is 0 until billing status loads — don't lock the composer meanwhile.
  const atLimit = !isPro && limit > 0 && used >= limit;

  // Load sessions
  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const data = await api.getChatSessions();
      setSessions(data);
    } catch (e) {
      console.log("Error loading sessions:", e);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  // Load chat history for current session
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const history = await api.getChatHistory(sessionId);
        if (active && history.length > 0) {
          setMessages(history.map((m) => ({ role: m.role, text: m.text })));
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [sessionId]);

  // Drawer animation (phones only — the desktop sidebar is always visible).
  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: sidebarOpen ? 0 : DRAWER_HIDDEN,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [sidebarOpen, slideAnim]);

  // The desktop sidebar is visible from the start, so load its list eagerly.
  useEffect(() => {
    if (pinned || sidebarOpen) {
      loadSessions();
    }
  }, [pinned, sidebarOpen, loadSessions]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading || atLimit) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setLoading(true);
    try {
      const { reply } = await api.chat(sessionId, text);
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
      refresh();
    } catch (e: any) {
      Alert.alert("Oops!", e.message || "Jackie couldn't respond. Try again!");
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    const newId = `s_${Date.now()}`;
    setSessionId(newId);
    setMessages([]);
    setSidebarOpen(false);
  };

  const selectSession = (sid: string) => {
    setSessionId(sid);
    setMessages([]);
    setSidebarOpen(false);
  };

  const clearCurrentHistory = () => {
    confirmAction({
      title: "Clear this chat?",
      message: "This will delete all messages in this conversation. Jackie will forget everything!",
      confirmText: "Clear",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.clearChatHistory(sessionId);
          setMessages([]);
          loadSessions();
        } catch (e: any) {
          Alert.alert("Error", e.message || "Couldn't clear history.");
        }
      },
    });
  };

  // On web, Enter sends and Shift+Enter inserts a newline — what every chat
  // app on a keyboard does. Touch keyboards keep the newline behaviour.
  const handleKeyPress = (e: any) => {
    if (Platform.OS !== "web") return;
    if (e?.nativeEvent?.key === "Enter" && !e?.nativeEvent?.shiftKey) {
      e.preventDefault?.();
      send();
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";
    return (
      <View style={[styles.msgRow, isUser && styles.msgRowUser]}>
        {!isUser && (
          <View style={styles.avatarContainer}>
            <JackieBird size={36} />
          </View>
        )}
        <View
          style={[
            styles.bubble,
            // Full-width bubbles are unreadable on a desktop window.
            { maxWidth: isCompact ? "82%" : 600 },
            isUser ? styles.bubbleUser : styles.bubbleBot,
          ]}
        >
          <Text style={styles.bubbleText} selectable>
            {item.text}
          </Text>
        </View>
      </View>
    );
  };

  const renderSessionItem = ({ item }: { item: Session }) => (
    <Pressable
      style={[
        styles.sessionItem,
        item.session_id === sessionId && styles.sessionItemActive,
        pointer,
      ]}
      onPress={() => selectSession(item.session_id)}
      accessibilityRole="button"
      accessibilityState={{ selected: item.session_id === sessionId }}
    >
      <Text style={styles.sessionPreview} numberOfLines={2}>
        {item.preview || "New conversation"}
      </Text>
      <Text style={styles.sessionMeta}>{item.message_count} messages</Text>
    </Pressable>
  );

  const sessionList = (
    <>
      <Pressable style={[styles.newChatBtn, pointer]} onPress={startNewChat} accessibilityRole="button">
        <Ionicons name="add-circle-outline" size={20} color={colors.textPrimary} />
        <Text style={styles.newChatText}>New Chat</Text>
      </Pressable>

      {loadingSessions ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.textPrimary} />
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={sessions}
          keyExtractor={(s) => s.session_id}
          renderItem={renderSessionItem}
          contentContainerStyle={{ paddingBottom: 20 }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No conversations yet. Start chatting with Jackie!</Text>
          }
        />
      )}
    </>
  );

  return (
    <Screen>
      <View style={{ flex: 1, flexDirection: "row" }}>
        {/* Desktop: pinned conversation list */}
        {pinned ? (
          <View style={styles.pinnedSidebar}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>Conversations</Text>
            </View>
            {sessionList}
          </View>
        ) : null}

        <View style={{ flex: 1, minWidth: 0 }}>
          {/* Header */}
          <View style={styles.header}>
            {!pinned ? (
              <IconButton
                name="menu"
                size={26}
                label="Show conversations"
                onPress={() => setSidebarOpen(true)}
                testID="tutor-sidebar-toggle"
              />
            ) : (
              <View style={{ width: 8 }} />
            )}
            <View style={styles.headerCenter}>
              <JackieBird size={32} />
              <Text style={styles.headerTitle}>Jackie</Text>
            </View>
            <IconButton
              name="trash-outline"
              size={22}
              label="Clear this chat"
              onPress={clearCurrentHistory}
              testID="tutor-clear-history"
            />
          </View>

          {/* Chat Area */}
          <KeyboardAvoidingView
            style={styles.chatArea}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
          >
            {atLimit && (
              <Bounded maxWidth={layout.chat} style={{ paddingTop: 12 }}>
                <AcePlusBanner variant="urgent" used={used} limit={limit} testID="tutor-ace-banner" />
              </Bounded>
            )}

            {messages.length === 0 && !loading ? (
              <View style={styles.empty}>
                <JackieBird size={80} />
                <Text style={styles.emptyTitle}>Hi! I&apos;m Jackie! 🐥</Text>
                <Text style={styles.emptySubtitle}>
                  Your cute AI study buddy. Ask me anything about your studies — I&apos;m here to help
                  you learn and grow!
                </Text>
                <Text style={styles.emptyHint}>Let&apos;s spread our wings and learn together! ✨</Text>
              </View>
            ) : (
              <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(_, i) => `msg_${i}`}
                renderItem={renderMessage}
                contentContainerStyle={styles.msgList}
                onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
                onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
              />
            )}

            {loading && (
              <Bounded maxWidth={layout.chat} style={styles.typingContainer}>
                <JackieBird size={32} />
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color={colors.textPrimary} />
                  <Text style={styles.typingText}>Jackie is thinking...</Text>
                </View>
              </Bounded>
            )}

            {/* Input Bar */}
            <View style={[styles.inputBar, { paddingBottom: 12 + (isCompact ? insets.bottom : 0) }]}>
              <Bounded maxWidth={layout.chat} gutter={0} style={styles.inputRow}>
                <TextInput
                  style={[styles.input, web({ outlineStyle: "none" })]}
                  placeholder={atLimit ? "Upgrade to Kvant+ to continue" : "Ask Jackie anything..."}
                  placeholderTextColor={colors.textSecondary}
                  value={input}
                  onChangeText={setInput}
                  editable={!atLimit}
                  multiline
                  maxLength={2000}
                  onKeyPress={handleKeyPress}
                  onSubmitEditing={send}
                  accessibilityLabel="Message Jackie"
                />
                <IconButton
                  name="send"
                  size={20}
                  boxed
                  label="Send message"
                  color={!input.trim() || loading || atLimit ? colors.textSecondary : colors.textPrimary}
                  disabled={!input.trim() || loading || atLimit}
                  onPress={send}
                  style={[
                    styles.sendBtn,
                    (!input.trim() || loading || atLimit) && styles.sendBtnDisabled,
                  ]}
                  testID="tutor-send-btn"
                />
              </Bounded>
              {!isPro && !atLimit && limit > 0 && (
                <Text style={styles.usageText}>
                  {used}/{limit} messages today • Upgrade for unlimited
                </Text>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </View>

      {/* Phone: slide-in drawer */}
      {!pinned && sidebarOpen && (
        <Pressable
          style={styles.overlay}
          onPress={() => setSidebarOpen(false)}
          accessibilityLabel="Close conversations"
        />
      )}
      {!pinned && (
        <Animated.View
          style={[
            styles.drawer,
            {
              width: drawerWidth,
              // Screen's SafeAreaView already offsets the notch.
              paddingTop: 12,
              paddingBottom: insets.bottom,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          <View style={styles.sidebarHeader}>
            <Text style={styles.sidebarTitle}>Conversations</Text>
            <IconButton name="close" label="Close" onPress={() => setSidebarOpen(false)} />
          </View>
          {sessionList}
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },

  // Conversation list (shared by the pinned sidebar and the phone drawer)
  pinnedSidebar: {
    width: 280,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    backgroundColor: colors.surface,
    paddingTop: 12,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
    zIndex: 10,
  },
  drawer: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    zIndex: 20,
  },
  sidebarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 16,
    paddingRight: 8,
    paddingBottom: 12,
    minHeight: 44,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  sidebarTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    padding: 12,
    minHeight: layout.touchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  newChatText: { fontWeight: "800", color: colors.textPrimary },
  sessionItem: {
    marginHorizontal: 12,
    marginVertical: 4,
    padding: 12,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  sessionItemActive: { backgroundColor: colors.secondary },
  sessionPreview: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  sessionMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  loadingContainer: { padding: 20, alignItems: "center" },
  emptyText: { padding: 20, color: colors.textSecondary, textAlign: "center" },

  // Chat Area
  chatArea: { flex: 1 },
  msgList: {
    padding: 16,
    paddingBottom: 8,
    width: "100%",
    maxWidth: layout.chat,
    alignSelf: "center",
  },
  msgRow: { flexDirection: "row", marginBottom: 12, alignItems: "flex-start" },
  msgRowUser: { justifyContent: "flex-end" },
  avatarContainer: {
    width: 36,
    height: 36,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  bubble: {
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  bubbleUser: { backgroundColor: colors.primary },
  bubbleBot: { backgroundColor: colors.surface },
  bubbleText: { fontSize: 15, color: colors.textPrimary, lineHeight: 22 },

  // Empty State
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  emptyTitle: { fontSize: 24, fontWeight: "900", color: colors.textPrimary, marginTop: 8 },
  emptySubtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
    maxWidth: 460,
  },
  emptyHint: { fontSize: 14, color: colors.textPrimary, fontWeight: "700" },

  // Typing Indicator
  typingContainer: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  typingText: { marginLeft: 8, color: colors.textSecondary, fontSize: 13 },

  // Input Bar
  inputBar: {
    paddingTop: 12,
    paddingHorizontal: 12,
    borderTopWidth: 2,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  input: {
    flex: 1,
    minHeight: layout.touchTarget,
    maxHeight: 140,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    fontSize: 16,
    color: colors.textPrimary,
  },
  sendBtn: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    backgroundColor: colors.primary,
  },
  sendBtnDisabled: { backgroundColor: colors.muted },
  usageText: {
    textAlign: "center",
    color: colors.textSecondary,
    fontSize: 12,
    paddingTop: 8,
  },
});

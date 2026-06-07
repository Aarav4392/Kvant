import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Animated,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { api } from "@/src/lib/api";
import { useBilling } from "@/src/contexts/BillingContext";
import { AcePlusBanner } from "@/src/components/AcePlusBanner";
import { colors, radius } from "@/src/theme";
import { confirmAction } from "@/src/lib/confirm";

type Message = { role: "user" | "assistant"; text: string };
type Session = { session_id: string; preview: string; last_time: string; message_count: number };

const SCREEN_WIDTH = Dimensions.get("window").width;
const SIDEBAR_WIDTH = Math.min(280, SCREEN_WIDTH * 0.75);

// Simple RED bird mascot (Jackie) - Twitter-style, facing right
const JackieBird = ({ size = 36 }: { size?: number }) => (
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

export default function Tutor() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => `s_${Date.now()}`);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  
  const listRef = useRef<FlatList>(null);
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  
  const { isPro, used, limit, refresh } = useBilling();
  const atLimit = !isPro && used >= limit;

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
    return () => { active = false; };
  }, [sessionId]);

  // Sidebar animation
  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: sidebarOpen ? 0 : -SIDEBAR_WIDTH,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [sidebarOpen, slideAnim]);

  // Load sessions when sidebar opens
  useEffect(() => {
    if (sidebarOpen) {
      loadSessions();
    }
  }, [sidebarOpen, loadSessions]);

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
          Alert.alert("Done!", "Chat history cleared.");
          loadSessions();
        } catch (e: any) {
          Alert.alert("Error", e.message || "Couldn't clear history.");
        }
      },
    });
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
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
          <Text style={styles.bubbleText}>{item.text}</Text>
        </View>
      </View>
    );
  };

  const renderSessionItem = ({ item }: { item: Session }) => (
    <TouchableOpacity
      style={[
        styles.sessionItem,
        item.session_id === sessionId && styles.sessionItemActive,
      ]}
      onPress={() => selectSession(item.session_id)}
      activeOpacity={0.7}
    >
      <View style={styles.sessionContent}>
        <Text style={styles.sessionPreview} numberOfLines={2}>
          {item.preview || "New conversation"}
        </Text>
        <Text style={styles.sessionMeta}>
          {item.message_count} messages
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setSidebarOpen(true)}
          style={styles.headerBtn}
          testID="tutor-sidebar-toggle"
        >
          <Ionicons name="menu" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatarContainer}>
            <JackieBird size={32} />
          </View>
          <Text style={styles.headerTitle}>Jackie</Text>
        </View>
        <TouchableOpacity
          onPress={clearCurrentHistory}
          style={styles.headerBtn}
          testID="tutor-clear-history"
        >
          <Ionicons name="trash-outline" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Animated.View
        style={[
          styles.sidebar,
          { transform: [{ translateX: slideAnim }] },
        ]}
      >
        <View style={styles.sidebarHeader}>
          <Text style={styles.sidebarTitle}>Conversations</Text>
          <TouchableOpacity onPress={() => setSidebarOpen(false)}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        
        <TouchableOpacity
          style={styles.newChatBtn}
          onPress={startNewChat}
          activeOpacity={0.7}
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.textPrimary} />
          <Text style={styles.newChatText}>New Chat</Text>
        </TouchableOpacity>

        {loadingSessions ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={colors.textPrimary} />
          </View>
        ) : (
          <FlatList
            data={sessions}
            keyExtractor={(s) => s.session_id}
            renderItem={renderSessionItem}
            contentContainerStyle={{ paddingBottom: 20 }}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No conversations yet. Start chatting with Jackie!</Text>
            }
          />
        )}
      </Animated.View>

      {/* Chat Area */}
      <KeyboardAvoidingView
        style={styles.chatArea}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        {atLimit && (
          <AcePlusBanner variant="urgent" used={used} limit={limit} testID="tutor-ace-banner" />
        )}

        {messages.length === 0 && !loading ? (
          <View style={styles.empty}>
            <View style={styles.emptyAvatarContainer}>
              <JackieBird size={80} />
            </View>
            <Text style={styles.emptyTitle}>Hi! I'm Jackie! 🐥</Text>
            <Text style={styles.emptySubtitle}>
              Your cute AI study buddy. Ask me anything about your studies — I'm here to help you learn and grow!
            </Text>
            <Text style={styles.emptyHint}>
              Let's spread our wings and learn together! ✨
            </Text>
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
          <View style={styles.typingContainer}>
            <View style={styles.typingAvatarContainer}>
              <JackieBird size={32} />
            </View>
            <View style={styles.typingBubble}>
              <ActivityIndicator size="small" color={colors.textPrimary} />
              <Text style={styles.typingText}>Jackie is thinking...</Text>
            </View>
          </View>
        )}

        {/* Input Bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder={atLimit ? "Upgrade to Kvant+ to continue" : "Ask Jackie anything..."}
            placeholderTextColor={colors.textSecondary}
            value={input}
            onChangeText={setInput}
            editable={!atLimit}
            multiline
            maxLength={2000}
            onSubmitEditing={send}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || loading || atLimit) && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!input.trim() || loading || atLimit}
            testID="tutor-send-btn"
          >
            <Ionicons
              name="send"
              size={20}
              color={!input.trim() || loading || atLimit ? colors.textSecondary : colors.textPrimary}
            />
          </TouchableOpacity>
        </View>

        {!isPro && !atLimit && (
          <Text style={styles.usageText}>
            {used}/{limit} messages today • Upgrade for unlimited
          </Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  
  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerBtn: {
    padding: 8,
  },
  headerCenter: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  headerAvatarContainer: {
    width: 32,
    height: 32,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.textPrimary,
  },
  
  // Sidebar
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    zIndex: 10,
  },
  sidebar: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    width: SIDEBAR_WIDTH,
    backgroundColor: colors.surface,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    zIndex: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
  },
  sidebarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  sidebarTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.textPrimary,
  },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    margin: 12,
    padding: 12,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  newChatText: {
    marginLeft: 8,
    fontWeight: "800",
    color: colors.textPrimary,
  },
  sessionItem: {
    marginHorizontal: 12,
    marginVertical: 4,
    padding: 12,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  sessionItemActive: {
    backgroundColor: colors.secondary,
  },
  sessionContent: {
    flex: 1,
  },
  sessionPreview: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  sessionMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  loadingContainer: {
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    padding: 20,
    color: colors.textSecondary,
    textAlign: "center",
  },
  
  // Chat Area
  chatArea: { flex: 1 },
  msgList: { padding: 16, paddingBottom: 8 },
  msgRow: {
    flexDirection: "row",
    marginBottom: 12,
    alignItems: "flex-start",
  },
  msgRowUser: {
    justifyContent: "flex-end",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  avatarContainer: {
    width: 36,
    height: 36,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  bubble: {
    maxWidth: "75%",
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  bubbleUser: {
    backgroundColor: colors.primary,
  },
  bubbleBot: {
    backgroundColor: colors.surface,
  },
  bubbleText: {
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  
  // Empty State
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyAvatarContainer: {
    marginBottom: 16,
  },
  emptyAvatar: {
    width: 100,
    height: 100,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: colors.textPrimary,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 12,
  },
  emptyHint: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: "700",
  },
  
  // Typing Indicator
  typingContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  typingAvatarContainer: {
    marginRight: 8,
  },
  typingAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  typingText: {
    marginLeft: 8,
    color: colors.textSecondary,
    fontSize: 13,
  },
  
  // Input Bar
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    borderTopWidth: 2,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    fontSize: 16,
    color: colors.textPrimary,
    marginRight: 10,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: colors.muted,
  },
  usageText: {
    textAlign: "center",
    color: colors.textSecondary,
    fontSize: 12,
    paddingBottom: 8,
  },
});

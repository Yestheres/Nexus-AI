import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@/components/Icon";
import { ChatComposer } from "@/components/ChatComposer";
import { ChatMessage } from "@/components/ChatMessage";
import { Welcome } from "@/components/Welcome";
import type { ConversationRecord, StoredMessage } from "@/storage/database";
import { createLocalId, deleteConversation, ExpoSqliteConnection, getMessages, listConversations } from "@/storage/database";
import { readApiKey, readModel } from "@/storage/secure-settings";
import { sendChatMessage } from "@/services/chat";
import { providers } from "@/providers";
import { colors } from "@/theme";

export default function ChatScreen() {
  const nativeDatabase = useSQLiteContext();
  const database = useMemo(() => new ExpoSqliteConnection(nativeDatabase), [nativeDatabase]);
  const router = useRouter();
  const listRef = useRef<FlatList<StoredMessage>>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("meta/llama-3.1-70b-instruct");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  const refreshHistory = useCallback(async () => {
    setConversations(await listConversations(database));
  }, [database]);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([readApiKey(), readModel()])
      .then(([key, configuredModel]) => {
        if (!active) return;
        setApiKey(key);
        setModel(configuredModel);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not read secure settings.");
      });
    return () => { active = false; };
  }, []));

  useEffect(() => {
    void refreshHistory().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "Could not load local conversations.");
    });
  }, [refreshHistory]);

  useEffect(() => {
    if (messages.length) listRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading]);

  useEffect(() => () => activeRequest.current?.abort(), []);

  const startNewChat = useCallback(() => {
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setHistoryOpen(false);
  }, []);

  async function openConversation(id: string): Promise<void> {
    try {
      setError("");
      setMessages(await getMessages(database, id));
      setActiveId(id);
      setHistoryOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this conversation.");
    }
  }

  function confirmDeleteConversation(conversation: ConversationRecord): void {
    Alert.alert(
      "Delete conversation?",
      "This permanently removes the conversation from this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteConversation(database, conversation.id).then(async () => {
              if (activeId === conversation.id) startNewChat();
              await refreshHistory();
            }).catch((cause: unknown) => {
              setError(cause instanceof Error ? cause.message : "Could not delete the conversation.");
            });
          },
        },
      ],
    );
  }

  async function sendMessage(text = draft): Promise<void> {
    const content = text.trim();
    if (!content || loading) return;
    if (!apiKey) {
      setError("Add your NVIDIA API key in Settings before starting a chat.");
      return;
    }

    const optimistic: StoredMessage = {
      id: createLocalId(),
      role: "user",
      content,
      createdAt: Date.now(),
    };
    setError("");
    setDraft("");
    setMessages((current) => [...current, optimistic]);
    setLoading(true);
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      const { conversationId, answer } = await sendChatMessage(
        database,
        providers.create("nvidia", { apiKey, model }),
        activeId,
        content,
        controller.signal,
      );
      setActiveId(conversationId);
      setMessages((current) => [
        ...current,
        { id: createLocalId(), role: "assistant", content: answer, createdAt: Date.now() },
      ]);
      await refreshHistory();
    } catch (cause) {
      setMessages((current) => current.filter((message) => message.id !== optimistic.id));
      setDraft(content);
      setError(controller.signal.aborted
        ? "Request cancelled. Your message is kept as a draft."
        : cause instanceof Error ? cause.message : "The request failed. Please try again.");
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      setLoading(false);
    }
  }

  function cancelRequest(): void {
    activeRequest.current?.abort();
  }

  const renderMessage = useCallback(({ item }: { item: StoredMessage }) => (
    <ChatMessage message={item} />
  ), []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.screen}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open conversation history"
              accessibilityState={{ disabled: loading }}
              disabled={loading}
              hitSlop={8}
              onPress={() => setHistoryOpen(true)}
              style={[styles.headerButton, loading && styles.disabledHeaderButton]}
            >
              <Ionicons name="menu-outline" size={23} color={colors.textSoft} />
            </Pressable>
            <View style={styles.brandGroup}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>N</Text></View>
              <View>
                <Text style={styles.brandText}>NEXUS <Text style={styles.brandAi}>AI</Text></Text>
                <Text style={styles.providerLabel}>NVIDIA NIM · {model}</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              accessibilityState={{ disabled: loading }}
              disabled={loading}
              hitSlop={8}
              onPress={() => router.push("/settings")}
              style={[styles.headerButton, loading && styles.disabledHeaderButton]}
            >
              <Ionicons name="options-outline" size={21} color={colors.textSoft} />
            </Pressable>
          </View>

          {messages.length === 0 ? (
            <Welcome configured={Boolean(apiKey)} onSettings={() => router.push("/settings")} onPrompt={(prompt) => void sendMessage(prompt)} />
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={renderMessage}
              style={styles.messageList}
              contentContainerStyle={styles.messageContent}
              keyboardShouldPersistTaps="handled"
              removeClippedSubviews
              initialNumToRender={12}
              maxToRenderPerBatch={8}
              windowSize={7}
              ListFooterComponent={loading ? <ThinkingIndicator /> : undefined}
            />
          )}

          <View style={styles.composerArea}>
            {error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            <ChatComposer
              value={draft}
              loading={loading}
              onChange={setDraft}
              onSubmit={() => void sendMessage()}
              onCancel={cancelRequest}
            />
            <Text style={styles.disclaimer}>NEXUS AI can make mistakes. Check important information.</Text>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setHistoryOpen(false)} />
          <View style={styles.historySheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetEyebrow}>ON THIS DEVICE</Text>
                <Text style={styles.sheetTitle}>Your conversations</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Start a new chat"
                onPress={startNewChat}
                style={styles.newChatButton}
              >
                <Ionicons name="add" size={18} color={colors.background} />
                <Text style={styles.newChatText}>New chat</Text>
              </Pressable>
            </View>
            {conversations.length === 0 ? (
              <View style={styles.emptyHistory}>
                <Ionicons name="chatbubbles-outline" size={24} color={colors.muted} />
                <Text style={styles.emptyHistoryText}>No conversations yet.</Text>
              </View>
            ) : (
              <FlatList
                data={conversations}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.historyList}
                renderItem={({ item }) => (
                  <View style={[styles.historyRow, activeId === item.id && styles.historyRowActive]}>
                    <Pressable
                      onPress={() => void openConversation(item.id)}
                      style={styles.historyItem}
                      accessibilityRole="button"
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.muted} />
                      <View style={styles.historyTextWrap}>
                        <Text numberOfLines={1} style={styles.historyTitle}>{item.title}</Text>
                        <Text style={styles.historyDate}>{formatDate(item.updatedAt)}</Text>
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${item.title}`}
                      hitSlop={8}
                      onPress={() => confirmDeleteConversation(item)}
                      style={styles.deleteButton}
                    >
                      <Ionicons name="trash-outline" size={17} color={colors.muted} />
                    </Pressable>
                  </View>
                )}
              />
            )}
            <View style={styles.localNotice}>
              <Ionicons name="lock-closed-outline" size={13} color={colors.accent} />
              <Text style={styles.localNoticeText}>Stored privately in local app storage</Text>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ThinkingIndicator() {
  return (
    <View style={styles.thinkingRow} accessibilityLabel="NEXUS AI is thinking">
      <View style={styles.assistantMark}><Ionicons name="sparkles" size={13} color={colors.accent} /></View>
      <Text style={styles.thinkingText}>NEXUS is thinking...</Text>
    </View>
  );
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const styles = {
  screen: { flex: 1, backgroundColor: colors.background } as const,
  header: {
    height: 62, paddingHorizontal: 15, flexDirection: "row" as const, alignItems: "center" as const,
    justifyContent: "space-between" as const, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerButton: {
    width: 42, height: 42, alignItems: "center" as const, justifyContent: "center" as const,
    borderRadius: 13, backgroundColor: colors.panel,
  },
  disabledHeaderButton: { opacity: 0.55 },
  brandGroup: { flex: 1, flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingLeft: 10 },
  brandMark: {
    width: 34, height: 34, alignItems: "center" as const, justifyContent: "center" as const,
    borderRadius: 11, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.accentDark,
  },
  brandMarkText: { color: colors.accent, fontSize: 17, fontWeight: "800" as const },
  brandText: { color: colors.text, fontSize: 13, fontWeight: "800" as const, letterSpacing: 1.1 },
  brandAi: { color: "#b3c2a5", fontWeight: "500" as const },
  providerLabel: { maxWidth: 205, marginTop: 2, color: colors.muted, fontSize: 9 },
  messageList: { flex: 1 },
  messageContent: { flexGrow: 1, paddingHorizontal: 17, paddingTop: 22, paddingBottom: 16 },
  composerArea: { paddingHorizontal: 13, paddingTop: 7, paddingBottom: 6 },
  disclaimer: { marginTop: 7, color: colors.subtle, fontSize: 9, textAlign: "center" as const },
  errorBanner: {
    flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 8, marginBottom: 8,
    padding: 10, borderRadius: 9, borderWidth: 1, borderColor: "#64413b", backgroundColor: colors.dangerBackground,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 11, lineHeight: 16 },
  thinkingRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 9, paddingVertical: 10 },
  assistantMark: { width: 28, height: 28, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 10, backgroundColor: colors.accentDark },
  thinkingText: { color: colors.muted, fontSize: 12 },
  modalRoot: { flex: 1, justifyContent: "flex-end" as const, backgroundColor: "#00000066" },
  modalBackdrop: { ...({ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const) },
  historySheet: {
    maxHeight: "82%" as const, minHeight: 290, paddingTop: 10, paddingHorizontal: 17, paddingBottom: 18,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.panel,
  },
  sheetHandle: { width: 38, height: 4, alignSelf: "center" as const, marginBottom: 18, borderRadius: 4, backgroundColor: "#454b42" },
  sheetHeader: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, marginBottom: 14 },
  sheetEyebrow: { color: colors.muted, fontSize: 9, letterSpacing: 1.2 },
  sheetTitle: { marginTop: 4, color: colors.text, fontSize: 18, fontWeight: "700" as const },
  newChatButton: { height: 37, flexDirection: "row" as const, alignItems: "center" as const, gap: 4, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.accent },
  newChatText: { color: "#20271c", fontSize: 11, fontWeight: "700" as const },
  historyList: { paddingBottom: 10 },
  historyRow: { minHeight: 58, flexDirection: "row" as const, alignItems: "center" as const, paddingHorizontal: 6, borderRadius: 10 },
  historyRowActive: { backgroundColor: colors.panelRaised },
  historyItem: { flex: 1, minHeight: 52, flexDirection: "row" as const, alignItems: "center" as const, gap: 11 },
  historyTextWrap: { flex: 1, gap: 4 },
  historyTitle: { color: colors.textSoft, fontSize: 12 },
  historyDate: { color: colors.subtle, fontSize: 10 },
  deleteButton: { width: 40, height: 42, alignItems: "center" as const, justifyContent: "center" as const },
  emptyHistory: { flex: 1, minHeight: 140, alignItems: "center" as const, justifyContent: "center" as const, gap: 8 },
  emptyHistoryText: { color: colors.muted, fontSize: 12 },
  localNotice: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  localNoticeText: { color: colors.muted, fontSize: 10 },
};

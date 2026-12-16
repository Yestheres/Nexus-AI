import { useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "./Icon";
import type { StoredMessage } from "@/storage/database";
import { colors } from "@/theme";
import { MarkdownMessage } from "./MarkdownMessage";

export function ChatMessage({ message }: { message: StoredMessage }) {
  const isAssistant = message.role === "assistant";
  const [copied, setCopied] = useState(false);

  async function copyResponse(): Promise<void> {
    try {
      await Clipboard.setStringAsync(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      Alert.alert("Could not copy", "Clipboard access is unavailable.");
    }
  }

  async function openLink(url: string): Promise<void> {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return;
      await Linking.openURL(parsed.href);
    } catch {
      Alert.alert("Could not open link", "Check the link and try again.");
    }
  }

  return (
    <View style={[styles.row, !isAssistant && styles.userRow]}>
      {isAssistant ? (
        <View style={styles.assistantIcon}>
          <Ionicons name="sparkles" size={14} color={colors.accent} />
        </View>
      ) : null}
      <View style={[styles.content, !isAssistant && styles.userContent]}>
        <View style={styles.messageHeader}>
          <Text style={[styles.author, !isAssistant && styles.userAuthor]}>{isAssistant ? "NEXUS" : "YOU"}</Text>
          {isAssistant ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copied ? "Response copied" : "Copy response"}
              onPress={() => void copyResponse()}
              hitSlop={8}
              style={styles.copyButton}
            >
              <Ionicons name={copied ? "checkmark" : "copy-outline"} size={14} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {isAssistant ? (
          <MarkdownMessage content={message.content} onOpenLink={(url) => void openLink(url)} />
        ) : (
          <Text selectable style={styles.userText}>{message.content}</Text>
        )}
      </View>
    </View>
  );
}

const styles = {
  row: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 10, marginBottom: 24 },
  userRow: { justifyContent: "flex-end" as const },
  assistantIcon: {
    width: 29, height: 29, alignItems: "center" as const, justifyContent: "center" as const,
    marginTop: 1, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10, backgroundColor: colors.accentDark,
  },
  content: { flex: 1, minWidth: 0 },
  userContent: {
    flex: 0, maxWidth: "88%" as const, paddingHorizontal: 13, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.border, borderRadius: 15, borderTopRightRadius: 5, backgroundColor: colors.userBubble,
  },
  messageHeader: { minHeight: 22, flexDirection: "row" as const, alignItems: "flex-start" as const, justifyContent: "space-between" as const },
  author: { color: "#d1e4be", fontSize: 10, fontWeight: "800" as const, letterSpacing: 1 },
  userAuthor: { color: colors.muted, textAlign: "right" as const },
  copyButton: { width: 28, height: 25, alignItems: "center" as const, justifyContent: "center" as const, marginTop: -5, marginRight: -4 },
  userText: { color: colors.text, fontSize: 14, lineHeight: 21 },
};

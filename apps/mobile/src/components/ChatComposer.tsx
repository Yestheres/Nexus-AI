import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Ionicons } from "./Icon";
import { colors } from "@/theme";

interface ChatComposerProps {
  value: string;
  loading: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export function ChatComposer({ value, loading, onChange, onSubmit }: ChatComposerProps) {
  const [inputHeight, setInputHeight] = useState(24);
  const canSend = value.trim().length > 0 && !loading;

  return (
    <View style={styles.container}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Message NEXUS AI..."
        placeholderTextColor={colors.muted}
        multiline
        maxLength={20_000}
        blurOnSubmit={false}
        returnKeyType="default"
        onContentSizeChange={(event) => {
          setInputHeight(Math.min(120, Math.max(24, event.nativeEvent.contentSize.height)));
        }}
        style={[styles.input, { height: inputHeight }]}
        accessibilityLabel="Message NEXUS AI"
        editable={!loading}
      />
      <View style={styles.toolbar}>
        <View style={styles.modePill}>
          <Ionicons name="sparkles-outline" size={13} color={colors.accent} />
          <View style={styles.modeDivider} />
          <View style={styles.modeDot} />
          <View style={styles.modeDot} />
          <View style={[styles.modeDot, styles.modeDotMuted]} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={loading ? "Waiting for NEXUS AI" : "Send message"}
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={onSubmit}
          hitSlop={5}
          style={({ pressed }) => [
            styles.sendButton,
            canSend && styles.sendReady,
            pressed && canSend && styles.sendPressed,
          ]}
        >
          {loading
            ? <Ionicons name="ellipsis-horizontal" size={19} color={colors.muted} />
            : <Ionicons name="arrow-up" size={20} color={canSend ? "#20271c" : colors.muted} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = {
  container: {
    paddingHorizontal: 13, paddingTop: 11, paddingBottom: 8, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: 16, backgroundColor: colors.panel,
  },
  input: {
    width: "100%", padding: 0, color: colors.text, fontSize: 14, lineHeight: 21,
    textAlignVertical: "top" as const,
  },
  toolbar: { height: 36, flexDirection: "row" as const, alignItems: "flex-end" as const, justifyContent: "space-between" as const, marginTop: 6 },
  modePill: {
    height: 27, flexDirection: "row" as const, alignItems: "center" as const, gap: 6,
    paddingHorizontal: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 8,
  },
  modeDivider: { width: 1, height: 12, marginHorizontal: 2, backgroundColor: colors.border },
  modeDot: { width: 4, height: 4, borderRadius: 3, backgroundColor: colors.accent },
  modeDotMuted: { backgroundColor: colors.subtle },
  sendButton: {
    width: 36, height: 36, alignItems: "center" as const, justifyContent: "center" as const,
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.panelRaised,
  },
  sendReady: { borderColor: colors.accent, backgroundColor: colors.accent },
  sendPressed: { transform: [{ scale: 0.94 }] },
};

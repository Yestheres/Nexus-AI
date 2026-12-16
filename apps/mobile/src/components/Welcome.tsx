import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "./Icon";
import { colors } from "@/theme";

const prompts = [
  { icon: "calendar-outline" as const, title: "Plan something", body: "Help me plan a focused, productive week." },
  { icon: "create-outline" as const, title: "Write with me", body: "Help me shape an idea into a clear introduction." },
  { icon: "bulb-outline" as const, title: "Explain a concept", body: "Explain how language models work, simply." },
];

interface WelcomeProps {
  configured: boolean;
  onSettings: () => void;
  onPrompt: (prompt: string) => void;
}

export function Welcome({ configured, onSettings, onPrompt }: WelcomeProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      bounces={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.heroMark}>
        <Ionicons name="sparkles" size={22} color={colors.accent} />
      </View>
      <Text style={styles.eyebrow}>YOUR PRIVATE AI WORKSPACE</Text>
      <Text style={styles.heading}>What can I help{"\n"}<Text style={styles.headingSoft}>you think through?</Text></Text>
      <Text style={styles.subtitle}>Start with a question, a task, or a half-formed idea. We’ll find the next step together.</Text>

      {!configured ? (
        <Pressable
          accessibilityRole="button"
          onPress={onSettings}
          style={({ pressed }) => [styles.setupCard, pressed && styles.cardPressed]}
        >
          <View style={styles.setupIcon}><Ionicons name="key-outline" size={17} color={colors.accent} /></View>
          <View style={styles.setupCopy}>
            <Text style={styles.setupTitle}>Connect NVIDIA NIM</Text>
            <Text style={styles.setupBody}>Add an API key in settings to start chatting.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.muted} />
        </Pressable>
      ) : null}

      <View style={styles.promptList}>
        {prompts.map((prompt) => (
          <Pressable
            key={prompt.title}
            accessibilityRole="button"
            accessibilityLabel={`${prompt.title}: ${prompt.body}`}
            onPress={() => onPrompt(prompt.body)}
            style={({ pressed }) => [styles.promptCard, pressed && styles.cardPressed]}
          >
            <View style={styles.promptIcon}><Ionicons name={prompt.icon} size={17} color={colors.accent} /></View>
            <View style={styles.promptCopy}>
              <Text style={styles.promptTitle}>{prompt.title}</Text>
              <Text style={styles.promptBody}>{prompt.body}</Text>
            </View>
            <Ionicons name="arrow-forward" size={15} color={colors.subtle} />
          </Pressable>
        ))}
      </View>
      <View style={styles.localHint}>
        <Ionicons name="lock-closed-outline" size={13} color={colors.accent} />
        <Text style={styles.localHintText}>Your chats are stored on this device</Text>
      </View>
    </ScrollView>
  );
}

const styles = {
  scroll: { flex: 1 } as const,
  content: { flexGrow: 1, justifyContent: "center" as const, paddingHorizontal: 20, paddingTop: 27, paddingBottom: 18 },
  heroMark: {
    width: 52, height: 52, alignItems: "center" as const, justifyContent: "center" as const,
    alignSelf: "center" as const, marginBottom: 19, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: 17, backgroundColor: colors.accentDark,
  },
  eyebrow: { color: "#91a17e", fontSize: 9, letterSpacing: 1.5, textAlign: "center" as const },
  heading: { marginTop: 13, color: colors.text, fontSize: 31, fontWeight: "600" as const, letterSpacing: -1.1, lineHeight: 38, textAlign: "center" as const },
  headingSoft: { color: "#a9b19f", fontWeight: "500" as const },
  subtitle: { maxWidth: 325, alignSelf: "center" as const, marginTop: 11, color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: "center" as const },
  setupCard: {
    minHeight: 65, flexDirection: "row" as const, alignItems: "center" as const, gap: 11,
    marginTop: 23, paddingHorizontal: 12, borderWidth: 1, borderColor: "#46533b", borderRadius: 13, backgroundColor: "#1d2419",
  },
  setupIcon: { width: 34, height: 34, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 11, backgroundColor: colors.accentDark },
  setupCopy: { flex: 1, gap: 3 },
  setupTitle: { color: "#e1e9d8", fontSize: 11, fontWeight: "700" as const },
  setupBody: { color: "#9ca794", fontSize: 9 },
  promptList: { gap: 8, marginTop: 25 },
  promptCard: {
    minHeight: 69, flexDirection: "row" as const, alignItems: "center" as const, gap: 11,
    paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: colors.panel,
  },
  cardPressed: { backgroundColor: colors.panelHover, transform: [{ scale: 0.99 }] },
  promptIcon: { width: 34, height: 34, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 11, backgroundColor: colors.accentDark },
  promptCopy: { flex: 1, gap: 4 },
  promptTitle: { color: colors.textSoft, fontSize: 11, fontWeight: "700" as const },
  promptBody: { color: colors.muted, fontSize: 10 },
  localHint: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, marginTop: 21 },
  localHintText: { color: colors.muted, fontSize: 9 },
};

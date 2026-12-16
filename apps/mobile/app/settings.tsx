import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@/components/Icon";
import { colors } from "@/theme";
import {
  DEFAULT_MODEL,
  readApiKey,
  readModel,
  saveApiKey,
  saveModel,
} from "@/storage/secure-settings";

export default function SettingsScreen() {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [keySaved, setKeySaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([readApiKey(), readModel()])
      .then(([storedKey, storedModel]) => {
        setKey(storedKey);
        setKeySaved(Boolean(storedKey));
        setModel(storedModel);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Could not read secure settings.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function save(): Promise<void> {
    if (key.trim().length < 8) {
      setError("Enter a valid NVIDIA API key.");
      return;
    }
    if (!model.trim()) {
      setError("Enter the NVIDIA model identifier.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await saveApiKey(key);
      await saveModel(model);
      setKeySaved(true);
      Alert.alert("Settings saved", "Your NVIDIA API key is stored securely on this device.");
      router.back();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your settings.");
    } finally {
      setSaving(false);
    }
  }

  async function clearKey(): Promise<void> {
    try {
      await saveApiKey("");
      setKey("");
      setKeySaved(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the API key.");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <Stack.Screen options={{ presentation: "modal" }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <View style={styles.headerTitle}>
            <Text style={styles.eyebrow}>NEXUS AI</Text>
            <Text style={styles.title}>Settings</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close settings"
            hitSlop={8}
            onPress={() => router.back()}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={21} color={colors.textSoft} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loading}><ActivityIndicator color={colors.accent} /></View>
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.providerCard}>
              <View style={styles.providerIcon}><Text style={styles.providerIconText}>N</Text></View>
              <View style={styles.providerCopy}>
                <Text style={styles.providerName}>NVIDIA NIM</Text>
                <Text style={styles.providerDescription}>OpenAI-compatible inference API</Text>
              </View>
              <View style={styles.providerState}>
                <View style={[styles.stateDot, !keySaved && styles.stateDotOff]} />
                <Text style={styles.stateText}>{keySaved ? "Connected" : "Setup"}</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>API KEY</Text>
              <Text style={styles.label}>NVIDIA API key</Text>
              <TextInput
                value={key}
                onChangeText={(value) => {
                  setKey(value);
                  setKeySaved(false);
                  setError("");
                }}
                placeholder={keySaved ? "Key stored securely on this device" : "nvapi-..."}
                placeholderTextColor={colors.subtle}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                textContentType="password"
                autoComplete="off"
                style={styles.input}
                accessibilityLabel="NVIDIA API key"
              />
              <Text style={styles.helper}>
                Saved in Android encrypted storage. The key is sent only to NVIDIA NIM and is never written to chat history.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>MODEL</Text>
              <Text style={styles.label}>NVIDIA model ID</Text>
              <TextInput
                value={model}
                onChangeText={setModel}
                placeholder="meta/llama-3.1-70b-instruct"
                placeholderTextColor={colors.subtle}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                accessibilityLabel="NVIDIA model ID"
              />
              <Text style={styles.helper}>Use the model identifier shown in your NVIDIA NIM account.</Text>
            </View>

            {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void save()}
              style={({ pressed }) => [styles.saveButton, pressed && styles.savePressed, saving && styles.disabled]}
            >
              {saving
                ? <ActivityIndicator size="small" color="#20271c" />
                : <Text style={styles.saveText}>Save settings</Text>}
            </Pressable>
            {keySaved ? (
              <Pressable accessibilityRole="button" onPress={() => void clearKey()} style={styles.clearButton}>
                <Text style={styles.clearText}>Remove API key</Text>
              </Pressable>
            ) : null}

            <View style={styles.privacyCard}>
              <Ionicons name="phone-portrait-outline" size={17} color={colors.accent} />
              <View style={styles.privacyCopy}>
                <Text style={styles.privacyTitle}>Private by design</Text>
                <Text style={styles.privacyText}>Chats live in the app's local SQLite database. Your API key uses Android's encrypted secure storage.</Text>
              </View>
            </View>

            <Text style={styles.disclaimer}>NEXUS AI does not run in the background. Requests may pause if Android suspends the app.</Text>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = {
  safeArea: { flex: 1, backgroundColor: colors.background } as const,
  flex: { flex: 1 } as const,
  header: {
    height: 68, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const,
    paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerTitle: { gap: 4 },
  eyebrow: { color: colors.muted, fontSize: 9, letterSpacing: 1.3 },
  title: { color: colors.text, fontSize: 19, fontWeight: "700" as const },
  closeButton: { width: 40, height: 40, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 12, backgroundColor: colors.panel },
  content: { padding: 19, paddingBottom: 38 },
  loading: { flex: 1, alignItems: "center" as const, justifyContent: "center" as const },
  providerCard: {
    flexDirection: "row" as const, alignItems: "center" as const, gap: 12, padding: 14,
    borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.panel,
  },
  providerIcon: { width: 40, height: 40, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 12, backgroundColor: colors.accentDark },
  providerIconText: { color: colors.accent, fontSize: 18, fontWeight: "800" as const },
  providerCopy: { flex: 1, gap: 4 },
  providerName: { color: colors.text, fontSize: 13, fontWeight: "700" as const },
  providerDescription: { color: colors.muted, fontSize: 10 },
  providerState: { flexDirection: "row" as const, alignItems: "center" as const, gap: 5 },
  stateDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  stateDotOff: { backgroundColor: "#8e927f" },
  stateText: { color: colors.muted, fontSize: 9 },
  section: { marginTop: 27 },
  sectionHeading: { marginBottom: 12, color: colors.muted, fontSize: 9, letterSpacing: 1.2 },
  label: { marginBottom: 8, color: colors.textSoft, fontSize: 11, fontWeight: "600" as const },
  input: {
    minHeight: 48, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.border, borderRadius: 10,
    backgroundColor: colors.panel, color: colors.text, fontSize: 12,
  },
  helper: { marginTop: 8, color: colors.muted, fontSize: 10, lineHeight: 15 },
  error: { marginTop: 17, color: colors.danger, fontSize: 11, lineHeight: 16 },
  saveButton: {
    minHeight: 48, alignItems: "center" as const, justifyContent: "center" as const, marginTop: 22,
    borderRadius: 11, backgroundColor: colors.accent,
  },
  savePressed: { opacity: 0.84 },
  disabled: { opacity: 0.65 },
  saveText: { color: "#20271c", fontSize: 12, fontWeight: "700" as const },
  clearButton: { alignSelf: "center" as const, padding: 12 },
  clearText: { color: colors.danger, fontSize: 11 },
  privacyCard: {
    flexDirection: "row" as const, gap: 10, marginTop: 27, padding: 13,
    borderWidth: 1, borderColor: "#34402d", borderRadius: 11, backgroundColor: "#1c2419",
  },
  privacyCopy: { flex: 1, gap: 5 },
  privacyTitle: { color: "#d3e2c6", fontSize: 11, fontWeight: "700" as const },
  privacyText: { color: "#9da895", fontSize: 10, lineHeight: 15 },
  disclaimer: { marginTop: 19, color: colors.subtle, fontSize: 10, lineHeight: 15, textAlign: "center" as const },
};

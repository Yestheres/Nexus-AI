import * as SecureStore from "expo-secure-store";

const API_KEY = "nexus.nvidia.api-key";
const MODEL = "nexus.nvidia.model";
export const DEFAULT_MODEL = "meta/llama-3.1-70b-instruct";

export async function readApiKey(): Promise<string> {
  return (await SecureStore.getItemAsync(API_KEY)) ?? "";
}

export async function saveApiKey(value: string): Promise<void> {
  const key = value.trim();
  if (!key) {
    await SecureStore.deleteItemAsync(API_KEY);
    return;
  }
  await SecureStore.setItemAsync(API_KEY, key, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function readModel(): Promise<string> {
  return (await SecureStore.getItemAsync(MODEL)) || DEFAULT_MODEL;
}

export async function saveModel(value: string): Promise<void> {
  const model = value.trim();
  if (!model) throw new Error("Model name cannot be empty.");
  await SecureStore.setItemAsync(MODEL, model, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

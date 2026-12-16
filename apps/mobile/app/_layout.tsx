import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ExpoSqliteConnection, initializeDatabase } from "@/storage/database";
import { colors } from "@/theme";

async function initializeExpoDatabase(database: import("expo-sqlite").SQLiteDatabase): Promise<void> {
  await initializeDatabase(new ExpoSqliteConnection(database));
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="nexus.sqlite" onInit={initializeExpoDatabase}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: "fade",
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="settings" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        </Stack>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

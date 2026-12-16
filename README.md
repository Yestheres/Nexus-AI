# NEXUS AI

NEXUS AI is an Android-first AI chat application built with React Native and Expo. The first release connects to NVIDIA NIM, keeps conversations in an on-device SQLite database, and stores the API key with Android secure storage.

## Architecture

```text
Android app (Expo / React Native)
├── Expo Router screens and touch-first chat UI
├── Provider registry
│   └── NVIDIA NIM adapter (OpenAI-compatible Chat Completions)
├── Tool registry (foreground, on-device execution)
│   ├── Safe arithmetic calculator
│   └── Current date/time
├── SQLite (conversation and message history)
└── SecureStore (NVIDIA API key and selected model)

packages/core
└── Shared provider, message, and tool contracts
```

Provider adapters and tools are registered as separate modules. Adding another provider means implementing `AIProvider` and registering its factory. New tools must declare their input schema and run locally; tools that access private device data or make external changes must add explicit user consent and Android runtime permissions before registration.

## Requirements

- Node.js 22.13 or newer (Node 26 is supported).
- npm 10 or newer.
- Android Studio and an Android SDK for building/running on an emulator or device.
- An NVIDIA NIM API key and access to a model that supports tool calling.

This checkout environment has Node and npm, but no Android SDK or emulator. JavaScript bundling and TypeScript tests can run here; a native APK build and on-device interaction must be verified on a machine with Android tooling.

## Run on Android

```sh
npm install
npm run start
```

Press `a` in the Expo terminal to launch an attached Android emulator, or connect a device with USB debugging enabled. To generate the native Android project and run it directly:

```sh
npm run android
```

Open **Settings** in the app, enter the NVIDIA API key, and save. The default model is `meta/llama-3.1-70b-instruct`; use the model ID enabled for your NVIDIA account if it differs.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

`npm run build` exports the Android JavaScript bundle. It does not create an APK; an Android SDK is needed for `npm run android` or a production EAS build.

## Android and privacy boundaries

- Chat history is stored in the app's local SQLite database. Android cloud/device backup is disabled in the app configuration.
- The NVIDIA key is stored using Expo SecureStore, backed by Android encrypted storage. The app sends it only to `integrate.api.nvidia.com`.
- Network requests and tool execution happen while the app is in the foreground. Android may pause or terminate background work; NEXUS AI does not use a background service.
- The current tool set is deliberately limited to local arithmetic and the current UTC time. There is no filesystem, microphone, contacts, location, or arbitrary shell access.
- The NVIDIA API key is not a backend secret: a rooted device or compromised app process can still expose credentials in use. Use a scoped key and revoke it if the device is lost.
- AI output is not streamed in this first version. The UI shows an in-progress state until the provider returns a complete response.

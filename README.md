# NEXUS AI

NEXUS AI is an Android-first AI chat app built with React Native and Expo. It connects directly to NVIDIA NIM, stores conversations in on-device SQLite, and stores the API key with Android secure storage.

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

Provider adapters and tools are registered as separate modules. A provider implements `AIProvider` and is added to the provider registry. A tool declares its input schema and local executor; tools that access private device data or make external changes must add user consent and Android runtime permissions.

## Build an installable APK with EAS

Requirements: Node.js 22.13+, npm 10+, an Expo account, and an NVIDIA NIM API key. EAS builds remotely; Android Studio, Android SDK, and ADB are not required on the machine that queues the build.

```sh
npm install
cd apps/mobile
npx --yes eas-cli@latest login
npx --yes eas-cli@latest init
cd ../..
npm run build:apk
```

`eas init` links the app to an Expo project and adds its public project ID to the app configuration. The `preview` profile in `apps/mobile/eas.json` requests an internally distributable APK. EAS prints a build page URL when the job is queued. After it completes, open that page and download the APK (or scan its install QR code) on the Android device. The `production` profile creates an Android App Bundle instead.

On the phone, allow installation from the browser or file manager that downloaded the APK, then open the downloaded file to install it. This repository does not yet contain a generated APK; this checkout has no Expo login/token, so no EAS build has been started or represented as complete.

For local development with an installed Android SDK and a connected device/emulator:

```sh
npm run start
npm run android
```

## Configure NVIDIA and test Tool Calling

Open **Settings** in the installed app, enter the NVIDIA API key, and save. The key stays in Android encrypted storage and is sent only in the authorization header to NVIDIA NIM. Do not paste the key into chat. The default model is `meta/llama-3.1-70b-instruct`; choose a model enabled for your NVIDIA account that supports function/tool calling.

With the device online, test these prompts separately:

1. `Use the calculator tool to compute 137 * 29, then explain the result.`
2. `Use the current date/time tool and tell me the current UTC time.`
3. `Calculate 3 * 7 and report the current UTC time using the available tools.`

The app sends tool schemas with `tool_choice: "auto"`, executes returned tool calls locally, sends their results back as `role: "tool"` messages, and requests a final answer. These prompts are a manual verification checklist, not evidence that a live NVIDIA call has already succeeded. A live test requires an API key and an installed app.

While a request is running, the composer shows a stop button. Tapping it aborts the HTTP request; the draft is restored and no incomplete exchange is saved. Temporary NVIDIA HTTP errors (429, 502, 503, and 504) are retried up to twice with backoff; the retries remain cancellable. The provider receives at most the 40 most recent stored messages, starting at a user turn. Network failures, final HTTP errors, empty provider responses, and the 90-second timeout are shown as errors rather than generated fallback answers. If a local tool throws, the model receives a generic failure result without the exception details.

## Development checks

```sh
npm test
npm run typecheck
npm run build
```

`npm run build` exports the Android JavaScript bundle locally. `npm run build:apk` queues the native Android build on EAS and requires an authenticated Expo account plus the project link created by `eas init`.

## Android and privacy boundaries

- Chat history is stored in the app's local SQLite database. Android cloud/device backup is disabled.
- The NVIDIA key is stored using Expo SecureStore, backed by Android encrypted storage. The app sends it only to `integrate.api.nvidia.com`.
- Network requests and tools run while the app is foregrounded. Android may pause or terminate background work; NEXUS AI does not use a background service.
- The current tool set is deliberately limited to local arithmetic and current UTC time. There is no filesystem, microphone, contacts, location, or arbitrary shell access.
- A rooted device or compromised app process can still expose a key in use. Use a scoped key and revoke it if the device is lost.
- AI output is not streamed in this version. The UI shows an in-progress state until the provider returns a complete response.

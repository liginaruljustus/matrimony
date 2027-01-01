# Lura Matrimony – phone app

Expo (React Native) app. It uses the website's APIs, and its option lists and form rules come straight from `../lib`.

- Screens: `src/app` · shared pieces: `src/components`, `src/lib`
- All text: `src/lib/strings.ts` (add Tamil here)
- Server address: `.env.development` (local test server) and `.env.production` (live site)

Try it:

1. In the main folder: `npm run dev:test` (test site and test database, never live members)
2. In this folder: `npm install` once, then `npm run android` with the emulator open

On a real phone, set `EXPO_PUBLIC_API_URL` as explained in `.env.development`.
`npm run typecheck` checks the code.

If Expo Go opens the app but says "Can't reach Lura" on Android 17 or newer, allow Expo Go's local network permission (Settings > Apps > Expo Go > Permissions). Only local testing needs it.

If `adb` hangs, another program is using its port 5037: set `ANDROID_ADB_SERVER_PORT=5038` before starting both the emulator and the app.

## Phone alerts

The server sends an alert for every new notification (`../lib/push.ts`). The app receives them only in a real build, not in Expo Go, and only after this one-time setup:

1. `npx eas-cli init` adds the Expo project ID to `app.json`. The app asks for permission once that is there.
2. Create a Firebase project for `com.lura.matrimony` and add its FCM V1 key with `npx eas-cli credentials` (Android).

`npm run dev:test` never sends real alerts.

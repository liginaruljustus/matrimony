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

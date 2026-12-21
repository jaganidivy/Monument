# Monument

Android-only Indian luxury real-estate mobile app built with Expo, React Native, TypeScript, and Supabase (free plan).

For product scope, architecture rules, and agent workflow, see [`docs/project.md`](docs/project.md), [`docs/architecture.md`](docs/architecture.md), and [`AGENTS.md`](AGENTS.md).

## Pinned Stack (T0.1)

| Package | Version |
|---|---|
| `expo` | `58.1.4` |
| `react-native` | `0.88.2` |
| `react` | `19.3.0` |
| `expo-router` | `58.1.1` |
| `expo-sqlite` | `58.0.19` |
| `expo-status-bar` | `58.0.6` |
| `expo-constants` | `58.0.16` |
| `expo-linking` | `58.0.17` |
| `react-native-safe-area-context` | `5.11.1` |
| `react-native-screens` | `4.31.0` |
| `@tanstack/react-query` | `5.108.9` |
| `@supabase/supabase-js` | `2.120.1` |
| `typescript` | `6.0.3` |
| `eslint` | `9.39.5` |
| `eslint-config-expo` | `58.0.4` |

`package.json` includes `"overrides": { "react-dom": "19.3.0" }` so transitive `react-dom` dependencies match Expo SDK 58's `react@19.3.0`.

## Configuration Notes

- **Android package ID:** `in.monument.app` in `app.json` is a placeholder until final hand-over configuration.
- **Theme default:** `userInterfaceStyle` is set to `"automatic"` (OS light/dark system theme). Material You dynamic color is not enabled.
- **Session storage:** `expo-sqlite` localStorage shim is selected for Supabase Auth sessions (ADR-023) to stay Expo Go compatible during Phases 1 and 2.
- **Environment variables:** Copy `.env.example` to `.env` when wiring Supabase (T0.3). Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` belong in the app. Never put secret or service-role keys, SMTP passwords, DB passwords, or keystores in `.env` or the repo.

## Verified Commands

Install dependencies (use `npx expo install` for Expo-managed packages):

```powershell
npx expo install --check
```

Run Expo compatibility checks:

```powershell
npx expo-doctor
```

Typecheck (TypeScript strict mode):

```powershell
npx tsc --noEmit
```

Lint (ESLint 9 flat config with Monument layer-boundary rules):

```powershell
npx eslint .
```

`npm run lint` executes `eslint .`. Note: `npx expo lint` targets only `src/` and `app/`, so it returns exit code 2 until `src/` contains source files (it also writes telemetry unless `EXPO_NO_TELEMETRY=1` is set).

## Layer Boundaries Enforced by ESLint

`eslint.config.js` enforces the following rules from `docs/architecture.md` §7 and §11:

- Only `src/data/**` may import `@supabase/supabase-js` (Invariant I3).
- `src/shared/**` must not import from `src/features/**` or `src/data/**` (leaf rule).
- `app/**` must not import from `src/data/**` directly (thin routes rule).
- `src/features/<A>/**` must not import from `src/features/<B>/**` (no cross-feature imports; move shared code to `src/shared/`).

## Running in Expo Go (Phases 1–2)

Start scripts are configured in `package.json` (`npm start` runs `expo start`; `npm run android` runs `expo start --android`). Runtime launch on an Android emulator or device has not been run yet in T0.1.

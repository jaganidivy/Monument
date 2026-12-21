# AGENTS.md: Monument

Monument, an Indian luxury real-estate mobile app (Expo + React Native, Android only, Supabase free plan). One builder, a few weeks, zero budget. Read this file first. Open the files below only when the task needs them.

## Where things live

| Need | File |
|---|---|
| Scope, roles, phases, product decisions | `docs/project.md` |
| Constraints (§2), RLS access table (§8), invariants (§11), decision log (§16) | `docs/architecture.md` |
| Product truth, brand voice, anti-references, dual-theme rules | `PRODUCT.md` |
| Design tokens (light + dark palettes, type scale, radii, motion) | `docs/screens/Design System.md` |
| Stitch screen map (36 `code.html` exports across 4 batches → routes) | `docs/screens/INDEX.md` |
| Setup, run, test, build commands | `README.md` (pending scaffold; record only verified commands) |

For any missing skill below, state that it is missing and follow the plain rule in this file.

## First-run setup

First-run setup: done (2026-12-21)

## Non-negotiables

Full list in `architecture.md` §2 and §11. These break the project if violated:

1. **Zero spend.** Nothing paid, no card, no billing account. If a service asks for one, stop and ask.
2. **No secrets in the app or repo.** Only the Supabase URL and publishable key ship in the app. Never the secret/service-role key, SMTP password, DB password or keystore.
3. **Only `src/data/` imports the Supabase client.** Screens never call Supabase.
4. **RLS on every table, in the migration that creates it.** Schema changes only through `supabase/migrations/`. Never edit the schema in the dashboard.
5. **Business rules live in the database** (RLS, constraints, SQL functions). The app mirrors them for UX only.
6. **Phases 1 and 2 must run in Expo Go.** No native-code dependency before Phase 3. Use `npx expo install` for Expo packages.
7. **Open means ask.** If a task touches anything not marked Decided in `project.md` or `architecture.md`, ask the owner with a short multiple-choice questionnaire before building. Do not assume.
8. **No payment code, no real user data.** Wallet is simulated credits in an append-only ledger.

Before adding a rule here, ask: could a type, lint rule, DB constraint or test enforce it instead? Prefer making the mistake impossible over writing a reminder.

## How to work

One vertical slice at a time (migration + RLS + data function + screen), not one layer at a time. Follow the phases in `project.md`; do not start Phase N+1 until Phase N's demo path works from a clean database.

1. **Orient.** Read the relevant doc sections. Once code exists and a task spans modules, query Graphify before grepping.
2. **Align.** Ask before building on unclear scope or any `Open` item. Restate acceptance criteria in 2–3 lines.
3. **Test first** where the table below applies, then write the smallest change that passes.
4. **Build** with the matching skill. For any screen, read its `docs/screens/batch-*/<folder>/code.html` and `docs/screens/Design System.md` first. Port layout, hierarchy, copy, and tokens to React Native components using semantic `light`/`dark` theme tokens (defaulting to the OS system theme; never embed HTML or hardcode hex colors in screens).
5. **Prove it.** Collect runtime evidence: emulator run (Maestro section below), SQL tests, and Supabase Security/Performance Advisors for DB changes. A passing build alone is insufficient; stop once evidence passes.
6. **Clean up** after it works: `deslop-ui` (UI), `deslop-writing` (copy, docs).
7. **Close the milestone** with `caveman-review`, then update docs if a boundary, invariant, or decision changed.

Ask before irreversible actions or leaving the sandbox (dropping data, rewriting history, pushing, touching owner accounts).

## Skills: when to use which

| When | Skill |
|---|---|
| Domain and data code: formatting (lakh/crore, sq ft), listing-quality score, valuation maths | TDD: write the failing test first |
| RLS, billing, verification rules | Write the failing SQL test in `supabase/tests/` first, then the migration |
| Expo and React Native work | Expo skills, `vercel-react-native-skills` |
| UI | Impeccable first, then better interfaces. Ignore web-only advice (CSS, hover, responsive breakpoints). This is an Android app |
| After a feature works | `deslop-ui` (UI), `deslop-writing` (copy, docs) |
| Once the app runs | `verify-and-stop`. There is no custom server, the backend is Supabase |
| Once there is enough code | Graphify, `codebase-design` |
| Before closing a milestone | `caveman-review` |
| Chat replies | Caveman, but keep the report below complete |

Expo skill guards: enforce Android-only and zero spend. Skip `eas-app-stores`; ask before any other `eas-*` skill. Treat Apple-style guidance as iOS-only. Run `expo-dev-client` locally only (`npx expo run:android`); never use EAS Build or TestFlight.

### Optional, only if installed

| When | Skill |
|---|---|
| Any Supabase task, SQL, RLS, schema review | `supabase`, `supabase-postgres-best-practices` |
| Routing, tabs, data fetching in Expo | `expo-router`, `expo-data-fetching`, `expo-project-structure` |
| Phase 3 map development build | `expo-dev-client` |
| Unclear plan or an Open item | `grill-with-docs`, `to-questionnaire` |
| Hard bug or regression | `diagnosing-bugs` (reproduce first, then fix, then regression test) |
| Context is long or a session ends mid-task | `handoff` |
| Changing this file or any skill | `writing-for-agents` |

## Driving the app on the emulator

Use an Android Studio emulator with local Maestro CLI and its built-in `maestro mcp` server (`Decided`). Maestro flows verify UI only; SQL tests cover RLS and billing.

Owner prerequisites: booted emulator, `adb` on `PATH`, Java 17+ (`java -version`), Maestro CLI ([install guide](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli)), and `maestro mcp` in MCP settings. If any prerequisite is missing, report `not run: <missing item>`.

Slice loop:
1. Launch: `npx expo start` then `a` in Expo Go (Phases 1–2); `npx expo run:android` (Phase 3 map).
2. Walk acceptance criteria with Maestro MCP as the target role (buyer, agent, owner, admin), covering empty, loading, and error states.
3. Save the flow to `.maestro/<flow>.yaml` and verify `maestro test .maestro/<flow>.yaml` passes.
4. Keep the Phase 1 demo-path flow (agent lists, admin approves, buyer inquires, lead arrives) green from a clean database.
5. Record flow filenames and replay results under `Evidence`.

Rules:
- Sign in only with seeded fictional demo accounts (C5, I19). Pass passwords via Maestro env vars; keep them out of flows, repo, screenshots, and reports (I2).
- Put a stable `testID` or accessibility label on every tappable element; fix missing labels in UI rather than using coordinates.
- Run locally only (zero spend: no Maestro Cloud, Expo Simulators, `eas-simulator`, or cloud devices).
- Check `maestro --help` or Maestro docs instead of guessing commands.

## Installing skills (owner runs these, Antigravity)

Run each in the repo root. `-a antigravity` installs for Antigravity, `-y` skips prompts. Run `npx skills@latest add <repo> --list` to see exact skill names first.

```
npx skills@latest add supabase/agent-skills --skill supabase --skill supabase-postgres-best-practices -a antigravity -y
npx skills@latest add expo/skills --skill expo-router --skill expo-data-fetching --skill expo-project-structure --skill expo-dev-client -a antigravity -y
npx skills@latest add mattpocock/skills --skill grill-with-docs --skill to-questionnaire --skill diagnosing-bugs --skill handoff --skill writing-for-agents --skill setup-matt-pocock-skills -a antigravity -y
```

Update all with `npx skills@latest update`. If `diagnosing-bugs` is not listed, the upstream name is `diagnose`.

## Replies and report

Caveman applies to chat replies only. Write code, comments, commit messages, docs, UI copy and anything the owner will paste elsewhere in normal clear prose. Drop caveman for security warnings and for confirming irreversible actions.

End every finished task with this report. Keep every field, write "none" when empty, and keep each line short:

```
Done:          what changed, in one or two lines
Evidence:      commands run and what they showed (or "not run: reason")
Not verified:  anything unchecked or assumed
Decisions:     choices made, tagged Decided / Suggested
Needs owner:   questions or approvals
Docs:          files updated, or "none needed"
Next:          one concrete step
```

## Keeping the docs true

Update `docs/architecture.md` for table, boundary, invariant, or decision changes (skip renames, new screens, and small refactors). Update `docs/project.md` for scope or product-rule changes. Fix any disagreement between them the same day. Keep this file short by pointing to those docs and skills.

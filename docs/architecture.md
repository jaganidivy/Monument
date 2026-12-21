# Monument: Architecture

> Monument, an Indian luxury real-estate mobile app, modelled on the JamesEdition workflow.
> Course/personal project. One builder, a few weeks, zero budget.

**Status:** 21 Dec 2026. Pre-code. Stack is chosen (Expo + React Native, Supabase free plan). Behaviour questions Q1–Q7 are answered (section 17). Anything not tagged `Decided` is still a proposal.
**Companion file:** `project.md` holds the product scope, roles, phases and decisions. This file holds the technical shape, the rules, and the reasons. If the two disagree, `project.md` wins on *what* to build, this file wins on *how*, and the disagreement gets fixed the same day.

**Tags** (same meaning as in `project.md`):
`Decided` = the owner confirmed it. `Suggested` = proposed by the assistant, accepted or not yet rejected. `Open` = not decided, ask before assuming.

**Where things live**

| File | Purpose |
|---|---|
| What the product is, roles, phases | `project.md` |
| Stable technical map, constraints, invariants, decisions | `architecture.md` (this file) |
| Product truth, brand rules, anti-references | `PRODUCT.md` |
| Light + dark tokens, type scale, shapes, motion | `docs/screens/Design System.md` |
| Map of 36 Stitch `code.html` exports to routes | `docs/screens/INDEX.md` |
| Commands, setup, daily workflow | `README.md` (to be written) |
| Entry file for AI coding agents: reading order, non-negotiables, workflow, skill routing, report format | `AGENTS.md` (`CLAUDE.md` imports it with `@AGENTS.md`) |

This file deliberately avoids anything that changes with every commit (function names, file-by-file tours, screen lists). Modules are named, not linked, so the text survives renames. Search the name.

---

## 1. What this system is, in one page

A mobile app (Android) where verified agents publish premium listings, buyers search and send inquiries, and private owners ask to be matched with an agency. There is **no custom server**. The app talks directly to Supabase (Auth, Postgres, Storage). Business rules that must not be bypassed live in the database as Row Level Security (RLS) policies, constraints, and a small set of SQL functions called through `rpc()`. The app is a thin, typed client on top of that.

Three things make this project's architecture unusual, and every rule below follows from them:

1. **Zero spend.** Free tiers only. No card, no billing account, no paid SMS. This removes whole categories of tooling.
2. **No server we control.** Anything the client can do, a malicious client can do. So authorization lives in the database, never in the app.
3. **One person, a few weeks.** Every moving part costs hours. Fewer parts beats cleverer parts.

---

## 2. Constraints

Hard limits. They are not preferences. A change that violates one needs the owner's explicit approval and a new entry in section 16.

| ID | Constraint | Source / status |
|---|---|---|
| C1 | **Zero spend.** No paid plan, billing account, card on file, or paid SMS. If a signup asks for a card, stop and ask. | `Decided` |
| C2 | **Mobile only, Android only.** No web app. iOS is test-only (building needs a Mac, real devices likely need a paid Apple account). | `Decided` |
| C3 | **Expo with React Native** for the app. **Supabase free plan** for login, Postgres, photo storage. | `Decided` |
| C4 | **One builder, a few weeks.** Scope follows the phases in `project.md` section 7. Phase 3 only if time remains. | `Decided` |
| C5 | **Sample data only.** No real agencies, listings, payments, or user data. | `Decided` |
| C6 | **Simulated credits only** for the lead wallet. No payment gateway, ever. | `Suggested`, accepted |
| C7 | **Buyers contact sellers only through the in-app inquiry form.** No chat, no call or WhatsApp buttons. | `Decided` |
| C8 | **Lead is billable** only if the buyer's email is verified and it is not a duplicate (same buyer, same listing, within N = 7 days). No phone/SMS verification. | `Decided` |
| C9 | **Phases 1 and 2 must run in Expo Go.** Libraries with custom native code wait for Phase 3 and a one-time development build. | `Suggested` |
| C10 | **Free-tier ceilings** (section 14) are design inputs, not surprises. | verified 21 Dec 2026 |
| C11 | **Photos:** compress on the device, cap per listing, check the licence of any stock image used. | `Suggested` |
| C12 | **App store publishing is out.** Hand-over is an installable Android file (APK) built on the owner's computer, plus a screen recording of the demo as fallback. | `Decided` |

---

## 3. Quality goals

In priority order. When two goals pull apart, the higher one wins.

1. **The core flow works end to end, every time, on demo day.** Agent lists, admin approves, buyer searches and inquires, lead lands in the inbox, owner request arrives as a Vendor Lead.
2. **Stays free.** Nothing in the design can silently start costing money.
3. **Cannot be trivially abused.** RLS on everything, no secrets in the app, roles that users cannot edit. It is a demo, but a leaked admin key would still be a bad look in a submission.
4. **Few moving parts.** No scheduler, no queue, no second backend, no custom API.
5. **Feels like the Indian luxury market.** Lakh/crore, sq ft/sq yd, city-level markets, NRI-aware copy. Cosmetic, but it is what the examiner will notice first.

---

## 4. System context

```
                       ┌─────────────────────────────┐
  Buyer ────────┐      │                             │      ┌──────────────────────┐
  Agent  ───────┼────► │   Luxury Real-Estate App    │ ◄──► │  Supabase (free)     │
  Owner  ───────┤      │   Expo / React Native       │      │  Auth · Postgres ·   │
  Admin  ───────┘      │   Android                   │      │  Storage · (Edge Fn) │
                       └─────────────┬───────────────┘      └──────────┬───────────┘
                                     │                                 │ SMTP
                                     ▼                                 ▼
                          OpenFreeMap tiles (Phase 3,        Gmail account (custom SMTP,
                          free, no API key)                   app password) → verification
                                                              emails to buyers
```

External dependencies, all free: Supabase, one dedicated Gmail account used as the SMTP sender, OpenFreeMap as the free map-tile source (Phase 3), and Expo tooling on the builder's own computer.

Deliberately **not** in the picture: payment gateway, SMS provider, push-notification service, Google Maps, any analytics SDK, any app store.

---

## 5. Solution strategy

Six ideas. Everything else is detail.

1. **Database-centric.** Postgres is the backend. RLS decides who can see or change a row. SQL functions (`rpc`) perform the few operations that must be atomic or privileged (submit inquiry, approve listing, wallet entries). No Express/Node server. `Suggested`
2. **Thin client.** The app renders and collects input. It never decides who is allowed to do something, whether a lead is billable, or what a buyer may see. It may *also* check these for a friendlier UI, but the database is the authority.
3. **One door to the backend.** Only the data layer imports the Supabase client. Screens call typed functions. This is the single most useful boundary for keeping an AI-assisted codebase tidy.
4. **Role-segmented navigation.** Each role gets its own route group and tab set. One role per account (`Decided`); someone who wants to be both buyer and owner uses two accounts.
5. **Rebuildable from files.** The database can always be recreated from migrations plus a seed script, because the free plan has no automatic backups and free projects pause after a week of inactivity (section 14).
6. **Phase gating.** Architecture for Phase 3 features (map, saved-search alerts, valuation) is sketched here but must not leak complexity into Phases 1 and 2.

---

## 6. Containers

| Container | Technology | Responsibility | Does NOT do |
|---|---|---|---|
| **Mobile app** | Expo, React Native, TypeScript | UI, local form validation, image compression and upload, formatting (₹, lakh/crore, area) | Authorization, billing decisions, holding secrets |
| **Supabase Auth** | Supabase | Sign-up, sign-in, email verification, sessions | Role management (roles live in our own table, see I4) |
| **Supabase Postgres** | Postgres + PostgREST | All data, RLS policies, constraints, SQL functions, views | Heavy computation (free shared CPU) |
| **Supabase Storage** | Supabase | Listing photos | Image resizing (transformations are not on the free plan, so the app resizes before upload) |
| **Supabase Edge Functions** | Deno (optional) | Only if something genuinely needs server code that SQL cannot do. Free plan lists a monthly invocation allowance. | Anything SQL can do. Default is "not used". |
| **Gmail SMTP** | Google | Sends verification emails through Supabase custom SMTP | Anything else |

Runtime flow in one line: **Screen → hook → data function → Supabase client → Postgres (RLS / rpc) → result back up the same path.**

---

## 7. Codemap (Phases 1–2 and P3 Expo Go coded; P3 Map pending)

Phases 1–2 plus Phase 3 Expo Go slices (`alerts`, `notifications`, `valuation`) are coded and static-verified (live DB push of `000004`–`000005` and emulator QA pending). Update again when Phase 3 Map (`npx expo run:android`) lands (section 19). Modules are named, not linked.

```
/
├─ AGENTS.md, CLAUDE.md (one line: @AGENTS.md), README.md
├─ docs/                 architecture.md, project.md, screens/ (Design System.md, INDEX.md, batch-01..04 HTML exports)
├─ app/                  Expo Router routes ONLY. Thin: import a screen, export it.
│   ├─ (auth)/           sign-in, sign-up, verify-email, agent-application
│   ├─ (buyer)/          index (home), search, results, saved (P2), listings/[id], listings/[id]/inquire, inquiries, alerts (P3), notifications (P3), account
│   ├─ (agent)/          index (my listings), listings/edit, leads/index, leads/[id], stats (P2), wallet (P2), account
│   ├─ (owner)/          index (sell-your-home), requests, account
│   └─ (admin)/          index (overview), approvals/index, approvals/listing/[id], approvals/agent/[id], leads, account
├─ src/
│   ├─ features/         Coded: auth, listings, admin, search, inquiries, owner-requests, leads, saved (P2), stats (P2), wallet (P2), notifications (P3)
│   │                    Pending (dev build): map (P3)
│   ├─ data/             THE ONLY place that imports the Supabase client.
│   │                    Coded: client, errors, auth, listings, admin, search, inquiries, owner-requests, leads, saved, stats, wallet, alerts, valuation
│   ├─ shared/           ui kit (incl. Stitch s1–s4), theme (light/dark tokens), format (rupees, lakh/crore, area),
│   │                    quality-score (P2, TDD), constants, images (on-device resize/compress)
│   └─ types/            database.ts (mirrors 000001–000005; regenerate with npm run supabase:types once linked)
├─ supabase/
│   ├─ config.toml
│   ├─ migrations/       000001_profiles_agents, 000002_listings_photos, 000003_inquiries_leads_wallet, 000004_phase2_saved_stats_wallet, 000005_phase3_alerts_valuation
│   ├─ seed/             seed.sql (48 fictional listings, 6 approved + 1 pending agency, 11 demo users), manifest.json, PHOTO_MANIFEST.md
│   └─ tests/            01_auth_roles.sql (23), 02_listings_rls.sql (37), 02b_search_price_mask.sql (17), 03_leads_billing.sql (41), 04_phase2_saved_stats_wallet.sql (35), 05_phase3_alerts_valuation.sql (39)
├─ scripts/              gen-types.ps1, prepare-seed-photos.mjs, upload-seed-photos.mjs
└─ .env.example          names of required variables, no values
```

**Dependency direction (enforced by review, ideally by a lint rule):**

```
app/  →  features/  →  data/  →  Supabase client
              ↘          ↘
                shared/ (leaf: imports nothing from features/ or data/)
```

- `features/*` must not import from other `features/*`. Shared things move to `shared/`.
- `app/` files contain no logic.
- Nothing outside `data/` imports `@supabase/supabase-js`, except the one client-creation module that `data/` owns.

---

## 8. Data model (coarse)

Exact columns belong in migrations. This is the shape and the ownership.

| Table | Holds | Written by |
|---|---|---|
| `profiles` | one row per auth user: `role` (buyer, agent, owner, admin), display name | created by trigger; role changed only by admin function |
| `agencies`, `agent_profiles` | agency and agent identity, `status` (pending, approved, rejected), optional demo RERA text | agent applies; admin decides |
| `listings` | one agent per listing, `status` (draft, pending_review, published, rejected, archived), city, locality, type, price, `price_hidden`, area, beds, coordinates, description | agent edits own; admin reviews |
| `listing_photos` | storage path, position, belongs to one listing | listing's agent |
| `saved_listings` | buyer ↔ listing | buyer |
| `inquiries` | the buyer's submission | only through `submit_inquiry` |
| `owner_requests` | the owner's "Sell your home" submission | only through `submit_owner_request` |
| `leads` | agent-facing record created from an inquiry or an owner request; `kind` (inquiry, vendor); `is_billable` | only by functions |
| `wallet_entries` | append-only ledger of simulated credits (top-up, lead charge, adjustment) | only by functions |
| `saved_searches`, `notifications` | Phase 3 alerts, in-app only | owner of the row / functions |
| listing counters | views and saves per listing for agent stats | by function (counter increments, not one row per view) |

Notes:
- **Leads vs sources.** A lead is a separate row pointing at exactly one source (an inquiry or an owner request), enforced by a check constraint. This keeps billing and inbox logic in one place. `Suggested`
- **Money:** `bigint` rupees. Luxury prices can pass the 32-bit integer ceiling (about ₹214 crore), so do not use `int`. Display conversion to lakh/crore happens only in `shared/format`.
- **Area:** stored in sq ft. Sq yd is a display conversion. One place, one formula.
- **Coordinates:** plain latitude/longitude columns from day one. PostGIS (map-area search) is added in Phase 3 as a migration, not up front. `Suggested`
- **Stats:** the free database is 500 MB per project. Never store one row per view. Use counters.

### Roles and access (the RLS contract)

Rows are visible or writable as follows. Anything not listed is denied. `—` = no access. This table is the spec for the RLS migration and for its tests.

**Signed-out visitors (`anon`) can browse** (`Decided`): they may read published listings, their photos and photo files through the same masked read path, and nothing else. Inquiring, saving, and every other action require sign-in. Every function except the read path has `EXECUTE` revoked from `anon` (I16).

| Table / object | Buyer | Agent (approved) | Owner | Admin |
|---|---|---|---|---|
| Own `profiles` row | read, update (not `role`) | same | same | same |
| All `profiles` | — | — | — | read |
| `listings` base table | — | own rows: create, edit, submit for review | — | all rows |
| Listing read path (see below) | published only, price masked if hidden | same | same | same |
| `listing_photos` rows | published listings' photos | own | published listings' photos | all |
| Photo files (Storage) | read | upload/delete only inside own folder | read | all |
| `saved_listings` | own | — | — | — |
| `inquiries` | create via function; read own | — | — | read all |
| `owner_requests` | — | — | create via function; read own | read all |
| `leads` | — | own leads only (inquiry leads, plus Vendor Leads for their city) | — | read all |
| `wallet_entries` | — | read own; insert only via functions | — | read all |
| `notifications` | own | own | own | own |

**Buyer read path.** Row-level security hides rows, not columns, so a hidden price ("Price on request") would still be returned if buyers could select from the base table. Recommended: buyers read through a dedicated view (name it `listings_public`) that returns only published listings by approved agents and replaces the price with null when `price_hidden` is true. The base table stays closed to buyers. The view is granted to both `anon` and `authenticated`. Because that view must read rows the buyer cannot, it is a deliberate exception to I17 and carries a comment saying so. Two follow-ups: price-range filters must ignore hidden-price listings (otherwise filtering reveals the price by binary search), and a SQL test must prove a buyer cannot read a hidden price through any route. `Suggested`

---

## 9. Key flows

Described once, at the level that matters for keeping the system intact.

**A. Agent onboarding and listing approval**
1. User signs up (always created as `buyer`). Applies as agent: creates an `agent_profiles` row with status `pending`.
2. Admin approves through an admin function, which sets the agent's status and `profiles.role`. Only now can the user create listings.
3. Agent creates a listing (draft), uploads at least two photos, submits for review.
4. Admin approves (status `published`) or rejects. The database refuses to publish a listing with fewer than two photos or an unapproved agent, whatever the app sends (I5).
5. Editing a published listing does **not** require re-approval (`Decided`). It stays live. The database still enforces I5 on every edit, so an edit cannot drop a published listing below two photos or change its agent.

**B. Buyer inquiry becomes a lead**
1. Buyer opens a published listing and submits the inquiry form (calls `submit_inquiry`).
2. In one transaction the function: checks the buyer is signed in; reads email-verified status from the server side (never from the client); looks for a duplicate (same buyer, same listing, within N days); inserts the inquiry; inserts the lead for the listing's agent with `is_billable` computed; and, if billable, writes a lead-charge entry to the wallet ledger.
3. The lead appears in the agent's inbox. A non-billable lead (unverified email or duplicate) is still delivered, shown with a flag, and not charged (`Decided`).
4. If the lead is billable but the agent's wallet has too few credits, it is still delivered, flagged "unpaid", and no charge is written. Balances never go negative and delivery is never blocked (`Decided`).

**C. Private owner request becomes a Vendor Lead**
1. Owner submits "Sell your home" (calls `submit_owner_request`).
2. The function creates the request, then one lead row (`kind = vendor`) for **each approved agent whose city matches** the owner's city (`Decided`). Each row follows the same billing rules as flow B, including the verified-email check on the owner and the flags from steps 3–4. The duplicate rule applies per owner, per agent, within N days.
3. In the agent's inbox it is always visibly labelled "Vendor Lead".

**D. Email verification**
Supabase Auth sends the confirmation email through the Gmail SMTP sender. "Verified" is read from Auth on the server (inside `submit_inquiry`) through one helper (`is_email_verified`). If Google blocks the Gmail account, the documented fallback (project.md section 11) turns off confirmation and uses a simulated flag; because the check is behind one helper, only that helper changes. `Decided`

**E. Saved-search alerts (Phase 3)**
No scheduler. A saved search stores its filters and a `last_checked_at`. The bell icon calls a function that returns listings published since then that match, and writes/updates notifications. Computed on read, so nothing runs in the background. `Suggested`

**F. Valuation estimate (Phase 3)**
A SQL function or view averages price per sq ft by city and property type over published listings, requires a minimum sample size, and the screen always says "demo estimate". `Decided`

---

## 10. Phase gating

| Phase | Features | Architecture it touches | Runs in |
|---|---|---|---|
| 1 | Four-role login, listing + photos, admin approval, search/filter/detail, inquiry → lead inbox, owner → Vendor Lead | auth, profiles, listings, photos, inquiries, leads, owner_requests, RLS, `submit_*` and admin functions | Expo Go |
| 2 | Saved properties, agent stats, wallet counter, listing quality score | saved_listings, counters, wallet_entries, checklist-based score (pure function over a listing's fields, no table) | Expo Go |
| 3 | Map view, saved-search alerts, valuation | PostGIS migration, MapLibre, saved_searches, notifications, valuation function | **Development build** for the map; the rest still works in Expo Go |

Rule: Phase N+1 work does not start until Phase N's demo path works from a clean database (section 12).

---

## 11. Invariants

Things that must always be true. Several are *absences* (things that must never appear). Each one is cheap to check and expensive to violate. A change that breaks one is a bug, not a trade-off.

| ID | Invariant |
|---|---|
| I1 | Every table in `public` has RLS enabled **in the migration that creates it**, with explicit policies. No table is ever "temporarily open". |
| I2 | The app contains only the Supabase URL and the **publishable** (formerly "anon") key. The **secret / service-role key**, the SMTP app password, the database password and the Android keystore never appear in the repo, the app bundle, a chat, or a screenshot. |
| I3 | Only `src/data/` talks to Supabase. Screens and components never do. |
| I4 | A user's role is read from `profiles.role` in our own database. It is never read from `user_metadata` (users can edit that themselves). The sign-up trigger always creates `buyer` and never copies a role sent by the client. Roles change only through an admin-checked function or manual SQL by the owner. |
| I5 | A listing is visible to buyers only if: status is `published`, its agent is approved, and it has at least two photos. Enforced in the database (constraint or trigger on the status change **and** on photo deletion and agent changes), not only in the UI. Because edits to published listings need no re-approval, this is the guard that keeps them valid. |
| I6 | One agent per listing (`agent_id` is required, single reference). |
| I7 | Owners never write to `listings`. Their path is `owner_requests` → Vendor Lead. |
| I8 | No agent phone or email is exposed to buyers. No chat, no call or WhatsApp buttons. |
| I9 | `is_billable` is computed inside `submit_inquiry`. The client cannot set or influence it. |
| I10 | The wallet is an **append-only ledger**: no UPDATE or DELETE privilege on `wallet_entries`. Balance is the sum of entries. Credits are simulated. No payment-gateway code or dependency exists anywhere. |
| I11 | If `price_hidden` is true, the numeric price is not returned to buyers by any route (view, function, filter, sort, or error message). |
| I12 | Money is `bigint` rupees; area is sq ft. Conversion and formatting live only in `shared/format`. |
| I13 | Schema, policies, functions and views change **only** through files in `supabase/migrations/`. The dashboard is for reading and for settings recorded in this file. No hand-edited drift. |
| I14 | Phase 1–2 code runs in Expo Go. A dependency with custom native code is introduced only in Phase 3 and recorded in section 16. |
| I15 | Nothing requires a card or billing account. |
| I16 | Every `SECURITY DEFINER` function sets `search_path = ''`, fully qualifies object names, checks the caller's role inside the function, and has `EXECUTE` revoked from `public` and `anon` then granted only to `authenticated`. (Supabase docs: functions are callable by any role by default, including `anon`; and `search_path` must be set with `SECURITY DEFINER`.) Default to `SECURITY INVOKER` when possible. |
| I17 | A view over an RLS-protected table is created with `security_invoker = on`, so the caller's RLS still applies. Postgres views otherwise run with the owner's rights and bypass RLS. Exceptions (like `listings_public`) are deliberate, commented, and covered by a test. |
| I18 | Generated database types in `src/types/` are regenerated, never hand-edited. |
| I19 | Sample data is clearly fictional and flagged as demo in the UI where a reviewer could mistake it for real. |

---

## 12. Cross-cutting concerns

### Security
- RLS on every table (I1). Index the columns that policies filter on, and write `(select auth.uid())` instead of bare `auth.uid()` inside policies so Postgres evaluates it once per query rather than per row (Supabase's own RLS performance guidance). Still filter in the app query as well; do not rely on RLS to do the filtering.
- Role lookups inside policies use a small `STABLE` helper (for example `is_admin()`), called as `(select is_admin())`.
- **Storage.** Policies on `storage.objects` control uploads. Layout: bucket `listing-photos`, path `{agent_id}/{listing_id}/{uuid}.jpg`; the insert/delete policy requires the first folder to equal the caller's id. The bucket may be public-read for simplicity (published photos are not secret; drafts leaking is low stakes for a demo). Trade-off recorded in ADR-010. `Suggested`
- **`EXPO_PUBLIC_*` variables are not secret.** Expo inlines them as plain text into the app bundle. Use them for the URL and publishable key only.
- Sign-in sessions persist with the `expo-sqlite` localStorage shim (`Decided`, ADR-023), matching Expo's current Supabase guide and compatible with Expo Go. Encrypting the session with Expo SecureStore is optional.

### Error handling
- `data/` functions return a typed result or throw one normalised error type. Screens never see raw Supabase error objects.
- Database functions raise errors with stable, machine-readable codes (for example `duplicate_inquiry`, `not_approved`, `insufficient_credits`). The app maps codes to user-facing text in one place.
- Every list screen has three states by default: loading, empty, error-with-retry.

### State and data fetching
- Server state through one fetching/caching library (TanStack Query is the usual choice) with query keys defined next to the data function. Local UI state stays in components. No global store unless a real need appears. `Suggested`

### Validation
- Forms validate in the app for UX, and **again** in the database through constraints and function checks. The database copy is the real one.

### Images
- Resize and compress on the device before upload (the free plan has no image transformations). Limits (`Decided`): at most 8 photos per listing, longest edge about 1600 px, roughly 400 KB each, 40–60 sample listings. That is on the order of 200 MB of the 1 GB storage. Keep a smaller thumbnail copy, produced on the device, for list screens.
- Browsing is open to signed-out visitors, so list screens must use thumbnails to keep egress inside the free 5 GB.

### UI references, design system, and dual theme
- **Screen exports (`Decided`, ADR-022).** `docs/screens/` holds `Design System.md`, `INDEX.md`, and 4 batch folders containing 36 Stitch screen folders (`batch-01-auth-buyer-p1/`, `batch-02-agent-p1/`, `batch-03-owner-admin-p1/`, `batch-04-p2-p3-states/`). Each screen folder holds a `code.html` Tailwind/HTML export (plus 29 sample `images/*.png` across listing-bearing folders). Treat `code.html` as a **visual and structural reference only**: port layout, copy, hierarchy, spacing, and shapes to React Native components. Never embed the HTML in a WebView, and never copy raw Stitch `images/*.png` (~1.5–2.2 MB each, uncompressed) directly into the app or seed bucket (C11, section 14).
- **Gaps to resolve at scaffold time.** `docs/screens/Design System.md` references `@components/*.html`, which are not in this repository. Its `dark` palette omits `error`, `on-error`, `error-container`, `on-error-container`, `secondary-container`, and `surface-container-high` — add matching dark tokens in `shared/theme` when scaffolding and confirm contrast.
- **Dual theme (`Decided`, ADR-021).** The app ships both `light` (warm ivory `#F3EEE6` / soft ivory `#FBF8F2` / charcoal `#232323`) and `dark` (deep charcoal `#1C1C1C` / `#232323` / `#2B2A28` / soft ivory `#FBF8F2`) palettes from `docs/screens/Design System.md`. Default appearance follows the device's OS system theme (`userInterfaceStyle: "automatic"` in `app.json` and `useColorScheme()` in React Native). Material You dynamic color stays disabled so the brand palette remains intact. Screens consume semantic theme tokens from `shared/theme`, never raw hex values.

### Notifications
- In-app only: a bell with a count and a list. Real push is not planned.

### Testing (proportionate)
- **SQL checks** under `supabase/tests/` for the rules that matter most: a buyer cannot read a hidden price; an agent cannot publish; a non-agent cannot create a listing; a user cannot change their own role; `anon` cannot call privileged functions; duplicate and unverified inquiries are not billable; wallet rows cannot be updated or deleted. The Supabase CLI includes a `supabase test db` runner.
- **Unit tests** for pure code only: formatting (lakh/crore, area), listing-quality score, valuation maths.
- **UI automation** (`Decided`, ADR-020): Maestro flows in `.maestro/`, run locally on the Android Studio emulator. The demo path gets one flow. Flows are for UI behaviour only; RLS and billing rules stay in SQL tests.
- **Demo-path rehearsal** from a clean database (below) is the integration test, and the demo-path Maestro flow is its automated form.

### Observability
- None beyond Supabase's dashboard logs and the Security and Performance Advisors. Run both advisors before every demo and fix what they flag.

### Documentation of regulation
- RERA registration rules vary by state. For this project they are a documentation note plus an optional, unvalidated "RERA number" text field on agent profiles. Owner to verify details; this is not legal advice. `Suggested`

---

## 13. Environments, secrets, build and distribution

**Environments.** One Supabase project for the demo. A second free project (limit is 2 active) may serve as a scratch copy; never point the app at a project that holds the only copy of anything, because everything is reproducible from `supabase/`.

**Secrets inventory**

| Secret | Where it lives | Never |
|---|---|---|
| Supabase URL, publishable key | `.env` (git-ignored) as `EXPO_PUBLIC_*`; `.env.example` lists the names | treat as secret, but also do not paste in public places unnecessarily |
| Secret / service-role key | Supabase dashboard only. Ideally not used at all | in the app, the repo, `.env`, or chat |
| Gmail app password | Supabase Auth SMTP settings only | in the repo or the app |
| Database password | password manager | in the repo |
| Android keystore | owner's computer, backed up privately | in the repo |

**Build and run**
- Phases 1–2: `npx expo start` with Expo Go on a phone or emulator.
- Phase 3 map: a one-time development build, because native map libraries generally do not run in Expo Go.
- Android package for hand-over: built on the owner's own computer (`npx expo prebuild` plus Gradle `assembleRelease`, or `eas build --local`) rather than Expo's free cloud queue. Generated native folders are git-ignored; app configuration is the source of truth. `Suggested`
- Use `npx expo install` (not plain `npm install`) for Expo-managed packages so versions match the Expo SDK in use. Pin the SDK version at scaffold time and record it in section 16.

**Rebuild from scratch (the demo-safety procedure)**
1. Create or unpause the Supabase project.
2. Apply all migrations in order.
3. Run the seed script (agencies, listings, photos).
4. Configure Auth: email confirmation on, custom SMTP (Gmail) settings per `project.md` section 11.
5. Create the admin user (manual SQL, by the owner).
6. Smoke-test the demo path: agent publishes → admin approves → buyer inquires → lead appears.

Do this on a **clean project at least once before the submission**, so it is known to work. Open the project a day or two before any demo, since free projects pause after a week of inactivity.

---

## 14. Free-tier budget

Verified from Supabase's pricing page on 21 Dec 2026. **Re-check before relying on any number**, and again before the demo. Free-plan terms change (for example, the project's key naming has already moved from "anon" to "publishable").

| Resource | Free limit | Design consequence |
|---|---|---|
| Active projects | 2 | One demo, one scratch |
| Pause | After 1 week of inactivity | Open before demos; keep rebuild procedure working |
| Database | 500 MB per project | Counters not event rows; sample data is small |
| File storage | 1 GB | Photo cap and on-device compression (section 12) |
| Max upload size | 50 MB per file | Not a concern after compression |
| Egress | 5 GB, plus 5 GB cached | Thumbnails for lists; avoid loading full-size photos in lists |
| Monthly active users | 50,000 | Not a concern |
| Backups | Not included on free | Migrations + seed are the backup |
| Image transformations | Not included on free | Resize on the device |
| Auth emails | Built-in sender is test-only (about 2 per hour); custom SMTP then defaults to 30 per hour, adjustable (`project.md` section 11) | Use Gmail SMTP; seed verified demo users instead of sending many emails |
| Gmail personal sending | About 500 messages per day (per `project.md`) | Plenty for a demo |

---

## 15. Risks and technical debt

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Free project pauses before the demo | Medium / high | Open it beforehand; rebuild procedure rehearsed |
| Google blocks the Gmail SMTP account | Medium / medium | Fallback in flow D; verification behind one helper |
| RLS misconfiguration leaks or locks data | Medium / high | I1, SQL tests, Security Advisor before demo |
| Hidden price leaks through a side route (filters, sorting, views) | Medium / medium | I11, buyer read path, explicit test |
| A native-code library breaks Expo Go mid-Phase 1–2 | Medium / medium | I14; check Expo Go compatibility before adding any dependency |
| Scope creep (the owner asked for all extras) | High / high | Phase gating (section 10); Phase 3 is optional |
| Sample data takes longer than the code | High / medium | Start the seed script early; small, believable dataset (about 40–60 listings, 4 regions) |
| Photo licensing problems | Low / medium | Generated/own/licensed images only; record the source in the seed manifest |
| Android hand-over build fails on the examiner's device | Medium / high | Test the installable file on a second device; keep an emulator recording as fallback |
| Free-tier terms change | Low / medium | Section 14 re-check; nothing hard-coded to current numbers |

Known and accepted debt: UI flows cover the demo path and new slices, not every screen; no server-side rate limiting; no real moderation; demo-grade valuation; public photo bucket.

---

## 16. Decision log

Short records in the Nygard style (context, decision, consequence). If this table grows beyond about 15 rows, move each to `docs/adr/NNNN-title.md` and keep this table as the index. Never rewrite history: a reversed decision gets a new row marked "supersedes ADR-nnn".

| ID | Decision | Status | Why / consequence |
|---|---|---|---|
| 001 | Expo + React Native + TypeScript, Android only | `Decided` | Owner knows Expo and likes Expo Go. Cost: producing the Android file takes local build steps. iOS excluded. |
| 002 | Supabase free plan as the only backend | `Decided` | Login, Postgres, storage in one free service. Firebase Storage needs a billing account, which breaks C1. Cost: pause-after-inactivity, no backups. |
| 003 | Database-centric: RLS + SQL functions, no custom server | `Suggested` | Fewest parts for one builder, and security survives a hostile client. Cost: logic is in SQL, so SQL skills and tests matter. |
| 004 | One role per account; role in `profiles.role` | `Decided` | Simple navigation and policies. A user who is both buyer and owner needs two accounts. |
| 005 | Wallet = append-only ledger of simulated credits; never negative; insufficient credits never block lead delivery | `Decided` | Auditable, easy to demo, nothing to reconcile. Unpaid leads are flagged, not withheld. |
| 006 | Email verification via Supabase Auth with Gmail custom SMTP; fallback simulated flag | `Decided` | SMS costs money; built-in sender is test-only. Fallback isolated behind one helper. |
| 007 | Saved-search alerts computed on read, shown in-app | `Suggested` | No scheduler or push infrastructure. Alerts appear when the user opens the app. |
| 008 | Valuation = simple per-sq-ft average by city and type, labelled demo | `Decided` | Real comparable data is not free. |
| 009 | MapLibre with OpenFreeMap tiles; development build only in Phase 3 | MapLibre `Suggested`; OpenFreeMap `Decided` | No API key or billing account. Native code, so not in Expo Go. OpenFreeMap is a public service provided as-is, so keep the style URL in one config constant (swappable without touching code) and show OpenStreetMap attribution. |
| 010 | Photos: compress on the device, cap per listing, public-read bucket with owner-restricted writes | `Suggested` | Free plan has no image transformations and 1 GB storage. Draft photos are technically fetchable if the path is known; acceptable for a demo. |
| 011 | Expo Router with role route groups; feature folders; TanStack Query | `Suggested` | Expo's default navigation; feature folders keep AI-assisted changes local. |
| 012 | Migrations and seed are the source of truth; DB must be rebuildable | `Suggested` | No free backups; project may pause. |
| 013 | Android package built locally; no app store; hand-over is an APK plus a screen recording | `Decided` | Avoids cloud-build queues and store fees. The recording covers a device that will not install the file. |
| 019 | Sample photos: mix of free stock (Pexels, Unsplash) and AI-generated images; sample listings generated into a seed file | `Decided` | No cost. Source of every image recorded in the seed manifest (I19). Avoid identifiable people and brand logos in images. |
| 020 | UI automation with Maestro, local CLI only, flows in `.maestro/`; the coding agent drives the emulator through `maestro mcp` | `Decided` | The owner could not verify UI on a physical device before and wants agent-driven checks. Maestro is free and its MCP server ships inside the CLI. Needs Java 17 or newer on the owner's computer. Costs: `testID` or labels on tappable elements, flows to maintain. Maestro Cloud and other cloud device services are excluded (C1). Dev tooling only, nothing added to the app bundle. |
| 014 | Buyers and signed-out visitors read listings via `listings_public` view that masks hidden prices | `Suggested` | RLS cannot hide a column. View is a deliberate, tested exception to I17. |
| 015 | Signed-out browsing allowed; all actions need sign-in | `Decided` | Matches JamesEdition-style browsing. Cost: public read path must be airtight and thumbnails are mandatory for egress. |
| 016 | Vendor Leads go to every approved agent in the owner's city and are charged like other leads | `Decided` | Simple routing, no admin step. One lead row per agent. |
| 017 | Edits to published listings need no re-approval | `Decided` | Less friction. I5 is enforced on every edit instead. |
| 018 | Duplicate-lead window is 7 days | `Decided` | Single constant in `submit_inquiry`. |
| 021 | Dual theme (light + dark) from `docs/screens/Design System.md`, defaulting to OS system theme; Material You dynamic color disabled | `Decided` | Supersedes the earlier light-only choice in `PRODUCT.md`. `app.json` uses `userInterfaceStyle: "automatic"` and screens consume semantic tokens from `shared/theme`. Dark error/container gaps in `Design System.md` are filled at scaffold time. |
| 022 | Stitch screen exports (`docs/screens/batch-*/<screen>/code.html`, indexed in `docs/screens/INDEX.md`) are the UI reference for implementation | `Decided` | 36 `code.html` exports provide layout, copy, and token specs for all four roles across Phases 1–3 plus shared states. HTML is ported to native React Native components (never rendered in WebView). Raw Stitch `images/*.png` remain reference-only until resized/compressed for seeding (C11). |
| 024 | `record_listing_view(uuid)` and `get_listing_valuation_estimate(uuid)` are deliberate `anon`-callable `SECURITY DEFINER` read/counter companions to `listings_public` | `Suggested` | Required so signed-out visitors (ADR-015) see demo valuation estimates and count listing views without exposing base tables or hidden prices. Both set `search_path = ''`, check I5 publication status, and never return hidden prices or comparable IDs (I11). Covered by pgTAP tests in `04` and `05`. |
| 025 | Demo listing photos staged from the AI-generated pack in `temp/` mapped onto the 48 UUID storage paths (`scripts/prepare-seed-photos.mjs`) | `Decided` | 192 compressed JPEGs (16.56 MB total, max full 194.8 KB, max thumb 30.7 KB) matching `listing_photos` UUID paths (45 exact city+type, 3 cross-city type swaps, zero duplicates). `temp/` and `supabase/seed/upload/` are git-ignored; `PHOTO_MANIFEST.md` records honest AI-generated source/licence metadata (I19). |
| 023 | Scaffold pinned to Expo SDK 58 (`expo` `58.1.4`), React Native `0.88.2`, React `19.3.0`, `expo-router` `~58.1.1`, `@tanstack/react-query` `^5.108.9`, `@supabase/supabase-js` `^2.120.1`, and `expo-sqlite` `~58.0.19` localStorage shim for Supabase session storage | `Decided` | Keeps Phases 1–2 in Expo Go (I14) with zero extra native dependencies. `react-dom` is overridden to `19.3.0` in `package.json` to match SDK 58's `react@19.3.0` and avoid transitive peer conflicts from `expo-router`. ESLint 9 flat config (`eslint-config-expo/flat`) enforces I3, shared-leaf, thin-routes, and cross-feature import boundaries. |

**ADR template** for new entries:
`ID · Decision · Status · Context (what forced the choice) · Options considered · Consequences (what gets easier, what gets harder)`

---

## 17. Open questions

Ask the owner before assuming. The four items carried over from `project.md` are now settled except one task:

1. **Gmail SMTP sender** (`Decided` approach, task **not started**): create a dedicated Gmail account, turn on 2-Step Verification, create an app password, enter it in Supabase Auth SMTP settings, and test with a second email address. Until this is done, flow D is untested. Fallback if Google blocks the account: simulated verified flag (ADR-006).
2. Hand-over: APK plus screen recording (C12, ADR-013). `Decided`.
3. Sample data: listings generated into a seed file, photos from free stock plus AI-generated images (ADR-019). `Decided`.
4. Map tiles: OpenFreeMap (ADR-009). `Decided`.

Questions Q1–Q7, raised while writing this file, were answered by the owner on 21 Dec 2026 and are now `Decided`: one role per account; signed-out browsing allowed; Vendor Leads to all approved agents in the matching city, charged; non-billable or unpaid leads delivered flagged and not charged; duplicate window 7 days; no re-approval on edits; 8 photos at about 400 KB and 40–60 listings. They are recorded in sections 2, 8, 9, 12 and 16.

---

## 18. Rules for anyone changing this project (human or AI assistant)

**Before you start**
1. Read `project.md` and this file. If the task touches an `Open` item, **ask first**. The owner prefers questions over assumptions.
2. Never recommend or add anything paid, or anything that asks for a card or billing account.
3. Keep scope realistic: one builder, a few weeks, Phase gating respected.
4. Treat the JamesEdition research in `project.md` as a reference, not a requirements list; details marked "verify" there are not required behaviour.

**While you work**
5. Schema changes go in a new migration file. Never edit the schema only in the dashboard (I13).
6. A new table needs, in the same migration: RLS enabled, policies, indexes on policy columns, and a row in the access table in section 8 (I1).
7. A new function that bypasses RLS follows I16 exactly.
8. Business rules (who may do what, what is billable, what is visible) go in the database. The app may mirror them for UX only.
9. A new dependency: free, maintained, and compatible with Expo Go (I14) via `npx expo install`. Anything with native code or a new account/service is a decision, so it gets a section 16 entry first.
10. Do not paste or commit secrets (I2). Do not use the secret/service-role key in the app for convenience.
11. Prefer boring and small. Do not introduce a second state library, a second backend, an ORM, or a custom API.

**Definition of done for a feature**
- Works from a clean rebuilt database through the demo path.
- RLS policies and tests written for every new table or function.
- Loading, empty and error states exist.
- Money and area go through `shared/format`.
- Free-tier budget still holds (storage, rows, emails).
- If it changed a boundary, invariant or decision: this file is updated (section 19).

**Agent entry file.** `AGENTS.md` at the repo root is the short entry point for AI tools: it points here, lists the non-negotiables, the working loop, which skill to use when, and the completion report. Claude Code reads `CLAUDE.md`, so keep it as a one-line file containing `@AGENTS.md` (one source of truth). Keep operational details (build and test commands) in `README.md`, and keep this file for stable knowledge.

---

## 19. Keeping this file true

- **When to update:** a new or removed table that changes the data model; a new boundary or layer rule; a new or reversed invariant or decision; the end of each phase (also when the codemap in section 7 first meets real folders). **Not** for routine file renames, new screens, or small refactors. Keep the content stable so the upkeep is rare.
- **At the end of each phase**, reread sections 7, 11 and 14 against the code and the live Supabase plan page, and fix drift.
- **Volatile facts are dated.** Free-tier numbers carry "verified" dates. Re-verify before the demo.
- **Unbuilt things are labelled.** Sections describing future structure say "planned" until the code exists.
- Keep this file readable in one sitting. If it passes roughly 600 lines, split detail into `docs/` and link from here by name.

---

## 20. Glossary

| Term | Meaning here |
|---|---|
| Lakh, crore | Indian number units: 1 lakh = 100,000; 1 crore = 10,000,000. Luxury threshold is about ₹5 crore and up. |
| Sq ft, sq yd | Area units; 1 sq yd = 9 sq ft. |
| NRI | Non-resident Indian buyer. Mostly a copy/UX consideration here. |
| RERA | Real Estate (Regulation and Development) Act registration rules; vary by state. Documentation note only. |
| Vendor Lead | A private owner's "Sell your home" request, delivered to agents as a labelled lead. |
| Billable lead | A lead with a verified buyer email that is not a duplicate within N days. |
| Lead wallet | Agent's counter of simulated credits, backed by an append-only ledger. |
| Listing Quality score | 0–100 completeness checklist score for a listing (Phase 2). |
| RLS | Row Level Security, Postgres rules deciding which rows a user may read or change. |
| RPC | Calling a SQL function from the app through Supabase's `rpc()`. |
| Publishable key | Supabase's public client key (older projects call it the anon key). Safe in the app only because RLS is on. |
| Secret key / service role | Supabase key that bypasses RLS. Never in the app. |
| Expo Go / development build | Expo Go runs JavaScript-only apps instantly; a development build is a custom app needed for native-code libraries such as the map. |

---

## 21. How this document is structured, and why

Built from established practice rather than invented:

- **matklad, "ARCHITECTURE.md" (2021):** a short bird's-eye view, a codemap of coarse modules, explicit invariants (including what is deliberately absent), layer boundaries, cross-cutting concerns; modules named rather than linked; reviewed a few times a year rather than per commit. Sections 1, 7, 11, 12, 19.
- **arc42:** a tailorable template of constraints, context, solution strategy, building blocks, runtime views, deployment, concepts, decisions, quality requirements, risks and glossary. Used selectively (everything is optional): sections 2–6, 9, 13–15, 16, 20.
- **C4 model:** only levels 1 and 2 (context and containers) are used, since those are enough for most teams. Sections 4 and 6.
- **Architecture Decision Records (Nygard):** one short record per significant decision with context and consequences; superseded, not rewritten. Section 16.
- **AGENTS.md conventions for AI coding tools:** keep hard, specific, checkable rules; keep long architecture prose out of the instruction file and point to it instead. Sections 11 and 18.
- **Platform facts** (Supabase free plan, RLS, API keys, `SECURITY DEFINER`, views, Storage policies; Expo environment variables and Supabase session storage) were checked against the vendors' documentation on 21 Dec 2026 and are dated in section 14.

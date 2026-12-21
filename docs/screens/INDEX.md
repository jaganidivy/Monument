# Screen Index

Canonical map of every Monument Android app screen exported from Google Stitch: **36 screen folders** across 4 batches, each holding a **`code.html`** layout/token reference (plus 29 sample `images/*.png` files across listing-bearing folders).

- **Design tokens (light + dark):** [`Design System.md`](./Design%20System.md) — dual theme defaulting to the user's OS system theme (`useColorScheme()` / `userInterfaceStyle: "automatic"`).
- **Product rules & anti-references:** [`PRODUCT.md`](../../PRODUCT.md).
- **Earlier concept mockups:** `monument-mobile-20x9/` (superseded where they conflict with `PRODUCT.md`).

> **How to use `code.html` when building:** Open the matching `<folder>/code.html` alongside `Design System.md` and port layout, copy, hierarchy, spacing, and shapes to React Native components using semantic `light`/`dark` theme tokens. Do **not** embed HTML in a WebView, and do **not** bundle the raw Stitch `images/*.png` (~1.5–2.2 MB each) without resizing/compressing them first (`architecture.md` C11). Note that `@components/*.html` referenced inside `Design System.md` are not present in this repository.

## Folder layout

```text
docs/screens/
├─ Design System.md            # Canonical light + dark palette, type scale, radii, motion
├─ INDEX.md                    # This file
├─ batch-01-auth-buyer-p1/     # 11 folders: Auth + Buyer Phase 1 (01–11)
├─ batch-02-agent-p1/          #  5 folders: Agent Phase 1 (12–16)
├─ batch-03-owner-admin-p1/    #  9 folders: Private Owner + Admin Phase 1 (17–24, 22a/22b)
└─ batch-04-p2-p3-states/      # 11 folders: Phase 2, Phase 3 & shared states (25–30, 26a/26b, s1–s4)
```

Status values: `saved` (Stitch `code.html` present in folder), `coded` (React Native screen implemented and static-verified; awaiting live DB/emulator QA), `built` (React Native screen implemented and runtime-verified).

---

## Batch 1 — Auth & Buyer Phase 1 (`batch-01-auth-buyer-p1/`)

Buyer bottom tabs (Phase 1): `Home · Search · Inquiries · Account`.

| # | Screen | Exported folder / entry | Planned route | Role / Phase | Sample `images/` | Status |
|---|---|---|---|---|---|---|
| 01 | Welcome / Sign In | `batch-01-auth-buyer-p1/1._welcome_sign_in/code.html` | `app/(auth)/sign-in.tsx` | Auth · P1 | — | coded |
| 02 | Sign Up | `batch-01-auth-buyer-p1/2._sign_up/code.html` | `app/(auth)/sign-up.tsx` | Auth · P1 | — | coded |
| 03 | Verify Email | `batch-01-auth-buyer-p1/3._verify_email/code.html` | `app/(auth)/verify-email.tsx` | Auth · P1 | — | coded |
| 04 | Agent Application & Status | `batch-01-auth-buyer-p1/4._agent_application/code.html` | `app/(auth)/agent-application.tsx` | Auth · P1 | — | coded |
| 05 | Buyer — Home | `batch-01-auth-buyer-p1/5._buyer_home/code.html` | `app/(buyer)/index.tsx` | Buyer · P1 | 4 png | coded |
| 06 | Buyer — Search & Filters | `batch-01-auth-buyer-p1/6._buyer_search_filters/code.html` | `app/(buyer)/search.tsx` | Buyer · P1 | — | coded |
| 07 | Buyer — Search Results (List) | `batch-01-auth-buyer-p1/7._buyer_search_results/code.html` | `app/(buyer)/results.tsx` | Buyer · P1 | 3 png | coded |
| 08 | Buyer — Property Detail | `batch-01-auth-buyer-p1/8._buyer_property_detail/code.html` | `app/(buyer)/listings/[id].tsx` | Buyer · P1 | 2 png | coded |
| 09 | Buyer — Send Inquiry | `batch-01-auth-buyer-p1/9._buyer_send_inquiry/code.html` | `app/(buyer)/listings/[id]/inquire.tsx` | Buyer · P1 | 1 png | coded |
| 10 | Buyer — My Inquiries | `batch-01-auth-buyer-p1/10._buyer_my_inquiries/code.html` | `app/(buyer)/inquiries.tsx` | Buyer · P1 | 2 png | coded |
| 11 | Buyer — Account | `batch-01-auth-buyer-p1/11._buyer_account/code.html` | `app/(buyer)/account.tsx` | Buyer · P1 | — | coded |

---

## Batch 2 — Agent Phase 1 (`batch-02-agent-p1/`)

Agent bottom tabs (Phase 1): `Listings · Leads · Account` (`Wallet` joins in Phase 2).

| # | Screen | Exported folder / entry | Planned route | Role / Phase | Status |
|---|---|---|---|---|---|
| 12 | Agent — My Listings | `batch-02-agent-p1/12._agent_my_listings/code.html` | `app/(agent)/index.tsx` | Agent · P1 | coded |
| 13 | Agent — Add / Edit Listing | `batch-02-agent-p1/13._agent_add_edit_listing/code.html` | `app/(agent)/listings/edit.tsx` | Agent · P1 | coded |
| 14 | Agent — Lead Inbox | `batch-02-agent-p1/14._agent_lead_inbox/code.html` | `app/(agent)/leads/index.tsx` | Agent · P1 | coded |
| 15 | Agent — Lead Detail | `batch-02-agent-p1/15._agent_lead_detail/code.html` | `app/(agent)/leads/[id].tsx` | Agent · P1 | coded |
| 16 | Agent — Account / Profile | `batch-02-agent-p1/16._agent_account/code.html` | `app/(agent)/account.tsx` | Agent · P1 | coded |

---

## Batch 3 — Private Owner & Admin Phase 1 (`batch-03-owner-admin-p1/`)

Owner bottom tabs: `Sell · Requests · Account`. Admin bottom tabs: `Overview · Approvals · Leads · Account`.

| # | Screen | Exported folder / entry | Planned route | Role / Phase | Status |
|---|---|---|---|---|---|
| 17 | Owner — Sell Your Home | `batch-03-owner-admin-p1/17._owner_sell_your_home/code.html` | `app/(owner)/index.tsx` | Owner · P1 | coded |
| 18 | Owner — My Requests | `batch-03-owner-admin-p1/18._owner_my_requests/code.html` | `app/(owner)/requests.tsx` | Owner · P1 | coded |
| 19 | Owner — Account | `batch-03-owner-admin-p1/19._owner_account/code.html` | `app/(owner)/account.tsx` | Owner · P1 | coded |
| 20 | Admin — Platform Overview | `batch-03-owner-admin-p1/20._admin_platform_overview/code.html` | `app/(admin)/index.tsx` | Admin · P1 | coded |
| 21 | Admin — Approvals Queue | `batch-03-owner-admin-p1/21._admin_approvals_queue/code.html` | `app/(admin)/approvals/index.tsx` | Admin · P1 | coded |
| 22a | Admin — Review Listing | `batch-03-owner-admin-p1/22a._admin_review_listing/code.html` | `app/(admin)/approvals/listing/[id].tsx` | Admin · P1 | coded |
| 22b | Admin — Review Agent | `batch-03-owner-admin-p1/22b._admin_review_agent/code.html` | `app/(admin)/approvals/agent/[id].tsx` | Admin · P1 | coded |
| 23 | Admin — All Leads | `batch-03-owner-admin-p1/23._admin_all_leads/code.html` | `app/(admin)/leads.tsx` | Admin · P1 | coded |
| 24 | Admin — Account | `batch-03-owner-admin-p1/24._admin_account/code.html` | `app/(admin)/account.tsx` | Admin · P1 | coded |

---

## Batch 4 — Phase 2, Phase 3 & Shared States (`batch-04-p2-p3-states/`)

| # | Screen | Exported folder / entry | Planned route | Role / Phase | Status |
|---|---|---|---|---|---|
| 25 | Buyer — Saved Homes | `batch-04-p2-p3-states/25._buyer_saved_homes/code.html` | `app/(buyer)/saved.tsx` | Buyer · P2 | coded |
| 26a | Agent — Stats & Quality Score | `batch-04-p2-p3-states/26a._agent_stats_quality_score/code.html` | `app/(agent)/stats.tsx` | Agent · P2 | coded |
| 26b | Agent — Lead Wallet (Simulated) | `batch-04-p2-p3-states/26b._agent_lead_wallet_simulated_credits/code.html` | `app/(agent)/wallet.tsx` | Agent · P2 | coded |
| 27 | Buyer — Search Results (Map) | `batch-04-p2-p3-states/27._buyer_search_results_map/code.html` | `app/(buyer)/map.tsx` | Buyer · P3 | saved |
| 28 | Buyer — Saved Searches & Alerts | `batch-04-p2-p3-states/28._buyer_saved_searches_alerts/code.html` | `app/(buyer)/alerts.tsx` | Buyer · P3 | coded |
| 29 | Buyer — Notifications | `batch-04-p2-p3-states/29._buyer_notifications/code.html` | `app/(buyer)/notifications.tsx` | Buyer · P3 | coded |
| 30 | Buyer — Demo Valuation Estimate | `batch-04-p2-p3-states/30._buyer_demo_valuation_estimate/code.html` | section in `app/(buyer)/listings/[id].tsx` | Buyer · P3 | coded |
| s1 | Shared — Loading Skeletons | `batch-04-p2-p3-states/s1._shared_loading_skeletons/code.html` | `src/shared/ui/` | Shared · P1 | coded |
| s2 | Shared — Empty States | `batch-04-p2-p3-states/s2._shared_empty_states/code.html` | `src/shared/ui/` | Shared · P1 | coded |
| s3 | Shared — Error & Inline Feedback | `batch-04-p2-p3-states/s3._shared_error_inline_feedback/code.html` | `src/shared/ui/` | Shared · P1 | coded |
| s4 | Shared — Sign-In Required Gate | `batch-04-p2-p3-states/s4._shared_sign_in_required_gate/code.html` | `src/shared/ui/` | Shared · P1 | coded |

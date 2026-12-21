# Monument Fictional Seed Data

Reproducible, clearly fictional demo data for Monument (`supabase/migrations/` + `supabase/seed/seed.sql`), designed for clean rebuilds on the Supabase free plan (ADR-012, ADR-019, invariant I19).

## Contents

| File | Purpose |
|---|---|
| `seed.sql` | Idempotent Postgres seed using deterministic UUIDs and `ON CONFLICT DO NOTHING` |
| `manifest.json` | Structured JSON manifest of all 48 listings, 6 approved agencies, 1 pending application, 11 demo users, and 96 photo slots |
| `PHOTO_MANIFEST.md` | Source and licence tracking table for every image slot (currently `PENDING_ASSET`) |
| `README.md` | This guide |

## What `seed.sql` Seeds

- **11 fictional demo users** (`*.example` emails; zero real accounts, zero passwords in repo):
  - **1 admin**, **6 approved agents**, **1 pending agent applicant** (`role = 'buyer'` until approved, per I4), **2 buyers** (1 verified, 1 unverified), **1 private owner** (verified).
- **6 approved fictional agencies** across 4 cities + **1 pending applicant agency** (for the Admin approval queue):
  - Mumbai (2 approved): `Malabar Crest Advisory`, `Worli Terrace Partners` (so Mumbai Vendor Leads fan out to 2 agencies)
  - Delhi NCR (2 approved): `Lutyens & Oak Realty`, `Jor Bagh Private Estates` (so Delhi Vendor Leads fan out to 2 agencies)
  - Bengaluru (1 approved + 1 pending): `Indiranagar Heritage Estates` (approved), `Deccan Crown Residences` (pending)
  - Goa (1 approved): `Mandovi Villa Collective`
- **48 fictional luxury listings** (12 per city, ₹5.2 Cr – ₹120 Cr stored as `bigint` rupees, 2,450 – 24,000 sq ft, realistic city lat/lng bounds):
  - Status mix: **42 `published`**, **3 `pending_review`**, **2 `draft`**, **1 `rejected`** (with `review_note`)
  - All 6 property types represented (`Penthouse`, `Villa`, `Apartment`, `Estate`, `Bungalow`, `Heritage Home`)
  - **6 `published` listings with `price_hidden = true`** (2 Mumbai, 2 Delhi NCR, 1 Bengaluru, 1 Goa) storing realistic internal `price_rupees` so `listings_public` masking can be verified visually
- **96 `listing_photos` rows** (2 per listing: `01` and `02`, full + thumb paths) so invariant I5 (`>= 2` photos) holds once image assets are uploaded. Agents can add up to 6 more photos per listing (max 8).
- **3 buyer inquiries**, **1 Mumbai owner request**, and **5 leads**:
  - Inquiry 1 (verified buyer → Mumbai 1): `charged` (`-5` credits)
  - Inquiry 2 (unverified buyer → Delhi 1): `unverified` (`0` credits, flagged)
  - Inquiry 3 (same verified buyer + same listing within 7 days → Mumbai 1): `duplicate` (`0` credits, flagged)
  - Owner request (Mumbai Pali Hill bungalow) fanned out to both Mumbai approved agents as `vendor` leads:
    - Mumbai 1 (sufficient balance): `charged` (`-5` credits)
    - Mumbai 2 (low balance of `3` credits via adjustment): `unpaid` (`0` credits, delivered without blocking, balance never goes negative per ADR-005)
- **9 append-only `wallet_entries` rows**: `+50` initial `top_up` for every approved agent, `-47` demo `adjustment` on Mumbai 2, and `-5` `lead_charge` entries for charged leads.

### Demo Accounts & Resulting Seeded Balances

No passwords are stored in this repository (invariant I2).

| Email | Role | Email Verified | Agency / Purpose | Net Wallet Balance |
|---|---|---|---|---:|
| `demo.admin@monument.example` | `admin` | Yes | Platform admin (approvals & totals) | — |
| `demo.agent.mumbai1@monument.example` | `agent` | Yes | Malabar Crest Advisory (Mumbai) | 40 credits |
| `demo.agent.mumbai2@monument.example` | `agent` | Yes | Worli Terrace Partners (Mumbai, low balance) | 3 credits |
| `demo.agent.delhi1@monument.example` | `agent` | Yes | Lutyens & Oak Realty (Delhi NCR) | 50 credits |
| `demo.agent.delhi2@monument.example` | `agent` | Yes | Jor Bagh Private Estates (Delhi NCR) | 50 credits |
| `demo.agent.bengaluru1@monument.example` | `agent` | Yes | Indiranagar Heritage Estates (Bengaluru) | 50 credits |
| `demo.agent.goa1@monument.example` | `agent` | Yes | Mandovi Villa Collective (Goa) | 50 credits |
| `demo.agent.pending@monument.example` | `buyer` | Yes | Pending applicant: Deccan Crown Residences | 0 credits |
| `demo.buyer@monument.example` | `buyer` | Yes | Verified buyer (charged + duplicate inquiries) | — |
| `demo.buyer.unverified@monument.example` | `buyer` | No | Unverified buyer (flagged inquiry demo) | — |
| `demo.owner@monument.example` | `owner` | Yes | Private owner (Mumbai Vendor Lead fan-out) | — |

Expected `get_admin_overview_totals()` values right after running `seed.sql`:
`pending_agents = 1`, `pending_listings = 3`, `published_listings = 42`, `approved_agents = 6`, `total_leads = 5`.

## 1. Running `seed.sql`

### Local Supabase CLI

`supabase/config.toml` already configures `sql_paths = ["./seed/seed.sql"]`:

```powershell
supabase db reset
```

Running `seed.sql` directly twice against an already-migrated database is safe and idempotent:

```powershell
psql "$env:DATABASE_URL" -f supabase/seed/seed.sql
psql "$env:DATABASE_URL" -f supabase/seed/seed.sql
```

### Remote Supabase Project (SQL Editor)

1. Apply all migrations in `supabase/migrations/` in filename order.
2. Open the Supabase Dashboard SQL Editor and run the contents of `supabase/seed/seed.sql`.
3. Optionally re-run it once to confirm zero errors and no duplicate rows.

> **Why `seed.sql` inserts listings as `draft` first:** `enforce_listing_rules()` rejects direct `INSERT` with status `pending_review` or `published` because photos cannot exist before the listing row exists. `seed.sql` inserts all 48 rows as `draft`, inserts the 96 `listing_photos` rows, and then transitions rows from `draft` to `published`, `pending_review`, or `rejected` (guarded by `WHERE status = 'draft'` for idempotency).

## 2. Setting Passwords for Demo Auth Users (No Passwords in Repo)

`seed.sql` creates `auth.users` rows with `encrypted_password = ''`. That lets local/demo foreign keys and RLS checks work immediately, **but those stub accounts cannot sign in until you assign passwords outside the repo**:

- **Remote Supabase Dashboard:** Go to **Authentication → Users**, pick the seeded user, and use **Send password recovery** or update the user via your private Supabase Auth Admin tool / CLI script reading a password from your local environment (never commit it).
- **Local dev / Maestro testing:** Keep demo passwords in your local shell environment only (for example, `$env:MONUMENT_DEMO_PASSWORD`) and pass them into Maestro via env vars (`AGENTS.md`). Never write them into `.sql`, `.json`, `.md`, `.yaml`, or `.env.example` files.
- **Keep `demo.buyer.unverified@monument.example` unconfirmed** (`email_confirmed_at = NULL`) so the unverified-lead flow remains testable.
- If you instead prefer creating users through the Auth Admin API *before* running `seed.sql`, supply the exact deterministic UUIDs from `manifest.json` so `ON CONFLICT (id) DO NOTHING` preserves your existing Auth credentials and `seed.sql` updates their roles and populates the rest of the tables.

## 3. Uploading Listing Photo Assets

`listing_photos` rows point to deterministic object paths inside the public-read `listing-photos` Storage bucket:

```text
listing-photos/{agent_id}/{listing_id}/01.jpg        # full, <= 400 KB, ~1600px longest edge
listing-photos/{agent_id}/{listing_id}/01_thumb.jpg  # thumb, <= 60 KB, ~480px longest edge
listing-photos/{agent_id}/{listing_id}/02.jpg
listing-photos/{agent_id}/{listing_id}/02_thumb.jpg
```

Until those objects are uploaded, photo URLs return 404 from Storage and the UI should fall back cleanly to its placeholder state.

Steps to populate real demo images:

1. Source free-to-use stock photographs (with verified licences) or original AI-generated architectural images containing no identifiable people, licence plates, or brand logos.
2. Do **not** copy raw uncompressed Stitch PNG exports (~1.5–2.2 MB each) directly into the bucket. Resize and compress each image to the spec above (JPEG).
3. Upload each full + thumbnail pair to the exact `storage_path` and `thumb_path` listed in `manifest.json` (via Supabase Dashboard **Storage → listing-photos**, or a local upload script using your own session/credentials outside the repo).
4. Record every image's verified **Source** and **Licence** in `PHOTO_MANIFEST.md` (replacing `PENDING_ASSET`).

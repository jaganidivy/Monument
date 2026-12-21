# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Stack

Expo + React Native + TypeScript (Android only) with Supabase free plan (Auth, Postgres, Storage). Phases 1–2 run in Expo Go; Phase 3 map view uses a local development build (`npx expo run:android`). Zero spend, no custom server, no app-store publishing.

## Users

Each account holds exactly one role:

- **Buyer (primary):** Domestic Indian HNI buyers and NRI buyers browsing luxury homes (roughly ₹5 crore and above) across Mumbai, Delhi NCR, Bengaluru, and Goa. Signed-out visitors can browse published listings; sign-in is required to save listings or send inquiries.
- **Agent / agency:** Verified professional sellers with an approved Business Account who create/edit listings, track simple stats, manage a lead inbox, and use a simulated-credit lead wallet.
- **Private owner:** Homeowners seeking representation who submit a "Sell your home" request, routed to approved agents in their city as a Vendor Lead.
- **Admin:** Approves agents and listings, views all leads, and monitors platform totals.
- **Context note:** Course/personal submission using fictional sample data only (no real agencies, listings, payments, or users).

## Product Purpose

Monument is an Indian luxury real-estate mobile marketplace modelled on JamesEdition's workflow. It is a neutral platform, not a broker, and not a checkout app. The core product is the **in-app inquiry** from a buyer to a verified agent (and the **Vendor Lead** from a private owner to matching-city agents).

Success means the full end-to-end demo path works calmly and reliably from a clean database: agent lists → admin approves → buyer searches and submits an inquiry → lead lands in the agent's inbox; owner request arrives as a labelled Vendor Lead.

## Positioning

A private-collection marketplace rather than a crowded classifieds portal: verified professional sellers only, calm gallery-like presentation, Indian luxury conventions (₹ lakh/crore, sq ft/sq yd, "Price on request", NRI-aware copy), and database-enforced rules on a zero-spend stack.

## Operating Context

- Android phones only (emulator / local APK hand-over + screen recording fallback).
- Material 3 navigation and OS behavior underneath brand theming: bottom navigation bar (compact width, 3–5 destinations), predictive system Back gesture, edge-to-edge window insets (status bar, navigation bar, display cutout, IME), 48×48 dp touch targets, `sp` text scaling.
- Next design step: screen generation in Stitch (Prompt B).

## Capabilities and Constraints

- **Phase 1 (core):** Four-role auth, listing creation with 2–8 compressed photos, admin approvals, buyer search/filter/detail, in-app inquiry → lead inbox (with duplicate & verified-email flags), owner "Sell your home" → Vendor Lead.
- **Phase 2:** Saved properties, simple agent stats (views, saves, leads), simulated-credit lead wallet (append-only ledger, never negative, unpaid leads still delivered flagged), checklist-based listing quality score.
- **Phase 3 (if time remains):** Map view (MapLibre + OpenFreeMap tiles, local dev build), saved searches with in-app notifications (bell icon, computed on read), formula-based demo valuation estimate.
- **Hard product rules:**
  - **In-app inquiry only (C7, I8):** No in-app chat, no Call button, no WhatsApp button, no agent phone/email exposed to buyers.
  - **Sales only:** Drop `Buy / Rent / New` tabs; listings are luxury sales.
  - **Indian market & formatting:** Mumbai, Delhi NCR, Bengaluru, Goa. Prices in `₹` lakh/crore (stored as `bigint` rupees); area in sq ft / sq yd (stored in sq ft). Listings with hidden prices render `"Price on request"`.
  - **Signed-out browsing:** Allowed for published listings only (through masked read path); actions require sign-in.
  - **Theme (dual mode, system default):** Supports both **Light** (warm ivory & charcoal) and **Dark** (deep charcoal & soft ivory) themes, defaulting to the user's Android system appearance (`userInterfaceStyle: "automatic"`). Material You dynamic color remains disabled. *(Supersedes the earlier light-only choice.)*
  - **Monochrome status tags:** Charcoal, taupe, and ivory neutrals only (no green, blue, or red status dots). Error states use the single muted error role defined in `docs/screens/Design System.md`.
  - **Zero spend & sample data only (C1, C5, I19):** Flag fictional demo data clearly; no real payment code.
  - **Unverified naming:** "MONUMENT Estates" is a concept name; domain (`monumentestates.in`, `monumentprivateestates.com`), Instagram, and trademark availability remain unverified.

## Brand Commitments

### Personality & Voice
- **Theme in 5 words:** Premium, simple, bold, elegant, permanent.
- **Feeling:** Calm, impressed, confident — like a private gallery, a luxury hotel lobby, an auction-house catalogue, and a premium architecture studio combined.
- **Tone of voice:** Restrained editorial. Short, calm, understated sentences for headlines and narrative copy; plain, clear labels for forms, specs, empty states, and errors. NRI-aware copy (INR lakh/crore, city/locality context).

### Exact Colors (Dual Theme — Light & Dark, System Default)
Source of truth: `docs/screens/Design System.md`. Default follows the user's OS system theme (`useColorScheme()` / `userInterfaceStyle: "automatic"`). Material You dynamic color is disabled.

- **Light palette (default on light OS):**
  - Primary (text, CTAs, active controls): Charcoal `#232323` (`on-primary: #FBF8F2`)
  - Background / surface: Warm ivory `#F3EEE6`
  - Surface container (cards, inputs, bottom bar): Soft ivory white `#FBF8F2` (higher steps: `#EFE8DC`, `#E7DFD1`)
  - Accessible secondary text (`on-surface-variant`): `#5E574E`
  - Accent / hairlines: Warm taupe `#A79B8D` (decorative / fine lines only), `outline: #7A7167`, `outline-variant: #DDD4C6`
  - Error (muted): `#7A3E36` (`error-container: #EFE0DC`, `on-error-container: #4E231D`)
- **Dark palette (default on dark OS):**
  - Primary (CTAs, active controls): Soft ivory white `#FBF8F2` (`on-primary: #1C1C1C`)
  - Background / surface: Deep charcoal `#1C1C1C`
  - Surface containers: `#232323` (`low`), `#2B2A28` (default)
  - Primary text (`on-surface` / `on-background`): Warm ivory `#F3EEE6`
  - Secondary text (`on-surface-variant`): `#B8AEA2`
  - Outline: `#A79B8D`, `outline-variant: #3A3835`
  - *(Note: `Design System.md` does not yet define explicit dark `error`, `secondary-container`, or `surface-container-high` tokens; add and verify contrast at scaffold time.)*
- **Status tags & badges:** Monochrome charcoal / taupe / ivory neutrals only (no green, blue, or red dots).

### Exact Fonts
- **Headings / Display:** Playfair Display (high-contrast serif, upright + italic emphasis word). Used for the MONUMENT wordmark, page titles, property names, large editorial prices, and editorial headings.
- **Body / UI / Tabular specs:** Inter (clean neutral sans-serif, `tabular-nums` for prices, specs, filters, and counts). Used for navigation, buttons, filters, forms, descriptions, labels, and small UI prices.

### Visual Direction
- **Wordmark:** Font-only luxury lockup — high-contrast serif `MONUMENT` with its refined `M`, fine horizontal rule beneath, widely letterspaced uppercase sans-serif `ESTATES` below.
- **Photography:** Large full-bleed property photography in warm evening / golden-hour light. Calm architectural compositions (pools, terraces, gardens, sea/city views, refined interiors) matching luxury hotel or architecture magazines.
- **Layout grammar:** Generous whitespace, thin hairline dividers, calm readable cards, minimal badges, single clear primary action per screen.
- **Navigation (buyer, compact Android):** Bottom navigation bar (`Home`, `Search`, `Saved` [P2], `Account`); separate role-segmented experiences for Agent, Private Owner, and Admin (not yet mocked up).

### Anti-References (What Monument Must Never Look Like)
- **Banned colors:** Gold, bright blue, bright green, red, purple, neon colors, heavy gradients, emerald or burgundy as the main brand color, harsh pure white everywhere, colorful startup-style accents, or colored status dots (even muted green/blue).
- **Banned visual clichés:** Roofs, keys, crowns, buildings, skylines, decorative monogram flourishes, extra symbols, or the earlier black architectural `M` / "PRIVATE ESTATES" logo direction.
- **Banned interface types:** Classifieds sites, generic real-estate portals, startup templates, discount property websites, colorful marketplaces, crowded broker listing pages, badge overload, small photos, messy cards, loud buttons.
- **Banned interactions:** In-app chat, Call buttons, WhatsApp buttons, online checkout, "online / responds within an hour" presence dots, `Buy / Rent / New` intent toggles, Material You dynamic color.
- **Banned photography:** People posing, agent selfies, logos or watermarks, fisheye distortion, dark blurry images, cluttered rooms.

## Reference Breakdown

### Logo (from `00-design-brief.md` and screenshot headers)
- **Source gap:** The four standalone logo files named in `00-design-brief.md` (`workspace/imagine_media/*.webp`) are **not present in this repository**. Only the rendered header lockup in screenshots `01`, `02`, and `05` was available to inspect.
- **Taken:** Standalone refined high-contrast serif `M` paired with widely tracked uppercase `MONUMENT` / `ESTATES` wordmark, fine proportions, zero icon/symbol decoration, charcoal ink on warm ivory.

### `monument-mobile-20x9/01-home-20x9.webp` — Home
- **Taken:** Header lockup + bell notification icon (Phase 3 alerts); rounded search pill with trailing filter button; two-line editorial Playfair headline with italic emphasis word (*character*) + understated subtitle; large rounded full-bleed hero card with bottom dark gradient scrim and diagonal arrow affordance; 2-column Featured Properties preview with `VIEW ALL →`; quiet 4-item bottom navigation bar (`Home`, `Search`, `Saved`, `Account`).
- **Adjusted / dropped:** Replaced European locations, `$12,500,000` / `$8,900,000`, and `m²` with Indian markets (`Mumbai`, `Delhi NCR`, `Bengaluru`, `Goa`), `₹` crore/lakh, and `sq ft` / `sq yd` (plus `"Price on request"` support).

### `monument-mobile-20x9/02-search-filters-20x9.webp` — Search & Filters
- **Taken:** Editorial title (*residence*), clean grouped filter chips (Location, Bedrooms, Bathrooms, Property type) with `Clear` links, range slider with Min/Max display boxes, dark charcoal pill primary CTA (`Show 24 homes`), consistent header and bottom bar.
- **Adjusted / dropped:** Dropped `Buy / Rent / New` intent pills (sales only). Replaced European locations, `$1M–$20M` range with Indian cities and `₹ Cr` ranges (remember: price-range filters must ignore `price_hidden` listings per I11).

### `monument-mobile-20x9/03-search-results-20x9.webp` — Search Results
- **Taken:** Back arrow + city-scoped editorial headline (`Luxury homes in` *Mumbai*), result count subtitle, compact `Filter` and `Sort` outlined pills, `List | Map` segmented control (Map gated to Phase 3), generous full-bleed listing cards with large Playfair price, uppercase locality label, location pin, and tabular Inter specs row.
- **Adjusted / dropped:** **Dropped `Message` and `Call` buttons** (replace with a single in-app `Send inquiry` action per C7/I8). Replaced `m²` with `sq ft` / `sq yd`.

### `monument-mobile-20x9/04-property-detail-20x9.webp` — Property Detail
- **Taken:** Full-bleed swipeable gallery with floating back/share/save buttons and `1 / N` counter; location line, Playfair title with italic emphasis, large price (or `"Price on request"`); clean hairline-separated 3-column specs bar; `About` with expandable `Read more`; 2-column line-icon `Features` grid; quiet advisor card with agency/agent identity (fictional, no contact details exposed); sticky bottom action bar.
- **Adjusted / dropped:** **Dropped `Message`, `Call`, and `WhatsApp` sticky buttons** (replace with a single primary charcoal `Send inquiry` button). **Dropped green online dot / "Typically responds within an hour"**. Replaced Marbella/USD/`m²` with Indian city/INR/`sq ft`.

### `monument-mobile-20x9/05-saved-homes-alerts-20x9.webp` — Saved Homes & Alerts (Phase 2 / Phase 3)
- **Taken:** Editorial title (*residences*), clean underline tab bar (`Saved`, `Alerts`, `Enquiries`), calm horizontal-photo saved cards with `Remove` and open-arrow affordance, `Saved alerts` section with `MANAGE` link and clean toggle row (already demonstrates Indian copy: `Mumbai · ₹10 Cr+ · 4+ beds`).
- **Adjusted / dropped:** **Replaced green/blue dots** on `Price updated` and `New photos added` pills with monochrome charcoal/taupe styling (no colored status dots). Replaced European/USD/`m²` examples with Indian listings. Note phase gating: `Saved` is Phase 2; `Alerts` is Phase 3.

## Evidence on Hand

- `docs/project.md` — product scope, roles, rules, phases, free-tier notes.
- `docs/architecture.md` — constraints (C1–C12), RLS table, invariants (I1–I19), decision log.
- `docs/screens/Design System.md` — finalized Stitch design tokens (light + dark palettes, Playfair Display + Inter scale, spacing, radii, motion).
- `docs/screens/INDEX.md` — index mapping all 36 Stitch screen folders (`code.html` + 29 reference `images/*.png`) across `batch-01-auth-buyer-p1/` through `batch-04-p2-p3-states/` to planned Expo Router routes.
- `monument-mobile-20x9/00-design-brief.md` and `01`–`05` `.webp` — earlier buyer concept brief and mockups (superseded where they conflict with `PRODUCT.md` or `docs/screens/`).
- **Missing assets (do not fabricate):** standalone logo source files (`workspace/imagine_media/*.webp`), `@components/*.html` sticker sheets referenced in `Design System.md`, real testimonials/press/analytics.

## Product Principles

1. **Inquire, never negotiate in the app.** Keep discovery calm and route every buyer intent through one validated in-app inquiry form; route private owners through Vendor Leads.
2. **Restraint signals value.** Generous ivory space, large photography, hairline dividers, and monochrome charcoal/taupe chrome let the homes carry the screen.
3. **Database truth, Indian reality.** Every price, area, role, and visibility rule matches Indian luxury conventions and is enforced by Postgres, never hidden behind UI tricks.
4. **Build in phases, verify on Android.** Ship the buyer/agent/owner/admin Phase 1 flow cleanly in Expo Go before layering Phase 2 (saved/stats/wallet/quality) or Phase 3 (map/alerts/valuation).

## Accessibility & Inclusion

- Minimum **48×48 dp** touch targets with at least 8 dp spacing on all tappable controls.
- Use **`sp` units** for text so system font scaling works without clipping titles, prices, or chips.
- Reserve Warm taupe `#A79B8D` for subtle dividers, borders, and decorative accents; use Charcoal `#232323` (or higher-contrast dark neutrals) for readable body text and interactive labels on Warm ivory `#F3EEE6` / Soft ivory white `#FBF8F2`.
- Honor Android edge-to-edge window insets, system Back gesture, and Reduce/Remove animations setting.
- Keep stable `testID` / accessibility labels on every interactive element (supports screen readers and Maestro verification).

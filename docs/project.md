# Monument: Indian luxury real-estate mobile app (modelled on JamesEdition)

Status as of 21 Dec 2026: structure and scope decided; technology stack chosen (Expo with React Native, Supabase free plan); technical rules written down in `architecture.md`; lead, role, browsing and photo rules decided (sections 3, 4, 6, 9).

Companion file: `architecture.md` holds the technical shape, constraints, invariants and decision log. This file says what to build; that file says how. If they disagree, fix both the same day.

How to read this file: "Decided" means the owner confirmed it. "Suggested" means an idea from the AI assistant that the owner accepted or has not yet rejected. "Open" means not decided.

---

## 1. What the project is

Monument is a mobile app for the Indian luxury real-estate market that copies the workflow of JamesEdition, a global luxury property marketplace. Verified professional sellers list premium properties, buyers search and send inquiries, and private owners can ask to be matched with an agency.

- Purpose (Decided): a personal project for a college or course submission. It is not a live platform for real users and will not use real agencies, real listings or real payments.
- The course has no specific feature or technology requirements (Decided).
- Builder: one person working alone, with a few weeks of time (Decided).
- Budget (Decided): zero. Only free services and tools may be used. No paid plans, no billing accounts, no paid SMS.
- Platform (Decided): mobile app only. A web app is not planned.

## 2. Reference model: how JamesEdition works (research summary)

JamesEdition is a three-sided marketplace and a neutral platform, not a broker.

- Buyers search, save and send inquiries.
- Professional sellers (agencies, brokers, developers) hold a verified Business Account and publish listings. Private owners cannot publish standard listings directly.
- Private owners submit a property through a "Sell your home" form. The platform passes it to relevant agencies as a "Vendor Lead".
- Sellers have company and agent profiles, listing creation (manual or bulk feed), a lead inbox with routing, and performance numbers.
- A Listing Quality Index scores a listing from 0 to 100 on completeness.
- Revenue there is subscriptions and paid promotion, not a sales commission. (This project uses pay-per-lead instead; see section 6.)

Important: that research is a dated snapshot of public information. Details marked "verify" in the source report were not confirmed, so none of them should be treated as required behaviour.

## 3. Users and roles (all four are in scope, Decided)

Each account has exactly one role (Decided). Someone who wants to be both a buyer and an owner uses two accounts.

| Role | Purpose | Main actions |
|---|---|---|
| Buyer | Find a property | Search and filter, view property detail, save properties, send in-app inquiry |
| Agent or agency | Sell properties and get leads | Add and edit listings (draft or publish), see lead inbox, view simple stats, use lead wallet |
| Private owner | Find an agency to sell a property | Submit a "Sell your home" request, which agents receive as a Vendor Lead |
| Admin | Run the platform | Approve agents, approve or reject listings, view all leads, see platform totals |

## 4. Core rules carried over from JamesEdition

- Only approved agents or agencies can publish listings (Decided: verified professionals only at launch).
- A listing needs at least two photos.
- One agent per listing.
- Price can be hidden and shown as "Price on request".
- Owners cannot publish directly; their request arrives as a clearly labelled Vendor Lead.
- Buyers contact sellers through an in-app inquiry form only (Decided). No in-app chat, no call or WhatsApp buttons.
- Signed-out visitors can browse published listings (Decided). Sending an inquiry, saving, and every other action needs a sign-in.
- Editing a published listing does not need admin re-approval (Decided). A published listing must always keep at least two photos and its single agent.

## 5. Market scope

- Regions (Decided): Mumbai, Delhi NCR, Bengaluru, and Goa or other luxury and holiday markets. Since there is no real supply, these hold sample data.
- Luxury threshold (Decided): roughly Rs 5 crore and above.
- India-specific points to reflect in the design: prices in lakh and crore, area units (sq ft, sq yd), and possibly NRI buyers.
- Possible regulation: RERA registration rules for agents and projects exist in India and vary by state. For a course project with sample data this is likely a note in the documentation, not a feature. The owner should verify details; the AI assistant is not a lawyer.

## 6. Lead and revenue model

- Revenue model (Decided): pay per lead.
- Billable lead rule (Decided): a lead counts when the buyer's email is verified and it is not a duplicate (same buyer, same listing, within 7 days). Phone/SMS verification was rejected because SMS costs money.
- Non-billable leads (Decided): a lead that is unverified or a duplicate is still delivered to the agent, shown with a flag, and not charged.
- Not enough credits (Decided): if the agent's wallet is short, the lead is still delivered, flagged as unpaid, and nothing is charged. The wallet never goes negative and delivery is never blocked.
- Vendor Leads (Decided): a private owner's request goes to every approved agent in the owner's city, always labelled "Vendor Lead", and is charged like other billable leads. Each agent gets their own lead.
- Payments (Suggested, accepted): the lead wallet is simulated credits only. No real payment processing.

## 7. Features and phases

Phase 1, core flow (must have)
- Login with the four roles.
- Agent adds a listing with photos; admin approves agent and listing.
- Buyer searches, filters, opens a property and sends an inquiry.
- Inquiry arrives in the agent's lead inbox.
- Owner "Sell your home" form arrives as a Vendor Lead.

Phase 2, strengthen the demo
- Saved properties.
- Simple agent stats (views, saves, leads).
- Lead wallet counter.
- Listing quality score for agents (checklist-based).

Phase 3, if time remains
- Map view of properties.
- Saved searches with in-app notifications.
- Valuation estimate.

The owner asked for all of the extras; the phasing is a suggestion to keep the scope realistic for one person in a few weeks.

## 8. Decisions on specific features

- Saved-search alerts (Decided): in-app notifications only (a bell icon with new matches). Real push notifications are optional and not planned.
- Valuation estimate (Decided): a simple formula based on average price per sq ft by city and property type, calculated from the sample listings, and clearly labelled as a demo estimate. Real comparable data is not free.
- Map view (Suggested): use MapLibre, because Google Maps needs an API key and a billing account. Map tiles (Decided): OpenFreeMap, a free public vector-tile service with no API key or registration. It is provided as-is, so keep its address in one setting and show OpenStreetMap attribution.

## 9. Data the app will store

Users and roles, agencies, listings with photos, saved items, inquiries and leads, owner requests (Vendor Leads), lead wallet entries, notifications.

## 10. Free-tier findings so far (to re-check before relying on them)

- Supabase free plan: includes 1 GB of file storage; free projects pause after about one week of inactivity; limit of 2 active projects. Plan the demo so the project is opened shortly beforehand.
- Firebase: Cloud Storage usage appears under the paid Blaze plan, which needs a billing account, so Firebase Storage conflicts with the zero-spend rule. Cloud Messaging is listed as a no-cost product.
- MapLibre (Flutter and React Native libraries): open source, no vendor account or API key needed to start.
- Google Maps mobile SDK: requires an API key and a billing account on file, so avoid it.
- Photo storage: compress images and cap photos per listing to stay inside free storage.
- Photo and sample-data limits (Decided): at most 8 photos per listing, about 400 KB each (compressed on the device), and 40 to 60 sample listings across the four regions. That is roughly 200 MB of the 1 GB free storage.
- Stock photos: check the license of any image used in a submission.
- App store publishing involves fees (as far as the AI assistant knows, to be confirmed), so the plan is to share an installable file or use an emulator for the demo.

## 11. Technology decisions

Decided: React Native with Expo for the mobile app, and the Supabase free plan for the backend (login, Postgres database, photo storage). Alternatives considered and set aside: Flutter (owner has not used it), plain React Native CLI (does not make builds easier), Appwrite, Convex and Firebase.

Notes behind the decision:
- The owner has used Expo and likes it for testing (Expo Go), but found producing APK and iOS packages hard. Suggested fix: build the Android APK on the owner's own computer with `npx expo prebuild` and Gradle `assembleRelease`, or `eas build --local`, instead of relying on Expo's free cloud builds (limited number per month, slow queue).
- Map libraries with native code, such as MapLibre, probably do not run in Expo Go and need a one-time development build. So build Phases 1 and 2 in Expo Go and move to a development build only for the map in Phase 3.
- Platform (Decided): Android only. iOS would only work for testing, since building needs a Mac and installing on real iPhones likely needs a paid Apple developer account.
- Email verification (Decided): Supabase's built-in email sender is test-only (about 2 emails per hour, only to team addresses), so use custom SMTP through a dedicated new Gmail account with an app password (Gmail personal limit is about 500 messages per day; needs 2-Step Verification; no domain needed). Settings in Supabase: host smtp.gmail.com, port 587 (STARTTLS) or 465, username and sender both the full Gmail address, password the 16-character app password. After enabling custom SMTP Supabase limits sending to 30 emails per hour by default, which can be changed. Fallback if Google blocks the account: turn off email confirmation and simulate the "verified" flag, keeping the duplicate check. Other options rejected: Brevo (rewrites free-address senders unless a domain is authenticated), Resend (expects an owned domain), Cloudflare (only sends to verified own addresses).
- Supabase can search properties within a map area using the PostGIS extension.
- Supabase free projects pause after about a week of inactivity, so open the project before any demo.

## 12. Open items

Settled on 21 Dec 2026:
- Hand-over (Decided): an installable Android file (APK) built on the owner's computer, plus a screen recording of the demo as a fallback.
- Sample data (Decided): the AI assistant generates the 40 to 60 fictional listings into a seed file for the owner to review. Photos are a mix of free stock (Pexels, Unsplash) and AI-generated images. Every image's source is recorded; avoid identifiable people and brand logos.
- Map tiles (Decided): OpenFreeMap (see section 8).

Still to do:
1. Set up the Gmail SMTP sender in Supabase (see section 11) and test it with a second email address. Status: not started.

## 13. Working notes for any AI assistant reading this

- Read `architecture.md` as well as this file before changing structure, data or security rules.
- Ask before assuming. The owner prefers being asked questions where gaps exist.
- Never recommend a paid service or anything that requires a billing account or card.
- Keep scope realistic for one builder in a few weeks.
- Keep the JamesEdition workflow as the reference, but do not treat unverified details from the research as requirements.

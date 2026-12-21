---
name: "Monument Estates"
description: "Editorial luxury real-estate design system built on warm ivory surfaces, deep charcoal ink, warm taupe hairlines, Playfair Display serif headings, and Inter UI typography."
---

## Overview

Monument Estates is an editorial luxury property collection for India's premier residential market (Rs 5 crore and above across Mumbai, Delhi NCR, Bengaluru, and Goa). The system evokes the calm permanence of a private gallery, luxury hotel lobby, and architectural monograph. Generous warm ivory whitespace, full-bleed golden-hour photography, crisp hairline dividers, and restrained high-contrast serif typography replace noisy portal badges and bright marketplace accents.

The primary experience is light-mode warm ivory (`#F3EEE6` and `#FBF8F2`) with charcoal (`#232323`) ink and deep charcoal (`#1C1C1C`) reserved for primary actions, active states, and dark editorial bands.

## Colors

The palette is strictly restrained to warm ivory, soft ivory white, charcoal, deep charcoal, and warm taupe/stone. No gold, bright blue, bright green, red, purple, neon hues, heavy gradients, or pure harsh `#FFFFFF` fills are used.

- **Primary (`#232323`)**: Charcoal ink for primary CTAs, active filter pills, and primary typography. Paired with soft ivory white (`#FBF8F2`) text on dark buttons.
- **Warm Taupe (`#A79B8D`)**: Subtle architectural hairlines, fine wordmark rules, and muted decorative accents only. For accessible secondary text on ivory, `on-surface-variant` (`#5E574E`) is used so contrast clears 4.5:1.
- **Background & Surface (`#F3EEE6`)**: Warm ivory canvas background.
- **Surface Container (`#FBF8F2`)**: Soft ivory white for elevated listing cards, input fields, and bottom navigation bar.
- **Dark Surface (`#1C1C1C`)**: Deep charcoal for dark editorial sections, overlays, and high-contrast containers.

```yaml
colors:
  warm-taupe: "#A79B8D"
  deep-charcoal: "#1C1C1C"
  soft-ivory: "#FBF8F2"
  warm-ivory: "#F3EEE6"
  light:
    primary: "#232323"
    on-primary: "#FBF8F2"
    primary-container: "#1C1C1C"
    on-primary-container: "#F3EEE6"
    secondary: "#5E574E"
    on-secondary: "#FBF8F2"
    secondary-container: "#EAE3D7"
    on-secondary-container: "#232323"
    background: "#F3EEE6"
    on-background: "#232323"
    surface: "#F3EEE6"
    surface-container-lowest: "#FBF8F2"
    surface-container-low: "#FBF8F2"
    surface-container: "#EFE8DC"
    surface-container-high: "#E7DFD1"
    on-surface: "#232323"
    on-surface-variant: "#5E574E"
    outline: "#7A7167"
    outline-variant: "#DDD4C6"
    inverse-surface: "#1C1C1C"
    inverse-on-surface: "#FBF8F2"
    error: "#7A3E36"
    on-error: "#FBF8F2"
    error-container: "#EFE0DC"
    on-error-container: "#4E231D"
  dark:
    primary: "#FBF8F2"
    on-primary: "#1C1C1C"
    background: "#1C1C1C"
    on-background: "#F3EEE6"
    surface: "#1C1C1C"
    surface-container-low: "#232323"
    surface-container: "#2B2A28"
    on-surface: "#F3EEE6"
    on-surface-variant: "#B8AEA2"
    outline: "#A79B8D"
    outline-variant: "#3A3835"
```

## Typography

A disciplined dual-font editorial hierarchy pairs **Playfair Display** for architectural headings, property titles, and large editorial prices with **Inter** for navigation, filters, specs, forms, and body copy. Tabular numerals (`tnum`) are enabled for all Inter specs, prices in filter ranges, and lead counts.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair Display"
    fontSize: 44px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Playfair Display"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Playfair Display"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Playfair Display"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Playfair Display"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 1.2px
```

## Layout & Spacing

Mobile-first portrait Android layout (`390px` base width) with generous breathing room and a consistent `4px` / `8px` spatial grid. Page horizontal margins are `20px` (`page-margin`), cards use `16px`–`20px` internal padding, and major sections breathe with `24px`–`32px` vertical rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy is established through tonal surface stepping (`#F3EEE6` canvas → `#FBF8F2` soft ivory cards) and crisp `1px` hairline borders (`outline-variant: #DDD4C6`) rather than heavy drop shadows. Subtle ambient elevation is reserved only for floating photo controls and sticky action bars.

## Shapes

Architectural softness: full pill radii (`9999px`) for primary buttons, filter chips, and search bars; generous `16px`–`20px` radii for property cards and featured editorial frames; `12px` for form inputs and lead rows.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Calm, deliberate transitions that feel architectural and unhurried. State changes on chips, tabs, and buttons respond within `150ms` using `ease-out`; surface transitions use `250ms`. No bouncing, pulsing dots, or decorative loops.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Calm, architectural, and understated. Never urgent, promotional, or broker-noisy.
- **Currency & Units**: All Indian property prices in Lakh and Crore (`Rs 12.5 Cr`, `Rs 85 Lakh`, or `Price on request`). Area strictly in `sq ft` (e.g., `6,400 sq ft`).
- **Enquiry Rule**: Buyers contact agents exclusively via the `Send inquiry` flow. Never display chat, call, WhatsApp buttons, agent phone numbers, or agent email addresses.
- **Imagery & Demo Notice**: Full-bleed golden-hour luxury architecture and interiors with zero people, zero portraits, and zero watermarks. Clearly mark listings as illustrative demo data.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

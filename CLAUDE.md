# CLAUDE.md

Guidance for Claude (and any other contributor, human or AI) working in this repository. Read it before changing code. When a rule here conflicts with a habit, the rule wins.

## What this app is

**Order Tracker** is a free, offline-first Progressive Web App for personal shoppers: people who buy from Shein, Takealot, Temu, Amazon and other stores on behalf of clients, usually one big cart for many clients at once. It tracks clients, shipments, orders, payments, balances and delivery status, and shows money in, billed and profit by month and year.

- No server, no accounts, no tracking. All data lives in the browser's IndexedDB on the user's own device.
- The primary user is **not technical**. She uses one Android phone, one hand, often with poor connectivity. Every design decision should serve her first.
- Product spec: the PRD and the "decisions and data model" doc. Where they differ, the decisions doc wins. Their rules are summarised below.

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:5173) |
| Type check + production build | `npm run build` |
| Preview the build (tests the service worker) | `npm run preview` |
| Unit tests | `npm test` (Vitest, watch: `npm run test:watch`) |
| Lint | `npm run lint` (oxlint) |

Before you say a change is done: `npm run lint`, `npm test` and `npm run build` must all pass.

## Stack

- TypeScript (strict), React 19, Vite, React Router (HashRouter, so it works on any static host).
- Dexie 4 over IndexedDB, with `dexie-react-hooks` for live queries.
- `vite-plugin-pwa` (Workbox) for offline caching and the install manifest.
- Vitest + `fake-indexeddb` for tests.
- No UI framework and no CSS framework. Plain CSS with design tokens in `src/styles/tokens.css`.
- No charting library: the stats bar chart is a small hand-written SVG to keep the bundle light.

Do not add a dependency without a clear reason written in the PR. Every kilobyte costs load time on a mid-range Android phone (target: first load under 2 seconds).

## Folder layout

```
src/
  domain/     Pure logic. No React, no Dexie, no DOM. Fully unit tested.
    types.ts      Record types (the data model)
    money.ts      Integer money maths, rounding, conversion, formatting
    calc.ts       Amount due, balances, credit, shipment profit, stats
    allocate.ts   Splitting a payment across a client's orders
    currency.ts   Currency list and region defaults
  data/       The only code that touches storage.
    repository.ts Repository interface (the contract the UI depends on)
    db.ts         Dexie schema and migrations
    dexieRepository.ts  The IndexedDB implementation
    index.ts      Exports the active repository and the `useLive` hook
    backup.ts, csv.ts, demo.ts
  lib/        Browser helpers: crypto (PIN, backup), photos, share, platform detection, format,
              install.ts (supported browsers, install steps), feedback.ts (vibration, form errors)
  ui/         Reusable components (components.tsx), icons, toast (useSave/useSafe/useToast in toastContext.ts)
  screens/    One file per screen
  app/        App shell, routing, lock gate, settings context, statement and credit helpers
  styles/     tokens.css, global.css, motion.css (all animation), fonts.css (bundled Manrope)
```

The user guide lives in `public/guide.html`, with its pictures in `public/guide/` and the PDF made from the same page.

**When a screen, label or flow changes:** update the guide's words, then retake the pictures and the PDF with `scripts/make-guide-shots.mjs` and `scripts/make-guide-pdf.mjs` (the first one explains the setup). Rebuild between the two.

**Icons:** never edit the image files in `public/` by hand. Change the drawing in `scripts/make-icons.mjs` and run `npm run icons`; it also writes the iPhone launch screen tags in `index.html`. Keep artwork in maskable icons inside the central 80%.

**Publishing:** every push to `main` goes live at https://iamrobbiejr.github.io/order-tracker/ through `.github/workflows/deploy.yml`, if lint, tests and the build pass. Treat `main` as production.

**Releases:** bump `version` in `package.json` and `package-lock.json`, move "Unreleased" in the changelog, and update the version named at the end of the guide. `AppVersion` shows the number in the app.

## Coding rules

1. **One data-access layer.** Screens and components never import Dexie or `db.ts`. They call the repository (`repo.*`) and read with `useLive(() => repo.something())`. This is what lets a fork swap IndexedDB for Supabase, PocketBase or a REST API without touching the UI.
2. **Domain logic is pure.** Anything that computes money, balances, profit or stats lives in `src/domain` and takes plain data in and returns plain data out. Write a unit test for every rule you add or change.
3. **Computed values are never stored.** Amount due, order balance, client credit, billed, costs and profit are always derived. The only stored "results" are frozen conversions and frozen rounded amounts listed in the money rules below.
4. **Every record** has `id` (UUID v4 from `crypto.randomUUID()`), `createdAt`, `updatedAt` (ISO strings) and optional `deletedAt`. Deletes are soft (tombstones) so a future sync can see them. Queries filter out tombstoned rows.
5. **Schema changes** bump the Dexie version in `db.ts` with an upgrade function, bump `SCHEMA_VERSION`, and teach `backup.ts` to restore older backups. Never edit an old version block.
6. **TypeScript:** no `any`, no non-null `!` unless the line above proves it, no enums (the project uses `erasableSyntaxOnly`; use string-literal unions and `as const` objects).
7. **Components:** function components and hooks only. Keep screens readable: if a file passes ~300 lines, split out components.
8. **Strings the user sees** are plain, friendly English with no jargon. Say "Still owed", not "Outstanding receivables". Say "Money in", not "Revenue".
9. **Errors:** never fail silently. Show a friendly message in a toast or inline, and keep the user's typed input.
10. **Privacy:** never add analytics, remote fonts, CDNs or any network call at runtime. The app must work with the network off after the first visit.
11. **Accessibility:** every input has a visible label, every icon-only button has `aria-label`, colour is never the only signal, and focus is visible.
12. **Commits:** small, focused, present tense ("Add payment allocation editor"). Update `CHANGELOG.md` under "Unreleased" for anything a user would notice.

## Money rules (do not break these)

All money is an **integer in minor units** (cents). Never use floating point for an amount. Percentages are **basis points** (10% = 1000). Exchange rates are plain numbers with up to 6 decimals.

1. **Only two amounts are ever rounded to the rounding step**: the service fee and a percentage discount. The step is set in Settings: 1, 5 or 10 whole units (100, 500 or 1000 minor units), default 1. Rounding is **half up**.
2. **Fee** = cart total × fee percent, rounded half up to the step. Typing a fee by hand sets `feeOverridden`; a later cart change keeps her number and offers "Recalculate?".
3. **Discount** is applied after the fee. A percentage discount is a percentage of **(cart total + fee)**, rounded to the step. A flat discount is used as typed. A discount can never exceed cart total + fee.
4. **Amount due** = cart total + fee − discount − adjustments. It is never negative, and a partial-cancel adjustment can never lower it below what the client has already paid (items already bought keep their deposit).
5. **Cart totals, payments and costs are typed by hand and never rounded.**
6. **Conversions** (payment to order currency, payment to base, cost to shipment currency, shipment to base) use the rate typed by the user, are rounded half up to the cent, and the result is **frozen at save**. Old records never move when rates change.
7. **Store coupons are never passed to clients.** They lower the shipment's store cost, so the saving shows up as profit. Clients are never charged local delivery: the courier fee is a shipment cost only.
8. **Payments belong to a client**, not an order. Allocations split a payment across that client's orders (oldest shipment first by default, editable). Anything not allocated is the client's **credit**. A refund is a negative payment. Moving credit between orders means editing allocations, never a fake refund.
9. **Order balance** = amount due − sum of allocations (in order currency). Status: Paid in full, Part paid or Unpaid. "Overpaid" cannot happen: excess stays as client credit.
10. **Cancellations** are recorded so history stays visible:
    - Before purchase: order status Cancelled, it leaves Billed and Profit, its allocations are released to client credit, and she chooses "refund" (a negative payment) or "keep as credit".
    - After purchase: status Cancelled, a write-off adjustment clears the unpaid balance, payments already made are kept, and the item cost stays in the shipment.
11. **Currencies:** ZWL is never offered; Zimbabwe uses **ZWG** (ZiG). Default favourites are USD, ZAR and ZWG.

Worked example (ZAR, step 1): cart 1,234.50; fee 10% = 123.45, rounded to 123.00; subtotal 1,357.50; discount 5% = 67.88, rounded to 68.00; amount due 1,289.50. With step 10: fee 120.00, discount 70.00, amount due 1,284.50. This example is a unit test in `src/domain/money.test.ts`; keep it passing.

## Stats labels

| Label | Counts | Dated by |
| --- | --- | --- |
| Money in | Payments received minus refunds, in base currency | Payment date |
| Billed | Amount due on active orders, after adjustments | Shipment purchase date |
| Profit | Billed minus the shipment's costs (store, storage, delivery, other, minus store refunds) | Shipment purchase date |
| Still owed | Sum of positive order balances | Today |

Never call any of these "revenue" in the UI.

## Security and data safety rules

- The PIN is a **lock, not encryption**. It is hashed with PBKDF2-SHA-256, a 16-byte random salt and 600,000 iterations (Web Crypto). Never store or log the PIN itself.
- After 5 wrong PINs the keypad waits 30 seconds, doubling each time up to 5 minutes. It never wipes data on its own.
- "Forgot PIN" erases data only after the user types `ERASE`.
- The app relocks on every reload and after the relock time in the background (default 5 minutes).
- Backups are **encrypted by default** with a backup password (AES-GCM, key from PBKDF2), separate from the PIN. A plain backup is allowed with a clear warning.
- Restore replaces everything, only after confirmation.
- Demo mode uses a separate database (`order-tracker-demo`) so sample data never mixes with real records.
- On iPhone, in any browser, the app asks the user to Add to Home Screen first, because the browser can delete site data after a period without a visit and the tab and the installed app keep separate storage.
- Never write copy that names only one browser. Use `SUPPORTED_BROWSERS`, `browserName` and `installSteps` from `src/lib/install.ts`.
- The app calls `navigator.storage.persist()` on setup.
- Photos are resized to 1280 px on the long edge, JPEG quality 0.7, before saving.

## Design system

The look is **simple, calm and premium**: soft grey background, white rounded cards, one teal brand colour, and coral used sparingly to draw the eye to what matters (money owed, the main action).

### Colour (60 / 30 / 10)

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| 60% base | `--fog` | `#E8ECEF` | App background |
| Surface | `--surface` | `#FFFFFF` | Cards, sheets, inputs |
| 30% brand | `--teal` | `#0F5560` | Titles, hero card, primary buttons, active tab, links |
| Brand dark | `--teal-dark` | `#0A3F48` | Pressed states, text on tint |
| Brand bright | `--teal-bright` | `#1B7583` | Gradient highlight on hero and lock screen only |
| Brand tint | `--teal-tint` | `#DFEBED` | Selected chips, info backgrounds |
| 10% accent | `--coral` | `#F2765E` | Floating add button, "still owed" highlights, badges |
| Accent text | `--coral-dark` | `#B8442D` | Coral text on white (passes AA) |
| Ink | `--ink` | `#14262B` | Body text |
| Muted ink | `--ink-muted` | `#54646A` | Secondary text |
| Line | `--line` | `#D6DDE1` | Borders, dividers |
| Success | `--ok` | `#2E7D4F` | Paid in full |
| Warning | `--warn` | `#8A5600` | Part paid |

Rules: coral is never more than one or two elements per screen. Never put white text on coral at body size (contrast); use `--coral-dark` text on white or ink on coral. Status always pairs colour with a word.

### Type and spacing

- **Manrope** variable font, latin subset (about 25 KB), bundled and cached for offline use, with system fonts as fallback. Never load a font from a CDN. Base size 17px, line height 1.45.
- Scale: 13 (caption), 15 (secondary), 17 (body), 20 (card title), 24 (screen title), 32 (large headings); the hero total scales from 30 to 42.
- Money figures use `font-variant-numeric: tabular-nums`, except the hero total (proportional, so large digits sit evenly).
- Spacing on a 4px grid: 4, 8, 12, 16, 24, 32. Screen padding 16px.
- Radius: 20px cards, 14px inputs, 999px buttons and pills.
- Shadow: `--shadow-card` for cards, `--shadow-raised` for the hero and floating elements. Nothing else.

### Motion and feedback

- All animation lives in `src/styles/motion.css`, using `--t-fast`, `--t-med` and `--t-slow`. Animate only transform, opacity and colour.
- Never put a transform on `.app` or `.main`: it breaks the fixed "+" button.
- Motion must confirm or guide, never delay. `prefers-reduced-motion` switches all of it off.
- Everything tappable reacts when pressed. Every save shows progress (`BusyButton`) and ends with a toast.
- Forms: `noValidate`, errors beside the field in plain words, `showFirstError()` on a failed submit, `clearErrorOnInput()` on the form.
- Use icons from `src/ui/icons.tsx`, not emoji, in the interface. Emoji are fine in WhatsApp statements.

### Touch and layout

- Minimum tap target **48 × 48 px**; primary buttons are 52px tall and full width on phones.
- Bottom tab bar with five tabs: **Home, Shipments, Clients, Stats, Settings**. Icons always have a text label.
- One floating coral "+" button per list screen, bottom right, above the tab bar, reachable with the thumb.
- Forms are one column, labels above inputs, numeric inputs use `inputmode="decimal"`.
- Destructive actions use a confirmation sheet, never a browser `confirm()`.
- Layout is phone-first; on wide screens content is centred at max 560px.

### Components

In `src/ui/components.tsx`: `Header` (shows `AppVersion` top right when the screen has no action button), `GuideLink`, `Card`, `LinkCard`, `Fab`, `Money`, `CountMoney` (counts up), `BusyButton`, `Kv` (label/value row), `StatusPill`, `PayPill`, `EmptyState`, `Field`, `TextField`, `MoneyField`, `TextArea`, `SelectField`, `CurrencyField`, `Segmented`, `Sheet` (bottom sheet), `ConfirmSheet`, `Loading`. Buttons are plain `<button>` with the `.btn` classes (`btn-primary`, `btn-secondary`, `btn-ghost`, `btn-danger`, `btn-small`). Save forms with `useSave()` (`{ save, busy }`, ignores repeat taps) and wrap other repository calls in `useSafe()`, so failures show a friendly toast. `InstallCard.tsx` holds `BrowserList`, `InstallOffer` and `InstallHelp`. Reuse these before writing new ones.

Edit forms load data in an outer component and pass it to an inner form that initialises `useState` from it (no copying data into state inside effects).

### Design options (for future themes)

The tokens make these easy to try without touching components. Option A is shipped.

| Option | Base | Brand | Accent | Feel |
| --- | --- | --- | --- | --- |
| **A. Fog and Ocean (shipped)** | Fog Grey `#E8ECEF` | Ocean Teal `#0F5560` | Coral `#F2765E` | Calm, trustworthy, friendly |
| B. Night (dark mode) | Slate `#14191E`, surfaces `#1E252C` | Teal `#3FB5B9` | Coral `#FF8A73` | Low light, battery saving |
| C. Warm Sand | Sand `#F3EEE7` | Plum `#6B3E75` | Marigold `#F2A93B` | Boutique, fashion-forward |
| D. High contrast | White `#FFFFFF` | Deep teal `#0B4F52` | Coral dark `#B8442D` | Low vision, bright sunlight |

To add a theme: add a `[data-theme="name"]` block in `tokens.css` that overrides the colour tokens only, and add the choice to Settings. Never hard-code a colour in a component.

## Out of scope for v1

Accounts, cloud sync, online payments, live exchange rates, per-item prices, store or WhatsApp API integrations, multi-user access. See README "Adding a backend" for how a fork can add sync.

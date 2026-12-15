# Order Tracker

**A free, offline-first app for personal shoppers.** If you buy from Shein, Takealot, Temu, Amazon or any other online store on behalf of clients, Order Tracker keeps your clients, shipments, orders, deposits, balances and delivery status in one place, and shows how much money came in and how much you made each month.

**Use it now: [iamrobbiejr.github.io/order-tracker](https://iamrobbiejr.github.io/order-tracker/)**

- **Free and private.** No sign-up, no server, no tracking. Your data stays on your own phone.
- **Works offline.** After the first visit it works with no internet at all.
- **Installs like an app.** Add it to your home screen on Android, iPhone or a computer.
- **Works in your browser.** Chrome, Safari, Edge, Firefox, Samsung Internet and Opera.
- **Built for real life.** One cart for many clients, deposits in different currencies (USD, ZAR, ZWG and more), cancellations, store coupons and courier fees are all handled.

> The PIN is a lock on the app, not encryption of your data. Anyone with access to the phone's files could read the data. Keep regular backups: there is no server, so a lost phone or cleared browser data cannot be recovered without one.

## Features

- **Setup in two fields:** business name and a 4 to 6 digit PIN.
- **Clients:** name or nickname, optional phone, orders, total owed, total paid, balance and credit.
- **Shipments:** one store purchase for many clients, with the amount really paid to the store (after coupons), storage fee, courier fee and any other costs, each in its own currency.
- **Orders:** enter the client's cart total; the service fee (a % of the cart, rounded your way) and an optional discount are worked out for you.
- **Payments:** deposits and lump sums in any currency with the exchange rate you actually used, split across the client's orders automatically (oldest first) or by hand. Refunds and credit are supported.
- **Status flow:** Not yet purchased, Purchased, In transit, In storage, Delivered, or Cancelled. Change a whole shipment in one tap.
- **Who owes me:** clients sorted by the biggest balance.
- **Share a statement on WhatsApp** in one tap.
- **Stats:** Money in, Billed, Profit and Still owed, by month and year.
- **Item photos** (WhatsApp screenshots) saved with the order, compressed to save space.
- **Backup and restore** (encrypted by default) and **CSV export**, with a backup reminder.
- **Demo mode** with sample data, kept completely separate from real data.

## User guide

A step-by-step guide with pictures is built into the app ("How to use the app" in Settings): the page is [public/guide.html](public/guide.html) and the PDF to share is [public/order-tracker-guide.pdf](public/order-tracker-guide.pdf).

## Quick start (developers)

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # type check and production build into dist/
npm run preview    # serve the build, including the service worker
```

### Deploy

`dist/` is a static site. It uses hash-based routing, so it works on any static host with no rewrite rules: GitHub Pages, Netlify, Vercel or Cloudflare Pages. If you deploy under a sub-path (for example GitHub Pages at `/order-tracker/`), build with `BASE_PATH=/order-tracker/ npm run build`.

This repository publishes itself to GitHub Pages: every push to `main` is checked and then deployed by `.github/workflows/deploy.yml`. In a fork, choose **GitHub Actions** under Settings > Pages > Source once.

If you host it somewhere else, change the web address in `index.html` (`og:url` and `og:image`) and in step 1 of `public/guide.html`.

## How the money works

All amounts are stored as whole numbers of cents, so there are no rounding surprises.

```
Fee         = cart total x fee %            (rounded half up to 1, 5 or 10)
Discount    = flat amount, or % of (cart total + fee)   (rounded the same way)
Amount due  = cart total + fee - discount - adjustments
Balance     = amount due - payments allocated to the order
Profit      = billed to clients - (paid to store + storage + courier + other costs)
```

Store coupons lower what you paid the store, so the saving becomes your profit and is never passed on to clients. Clients are never charged for local delivery. When a client cancels before you buy, the deposit is refunded or kept as credit; after you buy, the deposit is kept and the rest is written off.

See [CLAUDE.md](CLAUDE.md) for the full rules.

## Architecture

```
UI (React screens)  ->  Repository interface  ->  DexieRepository (IndexedDB)
                           ^
domain/ (pure money and stats logic, unit tested)
```

- `src/domain` holds all calculations as pure functions.
- `src/data/repository.ts` is the only storage contract the UI knows about.
- `src/data/dexieRepository.ts` is the built-in implementation on IndexedDB.

### Data model

Every record has `id` (UUID), `createdAt`, `updatedAt` and an optional `deletedAt` tombstone. Money is integer minor units; percentages are basis points.

| Table | Key fields |
| --- | --- |
| settings | businessName, pinHash, pinSalt, pinIterations, baseCurrency, favouriteCurrencies, defaultFeeBps, roundingStep, relockMinutes, backupIntervalDays, lastBackupAt, backupEncrypted |
| clients | name, phone, notes |
| shipments | name, platform, currency, purchaseDate, status, rateToBase, notes |
| shipmentCosts | shipmentId, kind (store, storage, delivery, store_refund, other), amount, currency, rateToShipment, amountInShipmentCurrency |
| orders | shipmentId, clientId, cartTotal, feeBps, feeAmount, feeOverridden, discountType, discountValue, discountAmount, status, statusOverridden, cancelledStage, notes |
| adjustments | orderId, kind (partial_cancel, write_off, other), amount, date, note |
| items | orderId, description, notes, photoId |
| photos | blob, width, height, bytes |
| payments | clientId, date, amountReceived (negative for refunds), currencyReceived, rateToBase, amountInBase, method |
| allocations | paymentId, orderId, amountInPaymentCurrency, rate, amountInOrderCurrency |

### Adding a backend

The shipped app is offline-only on purpose. A fork can add accounts and sync without rewriting the UI:

1. Implement the `Repository` interface in `src/data/repository.ts` against your backend (Supabase, Firebase, PocketBase or your own REST API).
2. Export your implementation from `src/data/index.ts` instead of `DexieRepository`, and replace the `useLive` hook with your data-fetching hook (for example React Query plus realtime subscriptions).
3. Add real authentication. The PIN is only a local lock; it is not a security boundary for a server.
4. Use `updatedAt` and `deletedAt` for sync and conflict handling (last write wins is a reasonable start).

An example Postgres schema:

```sql
create table clients (
  id uuid primary key, owner_id uuid not null,
  name text not null, phone text, notes text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table shipments (
  id uuid primary key, owner_id uuid not null,
  name text not null, platform text not null, currency char(3) not null,
  purchase_date date not null, status text not null, rate_to_base numeric(18,6), notes text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table shipment_costs (
  id uuid primary key, shipment_id uuid not null references shipments(id),
  kind text not null, amount bigint not null, currency char(3) not null,
  rate_to_shipment numeric(18,6) not null, amount_in_shipment_currency bigint not null, note text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table orders (
  id uuid primary key, shipment_id uuid not null references shipments(id), client_id uuid not null references clients(id),
  cart_total bigint not null, fee_bps int not null, fee_amount bigint not null, fee_overridden boolean not null,
  discount_type text not null, discount_value bigint not null, discount_amount bigint not null,
  status text not null, status_overridden boolean not null, cancelled_stage text, notes text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table adjustments (
  id uuid primary key, order_id uuid not null references orders(id),
  kind text not null, amount bigint not null, date date not null, note text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table payments (
  id uuid primary key, client_id uuid not null references clients(id),
  date date not null, amount_received bigint not null, currency_received char(3) not null,
  rate_to_base numeric(18,6), amount_in_base bigint not null, method text not null, note text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
create table allocations (
  id uuid primary key, payment_id uuid not null references payments(id), order_id uuid not null references orders(id),
  amount_in_payment_currency bigint not null, rate numeric(18,6) not null, amount_in_order_currency bigint not null,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz
);
```

## Privacy and security

- No data leaves the device. No analytics, cookies, remote fonts or third-party requests.
- The PIN is hashed with PBKDF2-SHA-256 (600,000 iterations, random salt). It locks the app; it does not encrypt the stored data, and a 4 to 6 digit PIN can be guessed offline by someone who has the phone's files.
- Backups are encrypted with AES-GCM using a backup password you choose. Forget that password and the backup cannot be opened.
- On iPhone, install the app to your Home Screen before you start, whichever browser you use (Chrome, Safari, Edge, Firefox): the browser may delete website data that has not been opened for a while, and a browser tab and the installed app keep separate data.

Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). The bundled [Manrope](https://github.com/sharanda/manrope) font is under the SIL Open Font License ([notice](public/manrope-font-license.txt)).

Order Tracker is an independent project and is not affiliated with Shein, Takealot, Temu, Amazon, AliExpress or WhatsApp.

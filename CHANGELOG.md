# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-14

First working version.

### Added

- Offline-first PWA shell with install manifest and service worker.
- Setup (business name and PIN), PIN lock with lockout back-off, relock after time in the background, and "Forgot PIN" erase.
- Clients with orders, balances and credit.
- Shipments with cost lines (store, storage, courier, store refund, other) in any currency, and one-tap status change for the whole shipment.
- Orders with cart total, service fee (rounded to 1, 5 or 10), flat or percentage discount, items with compressed photos.
- Payments and refunds in any currency with a saved exchange rate, split across a client's orders oldest first, editable.
- Cancellation before purchase (refund or keep as credit) and after purchase (deposit kept, balance written off).
- "Who owes me" list and WhatsApp statement sharing.
- Stats: Money in, Billed, Profit and Still owed by month and year.
- Settings: business name, PIN, base currency, favourite currencies, default fee, rounding step, relock time.
- Encrypted backup and restore (JSON with photos), CSV export, and a backup reminder.
- Demo mode with sample data in a separate database.
- Project docs: README, CLAUDE.md, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue and PR templates.

### Known limitations

- Backups are a single JSON file rather than a zip; photos are embedded in it.
- Resold items (cancelled stock sold to someone else) are not yet supported in the UI.
- Partial-cancel adjustments are entered as an amount; the app does not yet suggest the value from items.

[Unreleased]: https://github.com/OWNER/order-tracker/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/OWNER/order-tracker/releases/tag/v0.1.0

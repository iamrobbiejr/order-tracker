# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- App icons for every case: Android round and themed icons, `favicon.ico` for older browsers, iPhone and iPad launch screens, and a picture for shared links.
- The app is online at https://iamrobbiejr.github.io/order-tracker/, published automatically from `main`.
- Screenshots in the install dialog on Android and computers.

### Changed

- Sharper, centred app icon with a soft teal gradient.

## [0.2.0] - 2026-12-15

### Added

- "How to use the app": a picture guide to every step, opened from the welcome screen, Home (before your first record) and Settings, with a matching PDF to share.
- The app version in the top right corner of the main screens.
- The app names the browsers it works in (Chrome, Safari, Edge, Firefox, Samsung Internet, Opera) and shows install steps for the one being used, on the welcome screen, in Settings and on iPhone.
- Subtle motion: screens ease in, sheets slide, totals count up, chart bars grow. All of it is off when the phone asks for reduced motion.
- Tap feedback on buttons, cards, tabs and the PIN keypad, with a light vibration on phones that support it.
- Form feedback: mistakes are highlighted with a message, the first one is scrolled to and focused, and it clears as soon as it is being fixed. Save buttons show progress and confirm with a message.

### Changed

- New palette: Ocean Teal `#0F5560` and Fog Grey `#E8ECEF`, with matching app icons.
- New look: Manrope font (bundled, works offline), pill buttons, softer cards and shadows, line icons instead of emoji.

### Fixed

- iPhone users on Chrome, Edge or Firefox were told to use Safari.
- Text in the "Forgot PIN" sheet was white on white.
- Tapping Save twice could save a record twice.
- "Record payment" could wrap onto two lines, and lists said "1 orders".
- The cancel sheet could keep an old choice after the order's status changed.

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

[Unreleased]: https://github.com/iamrobbiejr/order-tracker/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/iamrobbiejr/order-tracker/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/iamrobbiejr/order-tracker/releases/tag/v0.1.0

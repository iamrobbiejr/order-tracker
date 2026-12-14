# Contributing to Order Tracker

Thanks for helping. This app is used by non-technical people running small businesses from one phone, so simplicity, accuracy with money and privacy matter more than features.

## Ways to help

- **Report a bug** with the bug report template. Include your phone, browser and the steps to reproduce. Never paste real client names, phone numbers or backups.
- **Suggest a feature** with the feature request template. Explain the real-life problem first.
- **Improve the docs**, translations or accessibility.
- **Send code** for an open issue. For anything bigger than a small fix, comment on the issue first so we can agree on the approach.

## Development setup

```bash
npm install
npm run dev
```

Before opening a pull request, all three must pass:

```bash
npm run lint
npm test
npm run build
```

## Ground rules

Read [CLAUDE.md](CLAUDE.md): it is the coding guide for humans and AI assistants alike. In short:

- All storage goes through the repository in `src/data`. Screens never import Dexie.
- All money and stats logic lives in `src/domain` as pure functions with unit tests.
- Money is integer cents. Never use floating point for an amount.
- No runtime network calls, analytics, remote fonts or CDNs.
- Use the design tokens in `src/styles/tokens.css`; never hard-code colours.
- Tap targets are at least 48px, and every input has a visible label.
- Schema changes add a new Dexie version with a migration; never edit an old one.

## Pull requests

1. Fork the repo and create a branch from `main` (`fix/payment-rounding`, `feat/dark-mode`).
2. Keep the change focused. One pull request, one purpose.
3. Add or update tests for any change to `src/domain`.
4. Add a line to `CHANGELOG.md` under **Unreleased** if users would notice the change.
5. Fill in the pull request template, with screenshots for UI changes (phone size, 375px wide).

## Commit messages

Use short, present-tense messages: `Add refund option when cancelling`, `Fix fee rounding at step 5`.

## Code of Conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

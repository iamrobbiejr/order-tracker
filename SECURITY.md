# Security Policy

## Supported versions

Only the latest release on the `main` branch receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's private vulnerability reporting ("Report a vulnerability" under the repository's Security tab). Include:

- What the problem is and what an attacker could do with it.
- Steps to reproduce, and the browser and device you used.
- Never include real client data or a real backup file.

You can expect an acknowledgement within 7 days. Once a fix is ready we will publish a release and credit you, unless you prefer to stay anonymous.

## Security model

Order Tracker has no server. Please keep these design limits in mind before reporting:

- **The PIN is a lock, not encryption.** Data in IndexedDB is not encrypted. A 4 to 6 digit PIN hashed with PBKDF2 (600,000 iterations) can be brute-forced offline by someone who has a copy of the browser's files. This is documented and expected in v1.
- **Backups** are encrypted with AES-GCM using a key derived from a separate backup password (PBKDF2-SHA-256). Plain backups are possible only after a warning.
- **No network calls** are made at runtime. Anything that sends data off the device is a vulnerability.
- **Build tooling:** some moderate advisories in build-time dependencies of `vite-plugin-pwa` (Workbox) affect only the developer's machine during a build, not the shipped app. We update them when fixed versions are available.

In scope: anything that leaks data off the device, bypasses the PIN lock without access to the device's files, breaks backup encryption, or injects script (XSS) through imported backups or shared text.

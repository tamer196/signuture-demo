# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-22

First release of Signature Demo: the one-component Angular 16 signature pad is now a small signature app on a supported Angular, live at <https://tamer196.github.io/signuture-demo/>. Release notes: [docs/release-notes-v1.0.0.md](docs/release-notes-v1.0.0.md).

### Added

- Sign a sample document (`/sign`): a three-step flow (details, sign and agree, preview and download) with a progress stepper, an error summary with links to each field, and a live A4 preview. **Download PDF** saves `signed-sample-document.pdf`, a selectable PDF drawn from the same layout as the preview (PORT-22).
- Pen colour (black, blue, green) and width (thin, medium, thick) for new strokes (PORT-21).
- Undo, Redo and Clear with keyboard shortcuts (`Ctrl/⌘+Z`, `Ctrl/⌘+Shift+Z`, `Ctrl+Y`). Clear can be undone (PORT-21).
- Type mode: enter your name and pick a script style (Flowing, Formal or Handwritten) as a keyboard-only way to sign (PORT-21).
- Downloads `signature.png` (transparent), `signature.jpg` (white background) and `signature.svg` (transparent), and **Copy as data URL** (PORT-21).
- The drawing is kept and scaled when the window is resized or the device is rotated (PORT-21).
- Light and dark themes, a responsive layout from 360 px, and keyboard and screen-reader support, checked with axe in both themes (PORT-20, PORT-22).
- Continuous integration (lint, unit tests, production build, Content-Security-Policy and service-worker guard, `npm audit`, Playwright end-to-end tests, Trivy scan) and deployment to GitHub Pages from `master` (PORT-20).
- Docker setup: `compose.yaml` (development), `compose.test.yaml` (tests) and `compose.prod.yaml` (nginx, non-root, health check). The host port is `WEB_PORT` (default 3020) (PORT-20).
- Design tokens, the A4 document layout and a clickable prototype in `design/` (PORT-49).
- README with the live link, features, run and test instructions, and known limitations (PORT-22).

### Changed

- Upgraded from Angular 16 to Angular 22 (standalone components, zoneless, signals) with TypeScript 6, Vitest and signature_pad 5 (PORT-20).
- Replaced the single "Save signature" button and result image with the new pad, exports and sign flow (PORT-21, PORT-22).
- Dependency updates are pinned for `playwright-core` and ignore Node, `@types/node` and TypeScript major versions; `npm run lint` checks the versions (PORT-61).

### Fixed

- A slow date test no longer times out in CI (PORT-71).

### Security

- No cookies, analytics, third-party requests or service workers. Signatures, names and dates stay in memory in the browser and are never uploaded or stored; only the theme choice is stored.
- Every page carries a Content-Security-Policy.
- The production image runs as a non-root user on a patched nginx base; `npm audit` reports 0 vulnerabilities.

[Unreleased]: https://github.com/tamer196/signuture-demo/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/tamer196/signuture-demo/releases/tag/v1.0.0

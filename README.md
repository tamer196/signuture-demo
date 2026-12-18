# Signature Demo

Draw your signature, drop it on a one-page sample agreement and download the signed PDF. All of it happens in your browser: nothing is uploaded or stored.

**Live demo:** <https://tamer196.github.io/signuture-demo/> · Part of the [portfolio](https://tamer196.github.io/).

![Signing the sample agreement: details, signature, preview and PDF download](docs/sign-a-document.gif)

## Features

- **Sign a sample document** (`/sign`): a three-step flow with a progress stepper.
  1. **Your details**: full name and date (today is prefilled).
  2. **Sign**: draw on the pad and tick the agreement. A signature made on the pad page is carried over.
  3. **Download**: a live A4 preview of the agreement with your name, the date and your signature on the signature line, then **Download PDF**.
- **Real validation**: a focused error summary ("There is a problem" / "There are N problems") with a link to each field, plus an inline message and `aria-invalid` on the field. Errors are announced to screen readers and are never colour-only.
- **A real, selectable PDF** (`signed-sample-document.pdf`), created in the browser with [jsPDF](https://github.com/parallax/jsPDF). The library and the IBM Plex Sans fonts are loaded only when you press **Download PDF**, so the first page load stays small.
- **One layout, two renderers**: the HTML preview and the PDF are both drawn from `src/app/sign/sign-document.layout.ts` (A4, measurements in mm), so what you preview is what you get.
- **Signature pad** (`/`): smooth strokes on any pointer, sharp on high-DPI screens, kept when the window is resized.
- **Private by design**: no `HttpClient`, no cookies, analytics, third-party requests or service workers. Names, dates and signatures live in memory only and are gone on reload. Only the theme choice is stored (`signuture-demo:theme`).
- **Polished and accessible**: its own "ink on paper" design, responsive from 360 px, light and dark themes, keyboard and screen-reader friendly, 0 axe violations in the tested states.

## Tech stack

- Angular 22 (standalone components, zoneless, signals), TypeScript 6
- [signature_pad](https://github.com/szimek/signature_pad) 5 and [jsPDF](https://github.com/parallax/jsPDF) 4
- Vitest (unit tests), Playwright + axe-core (end-to-end and accessibility)
- ESLint (angular-eslint) and Prettier
- GitHub Actions for CI, GitHub Pages for hosting, Docker + nginx for the production-like stack

## Run it

Node 24 LTS is the reference version (`.nvmrc`); Node `^22.22.3` also works.

```bash
npm ci --ignore-scripts   # install scripts stay off; see "Security" below
npm start                 # dev server on http://localhost:4200
```

| Script                | What it does                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run lint`        | ESLint and a Prettier check                                                                     |
| `npm run test:ci`     | Unit tests, headless, single run, with a 60 % coverage threshold                                |
| `npm run build:pages` | Production build for GitHub Pages (`--base-href /signuture-demo/`) plus the `404.html` fallback |
| `npm run e2e`         | Playwright against the Pages build, served by a GitHub Pages emulation                          |

### With Docker

The host port is configurable (`WEB_PORT`, default 3020).

```bash
docker compose up                                   # development, hot reload, http://localhost:3020
docker compose -f compose.test.yaml run --rm test   # lint, unit tests, build and E2E; exits with the result
docker compose -f compose.prod.yaml up --build      # production build behind nginx, http://localhost:3020/signuture-demo/
```

## How it is tested

- **Unit tests** (Vitest): form validation and its exact messages, date handling, the PDF writer (a real PDF is generated in Node and checked for `%PDF-`, the name, the date and the embedded signature), body text layout (ends above the signature section), signature trimming, toasts and the sign page's steps and error states.
- **End-to-end** (Playwright, desktop and mobile): the whole flow including the PDF download event, validation, "nothing leaves the browser" (every request is a same-origin `GET`, none carries the name or the signature), the `/sign` deep link on a Pages-style 404, 360 px without horizontal scroll, and axe in both themes for every step.

## How it is deployed

Every pull request runs lint, unit tests (headless), the production build, a Content-Security-Policy and service-worker guard, `npm audit`, the E2E suite and a Trivy scan (`.github/workflows/ci.yml`). A commit on `master` deploys to GitHub Pages after those jobs pass.

GitHub Pages serves `404.html` for unknown paths, so the build copies `index.html` to `404.html`: refreshing or opening any in-app route, such as `/signuture-demo/sign`, shows the app, not a GitHub 404.

## Security and privacy

- No cookies, analytics, third-party requests or service workers. Every page carries a Content-Security-Policy.
- The only thing stored in the browser is the theme choice (`signuture-demo:theme`). Signatures and anything typed are never stored.
- The PDF is built in the browser; the only requests it makes are same-origin `GET`s for the two font files.
- Install scripts are disabled (`npm ci --ignore-scripts`) in CI, Docker and the docs.

## Known limitations

- The PDF embeds IBM Plex Sans, which covers Latin and Latin Extended. Names in other scripts show in the preview but may not render in the PDF.
- The sample agreement is invented text with no legal effect.
- jsPDF's optional HTML and SVG features (`html2canvas`, `canvg`, `dompurify`) are not used, so they are marked as external in `angular.json` and are not bundled.

## Credits

- Fonts, all under the SIL Open Font License 1.1: [IBM Plex Sans](https://github.com/IBM/plex) (app text through [Fontsource](https://fontsource.org/), and the TTFs embedded in the PDF, `src/assets/fonts/`, licence in `OFL.txt`). The script fonts Dancing Script, Great Vibes and Caveat will be credited here when the typed signature lands.
- Icons are original SVGs.
- CI, Docker and Pages setup follow the shared templates in [tamer196/tamer196.github.io](https://github.com/tamer196/tamer196.github.io/tree/main/shared) (v1.0.0).

`design/` holds the design tokens, the A4 layout source and the clickable prototype this app is built from.

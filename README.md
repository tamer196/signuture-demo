# Signature Demo

Draw your signature in the browser. Everything happens on your device: nothing is uploaded or stored.

**Live demo:** <https://tamer196.github.io/signuture-demo/>

> Work in progress: this project is being rebuilt as a portfolio piece. The pad (draw, clear, save) and the app shell (header, footer, light/dark theme) are in. Pen options, undo/redo, typed signatures, exports and the "sign a sample document" flow are coming. Screenshots will be added with the final README.

## Tech stack

- Angular 22 (standalone components, zoneless, signals), TypeScript 6
- [signature_pad](https://github.com/szimek/signature_pad) 5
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

## How it is deployed

Every pull request runs lint, unit tests (headless), the production build, a Content-Security-Policy and service-worker guard, `npm audit`, the E2E suite and a Trivy scan (`.github/workflows/ci.yml`). A commit on `master` deploys to GitHub Pages after those jobs pass.

GitHub Pages serves `404.html` for unknown paths, so the build copies `index.html` to `404.html`: refreshing or opening any in-app route shows the app, not a GitHub 404.

## Security and privacy

- No cookies, analytics, third-party requests or service workers. Every page carries a Content-Security-Policy.
- The only thing stored in the browser is the theme choice (`signuture-demo:theme`). Signatures and anything typed are never stored.
- Install scripts are disabled (`npm ci --ignore-scripts`) in CI, Docker and the docs.

## Credits

- Fonts: [IBM Plex Sans](https://github.com/IBM/plex), under the SIL Open Font License 1.1, self-hosted through [Fontsource](https://fontsource.org/). The script fonts (Dancing Script, Great Vibes, Caveat, also OFL) will be credited here when they are added.
- Icons are original SVGs.
- CI, Docker and Pages setup follow the shared templates in [tamer196/tamer196.github.io](https://github.com/tamer196/tamer196.github.io/tree/main/shared) (v1.0.0).

`design/` holds the design tokens and the clickable prototype this app is built from.

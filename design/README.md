# Design assets (PORT-49)

Design source for the Signature Demo rebuild (PORT-20/21/22). Not part of the Angular build.
Spec: Paca Docs › 04 Design › UX Spec — Signature Demo.

| Path | What |
|---|---|
| `tokens.json` → `tokens.css` | App tokens (light/dark). `node design/tools/build-tokens.mjs [--check]` regenerates the CSS and checks WCAG contrast. |
| `sign-document.layout.json` | A4 portrait layout of the signed document in mm (one source for the HTML preview and the jsPDF writer, ADR-010) plus the clause text. Port to `sign-document.layout.ts`. |
| `prototype/index.html` | Signature pad: draw/type, pen colour and width, undo/redo/clear, exports, empty state. |
| `prototype/sign.html` | "Sign a sample document": details → sign → download, validation, A4 preview. |

View locally: `docker run --rm -p 4500:80 -v "$PWD/design:/usr/share/nginx/html:ro" nginx:1.27-alpine` → http://localhost:4500/prototype/

Fonts (all SIL OFL 1.1, from Fontsource, self-hosted in `prototype/fonts/` with licences): IBM Plex Sans (UI; the PDF embeds the upstream TTF from github.com/IBM/plex), Dancing Script, Great Vibes, Caveat. Icons are original SVGs.

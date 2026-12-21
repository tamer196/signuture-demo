# Signature Demo v1.0.0

Draw or type your signature, download it as PNG, JPEG or SVG, or sign a one-page sample agreement and download the signed PDF. Everything happens in your browser: nothing is uploaded or stored.

**Live demo:** <https://tamer196.github.io/signuture-demo/>

## Highlights

- **Sign a sample document**: enter your details, sign, check the A4 preview and download a real PDF.
- **Better signing**: pen colour and width, undo/redo (Clear is undoable), and a Type mode with three script styles.
- **Exports**: transparent PNG, white JPEG, transparent SVG, or copy the PNG as a data URL.
- **Supported stack**: Angular 22, with CI and automatic deployment to GitHub Pages.
- **Private and accessible**: no cookies, analytics or third-party requests; light and dark themes; keyboard and screen-reader friendly.

## Upgrade notes

This is the first release. The earlier Angular 16 demo had one component (draw, clear, save as a data URL); it is replaced, not upgraded in place.

- Node `^22.22.3` or `^24.15.0` is required (Node 24 is the reference).
- Install with `npm ci --ignore-scripts`.

## Run it

```bash
docker compose up                                   # development, http://localhost:3020
docker compose -f compose.prod.yaml up --build      # production build, http://localhost:3020/signuture-demo/
```

Set `WEB_PORT` to change the host port.

## Known limitations

- The PDF and the typed signatures cover Latin and Latin Extended scripts; names in other scripts show in the preview but may not render in the PDF.
- A browser that blocks clipboard access cannot use **Copy as data URL**; use **Download PNG** instead.
- The sample agreement is invented text with no legal effect.

Full list of changes: [CHANGELOG.md](../CHANGELOG.md).

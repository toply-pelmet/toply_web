# TOPLY website

React, TypeScript and Vite. The visual direction is in [DESIGN.md](DESIGN.md).

```
npm install
npm run dev
npm run build
```

- `/` is the showcase page (`src/pages/Landing.tsx`, sections in `src/landing/`).
- `/measure` and `/measure-realtime` place a pelmet on a photo or the live camera.
- Collections and finishes are listed in `src/lib/catalog.ts`.

## Home consultation requests

The form posts JSON to `VITE_INVITE_ENDPOINT`. Until that is set it tells visitors that nothing was sent.

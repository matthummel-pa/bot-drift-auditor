# Bot-Reality & Drift Auditor

- **Project ID:** `free-01`
- **Thesis:** Check what a site tells AI crawlers against what its pages really serve, and separate useful structural fixes from hype.
- **Stack:** Next.js (App Router), Tailwind CSS v4, Netlify
- **Status:** [~] Built, awaiting review

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parsing, SSRF and network checks
npm run typecheck && npm run build
```

## Deploy to Netlify

1. Push to GitHub and import the repo in Netlify.
2. Set **Base directory** to `free/labs-bot-reality-diff`.
3. Set `NEXT_PUBLIC_SITE_URL` to the live address. See `.env.example` for the rest.

## Known limits

- Not yet run against live websites. Do that on a preview deploy first.
- Rate limiting is in memory, so each server instance counts on its own. Add platform rate limiting before promoting it widely.
- Claim checks compare text on the pages read. They cannot judge whether a statement is true.
- It reads HTML before JavaScript runs.
- Events go to `window.dataLayer` only. No analytics script is loaded.

## Design

Colors, type and shape live in `app/tokens.css`, copied from the brand tokens. Light only.

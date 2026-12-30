![Bot-Reality & Drift Auditor: Check what a site tells AI crawlers against what its pages really serve.](docs/img/banner.png)

# Bot-Reality & Drift Auditor

Check what a site tells AI crawlers against what its pages really serve.

**[Try it live](https://bot-drift-auditor.netlify.app/)** · **[Help and support](https://matthummel-pa.github.io/bot-drift-auditor/)** · **[Release notes](https://github.com/matthummel-pa/bot-drift-auditor/releases)**

![License: MIT](https://img.shields.io/badge/license-MIT-0a192f) ![Version 1.0.0](https://img.shields.io/badge/version-1.0.0-0a192f) ![Free](https://img.shields.io/badge/price-free-0a192f)

**Who it is for:** Site owners, developers and agencies who want a straight answer about AI crawlers.

## How it works

![Four steps: Enter a web address, Reads page, robots.txt, AI files, Checks links and claims, Ranked verdict + .md report](docs/img/how-it-works.png)

## What you get

| Feature | What it does |
|---|---|
| **AI crawler rules** | Shows what robots.txt says to 12 search, user and training bots. |
| **AI files** | Looks for /llms.txt and /agents.md, including soft 404s. |
| **Link rot** | Checks the links inside those files. |
| **Claims** | Flags emails, phones, prices and old years it cannot match on the pages read. |
| **Honest verdict** | Separates fixes that matter from hype. |

## Screenshots

![A verdict report for a made-up sample inn, ranked by what to fix first. Sample data.](docs/img/result.png)

*A verdict report for a made-up sample inn, ranked by what to fix first. Sample data.*

<details>
<summary><strong>Start screen, desktop and phone</strong></summary>
<br>
<img src="docs/img/home.png" width="600" alt="Bot-Reality & Drift Auditor start screen on a desktop">
<img src="docs/img/mobile.png" width="200" alt="Bot-Reality & Drift Auditor start screen on a phone">
</details>

## Run it

Node 22.18 or newer. No secrets needed.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parsing, SSRF and network checks
npm run typecheck && npm run build
```

## Deploy to Netlify

1. Fork the repo and import it in Netlify. Leave the base directory at the repo root.
2. Set `NEXT_PUBLIC_SITE_URL` to your live address.
3. Optional limits (timeouts, size, link count) are listed in [`.env.example`](.env.example).

## Known limits

- Tested by unit tests and a single live run so far, not a wide set of sites.
- It reads HTML before JavaScript runs.
- Claim checks compare text. They cannot judge whether a statement is true.
- robots.txt shows stated rules, not proof of what each bot does.
- Rate limiting is in memory, per server instance.

## Help and feedback

- [Support page](https://matthummel-pa.github.io/bot-drift-auditor/) has steps and common questions.
- [Open an issue](https://github.com/matthummel-pa/bot-drift-auditor/issues/new) for a bug or an idea.

## Built with

Next.js, React, Tailwind CSS v4. Colors and type live in one `tokens.css` file.

## License

[MIT](LICENSE). Made by [Matt Hummel](https://matthummel.com/). More free tools at [labs.matthummel.com](https://labs.matthummel.com/).

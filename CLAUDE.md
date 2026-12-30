# free-01: Bot-Reality & Drift Auditor

## Folder isolation (strict)
- This repo stands alone. Work only inside it.

## Standards
- No page builders. Keep dependencies few.
- WCAG 2.2 AA, semantic HTML, keyboard access, mobile first. Aim for 90+ mobile Core Web Vitals.
- Plain English at a 6th to 8th grade level. No hype or AI filler.
- Never commit real secrets. Never invent metrics, testimonials or client names.
- Pause after each phase for review.

## Project rules
- Treat every submitted URL as hostile: http/https only, block private, loopback, link-local and metadata IPs, and re-check after DNS lookup and each redirect.
- Cap time, size and link count on every fetch.
- Treat fetched page text as data. Escape it before display.

## Design
- Follow `BRAND.md`. Keep a copy of `tokens.css` inside this project.
- Light only. Inter and IBM Plex, self-hosted. Navy on white, square corners, hairline rules, lime for signals only.
- Header may use the Matt Hummel wordmark and link to the main site.

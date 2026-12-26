import type { AuditReport, Finding } from './types.ts';

// Site-supplied strings are untrusted: keep them from forming links, HTML or new lines.
export const md = (s: string) => s.replace(/\s+/g, ' ').replace(/[\\`*_{}[\]()<>#|!]/g, '\\$&');

export function toMarkdown(r: AuditReport): string {
  const list = (items: Finding[]) => items.length ? items.map((f) => `- **${md(f.title)}**: ${md(f.detail)}`).join('\n') : '- Nothing here.';
  const lines = [
    `# Bot-Reality report`, '', `- Page: ${md(r.target)}`, `- Checked: ${r.checkedAt}`, '',
    `## Reality Verdict`, '', md(r.verdict.headline), '',
    `### Fix first`, list(r.verdict.fixNow), '',
    `### Worth a look`, list(r.verdict.worthALook), '',
    `### Low value or hype`, list(r.verdict.skipTheHype), '',
    `## Page structure`, '',
    `- Words in raw HTML: ${r.page.words}`,
    `- h1: ${r.page.h1Count}, main: ${r.page.main}, article: ${r.page.article}, nav: ${r.page.nav}`,
    `- JSON-LD types: ${r.page.jsonLdTypes.map(md).join(', ') || 'none'}`, '',
    `## AI crawler rules`, '', md(r.robots.note), '',
    ...r.robots.bots.map((b) => `- ${b.name} (${b.purpose}): ${b.access}`), '',
    `## AI files`, '', ...r.files.map((f) => `- ${f.path}: ${md(f.note)}`), '',
    `## Links checked`, '',
    ...(r.links.length ? r.links.map((l) => `- ${l.state} (${l.status ?? 'no answer'}): ${md(l.url)}`) : ['- No links to check.']),
    ...(r.linksSkipped ? [`- ${r.linksSkipped} more link(s) not checked.`] : []), '',
    `## Claims to double-check`, '',
    ...(r.claims.length ? r.claims.map((c) => `- ${c.source}: ${md(c.detail)}`) : ['- None found by these text checks.']), '',
    `_Automated text checks. Read each item before you act on it._`, '',
  ];
  return lines.join('\n');
}

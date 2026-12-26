import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAudit } from '../lib/audit.ts';
import { parseRobots, robotsAccess, extractLinks } from '../lib/parse.ts';
import { toMarkdown } from '../lib/report.ts';
import type { Fetcher } from '../lib/fetcher.ts';

test('robots rules: named group beats *, longest path wins', () => {
  const g = parseRobots('User-agent: *\nDisallow: /private\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\nAllow: /blog/\n');
  assert.equal(robotsAccess(g, 'GPTBot', '/').access, 'blocked');
  assert.equal(robotsAccess(g, 'CCBot', '/blog/post').access, 'partly');
  assert.equal(robotsAccess(g, 'ClaudeBot', '/').access, 'partly');
  assert.equal(robotsAccess(g, 'ClaudeBot', '/private/x').access, 'blocked');
  assert.equal(robotsAccess(parseRobots(''), 'GPTBot').access, 'allowed');
});

test('links: markdown and bare URLs, code blocks ignored', () => {
  const links = extractLinks('[A](/a) and https://example.org/b.\n```\nhttps://skip.example.org\n```', 'https://example.com/llms.txt');
  assert.deepEqual(links.map((l) => l.url), ['https://example.com/a', 'https://example.org/b']);
});

const pages: Record<string, [number, string, string]> = {
  'https://example.com/': [200, 'text/html', '<html><head><title>Demo Bakery</title></head><body><div><p>Bread daily.</p></div></body></html>'],
  'https://example.com/robots.txt': [200, 'text/plain', 'User-agent: OAI-SearchBot\nDisallow: /'],
  'https://example.com/llms.txt': [200, 'text/plain', '# Old Name Co\nUpdated 2023. Call 555-010-2000.\n- [Gone](/gone) [Ok](/menu)'],
  'https://example.com/menu': [200, 'text/html', '<p>Menu</p>'],
  'https://example.com/agents.md': [200, 'text/html', '<!doctype html><p>Not found</p>'],
};
const fake: Fetcher = async (url) => {
  const [status, contentType, body] = pages[url] ?? [404, 'text/html', ''];
  return { status, contentType, body, url, truncated: false };
};
const limits = { timeoutMs: 1000, budgetMs: 5000, maxBytes: 100_000, maxLinks: 10 };

test('full audit reports blocks, dead links, soft 404 and stale claims', async () => {
  const r = await runAudit('example.com', fake, limits, new Date('2026-12-25T00:00:00Z'));
  assert.equal(r.robots.bots.find((b) => b.name === 'OAI-SearchBot')?.access, 'blocked');
  assert.equal(r.links.find((l) => l.url.endsWith('/gone'))?.state, 'broken');
  assert.match(r.files.find((f) => f.path === '/agents.md')!.note, /soft 404/);
  const claims = r.claims.map((c) => c.detail).join(' ');
  assert.match(claims, /555-010-2000/);
  assert.match(claims, /2023/);
  assert.match(claims, /Old Name Co/);
  assert.ok(r.verdict.fixNow.some((f) => f.title.includes('AI search bots')));
  assert.match(toMarkdown(r), /## Reality Verdict/);
});

test('an error page stops the audit with a plain message', async () => {
  await assert.rejects(runAudit('example.com/missing', fake, limits), /status 404/);
});

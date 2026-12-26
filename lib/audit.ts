import { safeFetch, type Fetcher, type FetchResult, type FetchOptions } from './fetcher.ts';
import { AuditError, parseTarget } from './ssrf.ts';
import { extractLinks, parseRobots, readPage, robotsAccess, type PageFacts } from './parse.ts';
import { buildVerdict } from './verdict.ts';
import type { AiFile, AuditReport, BotPurpose, BotResult, Claim, LinkResult } from './types.ts';

const BOTS: [string, string, BotPurpose][] = [
  ['OAI-SearchBot', 'OpenAI', 'search'],
  ['Claude-SearchBot', 'Anthropic', 'search'],
  ['PerplexityBot', 'Perplexity', 'search'],
  ['ChatGPT-User', 'OpenAI', 'user'],
  ['Claude-User', 'Anthropic', 'user'],
  ['Perplexity-User', 'Perplexity', 'user'],
  ['GPTBot', 'OpenAI', 'training'],
  ['ClaudeBot', 'Anthropic', 'training'],
  ['Google-Extended', 'Google', 'training'],
  ['Applebot-Extended', 'Apple', 'training'],
  ['CCBot', 'Common Crawl', 'training'],
  ['meta-externalagent', 'Meta', 'training'],
];

export interface Limits { timeoutMs: number; budgetMs: number; maxBytes: number; maxLinks: number }

export function limitsFromEnv(env: Record<string, string | undefined> = process.env): Limits {
  const num = (v: string | undefined, fallback: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
  };
  return {
    timeoutMs: num(env.AUDIT_TIMEOUT_MS, 8000, 15000),
    budgetMs: num(env.AUDIT_BUDGET_MS, 30000, 50000), // stays under Netlify's 60s limit
    maxBytes: num(env.AUDIT_MAX_BYTES, 1_000_000, 3_000_000),
    maxLinks: num(env.AUDIT_MAX_LINKS, 25, 50),
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Text checks only. They point at things to read; they do not judge truth. */
export function findClaims(source: string, markdown: string, siteText: string, page: PageFacts, year: number): Claim[] {
  const claims: Claim[] = [];
  const add = (detail: string) => claims.push({ source, detail });
  const haystack = siteText.toLowerCase();
  const digits = siteText.replace(/\D/g, '');
  const unique = (re: RegExp) => [...new Set(markdown.replace(/https?:\/\/\S+/g, ' ').match(re) ?? [])].slice(0, 5);

  for (const email of unique(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g)) {
    if (!haystack.includes(email.toLowerCase())) add(`Email "${email}" was not found on the pages checked.`);
  }
  for (const phone of unique(/(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/g)) {
    if (!digits.includes(phone.replace(/\D/g, '').slice(-10))) add(`Phone "${phone}" was not found on the pages checked.`);
  }
  for (const price of unique(/\$\d[\d,]*(?:\.\d{2})?/g)) {
    if (!haystack.includes(price.toLowerCase())) add(`Price "${price}" was not found on the pages checked.`);
  }
  for (const m of markdown.matchAll(/(?:updated|as of|current(?: as of)?|©|copyright)[^\n]{0,30}?\b(20\d{2})\b/gi)) {
    if (Number(m[1]) < year) add(`Says "${m[0].trim()}". That may be out of date.`);
  }

  const heading = markdown.match(/^#\s+(.+)$/m)?.[1].trim();
  if (source === '/llms.txt') {
    if (!heading) add('No "# Site name" heading. The llms.txt proposal asks for one.');
    else {
      const live = norm(`${page.title} ${page.h1.join(' ')} ${page.text}`);
      if (!live.includes(norm(heading))) add(`Heading "${heading}" does not appear on the page checked.`);
    }
  }
  return claims;
}

async function inBatches<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(fn)));
  return out;
}

export async function runAudit(input: unknown, fetcher: Fetcher = safeFetch, limits = limitsFromEnv(), now = new Date()): Promise<AuditReport> {
  const target = parseTarget(input);
  const deadline = Date.now() + limits.budgetMs;
  const get = (url: string, extra: FetchOptions = {}): Promise<FetchResult> => {
    const left = deadline - Date.now();
    if (left <= 250) return Promise.reject(new AuditError('Time budget used up.'));
    return fetcher(url, { timeoutMs: Math.min(limits.timeoutMs, left), maxBytes: limits.maxBytes, ...extra });
  };
  const soft = (p: Promise<FetchResult>) => p.catch(() => null);

  // 1. The page itself. If this fails there is nothing to audit.
  const home = await get(target.href);
  if (home.status >= 400) {
    throw new AuditError(`The site answered with status ${home.status}. It may block automated visits.`);
  }
  if (!/html/i.test(home.contentType)) throw new AuditError('That address did not return a web page.');
  const page = readPage(home.body);
  const final = new URL(home.url);

  // 2. robots.txt and the two AI files.
  const [robotsRes, llmsRes, agentsRes] = await Promise.all(
    ['/robots.txt', '/llms.txt', '/agents.md'].map((p) => soft(get(new URL(p, final.origin).href))));

  // RFC 9309: a 4xx means no rules; a 5xx or no answer means we cannot know.
  const robotsReadable = !!robotsRes && robotsRes.status < 500;
  const groups = robotsRes && robotsRes.status < 300 ? parseRobots(robotsRes.body) : [];
  const bots: BotResult[] = robotsReadable
    ? BOTS.map(([name, owner, purpose]) => ({ name, owner, purpose, ...robotsAccess(groups, name, final.pathname) }))
    : [];
  const robotsNote = !robotsReadable ? 'Could not read robots.txt, so bot access is unknown.'
    : robotsRes!.status >= 300 ? 'No robots.txt found. Bots are allowed by default.'
    : 'robots.txt was read. These are its stated rules, not proof of what each bot does. Some fetches made for a user, such as ChatGPT-User, may not follow them.';

  const documents: { path: string; body: string; url: string }[] = [];
  const files: AiFile[] = ([['/llms.txt', llmsRes], ['/agents.md', agentsRes]] as const).map(([path, res]) => {
    if (!res) return { path, found: false, status: null, note: 'Could not check.' };
    const looksHtml = /text\/html/i.test(res.contentType) || /^\s*<(!doctype|html)/i.test(res.body);
    if (res.status !== 200) return { path, found: false, status: res.status, note: 'Not found.' };
    if (looksHtml) return { path, found: false, status: res.status, note: 'Returns a web page, not a text file (a "soft 404").' };
    if (!res.body.trim()) return { path, found: false, status: res.status, note: 'File is empty.' };
    documents.push({ path, body: res.body, url: res.url });
    return { path, found: true, status: 200, note: res.truncated ? 'Found. Only the first part was read.' : 'Found.' };
  });

  // 3. Link rot.
  const all = new Map<string, string>();
  for (const doc of documents) {
    for (const link of extractLinks(doc.body, doc.url)) if (!all.has(link.url)) all.set(link.url, doc.path);
  }
  const queue = [...all].slice(0, limits.maxLinks);
  let siteText = `${page.title} ${page.text}`;

  const links = await inBatches(queue, 5, async ([url, source]): Promise<LinkResult> => {
    try {
      // Same-site pages are read so claims can be compared with them.
      const sameSite = new URL(url).origin === final.origin;
      let res = await get(url, sameSite ? { maxBytes: 300_000 } : { method: 'HEAD' });
      if (!sameSite && [403, 405, 501].includes(res.status)) res = await get(url, { maxBytes: 2000 });
      if (sameSite && res.status === 200) {
        siteText += ' ' + (/html/i.test(res.contentType) ? readPage(res.body).text : res.body);
      }
      // 401/403/429 usually mean "no bots", not "gone".
      const state = res.status < 400 ? 'ok' : [401, 403, 429].includes(res.status) || res.status >= 500 ? 'unknown' : 'broken';
      return { url, source, status: res.status, state };
    } catch {
      return { url, source, status: null, state: 'unknown' };
    }
  });

  // 4. Claims vs. live pages.
  const claims = documents.flatMap((d) => findClaims(d.path, d.body, siteText, page, now.getUTCFullYear()));

  const { text: _text, h1, title, ...structure } = page;
  const report: Omit<AuditReport, 'verdict'> = {
    target: final.href,
    checkedAt: now.toISOString(),
    robots: { status: robotsRes?.status ?? null, note: robotsNote, bots },
    files,
    links,
    linksSkipped: all.size - queue.length,
    claims,
    page: { ...structure, title, h1Count: h1.length, truncated: home.truncated },
  };
  return { ...report, verdict: buildVerdict(report) };
}

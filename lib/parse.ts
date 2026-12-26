import { parse, type HTMLElement } from 'node-html-parser';

// --- robots.txt ---------------------------------------------------------------

export type Access = 'allowed' | 'partly' | 'blocked';
export interface Group { agents: string[]; rules: { allow: boolean; path: string }[] }

export function parseRobots(text: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const line of text.split(/\r?\n/)) {
    const match = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2];
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (key === 'allow' || key === 'disallow') {
      if (current && value) current.rules.push({ allow: key === 'allow', path: value });
      lastWasAgent = false;
    }
  }
  return groups;
}

function pathMatches(rule: string, path: string): boolean {
  const anchored = rule.endsWith('$');
  const source = (anchored ? rule.slice(0, -1) : rule)
    .split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path);
}

/** Can this bot fetch this path? Longest rule wins; Allow wins a tie (RFC 9309). */
export function robotsAccess(groups: Group[], bot: string, path = '/'): { access: Access; named: boolean } {
  const token = bot.toLowerCase();
  let matched = groups.filter((g) => g.agents.includes(token));
  const named = matched.length > 0;
  if (!named) matched = groups.filter((g) => g.agents.includes('*'));
  const rules = matched.flatMap((g) => g.rules);

  const winner = rules.filter((r) => pathMatches(r.path, path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
  if (winner && !winner.allow) return { access: 'blocked', named };
  return { access: rules.some((r) => !r.allow) ? 'partly' : 'allowed', named };
}

// --- llms.txt / agents.md -----------------------------------------------------

export function extractLinks(markdown: string, baseUrl: string): { url: string; label: string }[] {
  const found = new Map<string, string>();
  const add = (href: string, label: string) => {
    try {
      const url = new URL(href, baseUrl);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      url.hash = '';
      if (!found.has(url.href)) found.set(url.href, label);
    } catch { /* not a URL: skip */ }
  };
  const rest = markdown
    .replace(/```[\s\S]*?```/g, '') // code samples are not real links
    .replace(/\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)/g, (_m, label: string, href: string) => { add(href, label.trim()); return ' '; });
  for (const m of rest.matchAll(/https?:\/\/[^\s<>()"'`\]]+/g)) add(m[0].replace(/[.,;:!?*]+$/, ''), '');
  return [...found].map(([url, label]) => ({ url, label }));
}

// --- HTML ---------------------------------------------------------------------

export interface PageFacts {
  title: string;
  h1: string[];
  main: number;
  article: number;
  nav: number;
  jsonLdTypes: string[];
  jsonLdErrors: number;
  words: number;
  noindex: boolean;
  text: string;
}

function collectTypes(node: unknown, out: Set<string>): void {
  if (Array.isArray(node)) return node.forEach((n) => collectTypes(n, out));
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    if (key === '@type') [value].flat().forEach((t) => typeof t === 'string' && out.add(t));
    else collectTypes(value, out);
  }
}

export function readPage(html: string): PageFacts {
  const root: HTMLElement = parse(html, { blockTextElements: { script: true, style: true, noscript: false } });
  const types = new Set<string>();
  let jsonLdErrors = 0;
  for (const script of root.querySelectorAll('script')) {
    if ((script.getAttribute('type') ?? '').toLowerCase() !== 'application/ld+json') continue;
    try { collectTypes(JSON.parse(script.rawText), types); } catch { jsonLdErrors++; }
  }
  const title = root.querySelector('title')?.text.trim() ?? '';
  const h1 = root.querySelectorAll('h1').map((n) => n.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const counts = {
    main: root.querySelectorAll('main, [role="main"]').length,
    article: root.querySelectorAll('article').length,
    nav: root.querySelectorAll('nav, [role="navigation"]').length,
  };
  const noindex = root.querySelectorAll('meta').some(
    (m) => (m.getAttribute('name') ?? '').toLowerCase() === 'robots' && /noindex/i.test(m.getAttribute('content') ?? ''));

  root.querySelectorAll('script, style, template, svg, noscript').forEach((n) => n.remove());
  const body = root.querySelector('body') ?? root;
  // structuredText keeps a break between blocks, so words do not run together.
  const text = body.structuredText.replace(/\s+/g, ' ').trim();

  return { title, h1, ...counts, jsonLdTypes: [...types].sort(), jsonLdErrors, words: text ? text.split(' ').length : 0, noindex, text };
}

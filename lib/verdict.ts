import type { AuditReport, Finding } from './types.ts';

export function buildVerdict(r: Omit<AuditReport, 'verdict'>): AuditReport['verdict'] {
  const fixNow: Finding[] = [];
  const worthALook: Finding[] = [];
  const skipTheHype: Finding[] = [];
  const add = (list: Finding[], title: string, detail: string) => list.push({ title, detail });
  const { page } = r;

  const blocked = (purpose: string) => r.robots.bots.filter((b) => b.purpose === purpose && b.access === 'blocked').map((b) => b.name);
  const search = blocked('search');
  if (page.noindex) add(fixNow, 'This page says "noindex"', 'Search engines are told to leave it out. Remove the tag if that is not on purpose.');
  if (search.length) add(fixNow, 'AI search bots are blocked', `${search.join(', ')} cannot read this page. Allow them if you want to show up in their answers.`);
  if (page.words < 100) add(fixNow, 'Very little text in the raw HTML', `Only ${page.words} words arrived before JavaScript ran. Many bots do not run scripts. Send the main content from the server.`);
  if (!page.main) add(fixNow, 'No <main> element', 'Wrap the core content in <main>. It helps screen readers and tools find what matters.');
  if (page.h1Count !== 1) add(fixNow, page.h1Count ? 'More than one <h1>' : 'No <h1> heading', 'Use one clear <h1> that says what the page is about.');
  if (page.jsonLdErrors) add(fixNow, 'Broken JSON-LD', `${page.jsonLdErrors} structured data block(s) are not valid JSON, so they cannot be read.`);

  const broken = r.links.filter((l) => l.state === 'broken').length;
  if (broken) add(fixNow, `${broken} dead link(s) in your AI files`, 'Fix or remove them. A stale file is worse than no file.');

  if (!page.jsonLdTypes.length && !page.jsonLdErrors) add(worthALook, 'No JSON-LD found', 'Add schema that matches the page, such as Organization or LocalBusiness.');
  if (!page.nav) add(worthALook, 'No <nav> element', 'Mark up your menu with <nav> so it can be skipped or found.');
  if (!page.article) add(worthALook, 'No <article> element', 'Only needed on posts, news and other stand-alone pieces.');
  if (r.claims.length) add(worthALook, `${r.claims.length} claim(s) to double-check`, 'Your AI files say things we could not match on the pages we read.');
  if (!r.robots.bots.length) add(worthALook, 'robots.txt could not be read', 'Make sure /robots.txt answers without a server error.');

  const training = blocked('training');
  if (training.length) add(skipTheHype, 'Blocking training bots is a choice, not a bug', `Blocked: ${training.join(', ')}. Keep it if you do not want your content used for training.`);
  for (const file of r.files) {
    if (file.found) continue;
    add(skipTheHype, `No ${file.path}`, file.path === '/llms.txt'
      ? 'Low priority. Google says Search ignores this file. Add one only if you will keep it current.'
      : 'Low priority. It mainly matters if you expect AI agents to carry out tasks on your site.');
  }
  if (r.files.some((f) => f.found)) add(skipTheHype, 'Having an AI file is not a ranking win', 'Keep it short and accurate. Spend your effort on the pages first.');

  const headline = fixNow.length
    ? `Fix the basics first: ${fixNow.length} item(s) need work.`
    : worthALook.length ? 'The basics hold up. A few things are worth a look.' : 'Solid. Do not buy anything to "optimize for AI" yet.';
  return { headline, fixNow, worthALook, skipTheHype };
}

'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { AuditReport, Finding } from '../lib/types.ts';
import { toMarkdown } from '../lib/report.ts';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Events carry no URLs or personal data. GTM can read them if it is added later. */
function track(event: string) {
  const w = window as unknown as { dataLayer?: object[] };
  (w.dataLayer ||= []).push({ event, tool: 'bot_reality_auditor' });
}

const button = 'btn';

function Findings({ title, items, tone }: { title: string; items: Finding[]; tone: string }) {
  return (
    <section className="mt-6">
      <h3 className={`text-lg font-bold ${tone}`}>{title} ({items.length})</h3>
      {items.length === 0 ? <p className="text-muted">Nothing here.</p> : (
        <ul className="mt-2 space-y-3">
          {items.map((f) => (
            <li key={f.title} className="border-l-4 border-line pl-3">
              <strong className="block">{f.title}</strong>
              <span className="text-muted">{f.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Details({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="card px-4">
      <summary className="cursor-pointer py-3 font-semibold">{title}</summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

export default function Auditor() {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<AuditReport | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setReport(null);
    track('audit_started');
    try {
      const res = await fetch(`${base}/api/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(58_000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'The check failed.');
      setReport(data as AuditReport);
      track('audit_completed');
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      // fetch and JSON failures have technical messages, so swap in a plain one.
      const plain = err instanceof Error && err.name === 'Error' ? err.message : 'The check did not finish. Try again.';
      setError(plain);
      track('audit_failed');
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!report) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toMarkdown(report)], { type: 'text/markdown' }));
    link.download = `bot-reality-${new URL(report.target).hostname}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    track('report_downloaded');
  }

  return (
    <>
      <form onSubmit={submit} className="mt-8" noValidate>
        <label htmlFor="url" className="block font-semibold">Website address</label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="url" name="url" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="example.com"
            aria-invalid={error ? true : undefined} aria-describedby={error ? 'url-error' : 'url-help'}
            className="min-h-12 w-full rounded-field border-[1.5px] border-field bg-card px-4 text-base"
          />
          <button type="submit" aria-disabled={busy} className={`${button} btn-cta shrink-0 ${busy ? 'cursor-wait opacity-70' : ''}`}>
            {busy ? 'Checking…' : 'Run the check'}
          </button>
        </div>
        <p id="url-help" className="mt-2 text-sm text-muted">Public pages only. We do not save what you enter.</p>
      </form>

      <p role="status" className="mt-4 text-muted">
        {busy ? 'Reading the page, robots.txt and links. This can take up to 30 seconds.' : report ? 'Check finished.' : ''}
      </p>
      <div role="alert">{error && <p id="url-error" className="mt-2 font-semibold text-bad">{error}</p>}</div>

      {report && (
        <div className="mt-6 space-y-6">
          <section aria-labelledby="verdict" className="card card-ring p-5 sm:p-7">
            <h2 id="verdict" ref={heading} tabIndex={-1} className="eyebrow">Reality Verdict</h2>
            <p className="mt-2 text-2xl font-bold leading-snug">{report.verdict.headline}</p>
            <p className="mt-1 text-sm text-muted">{report.target}</p>
            <Findings title="Fix first" items={report.verdict.fixNow} tone="text-bad" />
            <Findings title="Worth a look" items={report.verdict.worthALook} tone="text-warn" />
            <Findings title="Low value or hype" items={report.verdict.skipTheHype} tone="text-muted" />
            <button type="button" onClick={download} className={`${button} btn-solid mt-7 w-full sm:w-auto`}>Download report (.md)</button>
          </section>

          <section aria-labelledby="evidence" className="space-y-3">
            <h2 id="evidence" className="text-xl font-bold">The evidence</h2>
            <Details title="Page structure">
              <ul>
                <li>Words in raw HTML: {report.page.words}</li>
                <li>h1: {report.page.h1Count}, main: {report.page.main}, article: {report.page.article}, nav: {report.page.nav}</li>
                <li>JSON-LD: {report.page.jsonLdTypes.join(', ') || 'none'}</li>
                {report.page.truncated && <li>The page was large, so only the first part was read.</li>}
              </ul>
            </Details>
            <Details title="AI crawler rules">
              <p className="text-muted">{report.robots.note}</p>
              <ul className="mt-2">
                {report.robots.bots.map((b) => (
                  <li key={b.name} className="flex justify-between gap-3 border-b border-line py-1">
                    <span>{b.name} <span className="text-muted">({b.purpose})</span></span>
                    <span className={b.access === 'blocked' ? 'font-bold text-bad' : ''}>{b.access}</span>
                  </li>
                ))}
              </ul>
            </Details>
            <Details title="AI files and links">
              <ul>{report.files.map((f) => <li key={f.path}><strong>{f.path}</strong>: {f.note}</li>)}</ul>
              <ul className="mt-3 space-y-1">
                {report.links.map((l) => (
                  <li key={l.url}><span className={l.state === 'broken' ? 'font-bold text-bad' : 'font-semibold'}>{l.state} ({l.status ?? 'no answer'})</span> {l.url}</li>
                ))}
              </ul>
              {report.linksSkipped > 0 && <p className="mt-2 text-muted">{report.linksSkipped} more link(s) not checked.</p>}
            </Details>
            <Details title={`Claims to double-check (${report.claims.length})`}>
              <p className="text-muted">Text matching only. Read each one before you change anything.</p>
              <ul className="mt-2 list-disc pl-5">{report.claims.map((c) => <li key={c.source + c.detail}>{c.source}: {c.detail}</li>)}</ul>
            </Details>
          </section>
        </div>
      )}

      <aside aria-labelledby="cta" className="card mt-12 p-5">
        <h2 id="cta" className="text-lg font-bold">Want a hand with the fixes?</h2>
        <p className="mt-1 text-muted">I build and repair sites for small businesses and agencies. No pressure, and the report is yours either way.</p>
        <a href="https://matthummel.com/" onClick={() => track('cta_click')} className="mt-2 inline-block py-2 font-semibold text-accent underline underline-offset-4">
          See my work at matthummel.com
        </a>
      </aside>
    </>
  );
}

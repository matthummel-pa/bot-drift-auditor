import Auditor from '../components/Auditor.tsx';

export default function Page() {
  return (
    <>
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <a href="https://matthummel.com/" className="headline py-2 font-display text-sm font-black uppercase tracking-[0.06em]">
            Matt Hummel
          </a>
          <a href="https://labs.matthummel.com/" className="py-2 font-display text-sm font-bold text-ink underline underline-offset-4">
            Dev hub
          </a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
        <p className="eyebrow">Free tool</p>
        <h1 className="headline mt-4 pb-1 text-[clamp(2.1rem,7vw,3.5rem)] font-black leading-[1.04] tracking-[-0.035em]">
          What AI crawlers really get from your site
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          We read one page, your robots.txt, and your AI files. Then we tell you what is worth fixing and what is mostly hype.
        </p>
        <Auditor />
      </main>
    </>
  );
}

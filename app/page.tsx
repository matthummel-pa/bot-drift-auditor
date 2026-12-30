import Auditor from '../components/Auditor.tsx';

export default function Page() {
  return (
    <>
      <header className="border-b border-line bg-card">
        <div className="wrap flex items-center justify-between gap-3 py-4">
          <a href="https://matthummel.com/" className="wordmark py-2">
            Matt Hummel
          </a>
          <a href="https://labs.matthummel.com/" className="py-2 font-display text-sm font-bold text-ink underline underline-offset-4">
            Dev hub
          </a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="wrap py-12 sm:py-20">
        <p className="eyebrow">Free tool</p>
        <h1 className="headline mt-5">
          What AI crawlers <mark>really get</mark> from your site
        </h1>
        <p className="mt-8 max-w-2xl text-lg">
          We read one page, your robots.txt, and your AI files. Then we tell you what is worth fixing and what is mostly hype.
        </p>
        <div className="max-w-3xl"><Auditor /></div>
      </main>
      <footer className="bar">
        <div className="wrap">
          <a href="https://matthummel.com/">matthummel.com</a>
          <a href="https://labs.matthummel.com/">More free tools</a>
          <a href="https://github.com/matthummel-pa/bot-drift-auditor">Source on GitHub</a>
          <a className="dot" href="https://matthummel.com/hire/">Available for projects</a>
        </div>
      </footer>
    </>
  );
}

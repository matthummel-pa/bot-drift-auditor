import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const title = 'Bot-Reality Auditor: what AI crawlers see on your site';
const description = 'Free check of robots.txt, llms.txt, dead links and page structure. Get a plain verdict on what to fix and what to skip.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: siteUrl },
  openGraph: { title, description, url: siteUrl, type: 'website' },
};

const schema = {
  '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Bot-Reality Auditor',
  url: siteUrl, description, applicationCategory: 'DeveloperApplication',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans leading-relaxed antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:z-10 focus:bg-card focus:px-4 focus:py-2 focus:text-accent">
          Skip to main content
        </a>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      </body>
    </html>
  );
}

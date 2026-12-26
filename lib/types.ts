import type { Access } from './parse.ts';

export type BotPurpose = 'search' | 'user' | 'training';
export interface BotResult { name: string; owner: string; purpose: BotPurpose; access: Access; named: boolean }
export interface AiFile { path: string; found: boolean; status: number | null; note: string }
export interface LinkResult { url: string; status: number | null; state: 'ok' | 'broken' | 'unknown'; source: string }
export interface Claim { source: string; detail: string }
export interface Finding { title: string; detail: string }

export interface AuditReport {
  target: string;
  checkedAt: string;
  robots: { status: number | null; note: string; bots: BotResult[] };
  files: AiFile[];
  links: LinkResult[];
  linksSkipped: number;
  claims: Claim[];
  page: {
    title: string; h1Count: number; main: number; article: number; nav: number;
    jsonLdTypes: string[]; jsonLdErrors: number; words: number; noindex: boolean; truncated: boolean;
  };
  verdict: { headline: string; fixNow: Finding[]; worthALook: Finding[]; skipTheHype: Finding[] };
}

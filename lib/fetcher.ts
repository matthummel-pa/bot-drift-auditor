import http from 'node:http';
import https from 'node:https';
import { lookup as dnsLookup } from 'node:dns';
import type { LookupAddress, LookupOptions } from 'node:dns';
import zlib from 'node:zlib';
import type { Readable } from 'node:stream';
import { AuditError, isPublicAddress, parseTarget } from './ssrf.ts';

export interface FetchResult {
  status: number;
  url: string;          // final URL after redirects
  contentType: string;
  body: string;
  truncated: boolean;
}
export interface FetchOptions { method?: 'GET' | 'HEAD'; timeoutMs?: number; maxBytes?: number; }
export type Fetcher = (url: string, options?: FetchOptions) => Promise<FetchResult>;

const MAX_REDIRECTS = 4;
export const USER_AGENT = 'BotRealityAuditor/0.1';

/**
 * DNS lookup that rejects private answers. It runs inside the connection itself,
 * so the address that was checked is the address that gets used (no rebinding gap).
 */
export function safeLookup(
  hostname: string,
  options: LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void,
): void {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(new AuditError('That domain points to a private or reserved address.'), '', 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

function requestOnce(url: URL, method: string, maxBytes: number, signal: AbortSignal, lookup: typeof safeLookup) {
  return new Promise<FetchResult & { location?: string }>((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(url, {
      method, signal, lookup, agent: false,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/plain,text/markdown,*/*;q=0.5', 'accept-encoding': 'gzip, br' },
    }, (res) => {
      const base = {
        status: res.statusCode ?? 0, url: url.href,
        contentType: String(res.headers['content-type'] ?? ''), location: res.headers.location,
      };
      // Redirects and HEAD requests never need the body.
      if (method === 'HEAD' || (base.status >= 300 && base.status < 400)) {
        res.destroy();
        return resolve({ ...base, body: '', truncated: false });
      }
      const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase();
      let stream: Readable = res;
      if (encoding === 'gzip') stream = res.pipe(zlib.createGunzip());
      else if (encoding === 'br') stream = res.pipe(zlib.createBrotliDecompress());

      const chunks: Buffer[] = [];
      let size = 0;
      const done = (truncated: boolean) =>
        resolve({ ...base, body: Buffer.concat(chunks).toString('utf8'), truncated });
      stream.on('data', (chunk: Buffer) => {
        const room = maxBytes - size;
        size += chunk.length;
        chunks.push(chunk.length > room ? chunk.subarray(0, Math.max(room, 0)) : chunk);
        if (size > maxBytes) { done(true); res.destroy(); stream.destroy(); }
      });
      stream.on('end', () => done(false));
      stream.on('error', reject);
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}

/** Fetch with a time limit, a size cap, and every redirect hop re-checked. */
export function createFetcher(guard = { parse: parseTarget, lookup: safeLookup }): Fetcher {
  return async (input, options = {}) => {
  const { method = 'GET', timeoutMs = 8000, maxBytes = 1_000_000 } = options;
  const signal = AbortSignal.timeout(Math.max(timeoutMs, 1));
  let url = guard.parse(input);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await requestOnce(url, method, maxBytes, signal, guard.lookup);
      if (res.status >= 300 && res.status < 400 && res.location) {
        url = guard.parse(new URL(res.location, url).href);
        continue;
      }
      return res;
    }
    throw new AuditError('Too many redirects.');
  } catch (err) {
    if (signal.aborted) throw new AuditError('The site took too long to answer.');
    if (err instanceof AuditError) throw err;
    throw new AuditError('Could not connect to that site.');
  }
};
}

// Tests pass their own guard to reach a local server. The app always uses this one.
export const safeFetch = createFetcher();

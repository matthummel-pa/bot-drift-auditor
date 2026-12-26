// Exercises the real networking code against a local server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import type { AddressInfo } from 'node:net';
import { createFetcher, safeLookup } from '../lib/fetcher.ts';

const server = http.createServer((req, res) => {
  if (req.url === '/redirect') { res.writeHead(302, { location: '/ok' }); return res.end(); }
  if (req.url === '/to-metadata') { res.writeHead(302, { location: 'http://169.254.169.254/' }); return res.end(); }
  if (req.url === '/loop') { res.writeHead(302, { location: '/loop' }); return res.end(); }
  if (req.url === '/slow') return;
  if (req.url === '/bomb') { res.writeHead(200, { 'content-encoding': 'gzip' }); return res.end(zlib.gzipSync('a'.repeat(5_000_000))); }
  res.writeHead(200, { 'content-type': 'text/plain' }); res.end('hello');
});
let base = '';
before(() => new Promise<void>((done) => server.listen(0, '127.0.0.1', () => {
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; done();
})));
after(() => { server.closeAllConnections(); server.close(); });

// Lets this test server through while still refusing the metadata address.
const fetcher = createFetcher({
  parse: (input) => {
    const url = new URL(String(input));
    if (url.hostname !== '127.0.0.1') throw new Error('blocked hop');
    return url;
  },
  lookup: safeLookup,
});

test('follows a redirect', async () => assert.equal((await fetcher(`${base}/redirect`)).body, 'hello'));
test('re-checks every redirect hop', async () => { await assert.rejects(fetcher(`${base}/to-metadata`)); });
test('stops redirect loops', async () => { await assert.rejects(fetcher(`${base}/loop`), /Too many redirects/); });
test('times out', async () => { await assert.rejects(fetcher(`${base}/slow`, { timeoutMs: 200 }), /too long/); });
test('caps unzipped size', async () => {
  const res = await fetcher(`${base}/bomb`, { maxBytes: 1000 });
  assert.equal(res.body.length, 1000);
  assert.equal(res.truncated, true);
});
test('HEAD returns no body', async () => assert.equal((await fetcher(`${base}/ok`, { method: 'HEAD' })).body, ''));

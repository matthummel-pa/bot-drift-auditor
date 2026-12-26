import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuditError, isPublicAddress, parseTarget } from '../lib/ssrf.ts';
import { safeLookup } from '../lib/fetcher.ts';

test('private and reserved addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.31.0.1', '192.168.1.1', '169.254.169.254', '100.100.100.200', '0.0.0.0',
    '::1', '::', 'fe80::1', 'fd00:ec2::254', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', 'ff02::1']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  for (const ip of ['93.184.215.14', '8.8.8.8', '2606:4700:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
});

test('unsafe URLs are refused before any request', () => {
  for (const url of ['file:///etc/passwd', 'ftp://example.com', 'http://localhost', 'http://127.1', 'http://2130706433',
    'http://0x7f000001', 'http://[::1]/', 'http://[::ffff:169.254.169.254]/', 'http://user:pw@example.com',
    'http://example.com:8080', 'http://intranet', 'http://printer.local', 'http://localhost./', '', 42]) {
    assert.throws(() => parseTarget(url), AuditError, String(url));
  }
  assert.equal(parseTarget('example.com/a#b').href, 'https://example.com/a');
});

test('a name that resolves to loopback is blocked at connect time', async () => {
  const err = await new Promise<Error | null>((done) => safeLookup('localhost', { all: true }, (e) => done(e)));
  assert.match(err!.message, /private or reserved/);
});

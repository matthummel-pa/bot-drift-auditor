import { BlockList, isIP } from 'node:net';

// Two separate lists: Node treats IPv4 as IPv4-mapped IPv6 when they share one.
const v4 = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) v4.addSubnet(net, bits, 'ipv4');

// IPv6: allow only global unicast, then remove the special ranges inside it.
const v6Global = new BlockList();
v6Global.addSubnet('2000::', 3, 'ipv6');
const v6Special = new BlockList();
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  v6Special.addSubnet(net, bits, 'ipv6');
}

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !v4.check(ip, 'ipv4');
  if (family === 6) return v6Global.check(ip, 'ipv6') && !v6Special.check(ip, 'ipv6');
  return false;
}

export class AuditError extends Error {}

/** Parse and vet a URL before any network work. Throws AuditError with a plain message. */
export function parseTarget(input: unknown): URL {
  if (typeof input !== 'string' || !input.trim()) throw new AuditError('Enter a website address.');
  let raw = input.trim();
  if (raw.length > 2000) throw new AuditError('That address is too long.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;

  let url: URL;
  try { url = new URL(raw); } catch { throw new AuditError('That does not look like a web address.'); }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new AuditError('Only http and https addresses work.');
  if (url.username || url.password) throw new AuditError('Remove the user name and password from the address.');
  if (url.port) throw new AuditError('Only the standard web ports are allowed.');

  // WHATWG URL already turns forms like 0x7f.1 or 2130706433 into dotted IPv4.
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isIP(host)) {
    if (!isPublicAddress(host)) throw new AuditError('Private and local addresses are not allowed.');
  } else if (!host.includes('.') || /\.(local|localhost|internal|home\.arpa|test|invalid)$/i.test(host)) {
    throw new AuditError('Enter a public domain name.');
  }
  url.hash = '';
  return url;
}

import { runAudit } from '../../../lib/audit.ts';
import { allow } from '../../../lib/rateLimit.ts';
import { AuditError } from '../../../lib/ssrf.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  // Requiring JSON forces a CORS preflight, so other sites cannot call this from a browser.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Send JSON.' }, 415);

  const ip = request.headers.get('x-nf-client-connection-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  if (!allow(ip)) return json({ error: 'Too many checks. Wait a minute and try again.' }, 429);

  let url: unknown;
  try {
    const text = await request.text();
    if (text.length > 4000) return json({ error: 'Request too large.' }, 413);
    url = (JSON.parse(text) as { url?: unknown }).url;
  } catch {
    return json({ error: 'Send a JSON body like {"url": "example.com"}.' }, 400);
  }

  try {
    return json(await runAudit(url));
  } catch (err) {
    if (err instanceof AuditError) return json({ error: err.message }, 422);
    console.error('audit failed', err);
    return json({ error: 'Something broke on our end. Try again.' }, 500);
  }
}

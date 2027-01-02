// Andretta's job requests (sample pages, ads, obituaries, other): /api/sample-request, used by sample-request.html. Runs as a Cloudflare Pages Function.
// It starts one Claude scheduled task, which can only start draft work. Needs one secret in Cloudflare
// (Workers & Pages > breezy-website > Settings > Variables and Secrets > Production): SAMPLE_TASK_KEY. Nothing is saved here. A new or changed secret works after the next deploy.
const TASK = 'https://api.anthropic.com/v1/claude_code/routines/trig_01YCpXbpnFu5gkcG8oenDHW4/fire';
const SALT = '3c8d9a45711de7d2a73bdc45be101e96', HASH = 'ff1eab0ae21d39ee98307dc21e8d70fa436a33584fcd6830157a467447fa26ab';
const KINDS = { sample: 'sample website', ad: 'ad', obituary: 'obituary or life story video', other: 'something else' };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const bytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));

export async function rightCode(v) {
  const c = String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (!c || c.length > 80) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(c), 'PBKDF2', false, ['deriveBits']);
  const got = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: 20000 }, k, 256));
  const want = bytes(HASH); let d = 0; for (let i = 0; i < 32; i++) d |= got[i] ^ want[i]; return d === 0;
}
// At most 10 tries per visitor every 10 minutes, counted in Cloudflare's short-term cache.
async function tooMany(req) {
  const c = globalThis.caches?.default, ip = req.headers.get('cf-connecting-ip'); if (!c || !ip) return false;
  const k = new Request(`https://breezycareerservices.com/_limit/sample/${Math.floor(Date.now() / 600000)}/${encodeURIComponent(ip)}`);
  const n = Number(await (await c.match(k))?.text() || 0); if (n >= 10) return true;
  await c.put(k, new Response(String(n + 1), { headers: { 'cache-control': 'max-age=600' } })); return false;
}
export async function handle(req, env, send = fetch) {
  if (req.method !== 'POST' || req.headers.get('origin') !== new URL(req.url).origin) return json({ error: 'not allowed' }, 403);
  if (Number(req.headers.get('content-length') || 0) > 200000) return json({ error: 'That page is too big to send here. Please email it instead.' }, 413);
  let b; try { b = await req.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (await tooMany(req).catch(() => false)) return json({ error: 'Too many tries. Wait 10 minutes, then try again.' }, 429);
  if (!await rightCode(b?.code)) return json({ error: "That passcode isn't right. Check the email from Breezy." }, 401);
  const business = text(b.business, 100).replace(/\s+/g, ' '), details = text(b.details, 8000), page = String(b.page ?? '');
  const kind = Object.hasOwn(KINDS, b.kind) ? KINDS[b.kind] : KINDS.sample;
  if (business.length < 2) return json({ error: 'Add the name.' }, 400);
  if (!details && !page) return json({ error: 'Add the page file, or the details.' }, 400);
  if (page.length > 56000) return json({ error: 'That page is too big to send here. Please email it instead.' }, 413);
  if (!env.SAMPLE_TASK_KEY) return json({ error: 'not ready' }, 503);
  const body = JSON.stringify({ text: `SAMPLE REQUEST from Andretta's request page (passcode checked)\nKind: ${kind}\nBusiness: ${business}\nSent: ${new Date().toISOString()}\n\nDETAILS:\n${details || '(none)'}\n\nPAGE FILE (${page.length} characters):\n${page || '(none)'}` });
  try {
    const r = await send(TASK, { method: 'POST', signal: AbortSignal.timeout(20000), body, headers: { authorization: `Bearer ${env.SAMPLE_TASK_KEY}`, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'content-type': 'application/json' } });
    if (r.ok) { const d = await r.json().catch(() => ({})); return json({ ok: true, run: text(d.claude_code_session_id, 80) }); }
    console.log('task start failed', r.status);
  } catch (e) { console.log('task start failed', e?.name); }
  return json({ error: 'not ready' }, 502);
}
export const onRequest = ({ request, env }) => handle(request, env);

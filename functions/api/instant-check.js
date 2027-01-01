// Instant business check: /api/instant-check, used by check.html. Runs as a Cloudflare Pages Function.
// Needs one secret in Cloudflare (Pages project > Settings > Variables and Secrets): PLACES_KEY. Nothing from Google is saved: its rules only allow keeping the place ID.
const FIELDS = ['id', 'displayName', 'formattedAddress', 'businessStatus', 'googleMapsUri', 'rating', 'userRatingCount',
  'nationalPhoneNumber', 'websiteUri', 'regularOpeningHours.weekdayDescriptions'].map((f) => 'places.' + f).join(',');
const SOCIAL = /(^|\.)(facebook|instagram|linktr|tiktok|yelp)\.(com|ee)$/i;
const json = (d, s = 200, o = '') => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...(o && { 'access-control-allow-origin': o, 'access-control-allow-headers': 'content-type' }) } });
const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => new Set(clean(s).toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !/^(the|and|of|llc|inc|co)$/.test(w)));

export function sameBusiness(asked, found) {
  const a = words(asked), b = words(found); if (!a.size) return false;
  let hit = 0; for (const w of a) if (b.has(w)) hit++;
  return hit / a.size >= 0.5;
}
async function head(r, max = 300000) { // read at most 300 KB
  const rd = r.body?.getReader(); if (!rd) return ''; const d = new TextDecoder(); let t = '', n = 0;
  while (n < max) { const { done, value } = await rd.read(); if (done) break; n += value.length; t += d.decode(value, { stream: true }); }
  rd.cancel().catch(() => {}); return t;
}
export async function siteChecks(url, get = fetch) {
  let u; try { u = new URL(url); } catch { return []; }
  if (!/^https?:$/.test(u.protocol)) return [];
  if (SOCIAL.test(u.hostname.replace(/^www\./, ''))) return [{ ok: false, title: 'Your listing links to a social page, not a website', fix: 'A simple page of your own gives people prices, hours and a call button without signing in.' }];
  try {
    const r = await get(u, { redirect: 'follow', signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'BreezyCheck/1.0' } });
    if ([401, 403, 429, 503].includes(r.status)) return []; // blocks robots: say nothing rather than guess
    if (!r.ok) return [{ ok: false, title: "Your website didn't open for us", fix: 'Open it on your phone. If it fails there too, customers are seeing the same thing.' }];
    const h = await head(r), safe = new URL(r.url || u).protocol === 'https:';
    return [
      { ok: safe, title: safe ? 'Your website opens securely' : 'Your website shows as "Not secure"', fix: safe ? '' : 'Ask your web host to turn on https.' },
      ...(/name=["']?viewport/i.test(h) ? [{ ok: true, title: 'Your website is set up for phones' }] : [{ ok: false, maybe: true, title: "Your website may not be set up for phones", fix: 'Open it on your phone. If you have to zoom to read it, it needs work.' }]),
      ...(/href=["']?tel:/i.test(h) ? [{ ok: true, title: 'People can tap to call from your home page' }] : [{ ok: false, maybe: true, title: "We didn't see a tap-to-call number on your home page", fix: 'Put your phone number at the top as a link people can tap.' }]),
    ];
  } catch { return [{ ok: false, title: "Your website didn't open for us", fix: 'Open it on your phone. If it fails there too, customers are seeing the same thing.' }]; }
}
export function listingChecks(p) {
  const n = p.userRatingCount || 0, c = [];
  if (p.businessStatus && p.businessStatus !== 'OPERATIONAL') c.push({ ok: false, title: 'Google shows your business as closed', fix: 'Fix this first. Open your Google Business Profile and mark it open.' });
  c.push(p.nationalPhoneNumber ? { ok: true, title: 'Your phone number is on Google' } : { ok: false, title: 'No phone number on Google', fix: 'Add it, so people can call from the search results.' });
  c.push(p.regularOpeningHours?.weekdayDescriptions?.length ? { ok: true, title: 'Your hours are on Google' } : { ok: false, title: 'No hours on Google', fix: 'Add your hours, even if they are by appointment.' });
  c.push(p.websiteUri ? { ok: true, title: 'Your listing links to a page' } : { ok: false, title: 'No website on your listing', fix: 'Add a link. Even one page with prices and a call button helps.' });
  c.push(n >= 10 ? { ok: true, title: `You have ${n} Google reviews` } : { ok: false, title: n ? `You have ${n} Google review${n > 1 ? 's' : ''}` : 'No Google reviews yet', fix: 'Ask every customer for a review, and send them your review link.' });
  return c;
}
// At most 6 checks per visitor every 10 minutes. The counter lives in Cloudflare's short-term cache and clears itself.
async function tooMany(req) {
  const c = globalThis.caches?.default, ip = req.headers.get('cf-connecting-ip'); if (!c || !ip) return false;
  const slot = Math.floor(Date.now() / 600000), k = new Request(`https://breezycareerservices.com/_limit/${slot}/${encodeURIComponent(ip)}`);
  const n = Number(await (await c.match(k))?.text() || 0); if (n >= 6) return true;
  await c.put(k, new Response(String(n + 1), { headers: { 'cache-control': 'max-age=600' } })); return false;
}
export async function check(req, env) {
  const origin = req.headers.get('origin') || '', ok = origin === new URL(req.url).origin; // only our own page may call this
  if (!ok) return json({ error: 'not allowed' }, 403);
  if (req.method === 'OPTIONS') return json({}, 200, origin);
  if (req.method !== 'POST') return json({ error: 'not allowed' }, 405, origin);
  let b; try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400, origin); }
  const name = clean(b?.name), town = clean(b?.town);
  if (name.length < 2 || town.length < 2 || name.length > 80 || town.length > 60) return json({ error: 'Add your business name and town.' }, 400, origin);
  if (await tooMany(req).catch(() => false)) return json({ status: 'slow' }, 200, origin);
  if (!env.PLACES_KEY) return json({ status: 'busy' }, 200, origin);
  try {
    const r = await fetch(env.PLACES_URL || 'https://places.googleapis.com/v1/places:searchText', {
      method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'content-type': 'application/json', 'x-goog-api-key': env.PLACES_KEY, 'x-goog-fieldmask': FIELDS },
      body: JSON.stringify({ textQuery: `${name}, ${town}`, regionCode: 'US', pageSize: 5, includePureServiceAreaBusinesses: true,
        // without this nudge toward the south suburbs, Google leaves out businesses that hide their address
        locationBias: { circle: { center: { latitude: 41.557, longitude: -87.666 }, radius: 50000 } } }) });
    if (!r.ok) return json({ status: 'busy' }, 200, origin); // over the free limit or Google is down: page falls back to the email form
    const p = ((await r.json()).places || []).find((x) => sameBusiness(name, x.displayName?.text));
    if (!p) return json({ status: 'not_found' }, 200, origin);
    return json({ status: 'found', place: { name: p.displayName.text, address: p.formattedAddress || '', rating: p.rating, reviews: p.userRatingCount || 0, maps: p.googleMapsUri },
      checks: [...listingChecks(p), ...(p.websiteUri ? await siteChecks(p.websiteUri, env.GET || fetch) : [])] }, 200, origin);
  } catch { return json({ status: 'busy' }, 200, origin); }
}
export const onRequest = ({ request, env }) => check(request, env);

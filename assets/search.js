/* Site search: a dialog opened by [data-search-open] (the header loads this file on first tap).
   Index: /assets/search-index.json, built by tools/build_search.py. Runs in this browser only: nothing is sent anywhere.
   Also used by the /resources card filter: BreezySearch.load() and BreezySearch.test(text, query, syn). */
(() => {
  const d = document, W = window;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const norm = (s) => ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const STOP = new Set('a about an and any are at be can do does for free from get going got have help how i im in is it me my need of on or our out please show some that the there this to want what whats when where which who why will with you your'.split(' '));
  const stem = (w) => (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
  // each query word becomes a group of alternatives (the word, its singular, its synonyms); a group matches a word prefix
  const terms = (q, syn = {}) => norm(q).trim().split(' ').filter((w) => w && !STOP.has(w))
    .map((w) => [w, stem(w), ...[...(syn[w] || []), ...(syn[stem(w)] || [])].map((x) => norm(x).trim())]);
  const hit = (txt, alts) => alts.some((a) => txt.includes(' ' + a));
  const test = (text, q, syn) => { const t = norm(text); return terms(q, syn).every((g) => hit(t, g)); };

  const TYPE = { tool: 'Free tool', guide: 'Free guide', paid: 'Paid service', contact: 'Contact', other: '' };
  const POPULAR = [
    ['/credit-simulator#sim', 'Credit score calculator', 'tool'], ['/credit#letter-builder', 'Dispute letter builder', 'tool'],
    ['/budget#download', 'Budget template', 'tool'], ['/resume-templates#templates', 'Resume templates', 'tool'],
    ['/background-check', "What's on your background check", 'guide'], ['/illinois-grants', 'Illinois grants list', 'tool'],
  ];
  let idx;
  const load = () => (idx ||= fetch('/assets/search-index.json').then((r) => (r.ok ? r.json() : Promise.reject(r))).then((j) => {
    j.pages.forEach((p) => { p._t = norm(p.t); p._k = norm(p.k); p._d = norm(p.d); p._h = norm(p.h); });
    return j;
  }).catch((e) => { idx = null; throw e; }));

  function search(j, q) {
    const gs = terms(q, j.syn); if (!gs.length) return { list: [], exact: true };
    const ph = norm(q).replace(/^ (how to|i need|my|a) /, ' ');
    const F = [['_t', 10], ['_k', 5], ['_d', 3], ['_h', 2]];
    const scored = j.pages.map((p) => {
      let s = 0, n = 0;
      gs.forEach((g) => {
        // the typed word (or its singular) counts fully, a synonym counts half
        const own = g.slice(0, 2), w = Math.max(...F.map(([f, v]) => (hit(p[f], own) ? v : hit(p[f], g) ? v / 2 : 0)));
        if (w) { n++; s += w; }
      });
      if (!n) return null;
      if (p.y === 'tool') s += 3; else if (p.y === 'guide') s += 1;
      if (p._t.startsWith(' ' + gs[0][0])) s += 4;
      if (ph.trim().includes(' ') && (p._t + p._k).includes(ph)) s += 10; // the whole phrase, as typed
      return { p, s, n };
    }).filter(Boolean);
    const all = scored.filter((r) => r.n === gs.length);
    const pool = (all.length ? all : scored).sort((a, b) => b.n - a.n || b.s - a.s);
    const top = pool.length ? pool[0].s : 0;
    return { list: pool.filter((r) => r.s >= top * 0.3).slice(0, 8).map((r) => r.p), exact: !!all.length };
  }

  const CSS = `.sx{width:min(100% - 1.5rem,40rem);max-height:min(100dvh - 2rem,44rem);margin:1rem auto auto;padding:0;border:0;border-radius:var(--r-lg,22px);background:var(--paper,#fff);color:var(--ink,#1a1f29);box-shadow:0 30px 60px -20px rgb(11 23 38/.45);overflow:hidden;display:none}
.sx[open]{display:flex;flex-direction:column}.sx::backdrop{background:rgb(8 17 32/.6)}
@media (min-width:48em){.sx{margin-top:12vh}}
.sx__bar{display:grid;grid-template-columns:1fr auto;gap:.4rem .6rem;align-items:center;padding:1rem 1rem .75rem;border-bottom:1px solid var(--line,#e6dfcf)}
.sx__label{grid-column:1/-1;font:700 .95rem var(--font-head,sans-serif);color:var(--navy-800,#13263f)}
.sx__q{width:100%;min-height:48px;padding:.5rem 1rem .5rem 2.6rem;border:1.5px solid var(--navy-800,#13263f);border-radius:var(--r-pill,999px);font:400 1.05rem var(--font-body,sans-serif);color:inherit;background:var(--white,#fff) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%234A5260' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M20 20l-4-4'/%3E%3C/svg%3E") no-repeat .95rem center/1.1rem}
.sx__q:focus{outline:none;box-shadow:var(--focus-ring)}
.sx__close{min-height:48px;min-width:48px;padding:0 .9rem;border:1.5px solid var(--line,#e6dfcf);border-radius:var(--r-pill,999px);background:var(--white,#fff);color:var(--navy-800,#13263f);font:700 .92rem var(--font-body,sans-serif);cursor:pointer}
.sx__body{overflow-y:auto;overscroll-behavior:contain;padding:.75rem 1rem 1.25rem}
.sx__status{font-size:.88rem;color:var(--ink-2,#4a5260);margin-bottom:.5rem}
.sx__list{list-style:none;padding:0;margin:0;display:grid;gap:.4rem}
.sx__list a{display:grid;gap:.15rem;min-height:48px;padding:.65rem .85rem;border-radius:var(--r-md,14px);border:1px solid var(--line,#e6dfcf);background:var(--white,#fff);color:inherit;text-decoration:none}
.sx__list a:hover,.sx__list a:focus{border-color:var(--navy-800,#13263f);outline:none;box-shadow:var(--focus-ring)}
.sx__t{font:700 1.02rem/1.25 var(--font-head,sans-serif);color:var(--navy-800,#13263f)}
.sx__y{font:700 .72rem var(--font-body,sans-serif);letter-spacing:.04em;color:var(--sage,#4a6b50)}.sx__y--paid{color:var(--gold-700,#8a6a1f)}
.sx__d{font-size:.86rem;line-height:1.35;color:var(--ink-2,#4a5260);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sx__help{margin-top:1rem;font-size:.9rem;color:var(--ink-2,#4a5260)}.sx__help a{color:var(--navy-700,#1e3a5f);font-weight:650}`;

  let dlg, input, list, status, opener, timer;
  const item = (u, t, y, dsc) => `<li><a href="${esc(u)}">${y && TYPE[y] ? `<span class="sx__y${y === 'paid' ? ' sx__y--paid' : ''}">${TYPE[y]}</span>` : ''}<span class="sx__t">${esc(t)}</span>${dsc ? `<span class="sx__d">${esc(dsc)}</span>` : ''}</a></li>`;
  const popular = () => POPULAR.map(([u, t, y]) => item(u, t, y)).join('');
  const help = '<p class="sx__help">Can\'t find it? Call or text <a href="tel:+17087623636">(708) 762-3636</a> or email <a href="mailto:breezycareerservices@gmail.com">breezycareerservices@gmail.com</a>. A real person will help.</p>';

  function render() {
    const q = input.value.trim();
    if (!q) { status.textContent = 'Popular free tools'; list.innerHTML = popular(); return; }
    load().then((j) => {
      if (input.value.trim() !== q) return;
      const { list: r, exact } = search(j, q);
      if (!r.length) {
        status.textContent = `No match for "${q}". Try one of these:`;
        list.innerHTML = popular();
        return;
      }
      status.textContent = `${r.length} result${r.length > 1 ? 's' : ''}${exact ? '' : ' (closest matches)'} for "${q}"`;
      list.innerHTML = r.map((p) => item(p.u, p.t, p.y, p.d)).join('');
    }).catch(() => { status.textContent = 'Search could not load. Here are the popular free tools:'; list.innerHTML = popular(); });
  }

  function build() {
    const st = d.createElement('style'); st.textContent = CSS; d.head.append(st);
    dlg = d.createElement('dialog'); dlg.className = 'sx'; dlg.setAttribute('aria-labelledby', 'sx-label');
    dlg.innerHTML = `<form class="sx__bar" role="search" method="dialog"><label class="sx__label" id="sx-label" for="sx-q">Search free tools, guides and services</label>
<input class="sx__q" id="sx-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Try: credit score, resume, record" aria-describedby="sx-status">
<button class="sx__close" type="button" data-sx-close>Close</button></form>
<div class="sx__body"><p class="sx__status" id="sx-status" aria-live="polite"></p><ul class="sx__list" aria-label="Results"></ul>${help}</div>`;
    d.body.append(dlg);
    input = dlg.querySelector('input'); list = dlg.querySelector('.sx__list'); status = dlg.querySelector('#sx-status');
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 90); });
    dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const a = list.querySelector('a'); if (a && input.value.trim()) a.click(); });
    dlg.querySelector('[data-sx-close]').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); if (e.target.closest('.sx__list a')) dlg.close(); });
    dlg.addEventListener('close', () => { d.documentElement.classList.remove('is-locked'); opener?.focus(); });
    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const as = [...list.querySelectorAll('a')]; const i = as.indexOf(d.activeElement);
      if (!as.length) return; e.preventDefault();
      if (e.key === 'ArrowDown') (as[i + 1] || as[0]).focus(); else (i <= 0 ? input : as[i - 1]).focus();
    });
  }

  function open(btn) {
    opener = btn || null;
    if (!dlg) build();
    const menuBtn = d.querySelector('[data-menu-toggle][aria-expanded="true"]'); if (menuBtn) menuBtn.click();
    render(); dlg.showModal(); d.documentElement.classList.add('is-locked'); input.focus(); input.select();
    load().catch(() => {});
  }

  W.BreezySearch = { open, load, test, terms, query: (q) => load().then((j) => search(j, q)) };
})();

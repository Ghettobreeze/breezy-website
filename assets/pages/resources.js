/* page: resources. Shelves ("See all"), search, welcome-back bar, card progress, seasonal banner.
   This device only: breezy:recent (guide.js), breezy:check:* (breezy.js). Nothing is sent. */
(() => {
  const d = document, W = window, B = W.Breezy || {};
  const store = B.store || { get() { return null; }, set() {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || d.documentElement.dataset.motion === 'off';
  const t = new Date(), today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

  /* seasonal banner hides itself after its date, even before the next rebuild */
  $$('[data-expires]').forEach((a) => { if (a.dataset.expires < today) a.hidden = true; });

  /* shelves: first 4 cards, then "See all" */
  const shelves = $$('[data-shelf]');
  d.documentElement.classList.add('res-js');
  shelves.forEach((s) => {
    const btn = s.querySelector('[data-shelf-more]'); if (!btn) return;
    const label = btn.textContent;
    btn.addEventListener('click', () => {
      const open = s.classList.toggle('shelf--open');
      btn.setAttribute('aria-expanded', open);
      btn.textContent = open ? 'Show fewer' : label;
      if (open) s.querySelector('[data-more]')?.focus({ preventScroll: true });
      else s.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    });
  });

  /* one search (in the hero): filters every shelf, shows top matches right under the box */
  const cards = $$('[data-filter-item]'), boxes = $$('[data-res-search]');
  const status = d.querySelector('[data-res-status]'), peek = d.querySelector('[data-res-peek]'), none = d.querySelector('[data-res-none]');
  // everyday words people type, mapped to the words the guides use
  const EXTRA = { evicted: 'eviction', evict: 'eviction', landlord: 'eviction rent', apartment: 'rent eviction', housing: 'rent eviction', laid: 'lost job unemployment', fired: 'lost job unemployment', unemployed: 'lost job unemployment', christmas: 'holiday', toys: 'holiday', food: 'holiday', heat: 'holiday', wfh: 'remote', home: 'remote', online: 'remote', felony: 'record', conviction: 'record', jail: 'record', prison: 'record', cdl: 'training', cna: 'training', training: 'training', trade: 'training', fair: 'training', loan: 'funding grants', money: 'budget grants', teen: 'first job' };
  let q = '', syn = null, S = null;
  const norm = (x) => ' ' + x.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
  const expand = (query) => norm(query).trim().split(' ').filter(Boolean).map((w) => [w].concat((EXTRA[w] || '').split(' ').filter(Boolean)));
  const simple = (text, query) => { const tx = norm(text); return expand(query).every((g) => g.some((w) => tx.includes(' ' + w))); };
  const match = (c) => { const tx = c.textContent + ' ' + (c.dataset.keywords || ''); return simple(tx, q) || (S && syn ? S.test(tx, q, syn) : false); };
  const getS = () => (W.BreezySearch ? Promise.resolve(W.BreezySearch) : new Promise((res, rej) => {
    const sc = d.createElement('script'); sc.src = '/assets/search.js?v=20261223'; sc.onload = () => res(W.BreezySearch); sc.onerror = rej; d.head.append(sc);
  }));
  let loading;
  const ready = () => (loading ||= getS().then((s) => s.load().then((j) => { S = s; syn = j.syn; })).catch(() => {}));
  const apply = () => {
    const hits = [];
    d.documentElement.classList.toggle('res-searching', !!q);
    cards.forEach((c) => { const ok = !q || match(c); c.hidden = !ok; if (ok) hits.push(c); });
    shelves.forEach((s) => { s.hidden = !!q && !s.querySelector('[data-filter-item]:not([hidden])'); });
    if (status) status.textContent = q ? `${hits.length} guide${hits.length === 1 ? '' : 's'} match "${q}"` : '';
    if (none) none.hidden = !q || hits.length > 0;
    if (!peek) return;
    const gs = expand(q);
    const has = (tx, g) => g.some((x) => tx.includes(' ' + x));
    const rank = (c) => { const h = norm(c.querySelector('h3').textContent), k = norm(c.dataset.keywords || ''); return gs.reduce((n, g) => n + (has(h, g) ? 6 : has(k, g) ? 4 : 1), 0); };
    const top = q ? hits.map((c, i) => [c, rank(c), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 3).map((x) => x[0]) : [];
    peek.innerHTML = !q ? '' : top.length
      ? `<p class="res-peek__n">${hits.length} match${hits.length > 1 ? 'es' : ''}:</p><ul>${top.map((c) => `<li><a href="${esc(c.getAttribute('href'))}">${esc(c.querySelector('h3').textContent)}</a></li>`).join('')}</ul>${hits.length > 3 ? `<a class="res-peek__all" href="#guides">See all ${hits.length} below ↓</a>` : ''}`
      : `<p class="res-peek__n">No guide matches "${esc(q)}". Try another word, <a href="/resources#guides" data-search-open>search the whole site</a>, or email <a href="mailto:breezycareerservices@gmail.com">breezycareerservices@gmail.com</a> and Shawn will point you somewhere useful.</p>`;
  };
  boxes.forEach((box) => box.addEventListener('input', () => {
    q = box.value.trim(); apply(); if (q && !S) ready().then(apply);
  }));
  d.querySelector('[data-res-form]')?.addEventListener('submit', (e) => {
    e.preventDefault(); const first = peek?.querySelector('li a');
    if (first) location.href = first.href; else d.getElementById('guides').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  });
  const pre = new URLSearchParams(location.search).get('q');
  if (pre) { boxes.forEach((b) => { b.value = pre; }); q = pre.trim(); apply(); ready().then(apply); }

  /* pick up where you left off */
  const box = d.querySelector('[data-welcome]');
  const ago = (ts) => { const n = Math.floor((Date.now() - ts) / 864e5); return n < 1 ? 'earlier today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : 'a while back'; };
  function welcome() {
    if (!box) return;
    const recent = (store.get('recent') || []).filter((r) => r && r.p && r.t);
    const rows = recent.slice(0, 2).map((r) => {
      const l = (r.l || []).find((x) => x.done > 0 && x.total);
      return `<li><span class="welcome__what"><strong>${esc(r.t)}</strong>${r.s ? ` at <em>${esc(r.s)}</em>` : ''}${l ? ` · ${esc(l.label || 'Checklist')}: ${l.done} of ${l.total} done` : ''} <span class="welcome__ago">(${ago(r.at || 0)})</span></span><a class="welcome__go" href="${esc(r.p)}${r.a ? '#' + esc(r.a) : ''}">Pick up there <span aria-hidden="true">→</span></a></li>`;
    });
    if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = `<p class="welcome__hi">Welcome back. Pick up where you left off:</p><ul class="welcome__list">${rows.join('')}</ul><p class="welcome__forget">Saved on this device only. <button type="button" data-forget>Forget me</button></p>`;
    box.hidden = false;
  }

  /* guide cards: show progress if you've started one */
  function progress() {
    const recent = store.get('recent') || [];
    let keys = []; try { keys = Object.keys(localStorage).filter((k) => k.startsWith('breezy:check:')); } catch (e) {}
    $$('[data-guide]').forEach((c) => {
      c.querySelector('.gcard__started')?.remove();
      const g = c.dataset.guide, r = recent.find((x) => x.p === g);
      const ticks = keys.filter((k) => k.slice(13).replace(/\.html(?=:)/, '').startsWith(g + ':')).reduce((n, k) => n + ((store.get(k.slice(7)) || []).length), 0);
      if (!r && !ticks) return;
      const l = r && (r.l || []).reduce((a, x) => ({ done: a.done + x.done, total: a.total + x.total }), { done: 0, total: 0 });
      const txt = l && l.total && l.done ? `Started · ${l.done} of ${l.total} ticked` : ticks ? `Started · ${ticks} ticked` : 'You started this one';
      c.querySelector('.gcard__go').insertAdjacentHTML('beforebegin', `<span class="gcard__started">${esc(txt)}</span>`);
    });
  }
  d.addEventListener('click', (e) => { if (e.target.closest('[data-forget]')) setTimeout(() => { welcome(); progress(); }, 0); });
  welcome(); progress();
})();

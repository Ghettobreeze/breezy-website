/* page: resources. Situations, 30-second plan, welcome-back bar, card progress. Words: resources-data.json (loaded on first tap).
   This device only: breezy:plan (after Save), breezy:recent (guide.js), breezy:check:* (breezy.js). Nothing is sent. */
(() => {
  const d = document, W = window, B = W.Breezy || {};
  const store = B.store || { get() { return null; }, set() {} };
  const say = B.say || (() => {});
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const SITE = 'https://breezycareerservices.com';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || d.documentElement.dataset.motion === 'off';
  let dp; const data = () => (dp ||= fetch('/assets/pages/resources-data.json?v=20261217').then((r) => (r.ok ? r.json() : Promise.reject(r))).catch((e) => { dp = null; throw e; }));
  const hashKey = () => (location.hash.match(/plan=([\w.]+)/) || [])[1];

  /* situations: a warm word, then the exact sections */
  const route = d.querySelector('[data-route]'), sits = d.querySelector('[data-sits]');
  if (route && sits) {
    sits.addEventListener('click', (e) => {
      const a = e.target.closest('[data-sit]'); if (!a) return;
      e.preventDefault();
      data().then((D) => {
        const s = D.sits[a.dataset.sit]; if (!s) { location.href = a.href; return; }
        const was = a.getAttribute('aria-current') === 'true';
        $$('[data-sit]', sits).forEach((x) => x.removeAttribute('aria-current'));
        if (was) { route.hidden = true; return; }
        a.setAttribute('aria-current', 'true');
        route.innerHTML = `<div class="route__card" tabindex="-1"><p class="route__you">You said: <strong>${esc(a.textContent.trim())}</strong></p><p class="route__say">${esc(s.say)}</p><a class="route__go" href="${esc(s.go[0])}"><span class="route__label">Start here · ${esc(s.go[2])}</span><span class="route__title">${esc(s.go[1])}</span><span class="route__arrow" aria-hidden="true">→</span></a><p class="route__then">Then:</p><ul class="route__list">${s.then.map(([h, t]) => `<li><a href="${esc(h)}">${esc(t)} →</a></li>`).join('')}</ul><div class="route__bar"><a class="btn btn--sm btn--line" href="#plan">Make me a 3-step plan</a><button type="button" class="route__close" data-route-close>Close</button></div></div>`;
        route.hidden = false;
        route.querySelector('.route__card').focus({ preventScroll: true });
        const r = route.getBoundingClientRect();
        if (r.bottom > innerHeight || r.top < 0) route.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
      }).catch(() => { location.href = a.href; });
    });
    route.addEventListener('click', (e) => {
      if (!e.target.closest('[data-route-close]')) return;
      route.hidden = true; const cur = sits.querySelector('[aria-current]'); cur?.removeAttribute('aria-current'); cur?.focus();
    });
  }

  /* the 30-second plan */
  const Q1 = { q: "What's on your mind most?", opts: [['work', 'Work and finding a job', 'work'], ['money', 'Money, bills or credit', 'money'], ['biz', 'My business', 'biz'], ['care', 'Someone I care about', 'family']] };
  const planOf = (D, k) => {
    const [a, b, t] = (k || '').split('.'); const p = D.plans[a + '.' + b];
    if (!p || !D.when[t]) return null;
    return { k, name: p[0], intro: p[1], steps: p[2].slice(0, 2).concat([t === 'help' ? D.help[p[3]] : p[2][2]]), when: D.when[t], time: D.time[t] };
  };
  // the plan card itself (render, save, print, copy) lives in resources-plan.js + .css, loaded on first use
  let pm; const planMod = () => (pm ||= new Promise((res, rej) => {
    const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/pages/resources-plan.css?v=20261204'; d.head.append(l);
    const sc = d.createElement('script'); sc.src = '/assets/pages/resources-plan.js?v=20261204';
    sc.onload = () => (W.BreezyPlan ? res(W.BreezyPlan) : rej()); sc.onerror = () => { pm = null; rej(); }; d.head.append(sc);
  }));
  const stage = d.querySelector('[data-plan-stage]');
  let answers = [];
  const qHTML = (q, step) => `<div class="planner__q"><p class="pathfinder__progress">Question ${step} of 3<span style="--p:${step * 33.4}%"></span></p><p class="planner__legend" tabindex="-1">${esc(q.q)}</p><ul class="pathfinder__options planner__opts">${q.opts.map(([v, label, dot]) => `<li><button type="button" class="pathfinder__opt" data-v="${esc(v)}">${dot ? `<span class="sit__dot sit__dot--${dot}" aria-hidden="true"></span>` : ''}${esc(label)}</button></li>`).join('')}</ul>${step > 1 ? '<button type="button" class="pathfinder__back" data-back>Back</button>' : '<p class="planner__note">Three taps. Nothing leaves this device.</p>'}</div>`;
  const ask = (D, focus) => {
    delete stage.dataset.k;
    const step = answers.length + 1;
    stage.innerHTML = qHTML(step === 1 ? Q1 : step === 2 ? D.q2[answers[0]] : D.q3, step);
    if (focus) stage.querySelector('.planner__legend').focus();
  };
  const show = (k, focus) => Promise.all([data(), planMod()]).then(([D, m]) => (planOf(D, k) ? m.show(D, k, focus) : ask(D, focus)));
  W.BreezyRes = { store, say, esc, $$, planOf, SITE, data, stage, welcome: () => welcome(), ask: (D, f) => { answers = []; ask(D, f); } };
  if (stage) {
    stage.innerHTML = qHTML(Q1, 1); // the first question needs no data
    stage.addEventListener('click', (e) => {
      const o = e.target.closest('[data-v]'), back = e.target.closest('[data-back]');
      if (o || back) {
        data().then((D) => {
          if (back) { answers.pop(); return ask(D, true); }
          answers.push(o.dataset.v);
          if (answers.length < 3) return ask(D, true);
          const k = answers.join('.'); history.replaceState(null, '', '#plan=' + k); show(k, true);
        }).catch(() => { stage.innerHTML = '<p class="planner__nojs">Sorry, the check didn\'t load. Every guide is listed below.</p>'; });
      } else if (stage.dataset.k) planMod().then((m) => m.click(e));
    });
    stage.addEventListener('change', (e) => { if (stage.dataset.k) planMod().then((m) => m.change(e)); });
    if (hashKey()) show(hashKey()).catch(() => {});
  }

  /* pick up where you left off */
  const box = d.querySelector('[data-welcome]');
  const ago = (t) => { const n = Math.floor((Date.now() - t) / 864e5); return n < 1 ? 'earlier today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : 'a while back'; };
  function welcome() {
    if (!box) return;
    const plan = store.get('plan');
    const recent = (store.get('recent') || []).filter((r) => r && r.p && r.t);
    const draw = (D) => {
      const pl = plan && D && planOf(D, plan.k); const rows = [];
      if (pl) rows.push(`<li><span class="welcome__what"><strong>Your plan: ${esc(pl.name)}</strong> · ${(plan.done || []).length} of 3 steps done</span><a class="welcome__go" href="#plan=${esc(plan.k)}" data-open-plan="${esc(plan.k)}">See my plan <span aria-hidden="true">→</span></a></li>`);
      recent.slice(0, pl ? 1 : 2).forEach((r) => {
        const l = (r.l || []).find((x) => x.done > 0 && x.total);
        rows.push(`<li><span class="welcome__what"><strong>${esc(r.t)}</strong>${r.s ? ` at <em>${esc(r.s)}</em>` : ''}${l ? ` · ${esc(l.label || 'Checklist')}: ${l.done} of ${l.total} done` : ''} <span class="welcome__ago">(${ago(r.at || 0)})</span></span><a class="welcome__go" href="${esc(r.p)}${r.a ? '#' + esc(r.a) : ''}">Pick up there <span aria-hidden="true">→</span></a></li>`);
      });
      if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
      box.innerHTML = `<p class="welcome__hi">Welcome back. Pick up where you left off:</p><ul class="welcome__list">${rows.join('')}</ul><p class="welcome__forget">Saved on this device only. <button type="button" data-forget>Forget me</button></p>`;
      box.hidden = false;
    };
    if (plan && plan.k) data().then(draw, () => draw(null)); else draw(null);
  }
  box?.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open-plan]'); if (!o || !stage) return;
    e.preventDefault();
    history.replaceState(null, '', '#plan=' + o.dataset.openPlan);
    show(o.dataset.openPlan).then(() => { d.getElementById('plan').scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); stage.querySelector('.plan')?.focus({ preventScroll: true }); });
  });

  /* library filter: chips + search boxes (hero and library). Any word order, synonyms and each card's hidden data-keywords,
     using the same matcher as the site search (assets/search.js, loaded on first search). */
  const fg = d.querySelector('[data-res-filter]'), grid = d.querySelector('[data-res-cards]');
  if (fg && grid) {
    const cards = $$('[data-filter-item]', grid), boxes = $$('[data-res-search]');
    const status = d.querySelector('[data-res-status]'), peek = d.querySelector('[data-res-peek]'), none = d.querySelector('[data-res-none]');
    let tag = 'all', q = '', syn = null, S = null;
    const norm = (x) => ' ' + x.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
    const simple = (text, query) => { const t = norm(text); return norm(query).trim().split(' ').filter(Boolean).every((w) => t.includes(' ' + w)); };
    const match = (c) => { const t = c.textContent + ' ' + (c.dataset.keywords || ''); return S && syn ? S.test(t, q, syn) : simple(t, q); };
    const getS = () => (W.BreezySearch ? Promise.resolve(W.BreezySearch) : new Promise((res, rej) => {
      const sc = d.createElement('script'); sc.src = '/assets/search.js?v=20261217'; sc.onload = () => res(W.BreezySearch); sc.onerror = rej; d.head.append(sc);
    }));
    let loading;
    const ready = () => (loading ||= getS().then((s) => s.load().then((j) => { S = s; syn = j.syn; })).catch(() => {}));
    const apply = () => {
      const hits = [];
      cards.forEach((c) => { const ok = (tag === 'all' || c.dataset.tags.split(' ').includes(tag)) && (!q || match(c)); c.hidden = !ok; if (ok) hits.push(c); });
      if (status) status.textContent = q || tag !== 'all' ? `${hits.length} shown` : '';
      if (none) none.hidden = hits.length > 0;
      if (peek) {
        const gs = S && syn ? S.terms(q, syn) : norm(q).trim().split(' ').filter(Boolean).map((w) => [w]);
        const has = (t, g) => g.some((x) => t.includes(' ' + x));
        const rank = (c) => { const h = norm(c.querySelector('h3').textContent), k = norm(c.dataset.keywords || ''); const t = norm(c.textContent); return gs.reduce((n, g) => { const o = g.slice(0, 2); return n + (has(h, o) ? 6 : has(k, o) ? 4 : has(t, o) ? 2 : has(h, g) || has(k, g) ? 1 : 0); }, 0); };
        const top = q ? hits.map((c, i) => [c, rank(c), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 3).map((x) => x[0]) : [];
        peek.innerHTML = !q ? '' : top.length
          ? `<p class="res-peek__n">${hits.length} match${hits.length > 1 ? 'es' : ''}:</p><ul>${top.map((c) => `<li><a href="${esc(c.getAttribute('href'))}">${esc(c.querySelector('h3').textContent)}</a></li>`).join('')}</ul>${hits.length > 3 ? `<a class="res-peek__all" href="#guides">See all ${hits.length} below ↓</a>` : ''}`
          : `<p class="res-peek__n">No guide matches "${esc(q)}". <a href="/resources#guides" data-search-open>Search the whole site</a> or tap a tool below.</p>`;
      }
    };
    fg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]'); if (!b) return;
      tag = b.dataset.filter; $$('[data-filter]', fg).forEach((x) => x.setAttribute('aria-pressed', x === b)); apply();
    });
    boxes.forEach((box) => box.addEventListener('input', () => {
      q = box.value.trim(); boxes.forEach((o) => { if (o !== box) o.value = box.value; });
      apply(); if (q && !S) ready().then(apply);
    }));
    d.querySelector('[data-res-form]')?.addEventListener('submit', (e) => {
      e.preventDefault(); const first = peek?.querySelector('li a');
      if (first) location.href = first.href; else d.getElementById('guides').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
    });
    const pre = new URLSearchParams(location.search).get('q');
    if (pre) { boxes.forEach((b) => { b.value = pre; }); q = pre.trim(); apply(); ready().then(apply); }
  }

  /* guide cards: show progress if you've started one */
  function cards() {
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

  // any "Forget me" (footer, welcome bar, plan): breezy.js clears storage first, then we redraw
  d.addEventListener('click', (e) => {
    if (!e.target.closest('[data-forget]')) return;
    setTimeout(() => { welcome(); cards(); if (stage?.dataset.k) show(stage.dataset.k); }, 0);
  });
  welcome(); cards();
})();

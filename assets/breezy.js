/* Breezy site JS: vanilla, deferred, no tracking. Each module is a no-op when its hook is absent.
   Saved data lives only in this browser's localStorage under "breezy:" and [data-forget] clears it. Contract: CONTRACT.md */
(() => {
  const d = document, W = window, root = d.documentElement;
  root.classList.replace('no-js', 'js');
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const mq = W.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => mq.matches || root.dataset.motion === 'off';
  const hasIO = 'IntersectionObserver' in W;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('breezy:' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('breezy:' + k, JSON.stringify(v)); } catch (e) {} },
    clear() { try { Object.keys(localStorage).filter((k) => k.startsWith('breezy:')).forEach((k) => localStorage.removeItem(k)); } catch (e) {} },
  };
  let liveEl;
  const say = (msg) => {
    if (!liveEl) { liveEl = d.createElement('p'); liveEl.className = 'u-visually-hidden'; liveEl.setAttribute('aria-live', 'polite'); d.body.append(liveEl); }
    liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = msg; }, 60);
  };
  const onView = (els, fn, opts = { rootMargin: '0px 0px -10% 0px', threshold: 0.15 }) => {
    if (!hasIO) return els.forEach(fn);
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), opts);
    els.forEach((el) => io.observe(el));
  };
  const extLink = (href, label, cls) => {
    const ext = /^https?:/.test(href);
    return `<a class="${cls || ''}" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}${ext ? '<span class="u-visually-hidden"> (opens in a new tab)</span>' : ''}</a>`;
  };

  /* nav: sticky header state, mobile sheet with Esc, focus trap, focus return and scroll lock */
  function nav() {
    const h = d.querySelector('[data-header]'); if (!h) return;
    const setH = () => root.style.setProperty('--header-h', h.offsetHeight + 'px');
    const scrolled = () => h.classList.toggle('is-scrolled', scrollY > 80);
    addEventListener('scroll', scrolled, { passive: true }); scrolled(); setH();
    const btn = h.querySelector('[data-menu-toggle]'); const menu = btn && d.getElementById(btn.getAttribute('aria-controls'));
    if (!menu) return;
    const label = btn.querySelector('[data-menu-label]');
    const isOpen = () => btn.getAttribute('aria-expanded') === 'true';
    const set = (open, refocus) => {
      setH(); btn.setAttribute('aria-expanded', open); menu.classList.toggle('is-open', open); root.classList.toggle('is-locked', open);
      if (label) label.textContent = open ? 'Close' : 'Menu';
      if (open) menu.querySelector('a,button')?.focus(); else if (refocus) btn.focus();
    };
    btn.addEventListener('click', () => set(!isOpen()));
    menu.addEventListener('click', (e) => { if (e.target.closest('a') && isOpen()) set(false); });
    d.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') set(false, true);
      if (e.key === 'Tab') {
        const f = [btn, ...$$('a[href],button', menu)]; const i = f.indexOf(d.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    W.matchMedia('(min-width: 64em)').addEventListener('change', () => isOpen() && set(false));
    addEventListener('resize', setH, { passive: true });
  }

  /* mobile sticky action bar: shows after the hero leaves view, hides near CTA bands and the footer */
  function actionBar() {
    const bar = d.querySelector('[data-action-bar]'); if (!bar) return;
    const hero = d.querySelector('main .hero') || d.querySelector('main > *');
    if (!hasIO || !hero) return bar.classList.add('is-shown');
    let past = false; const near = new Set();
    const upd = () => bar.classList.toggle('is-shown', past && !near.size);
    new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; upd(); }).observe(hero);
    const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? near.add(e.target) : near.delete(e.target))); upd(); });
    $$('.cta-band, .site-footer').forEach((el) => io.observe(el));
  }

  /* reveal: scroll-driven CSS where supported (.sd), IntersectionObserver otherwise */
  function reveal() {
    const els = $$('[data-reveal]'); if (!els.length) return;
    if (still()) return els.forEach((el) => el.classList.add('is-in'));
    if (W.CSS && CSS.supports('animation-timeline: view()')) root.classList.add('sd');
    onView(els, (el) => el.classList.add('is-in'));
  }

  /* count-up: animates digits to the number already in the HTML */
  function countTo(el, to, ms = 1200) {
    const m = el.textContent.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/s); if (!m) return;
    const target = to ?? parseFloat(m[2].replace(/,/g, '')); const dec = (m[2].split('.')[1] || '').length;
    const fmt = (n) => m[1] + (m[2].includes(',') ? n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : n.toFixed(dec)) + m[3];
    if (still()) { el.textContent = fmt(target); return; }
    const t0 = performance.now();
    const tick = (t) => { const p = Math.min(1, (t - t0) / ms); el.textContent = fmt(target * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  function countup() { if (!still()) onView($$('[data-countup]'), (el) => countTo(el)); }

  /* score dial: [data-dial data-value="72"], value 0-100 */
  function setDial(el, v) {
    v = Math.max(0, Math.min(100, Math.round(v))); el.dataset.value = v; el.style.setProperty('--val', v);
    const n = el.querySelector('.dial__num'); if (n) { n.textContent = '0'; countTo(n, v, 1400); }
  }
  function dials() {
    $$('[data-dial]').forEach((el) => { if (!still()) el.style.setProperty('--val', 0); });
    onView($$('[data-dial]'), (el) => setDial(el, +el.dataset.value || 0));
  }

  /* before/after slider: native range drives --pos */
  function ba() {
    $$('[data-ba]').forEach((el) => {
      const r = el.querySelector('input[type=range]'); if (!r) return;
      const upd = () => { el.style.setProperty('--pos', r.value + '%'); r.setAttribute('aria-valuetext', `Showing ${100 - r.value}% after`); };
      r.addEventListener('input', upd); upd();
    });
  }

  /* pathfinder: inline [data-pathfinder] and the header dialog [data-open-pathfinder]; data in /assets/pathfinder.json */
  let pfData;
  const loadPF = () => (pfData ||= fetch('/assets/pathfinder.json').then((r) => (r.ok ? r.json() : Promise.reject(r))).catch((e) => { pfData = null; throw e; }));
  const goStart = (stage, data) => (stage._home ? stage._home() : renderNode(stage, data, data.start, []));
  function renderNode(stage, data, id, trail) {
    const n = data.nodes[id];
    stage.innerHTML = `<div class="stack"><p class="pathfinder__progress">Question ${trail.length + 1} of 2<span style="--p:${(trail.length + 1) * 50}%"></span></p>
      <p class="pathfinder__q" tabindex="-1">${esc(n.q)}</p>${n.sub ? `<p class="pathfinder__sub">${esc(n.sub)}</p>` : ''}
      <ul class="pathfinder__options">${n.options.map((o, i) => `<li><button type="button" class="pathfinder__opt" data-i="${i}"><span class="pathfinder__dot" style="--dot:${esc(o.dot || '')}" aria-hidden="true"></span>${esc(o.label)}</button></li>`).join('')}</ul>
      ${trail.length ? '<button type="button" class="pathfinder__back" data-back>Back</button>' : ''}</div>`;
    stage.onclick = (e) => {
      const b = e.target.closest('[data-i],[data-back]'); if (!b) return;
      if (b.hasAttribute('data-back')) return trail.length === 1 && stage._home ? stage._home() : renderNode(stage, data, trail[trail.length - 1], trail.slice(0, -1));
      const o = n.options[+b.dataset.i];
      o.next ? renderNode(stage, data, o.next, [...trail, id]) : renderResult(stage, data, o.result, [...trail, id]);
    };
    if (trail.length) stage.querySelector('.pathfinder__q').focus();
  }
  function renderResult(stage, data, key, trail) {
    const r = data.results[key]; if (!r) return;
    const saved = (store.get('path') || {}).key === key;
    stage.innerHTML = `<div class="pathfinder__result" tabindex="-1">
      <p class="eyebrow">${esc(r.kicker || 'Your next step')}</p><h3>${esc(r.title)}</h3>
      ${r.price ? `<p class="pathfinder__price">${r.was ? `<s><span class="u-visually-hidden">Regular price </span>${esc(r.was)}</s>` : ''}${r.was ? '<span class="u-visually-hidden">Launch price </span>' : ''}${esc(r.price)}</p>` : ''}
      ${r.note ? `<p class="price__note">${esc(r.note)}</p>` : ''}<p>${esc(r.text)}</p>
      <div class="cluster">${extLink(r.cta.href, r.cta.label, 'btn btn--primary')}</div>
      ${r.also?.length ? `<ul class="pathfinder__also">${r.also.map((a) => `<li>${extLink(a.href, a.label + ' →')}</li>`).join('')}</ul>` : ''}
      <div class="pathfinder__bar"><button type="button" class="pathfinder__back" data-back>Start over</button>
      <button type="button" class="btn btn--sm btn--line" data-save ${saved ? 'disabled' : ''}>${saved ? 'Saved on this device' : 'Remember this on my device'}</button></div>
      <p class="pathfinder__privacy">Nothing you tap leaves this device. We don't track you.</p></div>`;
    stage.onclick = (e) => {
      if (e.target.closest('[data-back]')) goStart(stage, data);
      const s = e.target.closest('[data-save]');
      if (s) { store.set('path', { key, title: r.title }); s.textContent = 'Saved on this device'; s.disabled = true; say('Saved on this device only.'); }
    };
    stage.querySelector('.pathfinder__result').focus();
  }
  function savedNote(host, data, stage) {
    const s = store.get('path'); if (!s || !data.results[s.key]) return;
    const p = d.createElement('p'); p.className = 'pathfinder__saved';
    p.innerHTML = `<span>Welcome back. Last time you picked <strong>${esc(s.title)}</strong>.</span><button type="button" class="btn btn--sm btn--line" data-see>See it again</button><button type="button" class="pathfinder__back" data-forget>Forget me</button>`;
    p.querySelector('[data-see]').onclick = () => { renderResult(stage, data, s.key, []); p.remove(); };
    host.prepend(p);
  }
  function pathfinder() {
    $$('[data-pathfinder]').forEach((pf) => {
      let stage = pf.querySelector('[data-pf-stage]');
      if (!stage) { stage = d.createElement('div'); stage.setAttribute('data-pf-stage', ''); pf.append(stage); }
      stage.setAttribute('aria-live', 'polite');
      const opts = pf.querySelector('[data-pf-options]');
      pf.addEventListener('click', (e) => {
        const a = e.target.closest('[data-pf-next],[data-pf-result]'); if (!a) return;
        e.preventDefault();
        loadPF().then((data) => {
          if (opts) { opts.hidden = true; stage._home = () => { opts.hidden = false; stage.innerHTML = ''; opts.querySelector('a')?.focus(); }; }
          const start = pf.dataset.pfStart || data.start;
          a.dataset.pfNext ? renderNode(stage, data, a.dataset.pfNext, [start]) : renderResult(stage, data, a.dataset.pfResult, [start]);
        }).catch(() => { location.href = a.href; });
      });
      loadPF().then((data) => savedNote(pf, data, stage)).catch(() => {});
    });
    const openers = $$('[data-open-pathfinder]'); if (!openers.length || !W.HTMLDialogElement) return;
    let dlg;
    const open = (e) => {
      e.preventDefault();
      loadPF().then((data) => {
        if (!dlg) {
          dlg = d.createElement('dialog'); dlg.className = 'pf-dialog'; dlg.setAttribute('aria-labelledby', 'pf-title');
          dlg.innerHTML = '<div class="pf-dialog__head"><p class="pf-dialog__title" id="pf-title">Find my path</p><button type="button" class="pf-dialog__close" aria-label="Close"></button></div><div class="pf-dialog__body pathfinder"><div data-pf-stage aria-live="polite"></div></div>';
          d.body.append(dlg);
          dlg.querySelector('.pf-dialog__close').onclick = () => dlg.close();
          dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
        }
        const stage = dlg.querySelector('[data-pf-stage]');
        renderNode(stage, data, data.start, []); dlg.querySelector('.pathfinder__saved')?.remove(); savedNote(dlg.querySelector('.pf-dialog__body'), data, stage);
        dlg.showModal(); stage.querySelector('.pathfinder__opt')?.focus();
      }).catch(() => { location.href = e.currentTarget.href; });
    };
    openers.forEach((b) => { b.addEventListener('click', open); b.addEventListener('pointerenter', () => loadPF().catch(() => {}), { once: true }); });
  }

  /* interactive checklists: [data-checklist="id"] with checkboxes; progress saved per page */
  function checklists() {
    $$('[data-checklist]').forEach((list) => {
      const key = 'check:' + location.pathname + ':' + list.dataset.checklist;
      const box = list.closest('.tasklist') || list; const boxes = $$('input[type=checkbox]', list);
      const out = box.querySelector('[data-checklist-progress]');
      const saved = store.get(key) || []; boxes.forEach((b, i) => { b.checked = saved.includes(i); });
      const upd = (save) => {
        const done = boxes.filter((b) => b.checked).length; const all = done === boxes.length;
        if (out) out.firstChild.textContent = `${done} of ${boxes.length} done${all ? '. Nice work.' : ''}`;
        box.style.setProperty('--done', (done / boxes.length) * 100 + '%'); box.classList.toggle('is-done', all);
        if (save) { store.set(key, boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i > -1)); if (all) say('All steps done. Nice work.'); }
      };
      list.addEventListener('change', () => upd(true)); upd(false);
    });
  }

  /* FAQ: open the item a link points to; optional one-open-at-a-time with data-faq="single" */
  function faq() {
    const openHash = () => { const t = location.hash && d.getElementById(location.hash.slice(1)); const det = t && (t.closest('details') || t.querySelector('details')); if (det) det.open = true; };
    addEventListener('hashchange', openHash); openHash();
    $$('[data-faq=single]').forEach((g) => g.addEventListener('toggle', (e) => { if (e.target.open) $$('details[open]', g).forEach((x) => x !== e.target && (x.open = false)); }, true));
  }

  /* filters: chips [data-filter] inside [data-filter-group="x"] show/hide [data-filter-item][data-tags] in [data-filter-target="x"] */
  function filters() {
    $$('[data-filter-group]').forEach((g) => {
      const name = g.dataset.filterGroup; const target = d.querySelector(`[data-filter-target="${name}"]`); if (!target) return;
      const items = $$('[data-filter-item]', target); const search = d.querySelector(`[data-filter-search="${name}"]`);
      const status = d.querySelector(`[data-filter-status="${name}"]`); let tag = 'all';
      const apply = () => {
        const q = (search?.value || '').trim().toLowerCase(); let n = 0;
        const oks = items.map((it) => (tag === 'all' || it.dataset.tags.split(' ').includes(tag)) && (!q || it.textContent.toLowerCase().includes(q)));
        oks.forEach((ok) => { n += ok; });
        const go = () => items.forEach((it, i) => { it.hidden = !oks[i]; });
        d.startViewTransition && !still() ? d.startViewTransition(go) : go();
        if (status) status.textContent = `${n} shown`;
      };
      g.addEventListener('click', (e) => {
        const b = e.target.closest('[data-filter]'); if (!b) return;
        tag = b.dataset.filter; $$('[data-filter]', g).forEach((x) => x.setAttribute('aria-pressed', x === b)); apply();
      });
      search?.addEventListener('input', apply);
    });
  }

  /* scrollspy + reading progress */
  function scrollspy() {
    $$('[data-scrollspy]').forEach((navEl) => {
      const links = $$('a[href^="#"]', navEl); const map = new Map();
      links.forEach((a) => { const t = d.getElementById(decodeURIComponent(a.hash.slice(1))); if (t) map.set(t, a); });
      if (!hasIO || !map.size) return;
      const cur = d.querySelector('[data-toc-current]');
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return; const a = map.get(e.target);
        $$('a[href^="#"]', d).forEach((x) => { if (x.hash === a.hash && x.closest('[data-scrollspy]')) x.setAttribute('aria-current', 'true'); else if (x.closest('[data-scrollspy]')) x.removeAttribute('aria-current'); });
        if (cur) cur.textContent = a.textContent;
      }), { rootMargin: '-20% 0px -70% 0px' });
      map.forEach((a, t) => io.observe(t));
    });
    const bar = d.querySelector('[data-progress]');
    if (bar && !(W.CSS && CSS.supports('animation-timeline: scroll()'))) {
      const upd = () => { const h = root.scrollHeight - innerHeight; bar.style.setProperty('--p', h > 0 ? scrollY / h : 0); };
      addEventListener('scroll', upd, { passive: true }); upd();
    }
  }

  /* quiz: form[data-quiz] radios with numeric values -> score 0-100, dial, geogrid and text result */
  function quiz() {
    $$('form[data-quiz]').forEach((f) => {
      const groups = [...new Set($$('input[type=radio]', f).map((r) => r.name))];
      const max = groups.reduce((s, g) => s + Math.max(...$$(`input[name="${g}"]`, f).map((r) => +r.value || 0)), 0);
      const out = f.querySelector('[data-quiz-output]'); const dial = f.querySelector('[data-dial]'); const grid = f.querySelector('[data-geogrid]');
      if (grid && !grid.children.length) grid.innerHTML = Array.from({ length: 49 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
      f.addEventListener('submit', (e) => e.preventDefault());
      f.addEventListener('change', () => {
        const answered = groups.filter((g) => f.querySelector(`input[name="${g}"]:checked`)).length;
        const sum = $$('input[type=radio]:checked', f).reduce((s, r) => s + (+r.value || 0), 0);
        const pct = max ? Math.round((sum / max) * 100) : 0;
        if (dial) setDial(dial, pct);
        if (grid) $$('i', grid).forEach((c, i) => c.classList.toggle('is-lit', i < Math.round((pct / 100) * 49)));
        if (out && answered === groups.length) out.textContent = `Your estimate: ${pct} out of 100. This is your starting line, not a grade.`;
      });
    });
  }

  /* copy to clipboard, motion pause, forget me */
  function utilities() {
    d.addEventListener('click', (e) => {
      const c = e.target.closest('[data-copy]');
      if (c) {
        const v = c.dataset.copy; const old = c.textContent;
        (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => { c.textContent = 'Copied'; say('Copied ' + v); setTimeout(() => { c.textContent = old; }, 2000); })
          .catch(() => { location.href = 'mailto:' + v; });
      }
      const m = e.target.closest('[data-motion-toggle]');
      if (m) { const off = root.dataset.motion !== 'off'; off ? (root.dataset.motion = 'off') : delete root.dataset.motion; store.set('motion', off ? 'off' : 'on'); syncMotion(); say(off ? 'Motion paused.' : 'Motion on.'); }
      if (e.target.closest('[data-forget]')) {
        store.clear(); $$('.pathfinder__saved').forEach((x) => x.remove());
        $$('[data-checklist] input[type=checkbox]').forEach((b) => { b.checked = false; b.dispatchEvent(new Event('change', { bubbles: true })); });
        store.clear(); delete root.dataset.motion; syncMotion(); say('Done. Nothing from this site is saved on this device now.');
      }
    });
    const syncMotion = () => $$('[data-motion-toggle]').forEach((b) => { const off = root.dataset.motion === 'off'; b.setAttribute('aria-pressed', off); b.textContent = off ? 'Play motion' : 'Pause motion'; });
    syncMotion();
  }


  function toTop() {
    if (d.querySelector('.to-top')) return;
    const b = d.createElement('button');
    b.type = 'button'; b.className = 'to-top';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Back to top';
    if (d.querySelector('.action-bar')) d.body.classList.add('has-action-bar');
    b.addEventListener('click', () => { W.scrollTo({ top: 0, behavior: W.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const t = d.querySelector('#main, main, h1'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } });
    d.body.appendChild(b);
    let on = false;
    const check = () => { const s = W.scrollY > 900; if (s !== on) { on = s; b.classList.toggle('is-on', s); } };
    W.addEventListener('scroll', check, { passive: true }); check();
  }

  [nav, actionBar, reveal, countup, dials, ba, pathfinder, checklists, faq, filters, scrollspy, quiz, utilities, toTop].forEach((fn) => { try { fn(); } catch (err) { console.error('breezy:', fn.name, err); } });
  W.Breezy = { store, say, setDial, countTo, openPathfinder: () => d.querySelector('[data-open-pathfinder]')?.click() };
})();

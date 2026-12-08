/* business page: industry picker, visibility self-check, scroll-built phone, launch countdown.
   Runs only in the browser. Nothing is sent, stored or tracked. */
(() => {
  const d = document, W = window, root = d.documentElement;
  const page = d.querySelector('.bz-biz'); if (!page) return;
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const still = () => W.matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'off';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* made-up sample businesses, one per industry */
  const IND = {
    barber: { q: 'barber near me open now', name: 'Corner Chair Barbers', cat: 'Barber shop', hours: 'Tue–Sat · 9–7', tag: 'Fresh cuts, no long wait.', sub: 'Walk-ins welcome. Book ahead on weekends.', s: ['Classic cut', 'Fade', 'Beard trim', 'Kids cut'], cta: 'Book a chair' , open: "Open now \u00b7 closes 7pm", p: ["$30", "$35", "$15", "$20"], rev: "\"Best fade around, and I was in and out in 30 minutes.\"" },
    salon: { q: 'silk press near me', name: 'Velvet & Vine Salon', cat: 'Hair salon', hours: 'Tue–Sat · 10–6', tag: 'Healthy hair, done right.', sub: 'Color, cuts and silk presses by appointment.', s: ['Silk press', 'Color', 'Braids', 'Trims'], cta: 'Book an appointment' , open: "Open now \u00b7 closes 6pm", p: ["$85", "from $90", "from $150", "$30"], rev: "\"My silk press lasted two weeks, and booking was easy.\"" },
    auto: { q: 'brake repair near me', name: 'Northgate Auto Care', cat: 'Auto repair shop', hours: 'Mon–Sat · 8–6', tag: 'Honest repairs. Clear quotes.', sub: 'Brakes, oil changes and diagnostics.', s: ['Oil change', 'Brakes', 'Diagnostics', 'Tires'], cta: 'Request a quote' , open: "Open now \u00b7 closes 6pm", p: ["$49", "from $189", "$89", "from $99"], rev: "\"They showed me the old pads, and the price never changed.\"" },
    restaurant: { q: 'breakfast near me', name: 'Sunny Side Kitchen', cat: 'Breakfast restaurant', hours: 'Daily · 7–3', tag: 'Breakfast all day.', sub: 'Dine in, carry out or order ahead.', s: ['Breakfast', 'Lunch', 'Carry out', 'Catering'], cta: 'See the menu' , open: "Open now \u00b7 closes 3pm", p: ["from $9", "from $12", "Order ahead", "Ask us"], rev: "\"The pancakes are worth it, and carry out was ready on time.\"" },
    home: { q: 'emergency plumber near me', name: 'Brightline Plumbing', cat: 'Plumber', hours: 'Mon–Sat · 7–7', tag: 'Leaks fixed fast.', sub: 'Repairs, drains and water heaters.', s: ['Leak repair', 'Drains', 'Water heaters', 'Inspections'], cta: 'Call for service' , open: "Open now \u00b7 closes 7pm", p: ["from $149", "from $129", "Free quote", "$89"], rev: "\"Came out the same day and fixed the leak in an hour.\"" },
    care: { q: 'in-home care for seniors near me', name: 'Gentle Days Home Care', cat: 'Home care agency', hours: 'Mon–Fri · 9–5', tag: 'Care that feels like family.', sub: 'Companion and personal care at home.', s: ['Companion care', 'Personal care', 'Respite care', 'Meal prep'], cta: 'Schedule a visit' , open: "Open now \u00b7 closes 5pm", p: ["$32/hr", "$36/hr", "$34/hr", "Ask us"], rev: "\"They treat my mom like family. We finally have peace of mind.\"" },
  };
  const typeInto = (el, text) => {
    if (still()) { el.textContent = text; return; }
    clearInterval(el._t); let i = 0; el.textContent = '';
    el._t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(el._t); }, 28);
  };
  function pick(key) {
    const v = IND[key]; if (!v) return;
    page.dataset.ind = key;
    $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pick === key));
    $$('[data-t]').forEach((el) => {
      const k = el.dataset.t; const val = /^[sp]\d$/.test(k) ? v[k[0]][+k[1]] : v[k];
      if (val == null) return;
      el.closest('.console__search') ? typeInto(el, val) : (el.textContent = val);
    });
    $$('.console__ba,.ms').forEach((el) => { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); });
    W.Breezy?.say?.(`Showing examples for a sample ${v.cat.toLowerCase()}.`);
  }
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) pick(b.dataset.pick); });

  /* website before/after: load the stock photos only when the section comes near */
  const wb = d.querySelector('[data-webba]');
  if (wb) {
    if ('IntersectionObserver' in W) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { wb.classList.add('is-near'); io.disconnect(); } }, { rootMargin: '600px 0px' }); io.observe(wb); }
    else wb.classList.add('is-near');
  }

  /* launch price countdown (computed from this device's date) */
  const days = Math.ceil((new Date(2027, 0, 31, 23, 59) - new Date()) / 864e5);
  $$('[data-days]').forEach((el) => { if (days > 0) el.textContent = days === 1 ? 'Last day' : `${days} days left`; });

  /* visibility self-check */
  const form = d.getElementById('sc-form');
  if (form) {
    const fs = $$('fieldset', form); const out = d.querySelector('[data-sc-out]');
    const dial = form.querySelector('.dial'); const grid = form.querySelector('[data-sc-grid]');
    const res = out.querySelector('[data-sc-result]'); const wins = out.querySelector('[data-sc-wins]'); const tip = out.querySelector('[data-sc-tip]');
    const back = form.querySelector('[data-sc-back]'); const reset = form.querySelector('[data-sc-reset]');
    const count = form.querySelector('[data-sc-count]'); const bar = form.querySelector('[data-sc-bar]');
    const next = d.createElement('button'); next.type = 'button'; next.className = 'btn btn--sm btn--dark'; next.textContent = 'Next'; next.hidden = true;
    form.querySelector('.sc__nav').append(next);
    const done = d.createElement('p'); done.className = 'sc__done'; done.textContent = 'All 7 answered. Your score is ready.';
    form.insertBefore(done, form.querySelector('.sc__nav'));
    /* 7x7 grid, cells light from the center pin outward */
    grid.innerHTML = Array.from({ length: 49 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
    const cells = $$('i', grid); cells[24].classList.add('is-pin');
    const order = cells.map((c, i) => [c, Math.hypot((i % 7) - 3, Math.floor(i / 7) - 3) + ((i * 7) % 5) * 0.07]).sort((a, b) => a[1] - b[1]).map((x) => x[0]).slice(1);
    order.forEach((c, k) => c.style.setProperty('--i', k));
    const OFFERS = {
      fix: ['Google Listing Fix', '$200', 'Correct hours, category and info, plus photos and 4 Google posts.'],
      setup: ['Get Found Setup', '$750', 'Profile fully set up, and your name, address and phone matched everywhere.'],
      kit: ['Review Kit', '$75', 'Ready-to-send review requests and reply templates for every kind of review.'],
      one: ['One-Page Site', '$500', 'Services, hours, a map and a tap-to-call button, built for phones first.'],
      refresh: ['Website Refresh', '$350', 'Broken buttons fixed, phone and hours added, mobile check and basic SEO.'],
      monthly: ['Monthly Visibility Service', '$450 a month', 'Keeps it fresh: posts, review replies and a monthly report.'],
    };
    let cur = 0;
    const val = (f) => { const r = f.querySelector('input:checked'); return r ? +r.value : null; };
    const score = () => Math.round((fs.reduce((s, f) => s + (val(f) || 0), 0) / (fs.length * 2)) * 100);
    const paint = (pct) => {
      if (W.Breezy?.setDial) Breezy.setDial(dial, pct); else { dial.style.setProperty('--val', pct); dial.querySelector('.dial__num').textContent = pct; }
      const lit = Math.round((pct / 100) * order.length); order.forEach((c, k) => c.classList.toggle('is-lit', k < lit));
    };
    const show = (i) => {
      cur = i; const finished = fs.every((f) => val(f) != null) && i >= fs.length;
      form.classList.toggle('is-done', finished);
      fs.forEach((f, k) => f.classList.toggle('is-on', k === i));
      const n = Math.min(i + 1, fs.length);
      count.textContent = finished ? 'Done' : `${n} of ${fs.length}`;
      bar.parentElement.style.setProperty('--p', `${(fs.filter((f) => val(f) != null).length / fs.length) * 100}%`);
      back.hidden = i === 0; reset.hidden = !finished;
      next.hidden = finished || val(fs[i]) == null; next.textContent = i === fs.length - 1 ? 'See my score' : 'Next';
    };
    const finish = () => {
      const pct = score(); paint(pct);
      const head = pct >= 75 ? 'Strong. A real check can confirm it.' : pct >= 40 ? 'A solid start, with gaps customers notice.' : 'Lots of room to grow, and the first fixes cost the least.';
      res.innerHTML = `<p class="sc__headline">Your estimate: <span class="u-num">${pct}</span> out of 100.</p><p>${esc(head)} This is your starting line, not a grade.</p>`;
      const picks = [];
      [0, 1].forEach((lvl) => fs.forEach((f) => {
        if (val(f) !== lvl) return;
        let k = f.dataset.win; if (k === 'site') k = lvl === 0 ? 'one' : 'refresh'; if (f.dataset.q === 'claim' && lvl === 0) k = 'setup';
        if (!picks.includes(k)) picks.push(k);
      }));
      if (!picks.length) picks.push('monthly');
      wins.innerHTML = picks.slice(0, 3).map((k) => { const o = OFFERS[k]; return `<li><b>${o[0]}</b><span class="u-num">${o[1]}</span><small>${o[2]}</small></li>`; }).join('');
      wins.hidden = false; tip.hidden = false;
      wins.setAttribute('aria-label', picks.length > 1 ? 'Your quickest wins' : 'Your quickest win');
      show(fs.length);
      out.focus({ preventScroll: true });
      if (matchMedia('(max-width: 55.99em)').matches) out.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
    };
    let viaPointer = false;
    form.addEventListener('pointerdown', () => { viaPointer = true; });
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); next.click(); } viaPointer = e.key === ' '; });
    form.addEventListener('change', (e) => {
      const f = e.target.closest('fieldset'); const i = fs.indexOf(f);
      paint(score()); show(i);
      if (viaPointer) setTimeout(() => (i < fs.length - 1 ? (show(i + 1), focusQ()) : finish()), still() ? 0 : 260);
      viaPointer = false;
    });
    const focusQ = () => fs[cur]?.querySelector('input:checked, input')?.focus({ preventScroll: true });
    next.addEventListener('click', () => { if (val(fs[cur]) == null) return; cur < fs.length - 1 ? (show(cur + 1), focusQ()) : finish(); });
    back.addEventListener('click', () => { show(Math.max(0, Math.min(cur, fs.length) - 1)); focusQ(); });
    reset.addEventListener('click', () => {
      form.reset(); paint(0); wins.hidden = true; tip.hidden = true;
      res.innerHTML = ''; show(0); focusQ();
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    res.innerHTML = ''; show(0);
  }

  /* services: on phones, one panel at a time (all panels show on wide screens and without JS) */
  const panels = $$('.svc__panel');
  const tab = (id) => {
    if (!panels.some((p) => p.id === id)) return false;
    panels.forEach((p) => p.classList.toggle('is-active', p.id === id));
    $$('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === id));
    requestAnimationFrame(onScroll); return true;
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (b) return tab(b.dataset.tab);
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const t = d.getElementById(a.hash.slice(1)); const p = t && t.closest('.svc__panel'); if (p) tab(p.id);
  });
  const fromHash = () => { const t = location.hash && d.getElementById(location.hash.slice(1)); const p = t && t.closest('.svc__panel'); if (p && tab(p.id)) t.scrollIntoView(); };
  addEventListener('hashchange', fromHash);

  /* phone site builds as you scroll; sub-nav keeps the current link in view */
  const ms = d.querySelector('[data-build]'); const sec = d.getElementById('websites');
  const layers = ms ? $$('.b', ms) : []; const log = $$('.buildlog li');
  const subUl = d.querySelector('.subnav ul'); let lastCur;
  let built = 0;
  const setStep = (n) => { n = built = Math.max(built, n); layers.forEach((l, k) => l.classList.toggle('is-on', k < n)); log.forEach((l, k) => l.classList.toggle('is-on', k < n)); };
  let ticking = false;
  const onScroll = () => {
    ticking = false; const vh = innerHeight;
    if (ms) {
      if (still()) setStep(layers.length);
      else {
        let p;
        if (matchMedia('(min-width: 56em)').matches) { const r = sec.getBoundingClientRect(); p = (vh * 0.8 - r.top) / Math.max(1, Math.min(r.height * 0.5, vh * 1.1)); }
        else { const r = ms.closest('.device').getBoundingClientRect(); p = (vh - r.top) / (r.height * 0.85 + vh * 0.12); }
        setStep(Math.max(0, Math.min(layers.length, Math.ceil(p * layers.length))));
      }
    }
    const a = subUl && subUl.querySelector('[aria-current]');
    if (a && a !== lastCur) { lastCur = a; subUl.scrollTo({ left: a.offsetLeft - 16, behavior: still() ? 'auto' : 'smooth' }); }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll(); fromHash();
})();

/* Guide template helpers (all 13 guides). Vanilla, deferred, loaded after /assets/breezy.js.
   - [data-print]: open every <details>, then print (a clean handout via the print CSS in guide.css)
   - .toc-mobile closes after you pick a section
   - "Pick up where you left off": remembers, on this device only, which guide you were reading,
     the last section you reached and your checklist ticks. /resources reads it. Nothing is sent anywhere.
     Stored under localStorage "breezy:recent"; the footer's "Forget me on this device" clears it.
   Docs: /home/claude/work/redesign/GUIDE-TEMPLATE.md */
(() => {
  const d = document, W = window;
  const B = W.Breezy || {};
  const store = B.store || { get() { return null; }, set() {} };
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];

  /* print: open folded sections so the printout is complete, restore afterwards */
  let reopened = [];
  const openAll = () => { reopened = $$('main details:not([open])').filter((x) => !x.closest('.toc-mobile')); reopened.forEach((x) => { x.open = true; }); };
  const restore = () => { reopened.forEach((x) => { x.open = false; }); reopened = []; };
  addEventListener('beforeprint', () => { if (!d.documentElement.classList.contains('is-print-root')) openAll(); });
  addEventListener('afterprint', restore);
  d.addEventListener('click', (e) => { if (e.target.closest('[data-print]')) { e.preventDefault(); W.print(); } });

  /* print one block (a letter, a plan) on its own: clone it into #print-root */
  B.printBlock = (node) => {
    let root = d.getElementById('print-root');
    if (!root) { root = d.createElement('div'); root.id = 'print-root'; d.body.append(root); }
    root.replaceChildren(node);
    const html = d.documentElement; html.classList.add('is-print-root');
    const done = () => { html.classList.remove('is-print-root'); root.replaceChildren(); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    W.print();
  };

  /* mobile contents: close after choosing a section */
  $$('.toc-mobile').forEach((t) => t.addEventListener('click', (e) => { if (e.target.closest('a')) t.open = false; }));

  /* remember where you left off (this device only) */
  const hero = d.querySelector('[data-guide-title]');
  if (!hero) return;
  const path = location.pathname.replace(/\.html$/, '') || '/';
  const title = hero.dataset.guideTitle;
  let forgotten = false, engaged = false;
  const secs = $$('.guide-sec[id]');
  let current = null;
  const lists = () => $$('[data-checklist]').map((ul) => {
    const boxes = $$('input[type=checkbox]', ul);
    const head = ul.closest('.tasklist')?.querySelector('h3');
    return { id: ul.dataset.checklist, label: head ? head.textContent.trim() : '', done: boxes.filter((b) => b.checked).length, total: boxes.length };
  });
  const save = () => {
    if (forgotten || !engaged) return;
    const all = (store.get('recent') || []).filter((r) => r && r.p !== path);
    const h = current && current.querySelector('h2');
    all.unshift({ p: path, t: title, a: current ? current.id : '', s: h ? h.textContent.replace(/^\d+\.\s*/, '').trim() : '', at: Date.now(), l: lists() });
    store.set('recent', all.slice(0, 4));
  };
  if ('IntersectionObserver' in W && secs.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      current = e.target;
      if (secs.indexOf(current) > 0) engaged = true; // count it once you've read past the first section
      save();
    }), { rootMargin: '-25% 0px -65% 0px' });
    secs.forEach((s) => io.observe(s));
  }
  d.addEventListener('change', (e) => { if (e.target.closest('[data-checklist]')) { engaged = true; setTimeout(save, 0); } });
  d.addEventListener('click', (e) => { if (e.target.closest('[data-forget]')) { forgotten = true; d.querySelectorAll('[data-forget-done]').forEach((x) => { x.hidden = false; }); } });
})();

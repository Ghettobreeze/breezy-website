/* page: resources. The plan card (render, tick, save, print, copy, text). Loaded on first use by resources.js.
   Saves only when the visitor taps "Save on this device" (localStorage "breezy:plan"). Nothing is sent anywhere. */
(() => {
  const d = document, W = window, R = W.BreezyRes; if (!R) return;
  const { store, say, esc, $$, planOf, SITE, data, stage } = R;
  const abs = (h) => SITE + h;
  const planText = (pl) => `My plan: ${pl.name}\n${pl.intro}\n\n` + pl.steps.map((s, i) => `${i + 1}. ${pl.when[i]}: ${s[0]}\n   ${s[1]}\n   ${abs(s[2])}`).join('\n\n') + `\n\nMade with the free 30-second check at ${SITE}/resources#plan=${pl.k}`;

  function show(D, k, focus) {
    const pl = planOf(D, k); if (!pl) return;
    stage.dataset.k = k;
    const saved = store.get('plan'); const isSaved = !!saved && saved.k === k; const done = (isSaved && saved.done) || [];
    const sms = 'sms:?&body=' + encodeURIComponent(`My plan: ${pl.name} ${SITE}/resources#plan=${k}`);
    stage.innerHTML = `<article class="plan" tabindex="-1" aria-labelledby="plan-name">
<p class="plan__kicker">Your plan for this week</p>
<h3 class="plan__name" id="plan-name">${esc(pl.name)}</h3>
<p class="plan__intro">${esc(pl.intro)} ${esc(pl.time)}</p>
<ol class="plan__steps">${pl.steps.map((s, i) => `<li class="plan__step">
<label class="plan__check"><input type="checkbox" data-i="${i}" ${done.includes(i) ? 'checked' : ''}><span class="u-visually-hidden">Mark step ${i + 1} done: ${esc(s[0])}</span></label>
<div><p class="plan__when">${esc(pl.when[i])}</p><h4>${esc(s[0])}</h4><p>${esc(s[1])}</p><a href="${esc(s[2])}">Open: ${esc(s[3])} <span aria-hidden="true">→</span></a></div></li>`).join('')}</ol>
<div class="plan__actions">
<button type="button" class="btn btn--primary btn--sm" data-save ${isSaved ? 'disabled' : ''}>${isSaved ? 'Saved on this device' : 'Save on this device'}</button>
<button type="button" class="btn btn--line btn--sm" data-print-plan>Print</button>
<button type="button" class="btn btn--line btn--sm" data-copy-plan>Copy</button>
<a class="btn btn--line btn--sm plan__sms" href="${esc(sms)}">Text it to me</a>
</div>
<p class="plan__privacy">Your plan stays on this device. We never see it. <button type="button" data-redo>Start over</button>${isSaved ? ' · <button type="button" data-forget>Forget me</button>' : ''}</p>
</article>`;
    if (focus) stage.querySelector('.plan').focus();
  }

  function print(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll('.plan__actions,.plan__privacy').forEach((x) => x.remove());
    clone.querySelectorAll('.plan__step a').forEach((a) => a.insertAdjacentHTML('afterend', `<p class="plan__url">${esc(abs(a.getAttribute('href')))}</p>`));
    const head = d.createElement('p'); head.className = 'plan__printhead'; head.textContent = 'Breezy Career Services · Free guides · breezycareerservices.com/resources';
    clone.prepend(head);
    let root = d.getElementById('print-root');
    if (!root) { root = d.createElement('div'); root.id = 'print-root'; d.body.append(root); }
    root.replaceChildren(clone);
    const html = d.documentElement; html.classList.add('is-print-root');
    const done = () => { html.classList.remove('is-print-root'); root.replaceChildren(); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    W.print();
  }

  function click(e) {
    const k = stage.dataset.k;
    data().then((D) => {
      const pl = planOf(D, k); if (!pl) return;
      if (e.target.closest('[data-redo]')) { history.replaceState(null, '', location.pathname); return R.ask(D, true); }
      if (e.target.closest('[data-save]')) {
        store.set('plan', { k, done: $$('.plan__check input:checked', stage).map((x) => +x.dataset.i), at: Date.now() });
        show(D, k); stage.querySelector('[data-print-plan]').focus(); say('Saved on this device only.'); R.welcome();
      }
      if (e.target.closest('[data-print-plan]')) print(stage.querySelector('.plan'));
      const c = e.target.closest('[data-copy-plan]');
      if (c) (navigator.clipboard ? navigator.clipboard.writeText(planText(pl)) : Promise.reject()).then(() => { c.textContent = 'Copied'; say('Plan copied.'); setTimeout(() => { c.textContent = 'Copy'; }, 2000); }, () => say('Copy did not work on this browser.'));
    });
  }

  function change(e) {
    if (!e.target.closest('.plan__check')) return;
    const doneNow = $$('.plan__check input:checked', stage).map((x) => +x.dataset.i);
    const saved = store.get('plan');
    if (saved && saved.k === stage.dataset.k) { saved.done = doneNow; store.set('plan', saved); R.welcome(); }
    if (doneNow.length === 3) say('All three steps done. That is a real week of progress.');
  }

  W.BreezyPlan = { show, click, change };
})();

/* Credit score simulator for /credit-simulator. Educational what-if model, NOT FICO's formula.
   Built on FICO's published category weights (payment 35, amounts owed 30, length 15, new credit 10, mix 10).
   Nothing leaves the page; slider positions are remembered in localStorage under "breezy:" (cleared by Forget me). */
(function () {
  var box = document.querySelector('[data-sim]'); if (!box) return;
  var d = document, KEY = 'breezy:credit-sim';
  var out = d.querySelector('[data-sim-out]'), tryBox = d.querySelector('[data-try]');
  var DEF = { known: '', pay: 'none', mix: 'cards', util: 30, oldest: 3.5, avg: 1.5, inq: 1, newacc: 0 };
  var W = { pay: .35, util: .30, len: .15, nc: .10, mix: .10 };
  var BANDS = [[300, 579, 'Poor'], [580, 669, 'Fair'], [670, 739, 'Good'], [740, 799, 'Very good'], [800, 850, 'Exceptional']];

  /* ---------- model: each part scored 0..1, weighted, mapped to 300..850 ---------- */
  function lerp(pts, x) { // piecewise-linear through [x,y] points
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  var PAY = { none: 1, one: .62, several: .4, collection: .28 };
  function fPay(s) { return PAY[s.pay] + (s.aged || 0); }
  function fUtil(s) { if (s.mix === 'loans') return .7; if (s.util <= 0) return .9; return lerp([[1, 1], [9, 1], [30, .72], [50, .45], [75, .22], [100, .05]], s.util); }
  function fLen(s) { return .5 * lerp([[0, .02], [.5, .08], [1, .18], [2, .32], [4, .5], [7, .68], [10, .8], [15, .9], [25, 1]], s.oldest) + .5 * lerp([[0, .02], [1, .15], [2, .32], [4, .55], [7, .75], [10, .88], [15, 1]], s.avg); }
  function fNew(s) { return .5 * [1, .85, .72, .6, .5, .4, .3][Math.min(s.inq, 6)] + .5 * [1, .8, .62, .48, .36][Math.min(s.newacc, 4)]; }
  var MIX = { both: 1, cards: .65, loans: .55 };
  // mild curve so middling answers don't land too high, plus a thin-file nudge for files under 2 years old (our own calibration)
  function score(s) { var S = W.pay * Math.min(1, fPay(s)) + W.util * fUtil(s) + W.len * fLen(s) + W.nc * fNew(s) + W.mix * MIX[s.mix];
    return 300 + 550 * Math.pow(S, 1.05) - 40 * Math.max(0, (2 - s.oldest) / 2); }
  function r5(x) { return Math.round(x / 5) * 5; }
  function clamp(x) { return Math.max(300, Math.min(850, x)); }
  function rangeOf(mid) { return [clamp(r5(mid - 25)), clamp(r5(mid + 25))]; }
  function band(x) { for (var i = 0; i < BANDS.length; i++) if (x <= BANDS[i][1]) return i; return 4; }
  function bandText(lo, hi) { var a = band(lo), b = band(hi); return a === b ? BANDS[a][2] : BANDS[a][2] + ' to ' + BANDS[b][2].toLowerCase(); }
  function copy(s, o) { var n = {}, k; for (k in s) n[k] = s[k]; for (k in o) n[k] = o[k]; return n; }
  function pts(n) { n = Math.round(n); return (n >= 0 ? '+' : '−') + Math.abs(n); }

  /* ---------- state ---------- */
  var st = copy(DEF, {});
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && typeof saved === 'object') for (var k in DEF) if (k in saved) st[k] = saved[k]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  var NUM = { util: 1, oldest: 1, avg: 1, inq: 1, newacc: 1 };

  function paint() { // controls <- state
    box.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.dataset.k;
      if (el.type === 'radio') el.checked = el.value === String(st[k]);
      else el.value = String(st[k]);
    });
  }
  function readAll() {
    box.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.dataset.k;
      if (el.type === 'radio') { if (el.checked) st[k] = el.value; }
      else st[k] = NUM[k] ? parseFloat(el.value) : el.value;
    });
  }

  /* ---------- levers ---------- */
  function levers(s, base) {
    var L = [];
    if (s.mix !== 'loans' && s.util >= 10) L.push({ g: score(copy(s, { util: 7 })) - base, h: s.util >= 30
      ? '<strong>Get your card balances under 30%, ideally under 10%.</strong> This is usually your fastest move. It can show up as soon as your cards report the lower balance. <a href="/credit-roadmap#calc">Use the balance calculator</a>.'
      : '<strong>Get your card balances under 10%.</strong> You\'re under 30% already. Paying before your statement closes gets you lower.' });
    if (s.pay !== 'none') L.push({ g: score(copy(s, { pay: 'none' })) - base, err: 1, h: '<strong>Check all three reports for mistakes.</strong> If a late payment or collection is wrong, dispute it for free with our <a href="/credit#letter-builder">letter builder</a>. If it\'s accurate, it can stay up to 7 years, but it counts less as it gets older.' });
    else L.push({ g: base - score(copy(s, { pay: 'one' })), keep: 1, h: '<strong>Keep every payment on time.</strong> Set autopay for at least the minimum. One late payment can undo more than everything else on this list.' });
    if (s.inq > 0 || s.newacc > 0) L.push({ g: score(copy(s, { inq: 0, newacc: 0 })) - base, h: '<strong>Pause new applications.</strong> Inquiries only count for 12 months, and new accounts weigh less as they age.' });
    if (s.mix === 'loans') L.push({ g: score(copy(s, { mix: 'both', util: 5 })) - base, h: '<strong>No credit cards?</strong> One no-fee secured card, used for one small bill and paid in full, can help. See the <a href="/credit-roadmap">roadmap</a> for how to pick one.' });
    L.push({ g: score(copy(s, { oldest: s.oldest + 2, avg: s.avg + 2 })) - base, h: '<strong>Keep your oldest accounts open and let time work.</strong> You can\'t rush this part, and closing an old card can hurt.' });
    L.sort(function (a, b) { return b.g - a.g; });
    return L.slice(0, 3).map(function (l) {
      var n = Math.round(l.g / 5) * 5, tag = n < 5 ? '' : l.keep ? 'protects about ' + n + ' points here' : l.err ? 'up to about +' + n + ' here, if it\'s an error' : 'up to about +' + n + ' here';
      return '<li>' + l.h + (tag ? ' <span class="sim__pts">(' + tag + ')</span>' : '') + '</li>';
    }).join('');
  }

  /* ---------- result ---------- */
  var elR = out.querySelector('[data-r]'), elB = out.querySelector('[data-band]'), elHit = out.querySelector('[data-hit]'),
      elAl = out.querySelector('[data-alerts]'), elLv = out.querySelector('[data-levers]');
  function pos(x) { return (x - 300) / 550 * 100; }
  function render() {
    box.querySelector('[data-o="util"]').textContent = st.util + '%';
    box.querySelector('[data-o="inq"]').textContent = st.inq >= 6 ? '6 or more' : String(st.inq);
    box.querySelector('[data-o="newacc"]').textContent = st.newacc >= 4 ? '4 or more' : String(st.newacc);
    var uw = box.querySelector('[data-util-wrap]'), noCards = st.mix === 'loans';
    uw.style.opacity = noCards ? '.45' : ''; box.querySelector('#sim-util').disabled = noCards;
    var mid = score(st), r = rangeOf(mid);
    elR.textContent = r[0] + '–' + r[1];
    var mini = box.querySelector('[data-mini]'); if (mini) mini.textContent = r[0] + '–' + r[1];
    elB.textContent = bandText(r[0], r[1]); elB.dataset.b = band((r[0] + r[1]) / 2);
    elHit.style.left = pos(r[0]) + '%'; elHit.style.width = Math.max(2, pos(r[1]) - pos(r[0])) + '%';
    var al = [];
    if (st.known) { var k = st.known.split('-'); al.push('You said your real score is about <strong>' + k[0] + '–' + k[1] + '</strong>. Real numbers beat our guess, so "Try a change" starts from yours.'); }
    if (st.oldest < .5) al.push('With no account open 6 months yet, you may not have a FICO score at all. FICO needs at least one account open 6 months or more.');
    if (noCards) al.push('No credit cards, so card balances don\'t apply. We left that slider out.');
    elAl.innerHTML = al.map(function (a) { return '<p class="sim__alert">' + a + '</p>'; }).join('');
    elLv.innerHTML = levers(st, mid);
    renderTry(mid);
    save();
  }

  /* ---------- try a change ---------- */
  var chg = tryBox.querySelector('[data-change]'), tgt = tryBox.querySelector('[data-target]'),
      tWrap = tryBox.querySelector('[data-target-wrap]'), tOut = tryBox.querySelector('[data-try-out]');
  var AGE = { one: .08, several: .08, collection: .07, none: 0 };
  function renderTry(mid) {
    var c = chg.value, s2, why;
    tWrap.hidden = c !== 'pay';
    tryBox.querySelector('[data-o="target"]').textContent = tgt.value + '%';
    if (c === 'pay') {
      if (st.mix === 'loans') { tOut.innerHTML = '<p>You picked "loans only," so there are no card balances to pay down. Try another change.</p>'; return; }
      if (+tgt.value >= st.util) { tOut.innerHTML = '<p>Your balances are at ' + st.util + '% now. Slide "Pay balances down to" lower than that to see what paying down might do.</p>'; return; }
      s2 = copy(st, { util: parseFloat(tgt.value) });
      why = 'Scores look at the balance your cards last reported. Once the lower balance reports, often within a month or two, the score can reflect it. Paying before your statement closes is what gets reported.';
    } else if (c === 'dispute') {
      if (st.pay === 'none') { tOut.innerHTML = '<p>You picked "no late payments," so there\'s nothing to dispute here. Still, check your reports: mistakes are common, and fixing one is free.</p>'; return; }
      s2 = copy(st, { pay: 'none' });
      why = '<strong>Only if it\'s really an error.</strong> You can dispute anything wrong for free with our <a href="/credit#letter-builder">letter builder</a>. Nobody can legally remove accurate, up-to-date negative information, and it can stay up to 7 years.';
    } else if (c === 'wait') {
      s2 = copy(st, { oldest: st.oldest + 1, avg: st.avg + 1, inq: 0, newacc: 0, aged: AGE[st.pay] });
      why = 'This assumes every payment is on time, balances stay the same, and you don\'t apply for anything. Inquiries stop counting after 12 months (they stay on your report 2 years). Late payments count less as they age but generally stay up to 7 years.';
    } else {
      s2 = copy(st, { inq: Math.min(6, st.inq + 1), newacc: Math.min(4, st.newacc + 1), avg: Math.max(.25, st.avg * .8), mix: st.mix === 'loans' ? 'both' : st.mix });
      why = 'A new application usually means a small, short dip: a hard inquiry, plus a newer average age. Later, the extra limit can help if you keep balances low, but we can\'t know your new limit, so it isn\'t counted here. Only apply for credit you need.';
    }
    var delta = r5(score(s2) - mid), from, to;
    if (st.known) { var k = st.known.split('-'); from = [+k[0], +k[1]]; } else from = rangeOf(mid);
    to = [clamp(from[0] + delta), clamp(from[1] + delta)];
    var cls = delta > 0 ? 'up' : delta < 0 ? 'down' : '';
    var word = delta === 0 ? 'about the same' : '<span class="' + cls + '">about ' + pts(delta) + ' points</span>';
    tOut.innerHTML = '<p class="sim-try__move">' + from[0] + '–' + from[1] + ' → ' + to[0] + '–' + to[1] + '</p>' +
      '<p>Might move ' + word + ' in this simulator' + (to[0] !== from[0] && band((to[0] + to[1]) / 2) !== band((from[0] + from[1]) / 2) ? ', into <strong>' + BANDS[band((to[0] + to[1]) / 2)][2] + '</strong>' : '') + '. A rough guess, not a promise.</p>' +
      '<p>' + why + '</p>';
  }

  box.addEventListener('input', function () { readAll(); render(); });
  box.addEventListener('change', function () { readAll(); render(); });
  tryBox.addEventListener('input', function () { render(); });
  tryBox.addEventListener('change', function () { render(); });
  box.querySelector('[data-sim-reset]').addEventListener('click', function () { st = copy(DEF, {}); paint(); render(); });
  d.addEventListener('click', function (e) { if (e.target.closest('[data-forget]')) setTimeout(function () { st = copy(DEF, {}); paint(); render(); try { localStorage.removeItem(KEY); } catch (x) {} }, 0); });
  paint(); render();
})();

/* /credit-simulator UI. Talks to the scoring model only through window.BreezyCreditModel (credit-sim-model.js):
   estimate(answers), levers(answers), scenario(answers, name, params).
   Phone (<60em): one question per screen with Back/Next and no score until the last answer.
   Desktop: the whole form beside a sticky result card that appears once the required answers are in.
   Private: answers are remembered only in this browser (localStorage "breezy:credit-sim"); "Forget me" clears them.
   Share sends only the page URL, never answers. */
(function () {
  'use strict';
  var d = document, W = window, M = W.BreezyCreditModel;
  var box = d.querySelector('[data-sim]'); if (!box || !M) return;
  var KEY = 'breezy:credit-sim', URL_ = 'https://breezycareerservices.com/credit-simulator';
  var $ = function (s, c) { return (c || d).querySelector(s); }, $$ = function (s, c) { return [].slice.call((c || d).querySelectorAll(s)); };
  var form = $('[data-form]', box), out = $('[data-sim-out]'), tryBox = $('[data-try]'), sum = $('[data-summary]'), live = $('[data-live]');
  var STEPS = $$('.q', form), mq = W.matchMedia('(max-width: 59.99em)');
  var RADIOS = ['pay', 'pastDue', 'lateWhen', 'colWhen', 'colPaid', 'mix', 'loanType', 'otherLoans', 'utilGuess', 'maxCardUtil', 'accountsWithBalance', 'oldest', 'avg', 'inq', 'newacc', 'known'];

  /* ---------- state ---------- */
  var ans = {}, mode = 'intro', cur = 0, done = false, guessMode = false, scen = null, scenParam = null, revealed = false;
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 2 && s.ans) { ans = s.ans; done = !!s.done; guessMode = !!s.guess; } } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, ans: ans, done: done, guess: guessMode })); } catch (e) {} }

  /* ---------- helpers ---------- */
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function parseMoney(v) { var t = String(v || '').replace(/[^0-9.]/g, ''); if (!t) return null; var n = parseFloat(t); return isFinite(n) ? n : null; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function has(k) { return ans[k] !== undefined && ans[k] !== null; }
  function isLate() { return ans.pay === 'one' || ans.pay === 'several' || ans.pay === 'collection'; }
  function cards() { return ans.mix !== 'loans'; }
  function loans() { return ans.mix === 'both' || ans.mix === 'loans'; }
  function numOr(v) { return v === undefined || v === null || v === 'unsure' || v === '' ? null : parseFloat(v); }

  /* answers for the model (documented at the top of credit-sim-model.js) */
  function model() {
    var a = { known: ans.known || '', pay: ans.pay || 'unsure', mix: ans.mix || 'cards' };
    if (isLate()) { a.pastDue = ans.pastDue || 'unsure'; a.lateWhen = ans.lateWhen || 'unsure'; }
    if (ans.pay === 'collection') { a.colWhen = ans.colWhen || 'unsure'; a.colPaid = ans.colPaid || 'unsure'; }
    if (cards()) {
      if (!guessMode) { a.cardDebt = parseMoney(ans.cardDebt); a.cardLimit = parseMoney(ans.cardLimit); }
      else { a.cardDebt = null; a.cardLimit = null; }
      a.utilGuess = guessMode ? numOr(ans.utilGuess) : null;
      a.maxCardUtil = numOr(ans.maxCardUtil);
    }
    if (loans()) { var lt = ans.loanType; a.autoLoan = lt === 'car' || lt === 'both'; a.mortgage = lt === 'home' || lt === 'both'; a.otherLoans = ans.otherLoans || 'unsure'; }
    a.accountsWithBalance = numOr(ans.accountsWithBalance);
    a.oldest = numOr(ans.oldest); a.avg = numOr(ans.avg); a.inq = numOr(ans.inq); a.newacc = numOr(ans.newacc);
    return a;
  }

  /* ---------- which steps/groups apply ---------- */
  function stepOn(q) { var c = q.dataset.if; return !c || (c === 'cards' && cards()) || (c === 'loans' && loans()); }
  function visibleSteps() { return STEPS.filter(stepOn); }
  function syncConditional() {
    $$('[data-if]', form).forEach(function (g) {
      if (g.classList.contains('q')) return;
      var c = g.dataset.if, on = c === 'late' ? isLate() : c === 'collection' ? ans.pay === 'collection' : c === 'loan' ? /^(car|home|both)$/.test(ans.loanType) : true;
      if (g.hidden === on) g.hidden = !on;
    });
    $('[data-money]', form).classList.toggle('is-off', guessMode);
    var gg = $('#g-utilGuess'); gg.hidden = !guessMode;
    var t = $('[data-guess-toggle]'); t.setAttribute('aria-expanded', String(guessMode));
    t.textContent = guessMode ? 'I know the dollars after all' : 'I\'m not sure of the dollars';
    STEPS.forEach(function (q) { q.hidden = !stepOn(q); });
  }
  /* required groups still missing in a step -> [{name, el}] */
  function missing(q) {
    var m = [];
    if (q.hasAttribute('data-optional')) return m;
    $$('.q__group', q).forEach(function (g) {
      if (g.hidden || g.closest('[hidden]')) return;
      var n = g.dataset.g; if (!has(n) || ans[n] === '') { if (n !== 'known') m.push({ name: n, el: g }); }
    });
    if (q.dataset.step === 'debt' && !guessMode) {
      var dbt = parseMoney(ans.cardDebt), lim = parseMoney(ans.cardLimit);
      if (dbt === null || lim === null) m.push({ name: 'money', msg: 'Add both numbers, or tap "I\'m not sure of the dollars."' });
      else if (lim <= 0) m.push({ name: 'money', msg: 'Your total limits need to be more than $0. If you have no cards, go back and pick "Loans only."' });
    }
    return m;
  }
  function allMissing() { var n = 0; visibleSteps().forEach(function (q) { n += missing(q).length; }); return n; }
  function requiredDone() { return allMissing() === 0; }

  /* ---------- paint inputs from state ---------- */
  function paint() {
    RADIOS.forEach(function (n) { $$('input[name="' + n + '"]', form).forEach(function (r) { r.checked = has(n) && r.value === String(ans[n]); }); });
    $('#sim-debt').value = ans.cardDebt ? Number(parseMoney(ans.cardDebt)).toLocaleString('en-US') : '';
    $('#sim-limit').value = ans.cardLimit ? Number(parseMoney(ans.cardLimit)).toLocaleString('en-US') : '';
    syncConditional(); utilLine();
  }
  function utilLine() {
    var o = $('[data-util-out]'), dbt = parseMoney(ans.cardDebt), lim = parseMoney(ans.cardLimit);
    if (dbt === null || lim === null || lim <= 0) { o.textContent = ''; return; }
    var p = dbt / lim * 100;
    o.innerHTML = p > 100 ? 'That\'s <b>more than</b> your limits (about ' + Math.round(p) + '%).' : 'That\'s about <b>' + Math.round(p) + '%</b> of your limits.' + (p >= 30 ? ' Under 30% helps.' : p >= 10 ? ' Under 10% is even better.' : ' Nice and low.');
  }

  /* ---------- result ---------- */
  var elR = $('[data-r]'), elB = $('[data-band]'), zone = $('[data-zone]'), body = $('[data-body]'), empty = $('[data-empty]'), main = $('[data-main]');
  function pos(x) { return (x - 300) / 550 * 100; }
  var BC = ['#D2695C', '#DE9A4B', '#D8C063', '#7CB98F', '#47A672'];
  var FN = { payment: 'Payment history', utilization: 'Card balances', length: 'Length of history', newCredit: 'New credit', mix: 'Credit mix' };
  var ORDER = { Hurting: 0, OK: 1, Strong: 2 };
  var lastSaid = '', liveT;
  function showResult() { return mq.matches ? done && mode === 'result' : requiredDone(); }
  function render() {
    syncConditional(); utilLine();
    var ready = mq.matches ? done : requiredDone();
    var a = model();
    empty.hidden = ready; body.hidden = !ready; main.hidden = !ready;
    if (!ready) {
      var n = allMissing();
      $('[data-count]').textContent = n ? n + ' answer' + (n === 1 ? '' : 's') + ' to go.' : '';
      revealed = false; zone.style.left = '0%'; zone.style.width = '0%';
      renderTry(null); save(); return;
    }
    var e = M.estimate(a);
    elR.innerHTML = e.low + '<span class="dash">–</span>' + e.high;
    elB.textContent = e.band; elB.style.setProperty('--bc', BC[e.bandIndex]);
    $$('[data-body] .scale__seg', out).forEach(function (s, i) { var lo = M.bands[i][0], hi = M.bands[i][1]; s.classList.toggle('is-on', e.high >= lo && e.low <= hi); });
    var L = pos(e.low) + '%', Wd = Math.max(3, pos(e.high) - pos(e.low)) + '%';
    if (!revealed && out.offsetParent) {   // the one motion moment: the range zone slides into place
      revealed = true; zone.classList.add('is-reveal'); zone.style.left = '0%'; zone.style.width = Wd;
      void zone.offsetWidth; requestAnimationFrame(function () { zone.style.left = L; setTimeout(function () { zone.classList.remove('is-reveal'); }, 900); });
    } else { zone.style.left = L; zone.style.width = Wd; }
    var wEl = $('[data-width]'); wEl.textContent = e.widthReason || ''; wEl.hidden = !e.widthReason;
    var notes = e.notes.slice();
    if (a.known) notes.unshift('You told us your real score is about ' + a.known.replace('-', ' to ') + '. Real numbers beat our guess, so we built around it.');
    $('[data-notes]').innerHTML = notes.map(function (t) { return '<p class="res__alert">' + esc(t) + '</p>'; }).join('');
    var f = Object.keys(e.factors).sort(function (x, y) { return ORDER[e.factors[x].rating] - ORDER[e.factors[y].rating]; });
    $('[data-factors]').innerHTML = f.map(function (k) { var x = e.factors[k]; return '<li><b>' + FN[k] + '</b><span class="rate rate--' + x.rating + '">' + x.rating + '</span><p>' + esc(x.note) + '</p></li>'; }).join('');
    var mv = M.levers(a).slice(0, 3);
    $('[data-moves-h]').textContent = mv.length === 3 ? 'Your top 3 moves' : 'Your top moves';
    $('[data-moves]').innerHTML = mv.map(moveHTML).join('');
    var titles = mv.map(function (l) { return l.title; }), qw = (M.quickWins ? M.quickWins(a) : []).filter(function (q) { return titles.indexOf(q.title) < 0; }).slice(0, 3);
    $('[data-qw-box]').hidden = !qw.length;
    $('[data-qw]').innerHTML = qw.map(function (q) { return '<li><strong>' + esc(q.title) + '</strong><p>' + esc(q.text) + '</p><div class="moves__meta"><span class="qwins__t">' + esc(q.timing) + '</span><span>' + esc(q.when) + '</span></div></li>'; }).join('');
    $('[data-date]').textContent = 'on ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    renderTry(a); renderSummary(); save();
    var say = 'Estimated range ' + e.low + ' to ' + e.high + ', ' + e.band + '.';
    clearTimeout(liveT); liveT = setTimeout(function () { if (say !== lastSaid && showResult()) { lastSaid = say; live.textContent = say; } }, 700);
  }
  function moveHTML(l) {
    var g = l.gain >= 5 ? (l.protect ? 'Protects about ' + l.gain + ' points' : (l.title.indexOf('mistakes') > -1 ? 'Up to about +' : 'About +') + l.gain + ' points' + (l.title.indexOf('mistakes') > -1 ? ', if wrong' : '')) : '';
    return '<li><strong>' + esc(l.title) + '</strong><p>' + esc(l.detail) + (l.link ? ' <a href="' + l.link.href + '">' + esc(l.link.text) + '</a>.' : '') + '</p>' +
      '<div class="moves__meta">' + (g ? '<span class="gain">' + g + '</span>' : '') + (l.timing ? '<span>' + esc(l.timing) + '</span>' : '') + '</div></li>';
  }

  /* ---------- what if ---------- */
  var tOut = $('[data-try-out]', tryBox), tPar = $('[data-params]', tryBox);
  function paramChoices(a) {
    if (scen === 'paydown') {
      var e = M.estimate(a), c = [];
      if (a.cardDebt !== null && a.cardLimit > 0 && a.cardDebt > 0) {
        var to = function (p) { var x = a.cardDebt - a.cardLimit * p / 100; return x < 300 ? Math.ceil(x / 10) * 10 : x < 1000 ? Math.ceil(x / 25) * 25 : Math.ceil(x / 100) * 100; };
        if (e.util >= 30) c.push([to(29), money(to(29)) + ' (under 30%)']);
        if (e.util >= 10) c.push([to(9), money(to(9)) + ' (under 10%)']);
        [250, 500, 1000].forEach(function (v) { if (v < a.cardDebt && c.every(function (x) { return Math.abs(x[0] - v) > 50; })) c.push([v, money(v)]); });
        c.push([a.cardDebt, 'All of it (' + money(a.cardDebt) + ')']);
        c.sort(function (x, y) { return x[0] - y[0]; });
        return { label: 'How much would you pay?', key: 'amount', list: c };
      }
      if (e.util !== null && e.util > 0) return { label: 'Pay down to about', key: 'toPct', list: [[e.util / 2, 'Half of what you owe'], [25, 'Under 30%'], [7, 'Under 10%'], [0, '$0']].filter(function (x) { return x[0] < e.util; }) };
    }
    if (scen === 'limit' && a.cardLimit) return { label: 'How big an increase?', key: 'amount', list: [[500, '$500'], [1000, '$1,000'], [2500, '$2,500'], [5000, '$5,000']] };
    return null;
  }
  function renderTry(a) {
    var sh = { payoffcar: a && a.autoLoan, payoffhome: a && a.mortgage };
    $$('[data-scen^=payoff]', tryBox).forEach(function (b) { b.hidden = !sh[b.dataset.scen]; if (b.hidden && scen === b.dataset.scen) scen = null; });
    $('[data-loan-scen]', tryBox).hidden = !(sh.payoffcar || sh.payoffhome);
    $$('[data-scen]', tryBox).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.scen === scen)); b.setAttribute('aria-disabled', String(!a)); });
    if (!a) { tPar.hidden = true; tOut.innerHTML = '<p class="whatif__idle">Answer the questions first, then tap a change.</p>'; return; }
    if (!scen) { tPar.hidden = true; tOut.innerHTML = '<p class="whatif__idle">Tap a change above to see your before and after.</p>'; return; }
    var pc = paramChoices(a), params = {};
    if (pc) {
      if (scenParam === null || !pc.list.some(function (x) { return x[0] === scenParam; })) scenParam = pc.list[Math.min(1, pc.list.length - 1)][0];
      params[pc.key] = scenParam;
      tPar.hidden = false;
      tPar.innerHTML = '<fieldset class="q__group"><legend class="q__sub">' + pc.label + '</legend><div class="opts">' + pc.list.map(function (x, i) {
        return '<label class="opt"><input type="radio" name="scen-p" value="' + i + '"' + (x[0] === scenParam ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div></fieldset>';
      tPar._list = pc.list;
    } else { tPar.hidden = true; tPar.innerHTML = ''; }
    var r = M.scenario(a, scen, params);
    if (!r.available) { tOut.innerHTML = '<p class="ba__why">' + esc(r.why) + '</p>'; return; }
    var dl = r.delta, word = dl === 0 ? 'About the same in this simulator.' : 'Might move about <span class="' + (dl > 0 ? 'up' : 'down') + '">' + (dl > 0 ? '+' : '−') + Math.abs(dl) + ' points</span> in this simulator.';
    tOut.innerHTML = '<div class="ba"><div class="ba__c"><small>Now</small><b>' + r.before.low + '–' + r.before.high + '</b></div><span class="ba__arrow" aria-hidden="true">→</span>' +
      '<div class="ba__c ba__c--after"><small>After</small><b>' + r.after.low + '–' + r.after.high + '</b><em>' + esc(r.band) + '</em></div></div>' +
      '<p class="ba__move">' + word + '</p><p class="ba__why">' + esc(r.why) + '</p>' + (r.note ? '<p class="ba__warn"><strong>' + esc(r.note) + '</strong></p>' : '') +
      (r.warn === 'only-if-wrong' ? '<p class="ba__warn"><strong>Only if it\'s really an error.</strong> Dispute errors for free with our <a href="/credit#letter-builder">letter builder</a>. Anyone who promises to remove accurate items is scamming you.</p>' : '');
  }
  tryBox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-scen]'); if (!b) return;
    if (b.getAttribute('aria-disabled') === 'true') { topOf(box); return; }
    scen = scen === b.dataset.scen ? null : b.dataset.scen; scenParam = null; renderTry(model());
    var r = tOut.getBoundingClientRect(); if (r.bottom > W.innerHeight) tOut.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  });
  tPar.addEventListener('change', function (e) { var i = +e.target.value; if (tPar._list && tPar._list[i]) { scenParam = tPar._list[i][0]; renderTry(model()); } });

  /* ---------- answers summary (phone, after the result) ---------- */
  var LBL = { pay: 'Late payments', mix: 'Kinds of credit', loans: 'Car loan or mortgage', debt: 'Card balances', maxcard: 'Most-used card', balances: 'Accounts with a balance', age: 'Age of accounts', newcredit: 'Applications', known: 'Real score' };
  function radioText(n) { var r = $('input[name="' + n + '"]:checked', form); return r ? r.nextElementSibling.textContent : ''; }
  function stepText(k) {
    if (k === 'debt') { if (guessMode) return radioText('utilGuess') || 'Not answered'; var dbt = parseMoney(ans.cardDebt), l = parseMoney(ans.cardLimit); return dbt !== null && l ? money(dbt) + ' of ' + money(l) : 'Not answered'; }
    var q = form.querySelector('[data-step="' + k + '"]'), parts = $$('.q__group', q).filter(function (g) { return !g.hidden; }).map(function (g) { var t = radioText(g.dataset.g); return t && g.dataset.g === 'otherLoans' ? 'other loans: ' + t.toLowerCase() : t; }).filter(Boolean);
    return parts.join(', ') || (q.hasAttribute('data-optional') ? 'Skipped' : 'Not answered');
  }
  function renderSummary() {
    $('[data-sum-list]', sum).innerHTML = visibleSteps().map(function (q) { var k = q.dataset.step;
      return '<div><dt>' + LBL[k] + '</dt><dd>' + esc(stepText(k)) + '</dd><button type="button" class="linkbtn" data-edit="' + k + '" aria-label="Edit ' + LBL[k].toLowerCase() + '">Edit</button></div>'; }).join('') +
      '<div><dt></dt><dd><button type="button" class="linkbtn" data-reset>Start over</button></dd></div>';
  }

  /* ---------- phone wizard ---------- */
  function reduced() { return W.matchMedia('(prefers-reduced-motion: reduce)').matches || d.documentElement.dataset.motion === 'off'; }
  function topOf(el) { var r = el.getBoundingClientRect(), hh = 150; if (r.top < hh || r.top > W.innerHeight * .5) W.scrollTo({ top: W.scrollY + r.top - hh, behavior: 'instant' }); }
  function setMode(m, focus) {
    mode = m; box.dataset.mode = m;
    d.documentElement.classList.toggle('sim-stepping', mq.matches && m === 'step');
    var steps = visibleSteps(); cur = Math.max(0, Math.min(cur, steps.length - 1));
    STEPS.forEach(function (q) { q.classList.toggle('is-cur', m === 'step' && steps[cur] === q); });
    $('[data-prog]').hidden = !(mq.matches && m === 'step');
    $('[data-nav]').hidden = !(mq.matches && m === 'step');
    sum.hidden = !(mq.matches && m === 'result');
    if (mq.matches && m === 'step') {
      $('[data-prog-t]').textContent = 'Question ' + (cur + 1) + ' of ' + steps.length;
      $('[data-prog-bar]').style.width = ((cur + 1) / steps.length * 100) + '%';
      $('[data-back]').hidden = false;
      var last = cur === steps.length - 1, q = steps[cur];
      var empty = q.hasAttribute('data-optional') && !$$('.q__group', q).some(function (g) { return has(g.dataset.g) && ans[g.dataset.g] !== ''; });
      $('[data-next]').textContent = last ? 'See my estimate' : empty ? 'Skip' : 'Next';
      $('[data-finish]').hidden = !done || last;
    }
    render();
    if (!focus) return;
    if (m === 'step') { var t = $('.q.is-cur .q__title', form); topOf($('[data-prog]')); t.focus({ preventScroll: true }); }
    else if (m === 'result') { topOf(out); out.focus({ preventScroll: true }); }
    else if (m === 'intro') { topOf(box); }
  }
  function showErrors(q, list) {
    $$('.q__err', q).forEach(function (e) { e.hidden = true; });
    list.forEach(function (m) { var e = $('[data-err="' + m.name + '"]', q); if (e) { e.textContent = m.msg || 'Pick an answer to keep going, or tap "Not sure."'; e.hidden = false; } });
    var f = list[0]; if (!f) return;
    var inp = f.name === 'money' ? (parseMoney(ans.cardDebt) === null ? $('#sim-debt') : $('#sim-limit')) : $('input', f.el);
    if (inp) inp.focus();
  }
  function next() {
    var steps = visibleSteps(), q = steps[cur], m = missing(q);
    if (m.length) { showErrors(q, m); return; }
    showErrors(q, []);
    if (cur >= steps.length - 1) { done = true; setMode('result', true); return; }
    cur++; setMode('step', true);
  }
  function back() { if (cur === 0) { setMode('intro', true); $('[data-go]').focus(); return; } cur--; setMode('step', true); }
  function finish() {
    var steps = visibleSteps();
    for (var i = 0; i < steps.length; i++) if (missing(steps[i]).length) { cur = i; setMode('step', true); showErrors(steps[i], missing(steps[i])); return; }
    done = true; setMode('result', true);
  }
  function editStep(k) { var steps = visibleSteps(); cur = Math.max(0, steps.findIndex(function (q) { return q.dataset.step === k; })); setMode('step', true); }

  /* ---------- starter profiles ---------- */
  var PROFILES = {
    starting: { pay: 'none', mix: 'cards', cardDebt: '150', cardLimit: '500', maxCardUtil: '40', accountsWithBalance: '1.5', oldest: '0.75', avg: '0.5', inq: '1', newacc: '1', known: '' },
    rebuilding: { pay: 'collection', pastDue: 'no', lateWhen: '6to24m', colWhen: '1to3y', colPaid: 'unpaid', mix: 'both', loanType: 'car', otherLoans: 'no', cardDebt: '900', cardLimit: '1500', maxCardUtil: '80', accountsWithBalance: '3.5', oldest: '7', avg: '4', inq: '2', newacc: '1', known: '' },
    maxed: { pay: 'one', pastDue: 'no', lateWhen: '6to24m', mix: 'both', loanType: 'car', otherLoans: 'yes', cardDebt: '4600', cardLimit: '5000', maxCardUtil: '95', accountsWithBalance: '3.5', oldest: '7', avg: '4', inq: '2', newacc: '0', known: '' },
    '740': { pay: 'none', mix: 'both', loanType: 'both', otherLoans: 'no', cardDebt: '2400', cardLimit: '12000', maxCardUtil: '40', accountsWithBalance: '3.5', oldest: '14', avg: '7.5', inq: '1', newacc: '0', known: '' }
  };
  function useProfile(k) {
    ans = JSON.parse(JSON.stringify(PROFILES[k])); guessMode = false; done = true; scen = null; revealed = false;
    $$('[data-profile]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.profile === k)); });
    paint(); setMode(mq.matches ? 'result' : 'desk', true);
    if (!mq.matches) topOf(box);
  }

  /* ---------- reset / forget ---------- */
  function reset(clear) {
    ans = {}; done = false; guessMode = false; scen = null; cur = 0; revealed = false; lastSaid = '';
    $$('[data-profile]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    $$('.q__err', form).forEach(function (e) { e.hidden = true; });
    paint();
    setMode(mq.matches ? 'intro' : 'desk', false);
    if (clear) { try { localStorage.removeItem(KEY); } catch (e) {} }
  }

  /* ---------- print + share ---------- */
  function printPlan() {
    var a = model(), e = M.estimate(a), lv = M.levers(a).slice(0, 3), f = e.factors, lt = lv.map(function (l) { return l.title; });
    var qwp = (M.quickWins ? M.quickWins(a) : []).filter(function (q) { return lt.indexOf(q.title) < 0; }).slice(0, 3);
    var n = d.createElement('div'); n.className = 'plan-print';
    n.innerHTML = '<h1>My credit plan</h1><p class="pp-small">From the free simulator at breezycareerservices.com/credit-simulator, ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '</p>' +
      '<p class="pp-range">' + e.low + '–' + e.high + '</p><p><strong>' + esc(e.band) + '.</strong> An estimate for learning, not my real score. ' + esc(e.widthReason || '') + '</p>' +
      '<h2>My top moves</h2><ol>' + lv.map(function (l) { return '<li><strong>' + esc(l.title) + '.</strong> ' + esc(l.detail) + (l.timing ? ' (' + esc(l.timing) + ')' : '') + '</li>'; }).join('') + '</ol>' +
      (qwp.length ? '<h2>Quick wins (often 30–60 days)</h2><ul>' + qwp.map(function (q) { return '<li><strong>' + esc(q.title) + '.</strong> ' + esc(q.text) + ' (' + esc(q.timing) + ')</li>'; }).join('') + '</ul>' : '') +
      '<h2>What\'s helping and hurting</h2><ul>' + Object.keys(f).map(function (k) { return '<li><strong>' + FN[k] + ': ' + f[k].rating + '.</strong> ' + esc(f[k].note) + '</li>'; }).join('') + '</ul>' +
      '<p class="pp-small" style="margin-top:1rem">Not affiliated with FICO or any credit bureau. Get your free reports at AnnualCreditReport.com. Disputing errors is free; nobody can legally remove accurate information.</p>';
    if (W.Breezy && W.Breezy.printBlock) W.Breezy.printBlock(n); else W.print();
  }
  function share() {
    var st = $('[data-share-status]');
    var data = { title: 'Free credit score simulator', text: 'See what moves a credit score. Free, private, no sign-up.', url: URL_ };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    var copied = function () { st.textContent = 'Link copied. Paste it anywhere to share. Your answers stay on this device.'; };
    var manual = function () { st.innerHTML = 'Copy this link to share it:<input type="text" readonly value="' + URL_ + '" aria-label="Link to this page">'; var i = $('input', st); i.focus(); i.select(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(URL_).then(copied, manual); else manual();
  }

  /* ---------- events ---------- */
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('change', function (e) {
    var t = e.target; if (t.type !== 'radio') return;
    ans[t.name] = t.value;
    var g = t.closest('.q__group'), er = g && $('.q__err', g); if (er) er.hidden = true;
    $$('[data-profile]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    if (t.name === 'mix') { var steps = visibleSteps(); cur = Math.min(cur, steps.length - 1); }
    if (mode === 'step') setMode('step'); else render();
  });
  form.addEventListener('input', function (e) {
    var t = e.target; if (t.name !== 'cardDebt' && t.name !== 'cardLimit') return;
    var n = parseMoney(t.value); ans[t.name] = n === null ? null : String(n);
    var er = $('[data-err="money"]'); er.hidden = true;
    render();
  });
  form.addEventListener('focusout', function (e) { var t = e.target; if ((t.name === 'cardDebt' || t.name === 'cardLimit') && parseMoney(t.value) !== null) t.value = Number(parseMoney(t.value)).toLocaleString('en-US'); });
  form.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && mq.matches && mode === 'step') { e.preventDefault(); next(); } });
  $('[data-guess-toggle]').addEventListener('click', function () { guessMode = !guessMode; render(); if (mode === 'step') setMode('step'); var f = guessMode ? $('#g-utilGuess input') : $('#sim-debt'); if (f) f.focus(); });
  $('[data-go]').addEventListener('click', function () { cur = 0; setMode('step', true); });
  $('[data-next]').addEventListener('click', next);
  $('[data-back]').addEventListener('click', back);
  $('[data-finish]').addEventListener('click', finish);
  d.addEventListener('click', function (e) {
    var p = e.target.closest('[data-profile]'); if (p) { useProfile(p.dataset.profile); return; }
    var ed = e.target.closest('[data-edit]'); if (ed) { editStep(ed.dataset.edit); return; }
    if (e.target.closest('[data-edit-all]')) { editStep(visibleSteps()[0].dataset.step); return; }
    if (e.target.closest('[data-reset]')) { reset(false); save(); if (mq.matches) { topOf(box); $('[data-go]').focus(); } return; }
    if (e.target.closest('[data-print-plan]')) { printPlan(); return; }
    if (e.target.closest('[data-share]')) { share(); return; }
    if (e.target.closest('[data-forget]')) setTimeout(function () { reset(true); }, 0);
  });
  function layout() {
    box.classList.toggle('is-wizard', mq.matches);
    if (mq.matches) setMode(done ? 'result' : mode === 'step' ? 'step' : 'intro');
    else { STEPS.forEach(function (q) { q.classList.remove('is-cur'); }); setMode('desk'); }
  }
  if (mq.addEventListener) mq.addEventListener('change', layout); else if (mq.addListener) mq.addListener(layout);

  load(); paint(); layout();
})();

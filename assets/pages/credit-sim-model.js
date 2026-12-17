/* Breezy credit score simulator: the scoring MODEL (no DOM). Educational what-if model, NOT FICO's formula.
   Loaded before /assets/pages/credit-simulator.js, which only talks to it through window.BreezyCreditModel:

     estimate(answers)              -> { mid, low, high, band, bandIndex, util, factors, widthReason, notes }
         factors = { payment, utilization, length, newCredit, mix }, each { rating: 'Strong'|'OK'|'Hurting', note }
     levers(answers)                -> [ { title, detail, gain, dollars?, timing?, protect?, link?: {href, text} } ]  (best first, up to 4)
     scenario(answers, name, params)-> { before: {low, high}, after: {low, high}, why, available, delta, warn? }
         names: paydown {amount} | dispute | wait | newcard | limit {amount} | miss | maxout | closeoldest | collection
     scenarioNames                  -> the list above
     bands                          -> CFG.bands (for the scale drawing)

   ANSWERS OBJECT (every field optional; null / '' / 'unsure' = "Not sure", which widens the range):
     known        ''|'300-579'|'580-619'|'620-669'|'670-699'|'700-739'|'740-769'|'770-799'|'800-850'  real score they know
     pay          'none'|'one'|'several'|'collection'|'unsure'   worst thing on their reports
     pastDue      'no'|'yes'|'unsure'                  anything past due right now (asked when pay != none)
     lateWhen     'lt6m'|'6to24m'|'2y+'|'unsure'       most recent late payment (asked when pay = one|several|collection)
     colWhen      'lt1y'|'1to3y'|'3y+'|'unsure'        most recent collection/charge-off (pay = collection)
     colPaid      'paid'|'unpaid'|'unsure'             (pay = collection)
     mix          'cards'|'both'|'loans'               kinds of credit
     cardDebt     number (dollars) | null              total owed on all cards
     cardLimit    number (dollars) | null              total card limits
     utilGuess    number (% midpoint) | null           used only when the dollars are unknown
     maxCardUtil  number (% midpoint of the most-used card: 15|40|60|80|95) | null   optional
     accountsWithBalance number (0|1.5|3.5|6 for 0 / 1-2 / 3-4 / 5+) | null          optional, cards AND loans
     oldest       number (years) | null                age of oldest account
     avg          number (years) | null                average age of accounts
     inq          0..6 (6 = 6 or more) | null          hard inquiries, last 12 months
     newacc       0..4 (4 = 4 or more) | null          new accounts, last 12 months

   Structure: each of FICO's five published categories is scored 0..1 (sub-scores below). CFG.structure picks how
   they become a 300-850 number:
     'weighted' (current, ported from the Dec 2026 page): 300 + 550 * (weighted sum ^ curve) - thin-file nudge
     'penalty'  (ready for the recalibration): start at 850, subtract (1 - sub) * max penalty per category, with the
                payment penalty scaled by the no-negatives ("clean") score so damaged files lose less.
   ALL tunable numbers live in CFG. Anything marked PLACEHOLDER is a guess waiting for the FICO recalibration step. */
(function (W) {
  'use strict';

  var CFG = {
    structure: 'weighted',                       // 'weighted' | 'penalty'
    weights: { payment: .35, utilization: .30, length: .15, newCredit: .10, mix: .10 },   // FICO published
    curveExp: 1.05,                              // mild curve so middling answers don't land too high (ported)
    thinFile: { underYears: 2, maxPoints: 40 },  // ported: up to -40 for files under 2 years
    bands: [[300, 579, 'Poor'], [580, 669, 'Fair'], [670, 739, 'Good'], [740, 799, 'Very good'], [800, 850, 'Exceptional']],

    /* --- payment history sub-score --- */
    pay: {
      base: { none: 1, one: .62, several: .4, collection: .28, unsure: .62 },   // ported (unsure: PLACEHOLDER)
      lateWhen: { lt6m: -.06, '6to24m': 0, '2y+': .08, unsure: 0 },              // PLACEHOLDER (2y+ = old "aged" .08)
      pastDueYes: -.12,                                                         // PLACEHOLDER
      colWhen: { lt1y: -.04, '1to3y': 0, '3y+': .06, unsure: 0 },               // PLACEHOLDER
      colPaid: { paid: .03, unpaid: 0, unsure: 0 },                             // PLACEHOLDER (FICO 8 still counts paid ones)
      ageOneYear: { one: .06, several: .06, collection: .05 }                   // "wait 12 months" fade, PLACEHOLDER
    },

    /* --- amounts owed sub-score --- */
    util: {
      curve: [[1, 1], [9, 1], [30, .72], [50, .45], [75, .22], [100, .05]],  // ported (% used -> sub-score)
      zero: .9,                    // all cards at $0 (ported)
      loansOnly: .7,               // no cards (ported)
      unsureAssume: 35,            // % assumed when they don't know at all, PLACEHOLDER
      maxCard: [[70, 0], [80, -.04], [95, -.08]],   // most-used card nearly maxed, PLACEHOLDER
      balances: { 0: -.03, 1.5: 0, 3.5: 0, 6: -.04 } // how many accounts carry a balance, PLACEHOLDER
    },

    /* --- length of history sub-score (ported) --- */
    length: {
      oldest: [[0, .02], [.5, .08], [1, .18], [2, .32], [4, .5], [7, .68], [10, .8], [15, .9], [25, 1]],
      avg: [[0, .02], [1, .15], [2, .32], [4, .55], [7, .75], [10, .88], [15, 1]],
      unsureOldest: 3.5, unsureAvg: 1.5            // PLACEHOLDER defaults when not sure
    },

    /* --- new credit sub-score (ported) --- */
    newCredit: { inq: [1, .85, .72, .6, .5, .4, .3], newacc: [1, .8, .62, .48, .36], unsureInq: 1, unsureNew: 0 },

    mix: { both: 1, cards: .65, loans: .55 },     // ported

    /* --- 'penalty' structure (used only when structure = 'penalty'). PLACEHOLDER numbers. --- */
    penalty: {
      max: { utilization: 190, length: 90, newCredit: 60, mix: 45, payment: 300 },
      payScaleExp: 1          // payment penalty * ((clean - 300) / 550) ^ exp: damaged files lose less
    },

    /* --- range width (half-width, points) --- */
    width: {
      base: 25,               // ported +/-25
      thin: 10,               // oldest under 2 years, PLACEHOLDER
      collection: 12,         // PLACEHOLDER
      severalLates: 6,        // PLACEHOLDER
      perUnsure: 5, unsureCap: 15,   // each "Not sure", PLACEHOLDER
      known: 15               // they told us their real score
    },

    ratings: { strong: .8, ok: .55 },             // sub-score -> words

    /* --- scenario assumptions (PLACEHOLDER) --- */
    scen: {
      newCardLimit: 1000,     // assumed limit on a new card
      limitIncrease: 1000,    // default limit increase
      maxoutAddPct: 35,       // overall % used rises this much when one card is maxed
      closeLimitShare: .25,   // share of total limit lost when the oldest card closes
      closeAgeShare: .15      // average age drop when the oldest card closes (shows up over time)
    }
  };

  /* ---------- helpers ---------- */
  function lerp(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  function stepAt(pts, x) { var v = 0; for (var i = 0; i < pts.length; i++) if (x >= pts[i][0]) v = pts[i][1]; return v; }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function clampS(x) { return Math.max(300, Math.min(850, x)); }
  function r5(x) { return Math.round(x / 5) * 5; }
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
  function copy(s, o) { var n = {}, k; for (k in s) n[k] = s[k]; for (k in o || {}) n[k] = o[k]; return n; }
  function bandIndex(x) { for (var i = 0; i < CFG.bands.length; i++) if (x <= CFG.bands[i][1]) return i; return CFG.bands.length - 1; }
  function bandText(lo, hi) { var a = bandIndex(lo), b = bandIndex(hi); return a === b ? CFG.bands[a][2] : CFG.bands[a][2] + ' to ' + CFG.bands[b][2].toLowerCase(); }
  function hasCards(a) { return a.mix !== 'loans'; }
  function knownRange(a) { if (!a.known) return null; var k = String(a.known).split('-'); return [+k[0], +k[1]]; }
  function yrs(x) { return x < 1 ? 'under a year' : x < 2 ? 'about a year' : 'about ' + Math.round(x) + ' years'; }

  /* % of card limits used: dollars first, then their guess, then a cautious assumption */
  function utilPct(a) {
    var d = num(a.cardDebt), l = num(a.cardLimit);
    if (d !== null && l !== null && l > 0) return Math.max(0, d / l * 100);
    if (num(a.utilGuess) !== null) return a.utilGuess;
    return null;
  }
  function knowsDollars(a) { return num(a.cardDebt) !== null && num(a.cardLimit) !== null && a.cardLimit > 0; }

  /* ---------- the five sub-scores, 0..1 ---------- */
  function fPay(a) {
    var P = CFG.pay, p = a.pay || 'unsure', s = P.base[p] !== undefined ? P.base[p] : P.base.unsure;
    if (p !== 'none') {
      if (a.lateWhen && P.lateWhen[a.lateWhen] !== undefined) s += P.lateWhen[a.lateWhen];
      if (a.pastDue === 'yes') s += P.pastDueYes;
      if (p === 'collection') {
        if (a.colWhen && P.colWhen[a.colWhen] !== undefined) s += P.colWhen[a.colWhen];
        if (a.colPaid && P.colPaid[a.colPaid] !== undefined) s += P.colPaid[a.colPaid];
      }
      s += a._aged || 0;   // set only by the "wait" scenario
    }
    return clamp01(Math.min(p === 'none' ? 1 : .97, s));
  }
  function fUtil(a) {
    var U = CFG.util;
    if (!hasCards(a)) return U.loansOnly;
    var u = utilPct(a); if (u === null) u = U.unsureAssume;
    var s = u <= 0 ? U.zero : lerp(U.curve, Math.min(u, 100));
    if (num(a.maxCardUtil) !== null) s += stepAt(U.maxCard, a.maxCardUtil);
    if (num(a.accountsWithBalance) !== null && U.balances[a.accountsWithBalance] !== undefined && !(a.accountsWithBalance === 0 && u > 0)) s += U.balances[a.accountsWithBalance];
    return clamp01(s);
  }
  function ages(a) { return [num(a.oldest) !== null ? a.oldest : CFG.length.unsureOldest, num(a.avg) !== null ? a.avg : CFG.length.unsureAvg]; }
  function fLen(a) { var g = ages(a); return .5 * lerp(CFG.length.oldest, g[0]) + .5 * lerp(CFG.length.avg, Math.min(g[1], g[0])); }
  function counts(a) { var N = CFG.newCredit; return [num(a.inq) !== null ? Math.min(6, Math.max(0, a.inq)) : N.unsureInq, num(a.newacc) !== null ? Math.min(4, Math.max(0, a.newacc)) : N.unsureNew]; }
  function fNew(a) { var c = counts(a), N = CFG.newCredit; return .5 * N.inq[Math.round(c[0])] + .5 * N.newacc[Math.round(c[1])]; }
  function fMix(a) { return CFG.mix[a.mix] !== undefined ? CFG.mix[a.mix] : CFG.mix.cards; }
  function subs(a) { return { payment: fPay(a), utilization: fUtil(a), length: fLen(a), newCredit: fNew(a), mix: fMix(a) }; }

  /* ---------- raw model number (no range, no known-score anchor) ---------- */
  function raw(a) {
    var S = subs(a), w = CFG.weights, oldest = ages(a)[0];
    var thin = CFG.thinFile.maxPoints * Math.max(0, (CFG.thinFile.underYears - oldest) / CFG.thinFile.underYears);
    if (CFG.structure === 'penalty') {
      var M = CFG.penalty.max;
      var clean = 850 - (1 - S.utilization) * M.utilization - (1 - S.length) * M.length - (1 - S.newCredit) * M.newCredit - (1 - S.mix) * M.mix;
      var payPen = (1 - S.payment) * M.payment * Math.pow(Math.max(0, (clean - 300) / 550), CFG.penalty.payScaleExp);
      return clampS(clean - payPen - thin);
    }
    var sum = w.payment * S.payment + w.utilization * S.utilization + w.length * S.length + w.newCredit * S.newCredit + w.mix * S.mix;
    return clampS(300 + 550 * Math.pow(sum, CFG.curveExp) - thin);
  }

  /* ---------- range width ---------- */
  function unsureCount(a) {
    var n = 0;
    if (!a.pay || a.pay === 'unsure') n++;
    if (a.pay && a.pay !== 'none' && (!a.lateWhen || a.lateWhen === 'unsure')) n++;
    if (a.pay === 'collection' && (!a.colWhen || a.colWhen === 'unsure')) n++;
    if (hasCards(a) && !knowsDollars(a)) n += utilPct(a) === null ? 2 : 1;
    if (num(a.oldest) === null) n++;
    if (num(a.avg) === null) n++;
    if (num(a.inq) === null) n++;
    return n;
  }
  function halfWidth(a) {
    var W = CFG.width, parts = [['base', W.base]], oldest = ages(a)[0];
    if (oldest < CFG.thinFile.underYears) parts.push(['thin', W.thin]);
    if (a.pay === 'collection') parts.push(['collection', W.collection]);
    else if (a.pay === 'several') parts.push(['several', W.severalLates]);
    var u = Math.min(W.unsureCap, unsureCount(a) * W.perUnsure); if (u) parts.push(['unsure', u]);
    var hw = 0, top = null; parts.forEach(function (p) { hw += p[1]; if (p[0] !== 'base' && (!top || p[1] > top[1])) top = p; });
    return { hw: hw, why: top ? top[0] : null };
  }
  var WHY = {
    thin: 'The range is wider because newer credit files can swing a lot.',
    collection: 'The range is wider because collections affect people very differently.',
    several: 'The range is wider because several late payments affect people differently.',
    unsure: 'The range is wider because some answers were "Not sure."',
    known: 'The range is narrower because it starts from the score you told us.'
  };

  /* ---------- factor words ---------- */
  function rate(x) { return x >= CFG.ratings.strong ? 'Strong' : x >= CFG.ratings.ok ? 'OK' : 'Hurting'; }
  function factorNotes(a) {
    var S = subs(a), u = utilPct(a), c = counts(a), g = ages(a), n = {};
    var p = a.pay || 'unsure';
    n.payment = p === 'none' ? 'No late payments. This is the biggest part of a score.'
      : a.pastDue === 'yes' ? 'Something is past due right now. Catching up stops more damage.'
      : p === 'one' ? 'One late payment. It counts less as it gets older.'
      : p === 'several' ? 'Several late payments. Each month on time helps them fade.'
      : p === 'collection' ? 'A collection or charge-off. It fades with time and falls off after 7 years.'
      : 'You weren\'t sure. Your free reports will show any late payments.';
    n.utilization = !hasCards(a) ? 'No credit cards, so this is based on your loans.'
      : u === null ? 'You weren\'t sure how much of your limits you use.'
      : u <= 0 ? 'Your cards show $0. One small balance, paid in full, can score a bit better.'
      : 'You use about ' + Math.round(Math.min(u, 999)) + '% of your card limits. Under 30% helps; under 10% is better.';
    n.length = 'Your oldest account is ' + yrs(g[0]) + ' old' + (num(a.oldest) === null ? ' (a guess)' : '') + '. Time is the only fix.';
    n.newCredit = (c[0] === 0 && c[1] === 0) ? 'No new applications in the last year.'
      : (c[0] >= 6 ? '6 or more' : c[0]) + ' application' + (c[0] === 1 ? '' : 's') + ' and ' + (c[1] >= 4 ? '4 or more' : c[1]) + ' new account' + (c[1] === 1 ? '' : 's') + ' in the last year.';
    n.mix = a.mix === 'both' ? 'Cards and a loan. A good mix.' : a.mix === 'loans' ? 'Loans only. One card used lightly can help.' : 'Cards only. That\'s fine. Never borrow just for this.';
    var out = {}; for (var k in S) out[k] = { rating: rate(S[k]), note: n[k] };
    return out;
  }

  /* ---------- estimate ---------- */
  function estimate(a) {
    a = a || {};
    var mid = raw(a), w = halfWidth(a), lo, hi, why = w.why ? WHY[w.why] : '', notes = [];
    var k = knownRange(a);
    if (k) {
      var m = Math.max(k[0], Math.min(k[1], mid)), hwK = CFG.width.known, span = Math.min(2 * hwK, k[1] - k[0]);
      lo = Math.max(k[0], m - hwK); hi = Math.min(k[1], m + hwK);
      if (hi - lo < span) { if (lo === k[0]) hi = lo + span; else lo = hi - span; }
      mid = (lo + hi) / 2; why = WHY.known;
    } else { lo = mid - w.hw; hi = mid + w.hw; }
    lo = clampS(r5(lo)); hi = clampS(r5(hi));
    if (hi - lo < 20) { if (hi === 850) lo = 830; else hi = lo + 20; }
    if (ages(a)[0] < .5) notes.push('With no account open 6 months yet, you may not have a FICO score at all. FICO needs at least one account open 6 months or more.');
    return { mid: Math.round(mid), low: lo, high: hi, band: bandText(lo, hi), bandIndex: bandIndex((lo + hi) / 2), util: utilPct(a), factors: factorNotes(a), widthReason: why, notes: notes };
  }

  /* ---------- levers (best first) ---------- */
  function money(x) { return '$' + Math.round(x).toLocaleString('en-US'); }
  function roundMoney(x) { return x < 300 ? Math.ceil(x / 10) * 10 : x < 1000 ? Math.ceil(x / 25) * 25 : Math.ceil(x / 100) * 100; }
  function levers(a) {
    a = a || {}; var base = raw(a), L = [], u = utilPct(a);
    function gain(o) { return r5(raw(copy(a, o)) - base); }
    if (a.pay && a.pay !== 'none' && a.pastDue === 'yes') L.push({ rank: 999, title: 'Catch up on anything past due', detail: 'Call the lender and ask what it takes to bring the account current. Each month it stays past due adds another late mark.', gain: gain({ pastDue: 'no' }), timing: 'Right away' });
    if (hasCards(a) && u !== null && u >= 10) {
      var target = u >= 35 ? 29 : 9, o = knowsDollars(a) ? { cardDebt: a.cardLimit * target / 100 } : { utilGuess: target - 2 }, lv;
      lv = { title: target === 29 ? 'Get your cards under 30% used' : 'Get your cards under 10% used', gain: gain(o), timing: 'Usually 1 to 2 months',
        detail: 'This is usually your fastest move. It shows up once your cards report the lower balance. Pay before the statement closes.', link: { href: '/credit-roadmap#calc', text: 'Use the balance calculator' } };
      if (knowsDollars(a)) { lv.dollars = roundMoney(a.cardDebt - a.cardLimit * target / 100); lv.title = 'Pay about ' + money(lv.dollars) + ' to get under ' + (target + 1) + '%'; }
      L.push(lv);
    }
    if (a.pay && a.pay !== 'none' && a.pay !== 'unsure') L.push({ title: 'Check all three reports for mistakes', gain: gain({ pay: 'none', pastDue: 'no' }), err: true, timing: 'About 30 to 45 days per dispute',
      detail: 'If a late payment or collection is wrong, dispute it for free. If it\'s accurate, it stays up to 7 years but counts less as it ages.', link: { href: '/credit#letter-builder', text: 'Free letter builder' } });
    else L.push({ title: 'Keep every payment on time', protect: true, gain: r5(base - raw(copy(a, { pay: 'one', lateWhen: 'lt6m' }))), timing: 'Every month',
      detail: 'Set autopay for at least the minimum. One late payment can undo more than everything else on this list.' });
    var c = counts(a);
    if (c[0] > 0 || c[1] > 0) L.push({ title: 'Pause new applications', gain: gain({ inq: 0, newacc: 0 }), timing: 'Fades over 12 months', detail: 'Inquiries only count for 12 months, and new accounts weigh less as they age.' });
    if (!hasCards(a)) L.push({ title: 'Add one no-fee card, used lightly', gain: gain({ mix: 'both', cardDebt: 50, cardLimit: 1000 }), timing: 'After 6 months or so',
      detail: 'One secured or starter card, used for one small bill and paid in full, can help.', link: { href: '/credit-roadmap', text: 'How to pick one' } });
    if (hasCards(a) && num(a.maxCardUtil) !== null && a.maxCardUtil >= 70 && (u === null || u < 70)) L.push({ title: 'Pay down your fullest card first', gain: gain({ maxCardUtil: 40 }), timing: 'Usually 1 to 2 months',
      detail: 'A card near its limit can hurt even when your overall total looks OK.' });
    var g = ages(a);
    L.push({ title: 'Keep old cards open and let time work', gain: gain({ oldest: g[0] + 2, avg: g[1] + 2 }), timing: 'Years, not months', detail: 'You can\'t rush this part, and closing an old card can hurt.' });
    L.sort(function (x, y) { return (y.rank || y.gain) - (x.rank || x.gain); });
    return L.slice(0, 4).map(function (l) { delete l.rank; return l; });
  }

  /* ---------- scenarios ---------- */
  var NAMES = ['paydown', 'dispute', 'wait', 'newcard', 'limit', 'miss', 'maxout', 'closeoldest', 'collection'];
  function scenario(a, name, params) {
    a = a || {}; params = params || {};
    var est = estimate(a), before = { low: est.low, high: est.high }, s2 = null, why = '', warn = '';
    function no(msg) { return { before: before, after: before, why: msg, available: false, delta: 0 }; }
    var u = utilPct(a), g = ages(a), c = counts(a);
    switch (name) {
      case 'paydown':
        if (!hasCards(a)) return no('You don\'t have credit cards, so there\'s no card balance to pay down.');
        if (knowsDollars(a)) {
          if (a.cardDebt <= 0) return no('Your cards already show $0.');
          var amt = Math.max(0, Math.min(a.cardDebt, num(params.amount) !== null ? params.amount : a.cardDebt / 2));
          s2 = copy(a, { cardDebt: a.cardDebt - amt });
        } else {
          if (u === null) return no('Add what you owe and your limits above to try this one.');
          s2 = copy(a, { utilGuess: num(params.toPct) !== null ? params.toPct : Math.max(0, u / 2) });
        }
        if (num(a.maxCardUtil) !== null) s2.maxCardUtil = Math.min(a.maxCardUtil, Math.max(15, utilPct(s2) + 20));
        why = 'Scores look at the balance your cards last reported. Once the lower balance reports, often within a month or two, the score can follow.';
        break;
      case 'dispute':
        if (!a.pay || a.pay === 'none' || a.pay === 'unsure') return no('You didn\'t pick any late payments or collections, so there\'s nothing to dispute here. Mistakes are common, so checking your free reports is still smart.');
        s2 = copy(a, { pay: 'none', pastDue: 'no' });
        why = 'Only if it\'s really wrong. Disputing an error is free. Nobody can legally remove accurate, up-to-date negative information.';
        warn = 'only-if-wrong';
        break;
      case 'wait':
        var shift = { lt6m: '6to24m', '6to24m': '6to24m', '2y+': '2y+' }, cshift = { lt1y: '1to3y', '1to3y': '1to3y', '3y+': '3y+' };
        s2 = copy(a, { oldest: g[0] + 1, avg: g[1] + 1, inq: 0, newacc: 0, pastDue: 'no', _aged: CFG.pay.ageOneYear[a.pay] || 0 });
        if (a.lateWhen && shift[a.lateWhen]) s2.lateWhen = shift[a.lateWhen];
        if (a.colWhen && cshift[a.colWhen]) s2.colWhen = cshift[a.colWhen];
        why = 'Assumes every payment is on time, balances stay the same and you don\'t apply for anything. Inquiries stop counting after 12 months, and late payments count less as they age.';
        break;
      case 'newcard':
        s2 = copy(a, { inq: Math.min(6, c[0] + 1), newacc: Math.min(4, c[1] + 1), avg: Math.max(.25, g[1] * .8), mix: a.mix === 'loans' ? 'both' : a.mix });
        if (knowsDollars(a)) s2.cardLimit = a.cardLimit + CFG.scen.newCardLimit;
        else if (!hasCards(a)) { s2.cardDebt = 0; s2.cardLimit = CFG.scen.newCardLimit; }
        why = 'A new card usually means a small dip at first: a hard inquiry and a younger average age. We assumed a $' + CFG.scen.newCardLimit.toLocaleString('en-US') + ' limit, which helps only if you keep the balance low.';
        break;
      case 'limit':
        if (!hasCards(a)) return no('You don\'t have credit cards, so there\'s no limit to raise.');
        var inc = num(params.amount) !== null ? params.amount : CFG.scen.limitIncrease;
        if (knowsDollars(a)) s2 = copy(a, { cardLimit: a.cardLimit + inc });
        else if (u !== null) s2 = copy(a, { utilGuess: u * .75 });
        else return no('Add what you owe and your limits above to try this one.');
        why = 'A higher limit with the same balance means you use a smaller share. Ask whether the card company will do a "soft" check, which doesn\'t count as an inquiry.';
        break;
      case 'miss':
        s2 = copy(a, { pay: a.pay === 'none' || !a.pay || a.pay === 'unsure' ? 'one' : a.pay === 'one' ? 'several' : a.pay, lateWhen: 'lt6m', pastDue: 'yes' });
        why = 'A payment 30 or more days late is one of the biggest drops there is, and it can stay up to 7 years. If you\'re going to be late, call the lender before the 30-day mark.';
        break;
      case 'maxout':
        if (!hasCards(a)) return no('You don\'t have credit cards, so there\'s no card to max out.');
        var base = u === null ? CFG.util.unsureAssume : u;
        s2 = copy(a, { cardDebt: null, cardLimit: null, utilGuess: Math.min(100, base + CFG.scen.maxoutAddPct), maxCardUtil: 95 });
        why = 'Running one card up to its limit raises your overall share used and flags that card as maxed. It bounces back once you pay it down.';
        break;
      case 'closeoldest':
        if (!hasCards(a)) return no('You don\'t have credit cards to close.');
        s2 = copy(a, { avg: Math.max(.25, g[1] * (1 - CFG.scen.closeAgeShare)) });
        if (knowsDollars(a)) s2.cardLimit = a.cardLimit * (1 - CFG.scen.closeLimitShare);
        else if (u !== null) s2.utilGuess = Math.min(100, u / (1 - CFG.scen.closeLimitShare));
        why = 'You lose that card\'s limit right away, so you use a bigger share of what\'s left. A closed account in good standing can stay on your report for up to 10 years, so the age hit comes later.';
        break;
      case 'collection':
        s2 = copy(a, { pay: 'collection', colWhen: 'lt1y', colPaid: 'unpaid', lateWhen: 'lt6m' });
        why = 'A new collection is a big drop and can stay 7 years. If a bill is going unpaid, call and ask about a payment plan before it\'s sent to collections.';
        break;
      default: return no('Unknown change.');
    }
    var delta = r5(raw(s2) - raw(a));
    var after = { low: clampS(before.low + delta), high: clampS(before.high + delta) };
    if (after.high - after.low < 20) { if (after.high === 850) after.low = 830; else after.high = Math.min(850, after.low + 20); }
    return { before: before, after: after, why: why, available: true, delta: delta, warn: warn, band: bandText(after.low, after.high), bandIndex: bandIndex((after.low + after.high) / 2) };
  }

  W.BreezyCreditModel = { estimate: estimate, levers: levers, scenario: scenario, scenarioNames: NAMES, bands: CFG.bands, config: CFG };
})(window);

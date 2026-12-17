/* Breezy credit score simulator MODEL (no DOM). Our estimate from FICO's public info + community observations, NOT FICO's formula.
   API (window.BreezyCreditModel): estimate(a) -> {mid, low, high, band, bandIndex, util, factors{k:{rating,note}}, widthReason, notes}
   levers(a) -> [{title, detail, gain, dollars?, timing?, protect?, link?}]; quickWins(a) -> [{key, title, text, timing, when}]
   scenario(a, name, params) -> {before, after, why, available, delta, warn?, band, bandIndex}; scenarioNames; bands.
   Answers a (all optional; null/''/'unsure' = Not sure): known '300-579'..'800-850'; pay none|one|several|collection|unsure;
   pastDue no|yes|unsure; lateWhen lt6m|6to24m|2y+|unsure; colWhen lt1y|1to3y|3y+|unsure; colPaid paid|unpaid|unsure;
   mix cards|both|loans; cardDebt, cardLimit ($); utilGuess (%); maxCardUtil 15|40|60|80|95; accountsWithBalance 0|1.5|3.5|6;
   oldest, avg (years); inq 0..6; newacc 0..4. Scenario-only (no effect on the estimate): autoLoan, mortgage (booleans,
   only asked when mix includes loans); otherLoans yes|no|unsure (open loans besides those); _ageAdd, _cols, _moreLates.
   Score = S0 - payment penalty; S0 = 850 - other penalties; the payment penalty grows with S0.
   Labels: [FICO] published, [Community] myFICO forums, [Est] ours.
   Keys: F-cat weights; F-min min. criteria; F-2019 FICO 9 example profiles; F-2009 680-vs-780 table; F-inq inquiries;
   F-col collections; F-hi high scorers; F-est FICO Score Estimator; F-drop myFICO "score drop after paying off a loan";
   E-car Experian paying off a car loan (2017, 2025); C-util/C-azeo/C-new/C-age/C-late forum threads.
   Notes: research_notes/FICO simulator calibration/fico_mechanics.md. Test: work/sim/calibrate.js */
(function (W) {
  'use strict';

  var CFG = {
    structure: 'penalty',                         // 850 minus penalties
    weights: { payment: .35, utilization: .30, length: .15, newCredit: .10, mix: .10 },   // [FICO] F-cat (explanatory copy only)
    bands: [[300, 579, 'Poor'], [580, 669, 'Fair'], [670, 739, 'Good'], [740, 799, 'Very good'], [800, 850, 'Exceptional']],  // [FICO] ranges via Experian
    minScoreAgeYears: .5,                         // [FICO] F-min: needs an account open 6+ months
    thinUnderYears: 3,                            // [Community] C-age: young -> mature scorecard at about 3 years

    /* --- amounts owed --- */
    util: {
      // overall card use % -> penalty. [Est] values; shape from [FICO] F-2019 deltas, [Community] C-util breaks 9/29/49/69/89%
      curve: [[1, 0], [5, 4], [9, 20], [15, 46], [22, 70], [29, 88], [35, 100], [49, 126], [60, 140], [69, 147], [80, 153], [89, 158], [100, 162]],
      zero: 15,                // [Community] C-azeo: all cards at $0 cost ~14-20 vs one small balance
      unsureAssume: 35,        // [Est] % assumed when they have cards but no idea how much they use
      // most-used card % -> penalty, only the part above the overall %. [Community] C-util, [Est] values
      maxCard: [[29, 0], [49, 12], [69, 24], [89, 34], [100, 40]],
      // accounts with a balance -> penalty. [FICO] F-est buckets, [Est] values
      balances: [[3.5, 0], [6, 8]]
    },

    /* --- length of history: years -> penalty --- */
    length: {
      oldest: [[0, 65], [1, 52], [2, 42], [3, 34], [5, 26], [10, 15], [15, 8], [20, 3], [25, 0]],   // [Est]; [FICO] F-hi 800+ oldest ~25y; [Community] C-age 3y
      avg: [[0, 38], [1, 32], [2, 26], [4, 20], [7, 12], [10, 4], [12, 0]],                          // [Est]; [FICO] F-hi AAoA ~11y at 800+, ~7y at 650
      unsureOldest: 3.5,       // [Est] assumed oldest (years) when "Not sure"
      unsureAvgShare: .5       // [Est] assumed average age = this share of the oldest when "Not sure"
    },

    /* --- new credit --- */
    newCredit: {
      inq: [0, 5, 9, 13, 17, 21, 25],   // [FICO] F-inq "under 5 points" each for most people; [Est] values (index = count, 6 = 6+)
      newacc: [0, 10, 15, 20, 25],      // [Community] C-new 5-15 per new account until the youngest is 12 months; [Est] (index = count, 4 = 4+)
      thinMult: 1.5,                    // [FICO] F-inq / F-2019: bigger for short histories (David's new loan -25 vs Maria -13); [Est] size
      unsureInq: 1, unsureNew: 0        // [Est] assumed counts when "Not sure"
    },

    mix: { both: 0, cards: 15, loans: 40 },   // [FICO] F-cat mix 10%; [Est] values; loans only = no revolving history (utilization ignored)

    /* --- payment history: penalties scale with S0 (the no-negatives score) --- */
    pay: {
      // one 30-day late, by S0. [FICO] F-2019: -73 at 793, -41 at 736, -34 at 669; F-2009: bigger at 780 than 680. [Est] curve
      oneLate: [[500, 20], [600, 26], [670, 34], [740, 44], [800, 75], [850, 95]],
      severalMult: 1.6, severalMin: 30, severalMax: 150,   // [FICO] F-2019 90-day late -123 at 793 (~1.6x a 30-day); [Est]
      moreLateShare: .6,       // [Est] each extra recent late on an already-dirty file adds this share of one late ([FICO] F-2019 Sophia -27)
      // collection: clamp(slope*(S0-600)+base, min, max). [FICO] F-2009 (-45..-65 at 680, -105..-125 at 780), F-2019 fit; [Est]
      col: { slope: .3, base: 48, min: 45, max: 140 },
      colSecondShare: .5,      // [Est] a second collection adds half of one (diminishing, but well over 20 points)
      colPaidMult: { paid: .85, unpaid: 1, unsure: 1 },   // [FICO] F-col: FICO 9/10 ignore paid collections, FICO 8 doesn't; [Est] middle ground
      colLateShare: .25,       // [Est] late payments that came with a collection add this share of one late
      pastDueAdd: .3, pastDueMin: 10,   // [FICO] F-est asks "currently past due"; [Est] adds 30% of one late (at least 10)
      unsureShare: .6,         // [Est] "Not sure" about lates counts as 60% of one late (and widens the range)
      thinMult: { one: 1.1, several: 1.25, collection: 1.25, unsure: 1.1 },   // [FICO] F-2019 David (thin) lost the most; [Est] size
      // how many years ago, per answer (representative midpoint). [Est]
      lateYears: { lt6m: .25, '6to24m': 1.25, '2y+': 4.5, unsure: 1.5 },
      colYears: { lt1y: .5, '1to3y': 2, '3y+': 4.5, unsure: 2 },
      // share of the penalty still counting after N years. [Community] C-late non-linear fade, gone at 7y; [Est] values
      fade: [[0, 1], [1, .95], [2, .8], [4, .6], [7, .4]]
    },

    /* --- range width (half-width, points); full width ~40-70 typical --- */
    width: {
      base: 22,               // [FICO] F-est returns ranges; reverse-engineering error ~19 pts (1 SD); [Est]
      thin: 8,                // [Est] oldest under 3 years
      collection: 10,         // [Est]
      severalLates: 5,        // [Est]
      perUnsure: 4, unsureCap: 12,   // [Est] each "Not sure"
      known: 15               // [Est] they told us their real score: anchor there, +/-15
    },

    /* --- penalty -> words (per category) --- */
    ratings: { utilization: [20, 90], length: [25, 60], newCredit: [10, 30], mix: [0, 40] },   // [Est] <=first Strong, <=second OK

    /* --- scenario assumptions --- */
    scen: {
      newCardLimit: 1000,     // [Est] assumed limit on a new card
      newCardAvgShare: .8,    // [Est] average age after one new account
      limitIncrease: 1000,    // [Est] default limit increase
      maxoutAddPct: 35,       // [Est] overall % used rises this much when one card is maxed
      closeLimitShare: .25,   // [Est] share of total limit lost when the oldest card closes
      closeAgeShare: .15,     // [Est] average age drop when the oldest card closes (shows up over time)
      disputeCap: 80,         // [Est] "Fix an error" never shows more than this, and removes only the worst item
      // pay off car loan / mortgage: never a gain. [FICO] F-drop, E-car: small temporary dip, mostly if it was the only open
      // loan. [Est] dip by score; other loans open: 2; "Not sure": halfway; thin +3
      payoffOnly: [[550, 4], [650, 7], [740, 11], [800, 14]], payoffOther: 2, payoffThin: 3
    }
  };

  /* ---------- helpers ---------- */
  function lerp(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  function idx(arr, x) {   // linear interpolation over an index-keyed table
    x = Math.max(0, Math.min(arr.length - 1, x)); var i = Math.floor(x); return i >= arr.length - 1 ? arr[i] : arr[i] + (arr[i + 1] - arr[i]) * (x - i);
  }
  function clampS(x) { return Math.max(300, Math.min(850, x)); }
  function r5(x) { return Math.round(x / 5) * 5; }
  function num(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
  function copy(s, o) { var n = {}, k; for (k in s) n[k] = s[k]; for (k in o || {}) n[k] = o[k]; return n; }
  function bandIndex(x) { for (var i = 0; i < CFG.bands.length; i++) if (x <= CFG.bands[i][1]) return i; return CFG.bands.length - 1; }
  function bandText(lo, hi) { var a = bandIndex(lo), b = bandIndex(hi); return a === b ? CFG.bands[a][2] : CFG.bands[a][2] + ' to ' + CFG.bands[b][2].toLowerCase(); }
  function hasCards(a) { return a.mix !== 'loans'; }
  function knownRange(a) { if (!a.known) return null; var k = String(a.known).split('-'); return [+k[0], +k[1]]; }
  function yrs(x) { return x < 1 ? 'under a year' : x < 2 ? 'about a year' : 'about ' + Math.round(x) + ' years'; }
  function isLate(p) { return p === 'one' || p === 'several' || p === 'collection'; }

  /* % of card limits used: dollars first, then their guess */
  function utilPct(a) {
    var d = num(a.cardDebt), l = num(a.cardLimit);
    if (d !== null && l !== null && l > 0) return Math.max(0, d / l * 100);
    if (num(a.utilGuess) !== null) return a.utilGuess;
    return null;
  }
  function knowsDollars(a) { return num(a.cardDebt) !== null && num(a.cardLimit) !== null && a.cardLimit > 0; }
  function ages(a) {
    var L = CFG.length, o = num(a.oldest) !== null ? a.oldest : L.unsureOldest;
    var v = num(a.avg) !== null ? a.avg : o * L.unsureAvgShare;
    return [o, Math.min(v, o)];
  }
  function counts(a) { var N = CFG.newCredit; return [num(a.inq) !== null ? Math.min(6, Math.max(0, a.inq)) : N.unsureInq, num(a.newacc) !== null ? Math.min(4, Math.max(0, a.newacc)) : N.unsureNew]; }
  function thin(a) { return ages(a)[0] < CFG.thinUnderYears; }

  /* ---------- category penalties (points below 850) ---------- */
  function penUtil(a) {
    var U = CFG.util, p;
    if (!hasCards(a)) return 0;   // loans only: handled by the mix penalty
    var u = utilPct(a); if (u === null) u = U.unsureAssume;
    u = Math.min(u, 100);
    p = u <= 0 ? U.zero : lerp(U.curve, u);
    if (num(a.maxCardUtil) !== null) { var mc = Math.max(a.maxCardUtil, u); p += Math.max(0, lerp(U.maxCard, mc) - lerp(U.maxCard, u)); }
    return p;
  }
  function penBalances(a) { return num(a.accountsWithBalance) !== null ? lerp(CFG.util.balances, a.accountsWithBalance) : 0; }
  function penLength(a) { var g = ages(a); return lerp(CFG.length.oldest, g[0]) + lerp(CFG.length.avg, g[1]); }
  function penNew(a) { var c = counts(a), N = CFG.newCredit, m = thin(a) ? N.thinMult : 1; return m * (idx(N.inq, c[0]) + idx(N.newacc, c[1])); }
  function penMix(a) { return CFG.mix[a.mix] !== undefined ? CFG.mix[a.mix] : CFG.mix.cards; }
  function cleanParts(a) { return { utilization: penUtil(a) + penBalances(a), length: penLength(a), newCredit: penNew(a), mix: penMix(a) }; }
  function cleanScore(a) { var P = cleanParts(a); return 850 - P.utilization - P.length - P.newCredit - P.mix; }

  function fade(years) { return years >= 7 ? 0 : lerp(CFG.pay.fade, years); }
  function lateFade(a) { var P = CFG.pay, w = a.lateWhen && P.lateYears[a.lateWhen] !== undefined ? a.lateWhen : 'unsure'; return fade(P.lateYears[w] + (a._ageAdd || 0)); }
  function colFade(a, when, extra) { var P = CFG.pay, w = when && P.colYears[when] !== undefined ? when : 'unsure'; return fade(P.colYears[w] + (extra === undefined ? (a._ageAdd || 0) : extra)); }

  /* payment-history penalty, scaled by the clean score s0 */
  function penPay(a, s0) {
    var P = CFG.pay, p = a.pay || 'unsure';
    if (p === 'none') return 0;
    var one = lerp(P.oneLate, s0), pen;
    if (p === 'one') pen = one * lateFade(a);
    else if (p === 'several') pen = (Math.max(P.severalMin, Math.min(P.severalMax, P.severalMult * one)) + (a._moreLates || 0) * P.moreLateShare * one) * lateFade(a);
    else if (p === 'collection') {
      var c = Math.max(P.col.min, Math.min(P.col.max, P.col.slope * (s0 - 600) + P.col.base)) * (P.colPaidMult[a.colPaid] || 1);
      var list = [c * colFade(a, a.colWhen)];
      for (var i = 1; i < (a._cols || 1); i++) list.push(c * colFade(a, 'lt1y', 0));   // extra collections are new ones
      list.sort(function (x, y) { return y - x; });
      pen = list[0]; for (var j = 1; j < list.length; j++) pen += P.colSecondShare * list[j];
      pen += (P.colLateShare + (a._moreLates || 0) * P.moreLateShare) * one * lateFade(a);
    } else pen = P.unsureShare * one * lateFade(a);   // 'unsure'
    if (a.pastDue === 'yes') pen += Math.max(P.pastDueMin, P.pastDueAdd * one);
    if (thin(a)) pen *= P.thinMult[p] || 1;
    return pen;
  }

  /* ---------- raw model number. off = known-score offset, so payment penalties scale from where the person really is ---------- */
  function raw(a, off) {
    var s0 = cleanScore(a);
    return clampS(s0 - penPay(a, Math.max(300, Math.min(850, s0 + (off || 0)))));
  }

  /* ---------- range width ---------- */
  function unsureCount(a) {
    var n = 0;
    if (!a.pay || a.pay === 'unsure') n++;
    if (isLate(a.pay) && (!a.lateWhen || a.lateWhen === 'unsure')) n++;
    if (a.pay === 'collection' && (!a.colWhen || a.colWhen === 'unsure')) n++;
    if (hasCards(a) && !knowsDollars(a)) n += utilPct(a) === null ? 2 : 1;
    if (num(a.oldest) === null) n++;
    if (num(a.avg) === null) n++;
    if (num(a.inq) === null) n++;
    return n;
  }
  function halfWidth(a) {
    var W = CFG.width, parts = [['base', W.base]];
    if (thin(a)) parts.push(['thin', W.thin]);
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
  function rate(pen, t) { return pen <= t[0] ? 'Strong' : pen <= t[1] ? 'OK' : 'Hurting'; }
  function factorNotes(a) {
    var P = cleanParts(a), R = CFG.ratings, u = utilPct(a), c = counts(a), g = ages(a), n = {}, r = {};
    var p = a.pay || 'unsure';
    r.payment = p === 'none' ? 'Strong' : (p === 'one' || p === 'unsure') && a.pastDue !== 'yes' ? 'OK' : 'Hurting';
    r.utilization = hasCards(a) ? rate(P.utilization, R.utilization) : 'OK';
    r.length = rate(P.length, R.length); r.newCredit = rate(P.newCredit, R.newCredit); r.mix = rate(P.mix, R.mix);
    n.payment = p === 'none' ? 'No late payments. This is the biggest part of a score.'
      : a.pastDue === 'yes' ? 'Something is past due right now. Catching up stops more damage.'
      : p === 'one' ? 'One late payment. It counts less as it gets older.'
      : p === 'several' ? 'Several late payments. Each month on time helps them fade.'
      : p === 'collection' ? 'A collection or charge-off. It fades with time and falls off after 7 years.'
      : 'You weren\'t sure. Your free reports will show any late payments.';
    n.utilization = !hasCards(a) ? 'No credit cards, so this is based on your loans.'
      : u === null ? 'You weren\'t sure how much of your limits you use.'
      : u <= 0 ? 'Your cards show $0. One small balance, paid in full, can score a bit better.'
      : 'You use about ' + Math.round(Math.min(u, 999)) + '% of your card limits. Under 30% helps; under 10% is better.' +
        (num(a.maxCardUtil) !== null && a.maxCardUtil >= 50 && a.maxCardUtil > u + 10 ? ' One card is fuller than the rest, which counts too.' : '');
    n.length = 'Your oldest account is ' + yrs(g[0]) + ' old' + (num(a.oldest) === null ? ' (a guess)' : '') + '. Time is the only fix.';
    n.newCredit = (c[0] === 0 && c[1] === 0) ? 'No new applications in the last year.'
      : (c[0] >= 6 ? '6 or more' : c[0]) + ' application' + (c[0] === 1 ? '' : 's') + ' and ' + (c[1] >= 4 ? '4 or more' : c[1]) + ' new account' + (c[1] === 1 ? '' : 's') + ' in the last year.';
    n.mix = a.mix === 'both' ? 'Cards and a loan. A good mix.' : a.mix === 'loans' ? 'Loans only. One card used lightly can help.' : 'Cards only. That\'s fine. Never borrow just for this.';
    var out = {}; ['payment', 'utilization', 'length', 'newCredit', 'mix'].forEach(function (k) { out[k] = { rating: r[k], note: n[k] }; });
    return out;
  }

  /* ---------- known score: where the person really is (their range, nudged toward the model) ---------- */
  function knownMid(a, mid) { var k = knownRange(a); return k ? Math.max(k[0], Math.min(k[1], mid)) : null; }
  function offsetFor(a) { var m = raw(a), k = knownMid(a, m); return k === null ? 0 : k - m; }

  /* ---------- estimate ---------- */
  function estimate(a) {
    a = a || {};
    var mid = raw(a), w = halfWidth(a), lo, hi, why = w.why ? WHY[w.why] : '', notes = [];
    var k = knownRange(a);
    if (k) {
      var m = knownMid(a, mid), hwK = CFG.width.known, span = Math.min(2 * hwK, k[1] - k[0]);
      lo = Math.max(k[0], m - hwK); hi = Math.min(k[1], m + hwK);
      if (hi - lo < span) { if (lo === k[0]) hi = lo + span; else lo = hi - span; }
      mid = (lo + hi) / 2; why = WHY.known;
    } else { lo = mid - w.hw; hi = mid + w.hw; }
    lo = clampS(r5(lo)); hi = clampS(r5(hi));
    if (hi - lo < 20) { if (hi === 850) lo = 830; else hi = lo + 20; }
    if (ages(a)[0] < CFG.minScoreAgeYears) notes.push('With no account open 6 months yet, you may not have a FICO score at all. FICO needs at least one account open 6 months or more.');
    return { mid: Math.round(mid), low: lo, high: hi, band: bandText(lo, hi), bandIndex: bandIndex((lo + hi) / 2), util: utilPct(a), factors: factorNotes(a), widthReason: why, notes: notes };
  }

  /* ---------- "fix an error": remove only the worst item, capped ---------- */
  function disputed(a) {
    var p = a.pay;
    if (p === 'one') return copy(a, { pay: 'none', pastDue: 'no' });
    if (p === 'several') return copy(a, { pay: 'one', pastDue: 'no', _moreLates: 0 });
    if (p === 'collection') return (a._cols || 1) > 1 ? copy(a, { _cols: a._cols - 1 }) : copy(a, { pay: 'one' });   // the lates behind it usually stay
    return null;
  }
  function disputeGain(a, off) { var s = disputed(a); return s ? Math.min(CFG.scen.disputeCap, Math.max(0, raw(s, off) - raw(a, off))) : 0; }

  /* ---------- levers (best first) ---------- */
  function money(x) { return '$' + Math.round(x).toLocaleString('en-US'); }
  function roundMoney(x) { return x < 300 ? Math.ceil(x / 10) * 10 : x < 1000 ? Math.ceil(x / 25) * 25 : Math.ceil(x / 100) * 100; }
  function levers(a) {
    a = a || {}; var off = offsetFor(a), base = raw(a, off), L = [], u = utilPct(a);
    function gain(o) { return r5(raw(copy(a, o), off) - base); }
    if (isLate(a.pay) && a.pastDue === 'yes') L.push({ rank: 999, title: 'Catch up on anything past due', detail: 'Call the lender and ask what it takes to bring the account current. Each month it stays past due adds another late mark.', gain: gain({ pastDue: 'no' }), timing: 'Right away' });
    if (hasCards(a) && u !== null && u >= 10) {
      var target = u >= 35 ? 29 : 9, o = knowsDollars(a) ? { cardDebt: a.cardLimit * target / 100 } : { utilGuess: target - 2 }, lv;
      if (num(a.maxCardUtil) !== null) o.maxCardUtil = Math.min(a.maxCardUtil, target + 20);
      lv = { title: target === 29 ? 'Get your cards under 30% used' : 'Get your cards under 10% used', gain: gain(o), timing: 'Usually 1 to 2 months',
        detail: 'This is usually your fastest move. It shows up once your cards report the lower balance. Pay before the statement closes.', link: { href: '/credit-roadmap#calc', text: 'Use the balance calculator' } };
      if (knowsDollars(a)) { lv.dollars = roundMoney(a.cardDebt - a.cardLimit * target / 100); lv.title = 'Pay about ' + money(lv.dollars) + ' to get under ' + (target + 1) + '%'; }
      L.push(lv);
    }
    if (isLate(a.pay)) L.push({ title: 'Check all three reports for mistakes', gain: r5(disputeGain(a, off)), err: true, timing: 'About 30 to 45 days per dispute',
      detail: 'Only if it\'s really an error. If a late payment or collection is wrong, dispute it for free. If it\'s accurate, it stays up to 7 years but counts less as it ages.', link: { href: '/credit#letter-builder', text: 'Free letter builder' } });
    else L.push({ title: 'Keep every payment on time', protect: true, gain: r5(base - raw(copy(a, { pay: 'one', lateWhen: 'lt6m', pastDue: 'no' }), off)), timing: 'Every month',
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

  /* ---------- quick wins: only the ones that apply, fastest / biggest first. No promises. ---------- */
  // Each item checked Dec 16, 2026 against the source in brackets (also in the page's Sources list).
  var QW = {
    pastdue: { title: 'Catch up on anything past due', timing: 'Right away',   // [myFICO late-payments FAQ: 30/60/90-day steps; getting current helps]
      text: 'Lenders report late payments in 30-day steps, and each step is worse, so bringing the account current stops it from getting deeper. Call the lender and ask what it takes.' },
    statement: { title: 'Pay before the statement closes', timing: 'Often about 30 days',   // [Experian: issuers report at the end of each billing cycle]
      text: 'Card companies usually report your balance at the end of each billing cycle, so paying a few days before the statement closes can show a lower balance sooner.' },
    limit: { title: 'Ask for a higher credit limit', timing: 'Often the next statement',   // [Experian: likely a hard inquiry; ask the issuer; lowers utilization]
      text: 'A higher limit with the same balance lowers the share you use. Many card companies run a hard inquiry for this, so ask first whether they\'ll check your credit.' },
    au: { title: 'Get added to a trusted family member\'s card', timing: 'Often 30 to 60 days',   // [Experian, Mar 2026: AU history appears; primary's lates/high balance can hurt; not all models count it]
      text: 'Being an authorized user on an older card with a low balance and on-time payments can help a young file. Their late payments or high balance can hurt you too, and not every score counts it the same way.' },
    boost: { title: 'Get credit for bills you already pay', timing: 'Can be right away',   // [Experian Boost page, Jul 2025: free; on-time payments only; Experian-based scores; not all lenders]
      text: 'Experian Boost is free and can add on-time phone, utility, streaming or online rent payments to your Experian report. It only helps scores built on Experian data, and not every lender uses them.' },
    goodwill: { title: 'Ask for a goodwill adjustment', timing: 'Weeks, if they say yes',   // [Experian goodwill letter, Apr 2026: single late, creditor doesn't have to agree]
      text: 'For one accurate late payment on an otherwise good record, you can politely ask the lender to remove it as a courtesy. They don\'t have to agree, and nobody can force them to remove accurate information.' },
    paidcol: { title: 'Know how paid collections count', timing: 'Depends on the score used',   // [myFICO collections FAQ: FICO 9 and 10 disregard collections paid in full]
      text: 'FICO Score 9 and 10 ignore collections paid in full, but many lenders use older versions that may still count them. Paying can help with lenders, just don\'t count on a score jump.' }
  };
  function quickWins(a) {
    a = a || {}; var u = utilPct(a), out = [], g = ages(a), p = a.pay;
    function add(k, when) { var q = QW[k]; out.push({ key: k, title: q.title, text: q.text, timing: q.timing, when: when }); }
    if (isLate(p) && a.pastDue === 'yes') add('pastdue', 'You said something is past due right now.');
    if (hasCards(a) && (u === null || u >= 10)) add('statement', 'You carry card balances.');
    if (hasCards(a) && (u === null || u >= 10)) add('limit', 'You use a fair share of your card limits.');
    if (g[0] < CFG.thinUnderYears || (num(a.avg) !== null && a.avg < 2)) add('au', 'Your credit history is still young.');
    if (g[0] < CFG.thinUnderYears || !hasCards(a) || p === 'collection' || p === 'several') add('boost', !hasCards(a) ? 'You have no cards yet.' : g[0] < CFG.thinUnderYears ? 'Your credit history is still young.' : 'Your report has some marks on it.');
    if (p === 'one' && a.pastDue !== 'yes') add('goodwill', 'You have one late payment and are caught up.');
    if (p === 'collection' && a.colPaid !== 'paid') add('paidcol', 'You have a collection that may not be paid yet.');
    return out.slice(0, 4);
  }

  /* ---------- scenarios ---------- */
  var NAMES = ['paydown', 'dispute', 'wait', 'newcard', 'limit', 'miss', 'maxout', 'closeoldest', 'collection', 'payoffcar', 'payoffhome'];
  function scenario(a, name, params) {
    a = a || {}; params = params || {};
    var est = estimate(a), before = { low: est.low, high: est.high }, s2 = null, why = '', warn = '', delta = null, off = offsetFor(a);
    function no(msg) { return { before: before, after: before, why: msg, available: false, delta: 0 }; }
    var u = utilPct(a), g = ages(a), c = counts(a), note = '';
    switch (name) {
      case 'payoffcar': case 'payoffhome':
        var car = name === 'payoffcar', S = CFG.scen, both = a.autoLoan && a.mortgage, ol = a.otherLoans, what = car ? 'car loan' : 'mortgage';
        if (!(car ? a.autoLoan : a.mortgage)) return no('You didn\'t say you have a ' + what + '. Change your answers above to try this one.');
        var only = !both && ol === 'no', maybe = !both && ol !== 'yes' && !only, dip = lerp(S.payoffOnly, est.mid);
        dip = (only ? dip : maybe ? (dip + S.payoffOther) / 2 : S.payoffOther) + (thin(a) ? S.payoffThin : 0);
        delta = Math.min(0, -r5(dip)) || 0;
        why = 'Paying off a ' + what + ' is good for your money, but scores give more weight to open loans in good standing. ' +
          (only ? 'Since it\'s your only open loan, your score may dip a little for a few months.' : maybe ? 'If it was your only open loan, your score may dip a little for a few months.' : 'You\'d still have another open loan, so any dip should be small.') +
          ' The paid-off ' + (car ? 'loan' : 'mortgage') + ' stays on your report as positive history for up to 10 years.' +
          (!hasCards(a) && only ? ' With no cards, you\'d have no open accounts left, so keep one open and in use.' : '');
        note = 'Never skip a payment to protect your score. A late payment hurts far more.';
        break;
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
        why = 'Scores look at the balance your cards last reported. Once the lower balance reports, often within a month or two, the score can follow.' +
          (utilPct(s2) <= 0 ? ' Tip: a small balance on one card, paid in full, can score a little better than $0 on every card.' : '');
        break;
      case 'dispute':
        if (!isLate(a.pay)) return no('You didn\'t pick any late payments or collections, so there\'s nothing to dispute here. Mistakes are common, so checking your free reports is still smart.');
        delta = r5(disputeGain(a, off));
        why = 'Only if it\'s really an error. Disputing an error is free. This shows one wrong item, the worst one, being removed. Nobody can legally remove accurate, up-to-date negative information.';
        warn = 'only-if-wrong';
        break;
      case 'wait':
        s2 = copy(a, { oldest: g[0] + 1, avg: g[1] + 1, inq: 0, newacc: 0, pastDue: 'no', _ageAdd: (a._ageAdd || 0) + 1 });
        why = 'Assumes every payment is on time, balances stay the same and you don\'t apply for anything. Inquiries stop counting after 12 months, and late payments count less as they age.';
        break;
      case 'newcard':
        s2 = copy(a, { inq: Math.min(6, c[0] + 1), newacc: Math.min(4, c[1] + 1), avg: Math.max(.25, g[1] * CFG.scen.newCardAvgShare) });
        // short term only; the extra limit is a note, not in the number
        var later = copy(s2, {}), lim = CFG.scen.newCardLimit;
        if (knowsDollars(a)) later.cardLimit = a.cardLimit + lim;
        else if (!hasCards(a)) { later.mix = 'both'; later.cardDebt = 20; later.cardLimit = lim; }
        else if (u !== null && u > 0) later.utilGuess = u * .8;
        var lg = r5(raw(later, off) - raw(s2, off));
        why = 'A new card usually means a small dip at first: a hard inquiry, a new account and a younger average age. That fades over about a year.' +
          (lg >= 5 ? ' Separately, ' + (!hasCards(a) ? 'having a card at all' : 'the extra limit (we assumed $' + lim.toLocaleString('en-US') + ')') + ' could help by about ' + lg + ' points over time, but only if you keep the balance low.' : '');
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
        if (a.pay === 'none' || !a.pay || a.pay === 'unsure') s2 = copy(a, { pay: 'one', lateWhen: 'lt6m', pastDue: 'no' });
        else if (a.pay === 'one') s2 = copy(a, { pay: 'several', lateWhen: 'lt6m', pastDue: 'no' });
        else s2 = copy(a, { lateWhen: 'lt6m', pastDue: 'no', _moreLates: (a._moreLates || 0) + 1 });
        why = 'A payment 30 or more days late is one of the biggest drops there is, and it costs more the higher your score is. It can stay up to 7 years, and it drops more if it stays unpaid. If you\'re going to be late, call the lender before the 30-day mark.';
        break;
      case 'maxout':
        if (!hasCards(a)) return no('You don\'t have credit cards, so there\'s no card to max out.');
        var b0 = u === null ? CFG.util.unsureAssume : u;
        if (b0 >= 90) return no('Your cards are already close to their limits, so maxing one out wouldn\'t change much here. Paying them down is where the points are.');
        s2 = copy(a, { cardDebt: null, cardLimit: null, utilGuess: Math.min(100, b0 + CFG.scen.maxoutAddPct), maxCardUtil: 95 });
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
        if (a.pay === 'collection') s2 = copy(a, { _cols: (a._cols || 1) + 1 });
        else s2 = copy(a, { pay: 'collection', colWhen: 'lt1y', colPaid: 'unpaid', lateWhen: 'lt6m' });
        why = (a.pay === 'collection' ? 'Another collection usually costs less than the first one did, but it\'s still a big drop. ' : 'A new collection is a big drop. ') +
          'It can stay 7 years. If a bill is going unpaid, call and ask about a payment plan before it\'s sent to collections.';
        break;
      default: return no('Unknown change.');
    }
    if (delta === null) delta = r5(raw(s2, off) - raw(a, off));
    var after = { low: clampS(before.low + delta), high: clampS(before.high + delta) };
    if (after.high - after.low < 20) { if (after.high === 850) after.low = 830; else after.high = Math.min(850, after.low + 20); }
    return { before: before, after: after, why: why, available: true, delta: delta, warn: warn, note: note, band: bandText(after.low, after.high), bandIndex: bandIndex((after.low + after.high) / 2) };
  }

  W.BreezyCreditModel = { estimate: estimate, levers: levers, quickWins: quickWins, scenario: scenario, scenarioNames: NAMES, bands: CFG.bands, config: CFG,
    _debug: { raw: raw, clean: cleanScore, parts: cleanParts, penPay: penPay } };
})(window);

/* Breezy App, private first version. Everything a person types stays in this browser under "breezy:app",
   so the site's "Forget me on this device" button clears it too. No network calls with anyone's data. */
'use strict';
{
const KEY = 'breezy:app';
const $ = (q, r = document) => r.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const monday = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
const nice = (s, o = { month: 'short', day: 'numeric' }) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1).toLocaleDateString('en-US', o); };

/* ---------- saved data ---------- */
const HABITS = [['ontime', 'Paid every bill on time'], ['low', 'Kept card balances low'], ['report', 'Looked over my credit report']];
const STATUS = { want: ['To apply', '#F6E3DA', '#8F3A26'], sent: ['Applied', '#E7ECF3', '#1E3A5F'], talk: ['Interview', '#F6EBCD', '#5E4610'], offer: ['Offer', '#4A6B50', '#FFFFFF'], closed: ['Closed', '#E6E6E6', '#444444'] };
const blank = () => ({ v: 1, week: monday(), goals: [], past: [], places: [], lines: [], jobs: [], scores: [], habits: {}, bal: '', lim: '', draft: {}, lastBackup: '' });
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(new Date(s + 'T12:00')) === s;
/* Anything loaded (saved data or a backup file) is rebuilt field by field, so a bad file can't break the app. */
function clean(o) {
  const b = blank(); if (!o || typeof o !== 'object' || o.v !== 1) return null;
  const s = (x, n = 300) => typeof x === 'string' ? x.slice(0, n) : typeof x === 'number' ? String(x) : '';
  const list = (x, f) => (Array.isArray(x) ? x : []).slice(0, 500).filter((i) => i && typeof i === 'object').map((i) => ({ id: s(i.id, 40) || uid(), ...f(i) }));
  const day = (x) => isDay(s(x)) ? x : '';
  b.week = day(o.week) || b.week;
  b.goals = list(o.goals, (g) => ({ text: s(g.text, 120), done: g.done === true })).filter((g) => g.text);
  b.past = (Array.isArray(o.past) ? o.past : []).filter((p) => p && isDay(s(p.week)) && p.total > 0).map((p) => ({ week: p.week, done: +p.done || 0, total: +p.total })).slice(-60);
  b.places = list(o.places, (p) => ({ title: s(p.title, 120), dates: s(p.dates, 60) })).filter((p) => p.title);
  b.lines = list(o.lines, (l) => ({ text: s(l.text, 400), place: b.places.some((p) => p.id === l.place) ? l.place : '' })).filter((l) => l.text);
  b.jobs = list(o.jobs, (j) => ({ title: s(j.title, 120), company: s(j.company, 120), status: Object.hasOwn(STATUS, j.status) ? j.status : 'want', applied: day(j.applied), follow: day(j.follow), note: s(j.note) })).filter((j) => j.title);
  b.scores = list(o.scores, (c) => ({ date: day(c.date), score: +c.score })).filter((c) => c.date && Number.isInteger(c.score) && c.score >= 300 && c.score <= 850).sort((a, c) => a.date < c.date ? -1 : 1);
  for (const [m, h] of Object.entries(o.habits && typeof o.habits === 'object' ? o.habits : {})) if (/^\d{4}-\d{2}$/.test(m) && h) b.habits[m] = Object.fromEntries(HABITS.map(([k]) => [k, h[k] === true]));
  b.bal = s(o.bal, 12); b.lim = s(o.lim, 12); b.lastBackup = day(o.lastBackup);
  const d = o.draft && typeof o.draft === 'object' ? o.draft : {};
  b.draft = { duty: s(d.duty), scale: s(d.scale), result: s(d.result), verb: s(d.verb, 40), place: b.places.some((p) => p.id === d.place) ? d.place : '' };
  return b;
}
let canSave = true, S;
function load() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { canSave = false; }
  try { S = clean(JSON.parse(raw)) || blank(); } catch (e) { S = blank(); }
}
function save() { $('#toast').className = ''; try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; } }
/* Each Monday the same goals start fresh, and last week's count is kept. */
function rollWeek() {
  const w = monday(); if (S.week >= w) return;
  if (S.goals.length) { S.past.push({ week: S.week, done: S.goals.filter((g) => g.done).length, total: S.goals.length }); S.past = S.past.slice(-60); }
  S.goals.forEach((g) => { g.done = false; }); S.week = w; save();
}

/* ---------- resume wording ---------- */
/* First choice is the default: a stronger word only where it always means the same thing, otherwise the person's own. */
const WORDS = {
  'helped with': ['Assisted with', 'Supported', 'Helped with'], helped: ['Assisted', 'Supported', 'Helped'], 'made sure': ['Made sure', 'Confirmed'],
  'worked with': ['Worked with', 'Worked alongside'], 'worked the': ['Worked the', 'Ran the', 'Operated the'],
  'took care of': ['Took care of', 'Cared for', 'Handled'], 'talked to': ['Spoke with', 'Communicated with', 'Talked to'], 'talked with': ['Spoke with', 'Communicated with', 'Talked with'],
  'was in charge of': ['Was in charge of', 'Led', 'Managed'], 'put away': ['Put away', 'Stocked', 'Organized'], 'set up': ['Set up', 'Arranged', 'Prepared'],
  did: ['Completed', 'Handled', 'Did'], made: ['Made', 'Prepared', 'Created', 'Built'], fixed: ['Fixed', 'Repaired', 'Resolved'], watched: ['Watched', 'Looked after'],
  ran: ['Ran', 'Operated'], showed: ['Showed', 'Taught'], taught: ['Taught', 'Trained', 'Coached'], cleaned: ['Cleaned', 'Sanitized'], checked: ['Checked', 'Verified', 'Inspected'],
  used: ['Used', 'Operated'], gave: ['Provided', 'Delivered', 'Gave'], kept: ['Kept', 'Maintained'], moved: ['Moved', 'Transported'], cooked: ['Cooked', 'Prepared'], packed: ['Packed', 'Assembled'],
  counted: ['Counted', 'Tracked'], answered: ['Answered', 'Responded to'], handled: ['Handled', 'Processed']
};
const PHRASES = Object.keys(WORDS).sort((a, b) => b.length - a.length);
const STARTERS = [['Restaurant', 'took orders and ran the register'], ['Store', 'helped customers find what they needed'], ['Warehouse', 'picked and packed orders'], ['Caregiving', 'took care of an older adult at home'], ['Office', 'answered phones and set appointments'], ['Driving', 'drove a delivery route'], ['Cleaning', 'cleaned offices and restrooms'], ['Childcare', 'watched kids after school']];
const tidy = (s) => (s || '').trim().replace(/\s+/g, ' ').replace(/[.,;\s]+$/, '');
function words() {
  const duty = tidy(S.draft.duty).replace(/^i\s+/i, ''), low = duty.toLowerCase();
  const hit = PHRASES.find((p) => low === p || low.startsWith(p + ' '));
  /* "helped customers find shoes": only "helped" fits before a second verb, so offer no swap. */
  if (hit === 'helped' && duty.split(' ').length > 3) return { duty, hit, choices: ['Helped'] };
  return { duty, hit, choices: hit ? WORDS[hit] : [] };
}
function bullet() {
  const { duty, hit, choices } = words(); if (!duty) return '';
  const verb = choices.includes(S.draft.verb) ? S.draft.verb : choices[0];
  const d = hit ? verb + duty.slice(hit.length) : duty[0].toUpperCase() + duty.slice(1);
  const s = tidy(S.draft.scale), r = tidy(S.draft.result).replace(/^and\s+/i, '');
  return d + (s ? ', ' + s : '') + (r ? (s ? ', and ' : ' and ') + r[0].toLowerCase() + r.slice(1) : '') + '.';
}

/* ---------- paid services ---------- */
function offers() {
  const launch = today() <= '2027-01-31';
  const until = (r) => launch ? `Launch price through January 31, 2027. Regular price ${r}.` : '';
  return [
    { k: 'refresh', name: 'Resume and profile refresh', short: 'We write it for you', price: '$100', long: 'We take what you have and write a full resume, then refresh your job profiles to match.', fine: 'One round of changes is included within 14 days of delivery. We can\'t promise a job.', ask: 'On the form, pick "Help me choose" and tell us you want the resume refresh.', url: '/start', cta: 'Start the free pre-screen' },
    { k: 'first', name: 'First Step', short: 'For new grads and first jobs', price: launch ? '$79' : '$99', long: 'A first resume, a plan, 5 entry jobs picked for you and interview prep.', fine: until('$99') + ' Under 18? A parent or guardian signs off first.', url: '/start?for=first-step', cta: 'Start the free pre-screen' },
    { k: 'launch', name: 'Career Launch Package', short: 'Resume, LinkedIn and 5 jobs picked for you', price: launch ? '$199' : '$249', long: 'A new resume, a LinkedIn makeover, and 5 better-paying jobs picked for you with applications ready to submit.', fine: 'For people with 3 or more years of experience. ' + until('$249') + ' No one can guarantee a job.', url: '/start?for=launch', cta: 'Start the free pre-screen' },
    { k: 'live', name: 'Live Help', short: 'A 60-minute video call', price: '$79', long: 'We walk you through sending applications and posting your LinkedIn updates on your own screen.', fine: '$59 with any package. We never ask for your passwords.', ask: 'On the form, pick "Help me choose" and tell us you want Live Help.', url: '/start', cta: 'Start the free pre-screen' },
    { k: 'sheet', name: 'Paycheck budget sheet', short: 'Plan bills by payday', price: '$9.99', long: 'A spreadsheet for Google Sheets or Excel. Match your bills to your paydays, plan for a short check and set savings goals.', fine: 'A budgeting tool, not credit repair or financial advice. Sold in our Etsy shop.', url: 'https://www.etsy.com/listing/4644510660/paycheck-budget-spreadsheet-with-credit', cta: 'See it on Etsy' }
  ];
}

/* ---------- screens ---------- */
const TABS = [['home', 'Home', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'], ['resume', 'Resume', 'M6 2h9l4 4v16H6zM9 11h7M9 15h7'], ['jobs', 'Jobs', 'M3 8h18v12H3zM9 8V4h6v4M3 13h18'], ['credit', 'Credit', 'M3 20h18M6 16v-4M11 16V8M16 16V4'], ['services', 'Services', 'M4 5h16v11H10l-5 4v-4H4z']];
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const due = () => S.jobs.filter((j) => j.follow && j.follow <= today() && !['closed', 'offer'].includes(j.status));
const move = () => { const c = S.scores, n = c.length; if (!n) return 'Log your first score'; if (n === 1) return 'First score logged'; const d = c[n - 1].score - c[0].score; return d > 0 ? `Up ${d} since you started` : d < 0 ? `Down ${-d} since you started` : 'Same as when you started'; };
const V = {
  home() {
    const n = S.goals.length, done = S.goals.filter((g) => g.done).length, last = S.past[S.past.length - 1], f = due();
    const ideas = ['Add two resume lines', 'Apply to three jobs', 'Log my credit score', 'Follow up on one application', 'Plan my next paycheck'].filter((t) => !S.goals.some((g) => g.text === t));
    return `<section class="hero"><h1>${!n ? 'Small steps count.<br>Pick your first ones.' : done === n ? 'Every goal done.<br>Nice work.' : 'Here\'s your week.'}</h1>
      ${n ? `<div class="track"><i style="width:${done / n * 100}%"></i></div>` : ''}<p>${n ? `${done} of ${plural(n, 'goal', 'goals')} done.` : 'Goals reset every Monday so you can start fresh.'}${last ? ` Last week you finished ${last.done} of ${last.total}.` : ''}</p></section>
    ${f.length ? `<section class="up"><h2>Time to follow up</h2>${f.map((j) => `<button class="row" data-a="job" data-id="${esc(j.id)}"><span>${esc(j.title)}${j.company ? ', ' + esc(j.company) : ''}</span><b>${nice(j.follow)}</b></button>`).join('')}</section>` : ''}
    <section class="card"><h2>This week's goals</h2>${n ? `<ul>${S.goals.map((g) => `<li class="row"><button class="goal" id="g-${esc(g.id)}" data-a="goal" data-id="${esc(g.id)}" aria-pressed="${g.done}"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11.5" fill="${g.done ? '#4A6B50' : '#fff'}" stroke="#4A6B50" stroke-width="2"/><path d="M8 13.5l3.5 3.5L18 10" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${esc(g.text)}</span></button><button class="x" data-a="goal-x" data-id="${esc(g.id)}" aria-label="Remove goal: ${esc(g.text)}">×</button></li>`).join('')}</ul>` : ''}
      <form data-f="goal"><label>Add a goal<span class="row"><input id="goal" name="text" maxlength="120" autocomplete="off" required><button class="btn" style="width:auto">Add</button></span></label></form>
      ${n < 4 && ideas.length ? `<div class="chips">${ideas.slice(0, 3).map((t) => `<button class="chip" data-a="idea" data-t="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>` : ''}</section>
    <div class="two"><a class="tile" style="background:var(--clay)" href="#resume">Resume helper<span><b>${S.lines.length}</b>${S.lines.length === 1 ? 'line' : 'lines'} ready</span></a>
      <a class="tile" style="background:var(--blue)" href="#jobs">Job tracker<span><b>${S.jobs.filter((j) => j.status !== 'closed').length}</b>in play</span></a>
      <a class="tile wide" style="background:var(--sage)" href="#credit"><span>Credit tracker<br>${move()}</span>${S.scores.length ? `<b>${S.scores[S.scores.length - 1].score}</b>` : ''}</a></div>
    ${installed() ? '' : `<section class="calm"><h2>Keep Breezy on your phone</h2><p>${/iPhone|iPad/.test(navigator.userAgent) ? 'In Safari, tap Share, then "Add to Home Screen". Do this before you add much, because the home screen app keeps its own saved list.' : 'Open your browser\'s menu and pick "Add to Home screen" or "Install app".'}</p>${prompt ? '<button class="btn" data-a="install">Add to home screen</button>' : ''}</section>`}`;
  },
  resume() {
    const d = S.draft, groups = [...S.places.map((p) => [p, S.lines.filter((l) => l.place === p.id)]), [null, S.lines.filter((l) => !l.place)]];
    return `<h1>Say it stronger</h1><p>Tell us what you did in plain words. We'll help you turn it into a resume line.</p>
    <div class="chips" role="group" aria-label="Start from an example">${STARTERS.map(([n], i) => `<button class="chip" data-a="starter" data-i="${i}">${n}</button>`).join('')}</div>
    <section class="card">
      <label>What did you do?<input id="duty" data-d="duty" maxlength="300" placeholder="helped customers" value="${esc(d.duty)}"></label>
      <label>How much or how often? (if you know)<input id="scale" data-d="scale" maxlength="300" placeholder="about 60 a day" value="${esc(d.scale)}"></label>
      <label>What came of it? (optional)<input id="result" data-d="result" maxlength="300" placeholder="kept the line moving" value="${esc(d.result)}"></label>
      <label>Which job was this?<select id="place" data-d="place"><option value="">No job picked</option>${S.places.map((p) => `<option value="${esc(p.id)}"${p.id === d.place ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
      <button class="btn pale" data-a="place">Add a job to my resume</button></section>
    <section class="say" id="say">${say()}</section>
    <section class="card"><h2>My resume lines</h2>${S.lines.length || S.places.length ? groups.filter(([p, l]) => p || l.length).map(([p, l]) => `<div>${p ? `<div class="row"><b>${esc(p.title)}${p.dates ? `<br><small>${esc(p.dates)}</small>` : ''}</b><button class="x" data-a="place-edit" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.title)}" style="font-size:14px;font-weight:700">Edit</button></div>` : S.places.length ? '<b>No job picked</b>' : ''}<ul>${l.map((x) => `<li class="row"><span>${esc(x.text)}</span><button class="x" data-a="line" data-id="${esc(x.id)}" aria-label="Edit line: ${esc(x.text)}" style="font-size:14px;font-weight:700">Edit</button></li>`).join('')}</ul></div>`).join('') : '<p class="sm">Lines you save show up here.</p>'}
      ${S.lines.length ? '<button class="btn pale" data-a="copy">Copy all my lines</button>' : ''}</section>
    <p class="sm">Need a layout? Our <a href="/resume-templates">resume templates</a> are free.</p>
    ${up('refresh', 'Want us to write it?', 'A full resume and profile refresh, written by Breezy and ready to send.', 'See the $100 refresh')}`;
  },
  jobs() {
    const order = { offer: 0, talk: 1, sent: 2, want: 3, closed: 4 }, list = [...S.jobs].sort((a, b) => order[a.status] - order[b.status]);
    const applied = S.jobs.filter((j) => j.applied && j.applied >= monday()).length;
    return `<h1>Your job search</h1><p>${S.jobs.length ? `${plural(applied, 'application', 'applications')} sent this week. Change a status any time.` : 'Keep every application in one place, so you know who to call back.'}</p>
    <button class="btn" data-a="job-new">Add a job</button>
    ${list.map((j) => `<section class="card"><div class="row"><button data-a="job" data-id="${esc(j.id)}" aria-label="Edit ${esc(j.title)}"><b>${esc(j.title)}</b>${j.company ? '<br>' + esc(j.company) : ''}</button><select class="pill" id="st-${esc(j.id)}" data-s="${esc(j.id)}" aria-label="Status for ${esc(j.title)}" style="background:${STATUS[j.status][1]};color:${STATUS[j.status][2]}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === j.status ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></div>
      ${j.applied || j.follow || j.note ? `<small>${[j.applied && 'Applied ' + nice(j.applied), j.follow && !['closed', 'offer'].includes(j.status) && 'Follow up ' + nice(j.follow), esc(j.note)].filter(Boolean).join(' · ')}</small>` : ''}</section>`).join('')}
    <p class="sm">Not sure a posting is real? <a href="/job-scams">Check for job scams</a>. Looking for more? See <a href="/remote-jobs">remote jobs</a> and <a href="/training-jobs">paid training jobs</a>.</p>
    ${up('live', 'Stuck on an application?', 'We\'ll walk you through it on your own screen, on a 60-minute call.', 'See Live Help, $79')}`;
  },
  credit() {
    const c = S.scores, last = c[c.length - 1], m = today().slice(0, 7), h = S.habits[m] || {};
    return `<h1>Your credit, month by month</h1>
    <section class="card">${last ? `<div class="row"><span class="num">${last.score}</span><b style="color:${c.length > 1 && last.score < c[0].score ? '#4A5260' : '#3C5A42'}">${move()}</b></div>${chart()}` : '<p>Log a score each month and watch the line. Many bank and card apps show one for free.</p>'}
      <form data-f="score" style="display:contents"><div class="two"><label>Score<input id="score" name="score" inputmode="numeric" maxlength="3" placeholder="300 to 850" autocomplete="off" required></label><label>Date<input id="sdate" name="date" type="date" max="${today()}" value="${today()}" required></label></div><button class="btn">Log my score</button></form>
      <small>Each score app uses its own formula, so stick with the same one.</small>
      ${c.length ? `<details><summary>See every score I logged</summary><ul>${[...c].reverse().map((x) => `<li class="row"><span>${nice(x.date, { month: 'short', day: 'numeric', year: 'numeric' })}</span><b>${x.score}</b><button class="x" data-a="score-x" data-id="${esc(x.id)}" aria-label="Remove the ${x.score} score from ${nice(x.date)}">×</button></li>`).join('')}</ul></details>` : ''}</section>
    <section class="card"><h2>How much of your cards are you using?</h2><div class="two"><label>You owe ($)<input id="bal" data-m="bal" inputmode="decimal" maxlength="12" value="${esc(S.bal)}"></label><label>Your limits ($)<input id="lim" data-m="lim" inputmode="decimal" maxlength="12" value="${esc(S.lim)}"></label></div><p id="use" aria-live="polite">${use()}</p></section>
    <section class="card"><h2>${nice(m, { month: 'long' })} habits</h2><div>${HABITS.map(([k, t]) => `<label class="tick"><input type="checkbox" id="h-${k}" data-h="${k}"${h[k] ? ' checked' : ''}>${t}</label>`).join('')}</div><small>Your reports are free at <a href="https://www.annualcreditreport.com" target="_blank" rel="noopener">AnnualCreditReport.com (opens in a new tab)</a>.</small></section>
    <p class="sm">Free help: <a href="/credit">fix mistakes yourself</a>, <a href="/credit-roadmap">build credit step by step</a>, or <a href="/credit-simulator">try the score simulator</a>.</p>
    ${up('sheet', 'Plan bills by paycheck', 'Our budget sheet sorts your bills by payday and shows what\'s left from each check. Just need a basic monthly budget? <a href="/budget">Ours is free</a>.', 'See the $9.99 budget sheet')}
    <p class="sm">For learning, not financial advice. Tracking and credit guides are always free. Breezy doesn't do credit repair, and disputing errors costs nothing.</p>`;
  },
  services() {
    return `<h1>When you want a hand</h1><p>Everything here is optional and paid once. No subscriptions.</p>
    ${offers().map((o) => `<button class="card offer" data-a="offer" data-k="${o.k}"><span class="row"><span><b>${o.name}</b><br><small>${o.short}</small></span><b>${o.price}</b></span></button>`).join('')}
    <section class="calm"><h2>Money tight?</h2><p>Tell us what you can pay, even nothing. No proof needed.</p><a class="btn" href="/hardship">Ask for hardship help</a></section>`;
  },
  settings() {
    const n = S.goals.length + S.lines.length + S.places.length + S.jobs.length + S.scores.length;
    return `<h1>My data</h1><p>What you add stays on this phone or computer. Breezy can't see it, and it isn't sent anywhere.</p>
    <section class="card"><h2>Save a backup</h2><p>Clearing your browser, or going a while without opening the app, can erase your list. A backup file lets you bring it back or move to a new phone.</p><p class="sm">${S.lastBackup ? 'Last backup: ' + nice(S.lastBackup, { month: 'long', day: 'numeric', year: 'numeric' }) : 'No backup yet.'} The file isn't locked, so keep it somewhere private.</p><button class="btn" data-a="backup"${n ? '' : ' disabled style="opacity:.5"'}>Save my backup</button>
      <label>Bring back a backup<input type="file" id="restore" accept=".json,application/json" style="padding:10px"></label><small>This replaces what's in the app now.</small></section>
    <section class="card"><h2>Start over</h2><p>This erases your goals, resume lines, jobs and scores from this device.</p><button class="btn red" data-a="wipe">Erase everything</button></section>
    <p class="sm">Please don't type Social Security, account or card numbers here. The app never needs them. Read our <a href="/privacy">privacy page</a>.</p>`;
  }
};
const up = (k, h, p, b) => `<section class="up"><h2>${h}</h2><p>${p}</p><button class="btn gold" data-a="offer" data-k="${k}">${b}</button></section>`;
function say() {
  const line = bullet(), { choices } = words(), pick = choices.includes(S.draft.verb) ? S.draft.verb : choices[0];
  return `<small style="color:#DCE4EE">Your resume line</small><p class="big" aria-live="polite">${esc(line || 'Start with what you did, like "trained new staff".')}</p>
  ${line && choices.length > 1 ? `<small>Try another first word, if it's true for you:</small><div class="chips">${choices.map((c) => `<button class="chip" data-a="verb" data-v="${c}" aria-pressed="${c === pick}">${c}</button>`).join('')}</div>` : ''}
  <small>${!line ? 'Short and plain is fine.' : !/\d/.test(S.draft.scale + S.draft.duty) ? 'A number makes it stronger. Only use one that\'s true.' : 'Check that every word is true for you.'}</small><button class="btn gold" data-a="save-line">Save this line</button>`;
}
function use() {
  const num = (x) => x.trim() === '' ? NaN : Number(x.replace(/[$,\s]/g, '')), b = num(S.bal), l = num(S.lim);
  if (!(b >= 0 && l > 0)) return 'Enter both numbers to see your percent. Add up all your cards.';
  const p = b / l * 100, t = p > 0 && p < 1 ? 'Under 1%' : Math.round(p) + '%';
  return `<b>${t} used.</b> ${p < 10 ? 'Under 10% is where many people with top scores stay.' : p < 30 ? 'Under 30% is a common goal. Under 10% is even better.' : 'A common goal is under 30%.'}`;
}
function chart() {
  const c = S.scores; if (c.length < 2) return '';
  const t = c.map((x) => Date.parse(x.date + 'T12:00')), v = c.map((x) => x.score), lo = Math.min(...v) - 5, hi = Math.max(...v) + 5, span = t[t.length - 1] - t[0];
  const P = c.map((x, i) => [12 + (span ? (t[i] - t[0]) / span : i / (c.length - 1)) * 296, 92 - (v[i] - lo) / (hi - lo) * 76]);
  const e = P[P.length - 1];
  return `<div><svg viewBox="0 0 320 104" width="100%" role="img" aria-label="Line chart from ${v[0]} to ${v[v.length - 1]}"><line x1="0" y1="102" x2="320" y2="102" stroke="#DDE2E9" stroke-width="2"/><polyline points="${P.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="#4A6B50" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${e[0]}" cy="${e[1]}" r="8" fill="#C9A24A" stroke="#fff" stroke-width="3"/></svg><div class="row sm"><span>${nice(c[0].date)}: ${v[0]}</span><span>${nice(c[c.length - 1].date)}: ${v[v.length - 1]}</span></div></div>`;
}

/* ---------- drawing ---------- */
let tab = 'home', prompt = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function draw() {
  const a = document.activeElement, id = a && a.id;
  $('#main').innerHTML = (canSave ? '' : '<p class="up">This browser isn\'t letting us save, so what you add will be lost when you close it. Private browsing can cause that.</p>') + V[tab]();
  $('#nav').innerHTML = TABS.map(([k, n, d]) => `<a href="#${k}"${k === tab ? ' aria-current="page"' : ''}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${n}</a>`).join('');
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
}
const commit = () => { save(); draw(); };
function route() { const h = location.hash.slice(1); const next = Object.hasOwn(V, h) ? h : 'home', moved = next !== tab; tab = next; if (dlg.open) dlg.close(); rollWeek(); draw(); if (moved) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } }
const dlg = $('#dlg');
function ask(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
let timer;
function toast(msg, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, undo ? 7000 : 3000);
  if (undo) $('button', t).onclick = () => { S = clean(JSON.parse(undo)); t.className = ''; commit(); };
}
/* Change something that removes data, and offer Undo. */
function drop(msg, fn) { const old = JSON.stringify(S); fn(); commit(); toast(msg, old); }
const field = (n, l, v, x = '') => `<label>${l}<input name="${n}" value="${esc(v)}" maxlength="120" autocomplete="off" ${x}></label>`;
function jobForm(j) {
  const n = !j; j = j || { id: '', title: '', company: '', status: 'want', applied: '', follow: '', note: '' };
  ask(`<form data-f="job" data-id="${esc(j.id)}"><h2 id="dlg-h">${n ? 'Add a job' : 'Edit this job'}</h2>${field('title', 'Job', j.title, 'required placeholder="Front desk"')}${field('company', 'Company', j.company)}
  <label>Status<select name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === j.status ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label>
  <div class="two">${field('applied', 'Applied on', j.applied, 'type="date"')}${field('follow', 'Follow up on', j.follow, 'type="date"')}</div>${field('note', 'Note', j.note)}
  <button class="btn">Save</button>${n ? '' : `<button type="button" class="btn red" data-a="job-x" data-id="${esc(j.id)}">Delete this job</button>`}<button type="button" class="btn pale" data-a="close">Cancel</button></form>`);
}
function placeForm(p) {
  ask(`<form data-f="place" data-id="${esc(p?.id)}"><h2 id="dlg-h">${p ? 'Edit this job' : 'Add a job to your resume'}</h2>${field('title', 'Job title and employer', p?.title, 'required placeholder="Cashier, Corner Market"')}${field('dates', 'Dates', p?.dates, 'placeholder="2023 to now"')}<button class="btn">Save</button>${p ? `<button type="button" class="btn red" data-a="place-x" data-id="${esc(p.id)}">Delete this job and its lines</button>` : ''}<button type="button" class="btn pale" data-a="close">Cancel</button></form>`);
}

/* ---------- actions ---------- */
const by = (list, id) => list.find((x) => x.id === id), without = (k, id) => { S[k] = S[k].filter((x) => x.id !== id); };
const A = {
  close() { dlg.close(); },
  goal({ id }) { const g = by(S.goals, id); g.done = !g.done; commit(); },
  'goal-x'({ id }) { drop('Goal removed', () => without('goals', id)); },
  idea({ t }) { S.goals.push({ id: uid(), text: t, done: false }); commit(); },
  starter({ i }) { S.draft = { ...S.draft, duty: STARTERS[i][1], scale: '', result: '', verb: '' }; commit(); $('#duty').focus(); },
  verb({ v }) { S.draft.verb = v; save(); $('#say').innerHTML = say(); $(`#say [data-v="${v}"]`).focus(); },
  'save-line'() {
    const text = bullet(), place = S.draft.place || ''; if (!text) { $('#duty').focus(); return; }
    if (S.lines.some((l) => l.text === text && l.place === place)) return toast('You already saved that one');
    S.lines.push({ id: uid(), text, place }); S.draft = { place }; commit(); toast('Saved to your resume lines');
  },
  line({ id }) { const l = by(S.lines, id); ask(`<form data-f="line" data-id="${esc(id)}"><h2 id="dlg-h">Edit this line</h2><label>Resume line<input name="text" maxlength="400" value="${esc(l.text)}" required></label><label>Job<select name="place"><option value="">No job picked</option>${S.places.map((p) => `<option value="${esc(p.id)}"${p.id === l.place ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label><button class="btn">Save</button><button type="button" class="btn red" data-a="line-x" data-id="${esc(id)}">Delete this line</button><button type="button" class="btn pale" data-a="close">Cancel</button></form>`); },
  'line-x'({ id }) { dlg.close(); drop('Line deleted', () => without('lines', id)); },
  place() { placeForm(); }, 'place-edit'({ id }) { placeForm(by(S.places, id)); },
  'place-x'({ id }) { dlg.close(); drop('Job deleted', () => { S.lines = S.lines.filter((l) => l.place !== id); without('places', id); if (S.draft.place === id) S.draft.place = ''; }); },
  async copy() {
    const out = [...S.places, { id: '', title: '' }].map((p) => [p, S.lines.filter((l) => l.place === p.id)]).filter(([, l]) => l.length).map(([p, l]) => [p.title && p.title + (p.dates ? ' | ' + p.dates : ''), ...l.map((x) => '• ' + x.text)].filter(Boolean).join('\n')).join('\n\n');
    try { await navigator.clipboard.writeText(out); toast('Copied. Paste it into your resume.'); } catch (e) { toast('Your browser blocked copying'); }
  },
  'job-new'() { jobForm(); }, job({ id }) { jobForm(by(S.jobs, id)); }, 'job-x'({ id }) { dlg.close(); drop('Job deleted', () => without('jobs', id)); },
  'score-x'({ id }) { drop('Score removed', () => without('scores', id)); },
  offer({ k }) { const o = offers().find((x) => x.k === k), out = o.url.startsWith('http'); ask(`<div class="in"><div class="row"><h1 id="dlg-h" style="font-size:26px">${o.name}</h1><b style="font:800 26px Archivo,Arial,sans-serif;flex:none">${o.price}</b></div><p>${o.long}</p>${o.ask ? `<p>${o.ask}</p>` : ''}<p class="sm">${o.fine}</p><a class="btn gold" href="${o.url}" target="_blank" rel="noopener">${o.cta} (opens in a new tab)</a>${out ? '' : '<p class="sm">You only pay after we confirm it fits.</p>'}<button class="btn pale" data-a="close">Keep using the free tools</button></div>`); },
  async install() { const p = prompt; prompt = null; if (p) { p.prompt(); await p.userChoice; } draw(); },
  async backup() {
    const name = `breezy-backup-${today()}.json`, was = S.lastBackup; S.lastBackup = today();
    const file = new File([JSON.stringify(S)], name, { type: 'application/json' });
    try {
      /* Home screen apps on iPhone don't reliably save downloads, so use the phone's own share sheet there. */
      if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
      commit(); toast('Backup ready. Check that the file saved.');
    } catch (e) { S.lastBackup = was; toast('No backup was saved'); }
  },
  wipe() { ask('<div class="in"><h2 id="dlg-h">Erase everything?</h2><p>This can\'t be undone unless you saved a backup.</p><button class="btn red" data-a="wipe-yes">Yes, erase it</button><button class="btn pale" data-a="close">Keep my data</button></div>'); },
  'wipe-yes'() { dlg.close(); try { localStorage.removeItem(KEY); } catch (e) {} S = blank(); draw(); toast('Your app data was erased'); }
};
const F = {
  goal(d) { const text = d.text.trim(); if (text) S.goals.push({ id: uid(), text, done: false }); commit(); },
  score(d, f) {
    const n = Number(d.score), i = $('#score'); if (!Number.isInteger(n) || n < 300 || n > 850) { i.setCustomValidity('Enter a whole number from 300 to 850.'); i.reportValidity(); return; }
    if (!isDay(d.date) || d.date > today()) return toast('Pick a date up to today');
    const old = S.scores.find((x) => x.date === d.date); if (old) old.score = n; else S.scores.push({ id: uid(), date: d.date, score: n });
    S.scores.sort((a, b) => a.date < b.date ? -1 : 1); document.activeElement.blur(); commit(); toast(old ? 'Updated the score for that day' : 'Score logged');
  },
  line(d, f) { const l = by(S.lines, f.dataset.id), t = d.text.trim(); if (!t || !l) return dlg.close(); l.text = t; l.place = d.place; dlg.close(); commit(); },
  place(d, f) { const t = d.title.trim(); if (!t) return; let p = by(S.places, f.dataset.id); if (!p) { p = { id: uid() }; S.places.push(p); S.draft.place = p.id; } p.title = t; p.dates = d.dates.trim(); dlg.close(); commit(); },
  job(d, f) { const t = d.title.trim(); if (!t) return; let j = by(S.jobs, f.dataset.id); if (!j) { j = { id: uid() }; S.jobs.push(j); } Object.assign(j, { title: t, company: d.company.trim(), status: d.status, applied: d.applied || (d.status === 'sent' ? today() : ''), follow: d.follow, note: d.note.trim() }); dlg.close(); commit(); }
};
document.addEventListener('click', (e) => { if (e.target === dlg) return dlg.close(); const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset); });
document.addEventListener('submit', (e) => { const f = e.target; if (!f.dataset.f) return; e.preventDefault(); F[f.dataset.f](Object.fromEntries(new FormData(f)), f); });
document.addEventListener('input', (e) => {
  const t = e.target, d = t.dataset; if (t.id === 'score') t.setCustomValidity('');
  if (d.d) { S.draft[d.d] = t.value; if (d.d === 'duty') S.draft.verb = ''; save(); $('#say').innerHTML = say(); }
  if (d.m) { S[d.m] = t.value; save(); $('#use').innerHTML = use(); }
});
document.addEventListener('change', async (e) => {
  const t = e.target, d = t.dataset;
  if (d.s) { const j = by(S.jobs, d.s); j.status = t.value; if (t.value === 'sent' && !j.applied) j.applied = today(); commit(); }
  if (d.h) { const m = today().slice(0, 7); S.habits[m] = { ...S.habits[m], [d.h]: t.checked }; save(); }
  if (t.id === 'restore' && t.files[0]) {
    let n = null; try { n = clean(JSON.parse(await t.files[0].text())); } catch (x) {}
    if (!n) { t.value = ''; return toast('That isn\'t a Breezy backup file'); }
    const old = JSON.stringify(S); S = n; rollWeek(); commit(); toast('Your backup is back', old);
  }
});
addEventListener('hashchange', route);
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); if (dlg.open) dlg.close(); draw(); toast('Updated in another tab'); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { const w = S.week; rollWeek(); if (S.week !== w && !dlg.open) draw(); } });
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; if (tab === 'home' && !dlg.open) draw(); });
load(); route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => {});
}

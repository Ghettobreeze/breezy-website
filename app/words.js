/* Turns plain words into a resume line, with fixed rules and no network. It may fix grammar, but it must never add a fact. */
'use strict';
globalThis.BreezyWords = (() => {
/* The first choice is the default: a stronger word only where it always means the same thing, otherwise the person's own. */
const WORDS = {
  'helped with': ['Assisted with', 'Supported', 'Helped with'], helped: ['Assisted', 'Supported', 'Helped'], 'made sure': ['Made sure', 'Confirmed'],
  'worked with': ['Worked with', 'Worked alongside'], 'worked the': ['Worked the', 'Ran the', 'Operated the'],
  'took care of': ['Took care of', 'Cared for', 'Handled'], 'talked to': ['Spoke with', 'Communicated with', 'Talked to'], 'talked with': ['Spoke with', 'Communicated with', 'Talked with'],
  'was in charge of': ['Was in charge of', 'Led', 'Managed'], 'put away': ['Put away', 'Stocked', 'Organized'], 'set up': ['Set up', 'Arranged', 'Prepared'],
  'did hair': ['Styled hair', 'Did hair'], 'did vitals': ['Took vitals', 'Recorded vitals', 'Did vitals'], 'dealt with': ['Worked with', 'Handled', 'Dealt with'],
  did: ['Did', 'Completed', 'Handled'], made: ['Made', 'Prepared', 'Created', 'Built'], fixed: ['Fixed', 'Repaired', 'Resolved'], watched: ['Watched', 'Looked after'],
  ran: ['Ran', 'Operated', 'Managed'], showed: ['Showed', 'Taught'], taught: ['Taught', 'Trained', 'Coached'], cleaned: ['Cleaned', 'Sanitized'], checked: ['Checked', 'Verified', 'Inspected'],
  used: ['Used', 'Operated'], gave: ['Provided', 'Delivered', 'Gave'], kept: ['Kept', 'Maintained'], moved: ['Moved', 'Transported'], cooked: ['Cooked', 'Prepared'], packed: ['Packed', 'Assembled'],
  counted: ['Counted', 'Tracked'], answered: ['Answered', 'Responded to'], handled: ['Handled', 'Processed']
};
const PHRASES = Object.keys(WORDS).sort((a, b) => b.length - a.length);
/* Common misspellings and names. Only words with one possible meaning belong here. */
const FIX = { buisness: 'business', bussiness: 'business', busness: 'business', costumer: 'customer', costumers: 'customers', custumers: 'customers', customors: 'customers', recieve: 'receive', recieved: 'received', recieving: 'receiving', resturant: 'restaurant', restaraunt: 'restaurant', restuarant: 'restaurant', resteraunt: 'restaurant', scedule: 'schedule', shedule: 'schedule', maintance: 'maintenance', maintainance: 'maintenance', maintenence: 'maintenance', inventroy: 'inventory', equiptment: 'equipment', equitment: 'equipment', deliverys: 'deliveries', alot: 'a lot', definately: 'definitely', responsable: 'responsible', childern: 'children', paitents: 'patients', patiants: 'patients', vehicals: 'vehicles', vechicles: 'vehicles', managment: 'management', residants: 'residents', registar: 'register', appointmets: 'appointments', runned: 'ran', teached: 'taught', drived: 'drove', unloded: 'unloaded', shelfs: 'shelves', didnt: "didn't", dont: "don't", wasnt: "wasn't", couldnt: "couldn't", ged: 'GED', servsafe: 'ServSafe', uber: 'Uber', lyft: 'Lyft', 'n': 'and', '&': 'and',
  cna: 'CNA', cnas: 'CNAs', cdl: 'CDL', otr: 'OTR', pos: 'POS', hvac: 'HVAC', cpr: 'CPR', osha: 'OSHA', rn: 'RN', lpn: 'LPN', hipaa: 'HIPAA', usps: 'USPS', fedex: 'FedEx', mcdonalds: "McDonald's", "mcdonald's": "McDonald's", walmart: 'Walmart', walgreens: 'Walgreens', amazon: 'Amazon', doordash: 'DoorDash', quickbooks: 'QuickBooks', spanish: 'Spanish', english: 'English', chicago: 'Chicago', illinois: 'Illinois', i: 'I' };
/* Verbs people start with. Past tense is "+ed" unless listed. */
const ODD = { do: 'did', make: 'made', drive: 'drove', take: 'took', run: 'ran', give: 'gave', keep: 'kept', teach: 'taught', sell: 'sold', build: 'built', write: 'wrote', lead: 'led', send: 'sent', get: 'got', set: 'set', put: 'put', cut: 'cut', buy: 'bought', feed: 'fed', bring: 'brought', pay: 'paid', sweep: 'swept', hold: 'held', speak: 'spoke', deal: 'dealt', ring: 'rang', grow: 'grew', show: 'showed', meet: 'met', find: 'found', mop: 'mopped', ship: 'shipped', prep: 'prepped', trim: 'trimmed', bag: 'bagged', scan: 'scanned', plan: 'planned', transfer: 'transferred', drop: 'dropped', wrap: 'wrapped', grab: 'grabbed', stop: 'stopped', read: 'read', babysit: 'babysat', patrol: 'patrolled' };
const PLAIN = 'help clean cook answer stock pack pick load unload lift move deliver train watch work manage handle assist fix repair wash serve greet check count use organize prepare sort label operate open close schedule file type process order fold bathe change dress care transport assemble install paint mow plant talk call sign enter update collect receive inspect sanitize maintain monitor support supervise coach tutor wait look start finish pull push park tow fill empty dust vacuum scrub wipe style braid create design post respond email follow book record track test weld grill bake fry rotate chart bartend patrol balance pass escort shovel sew drill sand prune harvest empty translate interpret drove'.split(' ').filter((w) => w !== 'drove');
/* After "and", these are as often things as actions ("cash and change"), so they need a clear object before they change. */
const MAYBE = new Set('change order file label schedule process work support sign chart drill sand pass balance plant paint stock call talk bag cut dress care use set plan record book post test track style park order dust email ship show deal wait start run drive lead drop wrap help check look finish fry weld'.split(' '));
const PAST = {}, BASE = {};
for (const v of [...Object.keys(ODD), ...PLAIN]) {
  PAST[v] = ODD[v] || (/e$/.test(v) ? v + 'd' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ied' : v + 'ed'); BASE[v] = v;
  BASE[/[^e]e$/.test(v) ? v.slice(0, -1) + 'ing' : /^(run|set|put|cut|get|mop|ship|prep|trim|bag|scan|plan|transfer|drop|wrap|grab|stop|babysit|patrol)$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing'] = v;
}
/* "fry cook", "stock clerk", "shipping and receiving clerk": a job title, not something they did. */
const TITLE = /^(?:(?!(?:the|a|an|my|to|for|with|in|at|of|our|their)\b)[\w'-]+ ){1,3}(?<!\band )(?:cook|clerk|lady|man|woman|guy|girl|picker|packer|rep|representative|attendant|coordinator|teacher|driver|guard|worker|operator|technician|tech|aide|assistant|manager|supervisor|associate|agent|handler|server|host|hostess|helper|loader|stocker|cleaner|specialist|lead|member|person|instructor|trainer|nurse|provider|sitter|job|position|cashier|mechanic|welder|stylist|barber|porter|janitor|installer|inspector|(?<=support )staff)(?=$|,| (?:at|for|in|on|with|of|and)\b)/i;
const DONE = new Set(Object.values(PAST));
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const tidy = (s) => (s || '').trim().replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/[.,;!\s]+$/, '');
function spell(s) {
  if (/[A-Z]{2}/.test(s) && !/[a-z]/.test(s) && s.length > 6) s = s.toLowerCase();
  return tidy(s).split(' ').map((w) => { const m = /^([^\w&]*)(.*?)([^\w]*)$/.exec(w), k = m[2].toLowerCase() || w; return has(FIX, k) && (m[2] !== m[2].toUpperCase() || k === 'i' || w === '&') ? (w === '&' ? 'and' : m[1] + FIX[k] + m[3]) : w; }).join(' ')
    .replace(/\b(they|we|you) was\b/gi, '$1 were').replace(/\bI seen\b/gi, 'I saw').replace(/\bI done\b/gi, 'I did').replace(/\bout my (house|home|car|garage|truck)\b/gi, 'out of my $1').replace(/\b(at|for) ups\b/gi, '$1 UPS');
}
const an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
/* Takes off "I" and "my job was to" so the line starts with the work. Nothing that carries meaning is dropped: "I was taught" and "I was never late" keep their "was". */
function strip(s) {
  let t = s.replace(/’/g, "'");
  t = t.replace(/^(?:so|basically|just) /i, '').replace(/^(?:my (?:job|duties|responsibilities) (?:was|is|were|are|included?)(?: to)? )/i, '')
    .replace(/^(?:I'?m|I am|I was|was|I'?ve been) (an? )([\w' -]{2,40}?),? (?:and )?I (?:also )?(?=\w)/i, 'worked as $1$2, ').replace(/^(?:I'?m|I am|I was|was|I'?ve been) (?=an? )/i, 'worked as ')
    .replace(/^(?:I'?ve been|I have been|been|I'?m|I am|I was|was) (?=\w+ing\b)/i, '').replace(/^(?:I'?ve|I have) (driven|run|taken|given|written|done|been)\b/i, (m, v) => ({ driven: 'drove', run: 'ran', taken: 'took', given: 'gave', written: 'wrote', done: 'did', been: 'was' })[v.toLowerCase()]).replace(/^(?:I'?ve|I have|I) (?=\w)/i, '').replace(/^(?:was |am |were )?responsible for (?:the )?(?=\w+ing\b)/i, '').replace(/^(?:had to|have to|used to|got to|would) (?=\w)/i, '')
    .replace(/(,? and|,) I(?:'ve| have)? (?:also )?(?=\w)/gi, '$1 ');
  const own = /^(?:(?:had|have|ran|run|owned|own|did|do|started|start) )?my own (.+)$/i.exec(t);
  if (own && !/^(started|start|did|do) /i.test(t) && /\b(business|company|shop|salon|daycare|service|store)\b/i.test(own[1])) t = 'ran ' + an(own[1]);
  return t;
}
/* Puts verbs in one tense: past, or plain present for a job the person still has. Words already in the past stay, and job titles are left alone. */
function tense(s, now) {
  const tok = s.split(' '), bare = (w) => w.toLowerCase().replace(/[^\w']/g, ''), one = bare(tok[0] || '');
  if (TITLE.test(s) || !(has(BASE, one) || DONE.has(one))) return s;
  const was = DONE.has(one) && !has(BASE, one), ing = /ing$/.test(one) && has(BASE, one); if (now && was) return s;
  let prev = true;
  for (let i = 0; i < tok.length; i++) {
    const w = bare(tok[i]), after = i === 0 || /,$/.test(tok[i - 1]) || /^(and|or|then)$/i.test(tok[i - 1]), next = tok[i + 1] && bare(tok[i + 1]);
    if (after && has(BASE, w) && (i === 0 || ing || !/ing$/.test(w) || w === 'bring' || w === 'ring') && !(i && TITLE.test(tok.slice(i).join(' ')))) {
      const clear = next && /s$|^(the|a|an|all|up|out|off|in|for|with|people)$/.test(next);
      if (i === 0 || !MAYBE.has(w) || clear || (prev && !next)) { tok[i] = (now ? BASE[w] : PAST[BASE[w]]) + tok[i].slice(tok[i].search(/[^\w']|$/)); prev = true; continue; }
    }
    if (i && !/^(and|or|then)$/.test(w)) prev = false;
  }
  return tok.join(' ');
}
const RATE = /^((?:about|around|over|up to|almost|nearly|at least) )?(\d[\d,]*\+?(?:(?:-| to )\d[\d,]*)?) ((?:a|per|each|every|an) \w+)$/i;
const PEOPLE = 'patients|residents|clients|customers|guests|kids|children|students|people|families|drivers|members|tenants|staff|employees|workers|babies|toddlers';
function amount(duty, s) {
  if (!s || duty.toLowerCase().includes(s.toLowerCase())) return [duty, ''];
  const two = /^(\w+) ([a-z]+s|children|people|staff)( (?:after|before|from|in|at) .+)?$/i.exec(duty), r = RATE.exec(s), n = new RegExp(`^((?:about |around |over |up to )?\\d[\\d,]*\\+?) (${PEOPLE})\\b(.*)$`, 'i').exec(s);
  /* "helped customers" + "about 60 a day" = "helped about 60 customers a day". Only when the noun comes right after the verb. */
  if (two && r && !two[3] && !/(ss|us|is|phones|staff|shelves|floors)$/i.test(two[2])) return [`${two[1]} ${(r[1] || '').toLowerCase()}${r[2]} ${two[2]} ${r[3]}`, ''];
  if (two && n && n[2].toLowerCase() === two[2].toLowerCase() && !(two[3] && n[3])) return [`${two[1]} ${n[1].toLowerCase()} ${two[2]}${n[3]}${two[3] || ''}`, ''];
  if (n && !n[3] && new RegExp(`\\b(${PEOPLE})\\b`, 'i').test(duty)) return [duty, ` (${s})`];
  if (/^((about|all|over) )?\d+ (states|stores|locations|buildings|sites|counties|cities|floors|offices)$/i.test(s)) return [`${duty} across ${s}`, ''];
  return [duty, ', ' + lower(s)];
}
const lower = (s) => /^[A-Z][a-z]/.test(s) && !/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(s) && !Object.values(FIX).includes(s.split(' ')[0]) ? s[0].toLowerCase() + s.slice(1) : /^A /.test(s) ? 'a' + s.slice(1) : s;
/* The result is the person's own words. Only the joining word is ours, and it never claims a cause. */
function outcome(r, now) {
  if (!r) return '';
  let t = lower(strip(r.replace(/^(and|so|then)\s+/i, ''))), w = t.split(' ')[0].toLowerCase().replace(/[^\w']/g, '');
  if (!now && /^(keep|make|bring)$/.test(w)) { t = PAST[w] + t.slice(w.length); w = PAST[w]; }
  if (/^(no|zero|few|fewer|less)$/.test(w)) return ', with ' + t;
  if (DONE.has(w) && !(has(BASE, w) && !/^(set|put|cut)$/.test(w)) || /^(never|got|became|earned|won|saved)$/.test(w) || /^(?!(need|speed|seed|weed|feed|bed|red)$)\w+ed$/.test(w) || (now && /^(keep|make|bring|get|help)$/.test(w))) return ' and ' + t;
  if (/\b(was|were|went|left|said|got|came|felt|loved|trusted|liked|stayed|gave|kept|had|is|are|stay|feel)\b/i.test(t) || /^(they|everyone|everybody)$/.test(w)) return ', and ' + t;
  return ', ' + t;
}
/* draft: {duty, scale, result, verb}; now: the person still has this job. */
function build(draft, now = false) {
  const duty = tense(strip(spell(draft.duty)), now).trim(), low = duty.toLowerCase();
  if (!duty) return { line: '', choices: [], pick: '', note: '' };
  const hit = now && !/^(helped|did|made|took)/.test(low) || TITLE.test(duty) ? undefined : PHRASES.find((p) => low === p || low.startsWith(p + ' '));
  /* "helped customers find shoes": only "helped" fits before a second verb, so offer no swap. */
  const choices = !hit ? [] : hit === 'helped' && duty.split(' ').length > 3 ? ['Helped'] : WORDS[hit];
  const pick = choices.includes(draft.verb) ? draft.verb : choices[0] || '';
  const start = hit ? pick + duty.slice(hit.length) : duty[0].toUpperCase() + duty.slice(1);
  const [a, more] = amount(start, spell(draft.scale)), end = outcome(spell(draft.result), now);
  const line = a + more + (more && end.startsWith(' and') ? ',' : '') + end + '.';
  const note = duty.split(' ').length < 2 ? 'short' : /\b(I|me|my|we|our|us|I'm|im)\b/i.test(line) ? 'me' : TITLE.test(duty) || !hit && !/^(was|worked)\b/.test(low) && !DONE.has(low.split(/[ ,]/)[0]) && !has(BASE, low.split(/[ ,]/)[0]) && !/^\w+ed\b/.test(low) ? 'noun' : line.length > 220 ? 'long' : '';
  return { line, choices, pick, note };
}
return { build };
})();

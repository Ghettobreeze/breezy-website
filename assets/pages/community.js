/* /community: session cards with add-to-calendar (.ics), and the workshop email composer. No network calls; nothing leaves the browser. */
(() => {
const d = document, EMAIL = 'breezycareerservices@gmail.com', TZ = 'TZID=America/Chicago:';
const say = (m) => window.Breezy?.say?.(m);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const mon = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const num = (s) => (/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s) || []).slice(1).map(Number);
const clock = (h, m) => `${(h + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`;
const stamp = (s) => s.replace(/[-:]/g, '').slice(0, 13) + '00';
const ical = (s) => String(s || '').replace(/[\\,;]/g, '\\$&').replace(/\r?\n/g, '\\n');

function events() {
  const src = d.getElementById('cm-events'), host = d.querySelector('[data-events]');
  if (!src || !host) return;
  const list = JSON.parse(src.textContent || '[]')
    .filter((ev) => ev?.title && ev.start && new Date(ev.end || ev.start).getTime() + 108e5 > Date.now())
    .sort((a, b) => a.start.localeCompare(b.start));
  if (!list.length) return;
  host.innerHTML = list.map((ev, i) => {
    const s = num(ev.start), e = num(ev.end || ev.start);
    const day = new Date(s[0], s[1] - 1, s[2]).toLocaleDateString('en-US', { weekday: 'short' });
    const where = [ev.venue, ev.town].filter(Boolean).join(', ');
    const title = ev.link ? `<a href="${esc(ev.link)}" target="_blank" rel="noopener">${esc(ev.title)}<span class="u-visually-hidden"> (opens in a new tab)</span></a>` : esc(ev.title);
    return `<article class="event-card"><p class="event-card__date"><span class="event-card__mon">${mon[s[1] - 1]}</span><span class="event-card__day">${s[2]}</span></p>
<div class="event-card__body"><p class="event-card__tags">${ev.audience ? `<span class="tag tag--community">${esc(ev.audience)}</span>` : ''}<span class="chip chip--free">Free</span></p>
<h3 class="event-card__title">${title}</h3><p class="event-card__meta">${day}, ${mon[s[1] - 1]} ${s[2]} · ${clock(s[3], s[4])}${ev.end ? '–' + clock(e[3], e[4]) : ''}${where ? ' · ' + esc(where) : ''}</p></div>
<div class="event-card__actions"><button class="btn btn--sm btn--dark" type="button" data-ics="${i}">Add to calendar<span class="u-visually-hidden">: ${esc(ev.title)}</span></button></div></article>`;
  }).join('');
  d.querySelector('[data-events-empty]').hidden = true;
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ics]'); if (!b) return;
    const ev = list[b.dataset.ics];
    const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Breezy Career Services//Community//EN', 'BEGIN:VEVENT',
      `UID:${stamp(ev.start)}-${ev.title.length}@breezycareerservices.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART;${TZ}${stamp(ev.start)}`, `DTEND;${TZ}${stamp(ev.end || ev.start)}`, `SUMMARY:${ical(ev.title + ' (Breezy workshop)')}`,
      `LOCATION:${ical([ev.venue, ev.address, ev.town].filter(Boolean).join(', '))}`,
      `DESCRIPTION:${ical(`Free Breezy Career Services workshop.${ev.link ? ' Details: ' + ev.link : ''} Questions: ${EMAIL}`)}`,
      'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    const a = d.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    a.download = 'breezy-workshop.ics'; d.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    say('Calendar file downloaded. Open it to add the session to your calendar.');
  });
}

function composer() {
  const f = d.querySelector('[data-composer]'); if (!f) return;
  const pre = f.querySelector('[data-composer-text]'), err = f.querySelector('[data-composer-err]'), org = f.elements.org;
  const v = (n) => f.elements[n].value.trim();
  // "Request this workshop" picks the topic here instead of opening a blank email
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-topic]'); if (!a) return;
    e.preventDefault(); f.elements.topic.value = a.dataset.topic;
    d.getElementById('plan').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => org.focus({ preventScroll: true }), 450);
    say(`${a.dataset.topic} is picked. Tell us about your group to draft the email.`);
  });
  org.addEventListener('input', () => { if (v('org')) { err.hidden = true; org.removeAttribute('aria-invalid'); } });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!v('org')) { err.hidden = false; org.setAttribute('aria-invalid', 'true'); org.focus(); return; }
    const opt = (label, n) => (v(n) ? `${label}: ${v(n)}` : null);
    const subject = `Workshop request: ${v('org')}${v('topic') ? ' (' + v('topic') + ')' : ''}`;
    const body = ['Hi Shawn,', '', `I'd like to talk about bringing a Breezy workshop to ${v('org')}.`, '',
      `Organization: ${v('org')}${v('type') ? ' (' + v('type') + ')' : ''}`, opt('My name', 'name'), opt('Town', 'town'),
      `Workshop: ${v('topic') || 'Not sure yet, help me choose'}`, opt('Who would come', 'who'), opt('Dates that could work', 'dates'),
      v('notes') ? '\n' + v('notes') : null, '', 'Thanks!', v('name') || null].filter((l) => l !== null).join('\n');
    pre.textContent = `To: ${EMAIL}\nSubject: ${subject}\n\n${body}`;
    f.querySelector('[data-composer-out]').hidden = false;
    say('Your email draft is ready. Your email app should open now.');
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
  f.querySelector('[data-composer-copy]').addEventListener('click', (e) => {
    const b = e.currentTarget;
    Promise.resolve().then(() => navigator.clipboard.writeText(pre.textContent)).then(() => { b.textContent = 'Copied'; say('Draft copied.'); setTimeout(() => { b.textContent = 'Copy the draft'; }, 2000); })
      .catch(() => { getSelection().selectAllChildren(pre); say('Draft selected. Copy it with your keyboard or menu.'); });
  });
}

[events, composer].forEach((fn) => { try { fn(); } catch (err) { console.error('community:', fn.name, err); } });
})();

/* Grant lists. /illinois-grants: live list from the published "Public" tab of the Breezy Illinois Grants List sheet.
   The page ships a baked copy (tools/build_grants.py); if data-csv is set we fetch the sheet and re-render,
   so sheet edits show without republishing. /small-business-grants has no data-csv: it only filters the baked
   cards (from tools/national-grants.json). Every filter control is optional. Card markup mirrors build_grants.py. */
(function () {
  var list = document.querySelector('[data-gr-list]');
  if (!list) return;
  var tools = document.querySelector('[data-gr-tools]');
  var catsBox = document.querySelector('[data-gr-cats]');
  var countEl = document.querySelector('[data-gr-count]');
  var q = document.querySelector('[data-gr-q]');
  var openOnly = document.querySelector('[data-gr-open]');
  var statusSel = document.querySelector('[data-gr-status]');
  var state = { level: '', cat: '', text: '', open: false, status: '' };
  var STATUS = { 'Open': 'open', 'Rolling': 'open', 'Opens in rounds': 'rounds', 'Closed for now': 'closed' };
  var ORDER = { 'Open': 0, 'Rolling': 1, 'Opens in rounds': 2, 'Closed for now': 3 };
  var LEVEL = { State: 'Illinois', City: 'City', County: 'County', Regional: 'Regional', National: 'National' };
  var MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]; }); }
  function niceDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) { var d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ''); return d ? MONTHS[+d[1] - 1] + ' ' + (+d[2]) + ', ' + d[3] : (s || ''); }
    return MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  function parseCSV(text) {
    var rows = [], row = [], f = '', i = 0, inQ = false, c;
    for (; i < text.length; i++) {
      c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else inQ = false; }
        else f += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function renderCard(g) {
    var cats = (g.cats || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean);
    var id = slug(g.id) || slug(g.program);
    return '<details class="gr-card" id="' + esc(id) + '" data-level="' + esc(g.level) + '" data-status="' + esc(g.status) + '" data-cats="' + esc(cats.join('|')) + '">' +
      '<summary><span class="gr-card__top"><span class="gr-status gr-status--' + (STATUS[g.status] || 'rounds') + '">' + esc(g.status) + '</span>' +
      '<span class="gr-level">' + esc(LEVEL[g.level] || g.level) + '</span></span>' +
      '<span class="gr-card__name">' + esc(g.program) + '</span><span class="gr-card__where">' + esc(g.area) + ' · ' + esc(g.funder) + '</span><span class="gr-card__amt">' + esc(g.amount) + '</span></summary>' +
      '<div class="gr-card__body"><dl><dt>Who qualifies</dt><dd>' + esc(g.who) + '</dd><dt>Where</dt><dd>' + esc(g.area) + '</dd>' +
      '<dt>Deadline</dt><dd>' + esc(g.deadline) + '</dd><dt>Run by</dt><dd>' + esc(g.funder) + '</dd></dl>' +
      '<p class="gr-tags">' + cats.map(function (c) { return '<span class=tag>' + esc(c) + '</span>'; }).join('') + '</p>' +
      '<p class="gr-card__links"><a class="btn btn--primary btn--sm" href="' + esc(safeUrl(g.link)) + '" target="_blank" rel="noopener">Official page<span class="u-visually-hidden"> for ' + esc(g.program) + ' (opens in a new tab)</span></a> ' +
      '<a class="gr-share" href="#' + esc(id) + '" data-gr-share>Copy link to this grant</a></p>' +
      '<p class="gr-fit">Not sure you qualify? <a href="/grant-help#services">We\'ll check for you →</a></p>' +
      '<p class="gr-checked">Last checked ' + esc(niceDate(g.checked)) + ". Always confirm details on the funder's page.</p></div></details>";
  }

  function cards() { return Array.prototype.slice.call(list.querySelectorAll('.gr-card')); }

  function buildCats() {
    var seen = {}, all = [];
    cards().forEach(function (c) { (c.dataset.cats || '').split('|').forEach(function (k) { if (k && !seen[k]) { seen[k] = 1; all.push(k); } }); });
    all.sort();
    if (state.cat && !seen[state.cat]) state.cat = '';
    catsBox.innerHTML = '<option value="">Everyone</option>' +
      all.map(function (k) { return '<option value="' + esc(k) + '"' + (k === state.cat ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('');
  }

  function apply() {
    var t = state.text.toLowerCase(), n = 0, total = 0;
    cards().forEach(function (c) {
      total++;
      var ok = (!state.level || c.dataset.level === state.level) &&
        (!state.cat || (c.dataset.cats || '').split('|').indexOf(state.cat) > -1) &&
        (!state.open || c.dataset.status !== 'Closed for now') &&
        (!state.status || (state.status === 'open' ? (c.dataset.status === 'Open' || c.dataset.status === 'Rolling') : c.dataset.status === state.status)) &&
        (!t || c.textContent.toLowerCase().indexOf(t) > -1);
      c.hidden = !ok; if (ok) n++;
    });
    countEl.textContent = n === total ? 'Showing all ' + total + ' programs' : 'Showing ' + n + ' of ' + total + ' programs';
  }

  function openHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var el = document.getElementById(id);
    if (el && el.classList.contains('gr-card')) { el.hidden = false; el.open = true; el.scrollIntoView({ block: 'start' }); }
  }

  tools.hidden = false;
  var levelSel = document.querySelector('[data-gr-level]');
  if (levelSel) levelSel.addEventListener('change', function () { state.level = levelSel.value; apply(); });
  if (statusSel) statusSel.addEventListener('change', function () { state.status = statusSel.value; apply(); });
  catsBox.addEventListener('change', function () { state.cat = catsBox.value; apply(); });
  q.addEventListener('input', function () { state.text = q.value.trim(); apply(); });
  if (openOnly) openOnly.addEventListener('change', function () { state.open = openOnly.checked; apply(); });
  list.addEventListener('click', function (e) {
    var a = e.target.closest('[data-gr-share]'); if (!a) return;
    e.preventDefault();
    var url = location.origin + location.pathname + a.getAttribute('href');
    history.replaceState(null, '', a.getAttribute('href'));
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { a.textContent = 'Link copied'; setTimeout(function () { a.textContent = 'Copy link to this grant'; }, 2000); }, function () {});
  });
  window.addEventListener('hashchange', openHash);

  buildCats(); apply(); openHash();

  var csv = list.getAttribute('data-csv');
  if (!csv || !window.fetch) return;
  fetch(csv, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (text) {
    var rows = parseCSV(text);
    if (rows.length < 2) return;
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    if (head[0] !== 'id' || head[1] !== 'program') return; // sheet layout changed: keep the baked list
    var keys = ['id', 'program', 'funder', 'level', 'area', 'cats', 'who', 'amount', 'status', 'deadline', 'link', 'checked'];
    var grants = rows.slice(1).map(function (r) { var g = {}; keys.forEach(function (k, i) { g[k] = (r[i] || '').trim(); }); return g; })
      .filter(function (g) { return g.program; });
    if (!grants.length) return;
    grants.sort(function (a, b) { return ((ORDER[a.status] == null ? 9 : ORDER[a.status]) - (ORDER[b.status] == null ? 9 : ORDER[b.status])) || a.program.toLowerCase().localeCompare(b.program.toLowerCase()); });
    var openIds = cards().filter(function (c) { return c.open; }).map(function (c) { return c.id; });
    list.innerHTML = grants.map(renderCard).join('');
    openIds.forEach(function (id) { var el = document.getElementById(id); if (el) el.open = true; });
    buildCats(); apply(); openHash();
  }).catch(function () { /* keep the baked list */ });
})();

/* /open-contracts: filter the baked list (tools/build_contracts.py) and hide anything past due. */
(function () {
  var list = document.querySelector('[data-oc-list]');
  if (!list) return;
  var tools = document.querySelector('[data-gr-tools]');
  var catSel = document.querySelector('[data-oc-cat]');
  var levelSel = document.querySelector('[data-oc-level]');
  var countEl = document.querySelector('[data-gr-count]');
  var empty = document.querySelector('[data-oc-empty]');
  var q = document.querySelector('[data-gr-q]');
  var state = { level: '', cat: '', text: '' };
  var now = new Date();
  var today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
  var soon = new Date(now.getTime() + 4 * 864e5).toISOString().slice(0, 10);

  var all = Array.prototype.slice.call(list.querySelectorAll('.oc-card'));
  var live = all.filter(function (c) {
    if (c.dataset.due < today) { c.remove(); return false; }
    if (c.dataset.due <= soon) c.classList.add('is-soon');
    return true;
  });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var cats = [];
  live.forEach(function (c) { if (cats.indexOf(c.dataset.cat) < 0) cats.push(c.dataset.cat); });
  cats.sort();
  catSel.innerHTML = '<option value="">All work</option>' + cats.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join('');

  function apply() {
    var t = state.text.toLowerCase(), n = 0;
    live.forEach(function (c) {
      var ok = (!state.level || c.dataset.level === state.level) && (!state.cat || c.dataset.cat === state.cat) &&
        (!t || c.textContent.toLowerCase().indexOf(t) > -1);
      c.hidden = !ok; if (ok) n++;
    });
    countEl.textContent = n === live.length ? 'Showing all ' + live.length + ' open contracts' : 'Showing ' + n + ' of ' + live.length + ' open contracts';
    empty.hidden = live.length > 0;
  }
  function openHash() {
    var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el && el.classList.contains('oc-card')) { el.hidden = false; el.open = true; el.scrollIntoView({ block: 'start' }); }
  }

  tools.hidden = false;
  levelSel.addEventListener('change', function () { state.level = levelSel.value; apply(); });
  catSel.addEventListener('change', function () { state.cat = catSel.value; apply(); });
  q.addEventListener('input', function () { state.text = q.value.trim(); apply(); });
  list.addEventListener('click', function (e) {
    var a = e.target.closest('[data-gr-share]'); if (!a) return;
    e.preventDefault();
    history.replaceState(null, '', a.getAttribute('href'));
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { a.textContent = 'Link copied'; setTimeout(function () { a.textContent = 'Copy link'; }, 2000); }, function () {});
  });
  window.addEventListener('hashchange', openHash);
  apply(); openHash();
})();

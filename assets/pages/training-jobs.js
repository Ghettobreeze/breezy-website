/* Training & Jobs guide: category tabs, area filter, free-only toggle, hides anything past its date. */
(function () {
  var root = document.querySelector('[data-tj]');
  if (!root) return;
  var today = new Date();
  var iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  var tabs = [].slice.call(root.querySelectorAll('[data-tj-tab]'));
  var panels = [].slice.call(root.querySelectorAll('[data-tj-panel]'));
  var area = 'all', freeOnly = false;
  root.classList.add('tj--js');

  [].forEach.call(root.querySelectorAll('.tj-card'), function (c) {
    var d = c.dataset.date, e = c.dataset.end;
    if ((d && d < iso) || (e && e < iso)) c.dataset.expired = '1';
  });

  function show(key, focus) {
    tabs.forEach(function (t) {
      var on = t.dataset.tjTab === key;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(function (p) { p.hidden = p.dataset.tjPanel !== key; });
    
  }
  function filter() {
    panels.forEach(function (p) {
      var n = 0;
      [].forEach.call(p.querySelectorAll('.tj-card'), function (c) {
        var ok = !c.dataset.expired && (area === 'all' || area.split(' ').indexOf(c.dataset.area) > -1) && (!freeOnly || c.dataset.free === '1');
        c.hidden = !ok; if (ok) n++;
      });
      var empty = p.querySelector('.tj-empty'); if (empty) empty.hidden = n > 0;
      var tab = root.querySelector('[data-tj-tab="' + p.dataset.tjPanel + '"] .tj-count'); if (tab) tab.textContent = n;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(t.dataset.tjTab); });
    t.addEventListener('keydown', function (ev) {
      var k = ev.key, j = i;
      if (k === 'ArrowRight') j = (i + 1) % tabs.length; else if (k === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
      else if (k === 'Home') j = 0; else if (k === 'End') j = tabs.length - 1; else return;
      ev.preventDefault(); show(tabs[j].dataset.tjTab, true);
    });
  });
  [].forEach.call(root.querySelectorAll('[data-tj-area]'), function (b) {
    b.addEventListener('click', function () {
      area = b.dataset.tjArea;
      [].forEach.call(root.querySelectorAll('[data-tj-area]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      filter();
    });
  });
  var fr = root.querySelector('[data-tj-free]');
  if (fr) fr.addEventListener('change', function () { freeOnly = fr.checked; filter(); });

  var start = (location.hash || '').slice(1);
  var target = document.getElementById(start);
  if (target && target.classList.contains('tj-card')) { show(target.dataset.cat); target.open = true; setTimeout(function () { target.scrollIntoView(); }, 50); }
  else show(tabs.some(function (t) { return t.dataset.tjTab === start; }) ? start : tabs[0].dataset.tjTab);
  filter();
  window.addEventListener('hashchange', function () {
    var k = (location.hash || '').slice(1);
    if (tabs.some(function (t) { return t.dataset.tjTab === k; })) { show(k); root.scrollIntoView({ behavior: 'smooth' }); }
  });
})();

/* Breezy on-site forms: multi-step intake forms with secure uploads, posted to a Google Apps Script web app.
   Each form's questions live in /assets/pages/form-<id>.json (the Apps Script server checks the same file).
   Until CONFIG.endpoint holds the deployed Apps Script URL, every form shows its original Google Form link instead. */
(function () {
  'use strict';

  var CONFIG = {
    // Paste the Apps Script web app URL here after deploying (it ends in /exec). Until then the Google Forms are used.
    endpoint: 'https://script.google.com/macros/s/AKfycbx1NorBYwlucEPixH4q09ukvkH1poic-uRQXD4cLrbqmnrAYJBmTOR3At0yNUYi5qEK/exec',
    turnstileSiteKey: '0x4AAAAAAGgMYpIOObWiHVRg',
    maxFiles: 3,
    maxBytes: 10 * 1024 * 1024,
    version: '3'
  };

  var EXT = { pdf: 'pdf', docx: 'docx', jpg: 'jpg', jpeg: 'jpg', png: 'png' };
  var SIG = { pdf: [0x25, 0x50, 0x44, 0x46, 0x2D], docx: [0x50, 0x4B, 0x03, 0x04], jpg: [0xFF, 0xD8, 0xFF], png: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] };
  var PRIVACY = 'Files are stored privately, used only for your service and never sold. PDF, Word, JPG or PNG, up to 10 MB.';
  var MSG = {
    required: 'Please answer this question.',
    pick: 'Please choose an answer.',
    email: 'Please enter an email like name@example.com.',
    tel: 'Please enter a phone number with the area code.',
    consent: 'Please check every box to continue.',
    too_long: 'That answer is too long. Please shorten it.',
    option: 'Please choose one of the answers listed.',
    format: 'Please check this answer.',
    url: 'Please paste a full link.',
    other: 'Please type your answer next to "Other".'
  };
  var SERVER = {
    turnstile: 'The security check expired or did not finish. Please complete it again, then send.',
    rate_limited: 'We have received a lot of forms today. Please try again tomorrow, or email breezycareerservices@gmail.com.',
    busy: 'We are busy for a moment. Please press Send again.',
    file_type: 'didn\'t pass our safety check. Only real PDF, Word (.docx), JPG or PNG files work.',
    file_content: 'didn\'t pass our safety check (it may contain macros or scripts). Save it again as a plain PDF or Word file, or paste your resume instead.',
    file_size: 'is over 10 MB. Please choose a smaller file.',
    file_count: 'You can send up to 3 files.'
  };

  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var qs = new URLSearchParams(location.search);
  var endpoint = CONFIG.endpoint;
  var testToken = '';
  if (LOCAL && qs.get('endpoint')) {   // local testing against a mock server only
    endpoint = qs.get('endpoint');
    if (qs.get('turnstile') === 'off') testToken = 'localhost-test';
  }
  var configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint) ||
    (LOCAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(endpoint));

  var uid = 0;
  function id(p) { uid += 1; return 'bf-' + p + '-' + uid; }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k];
      else n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

  /* ---------- Turnstile (loaded once, only when a form is shown) ---------- */
  var tsLoad = null;
  function loadTurnstile() {
    if (testToken) return Promise.resolve(null);
    if (tsLoad) return tsLoad;
    tsLoad = new Promise(function (resolve, reject) {
      if (window.turnstile) return resolve(window.turnstile);
      var s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true, defer: true });
      s.onload = function () { resolve(window.turnstile); };
      s.onerror = function () { tsLoad = null; reject(new Error('turnstile')); };
      document.head.appendChild(s);
    });
    return tsLoad;
  }

  /* ---------- field rendering ---------- */
  function renderField(f, st) {
    var wrap = el('div', { 'class': 'bf-field bf-field--' + f.type, 'data-field': f.name });
    var helpId = f.help ? id('help') : null;
    var errId = id('err');
    var req = f.required || f.requiredIf || f.requiredUnlessFiles;
    var reqMark = f.required ? el('span', { 'class': 'bf-req', 'aria-hidden': 'true', text: '*' }) : null;
    var described = [helpId, errId].filter(Boolean).join(' ');
    var err = el('p', { 'class': 'bf-err', id: errId, hidden: true });
    var help = f.help ? el('p', { 'class': 'bf-help', id: helpId, text: f.help }) : null;
    var max = f.max || (f.type === 'textarea' ? 6000 : 300);
    st.fields[f.name] = { def: f, wrap: wrap, err: err };

    if (f.type === 'radio' || f.type === 'checkbox' || f.type === 'consent') {
      var fs = el('fieldset', { 'class': 'bf-group', 'aria-describedby': described });
      var lg = el('legend', { 'class': 'bf-label' }, [f.label, reqMark, f.required ? el('span', { 'class': 'u-visually-hidden', text: ' (required)' }) : null]);
      fs.appendChild(lg);
      if (help) fs.appendChild(help);
      var list = el('div', { 'class': 'bf-choices' + (f.options.length > 5 && f.type !== 'consent' ? ' bf-choices--cols' : '') });
      var kind = f.type === 'radio' ? 'radio' : 'checkbox';
      f.options.forEach(function (o) {
        var inp = el('input', { type: kind, name: f.name, value: o });
        list.appendChild(el('label', { 'class': 'bf-choice' + (f.type === 'consent' ? ' bf-choice--consent' : '') }, [inp, el('span', { text: o })]));
      });
      if (f.other) {
        var oin = el('input', { type: kind, name: f.name, value: '__other' });
        var otext = el('input', { type: 'text', 'class': 'bf-other', 'aria-label': f.label + ': other answer', maxlength: 200 });
        otext.addEventListener('input', function () { if (otext.value) oin.checked = true; });
        list.appendChild(el('label', { 'class': 'bf-choice bf-choice--other' }, [oin, el('span', { text: 'Other:' }), otext]));
        st.fields[f.name].other = otext;
      }
      fs.appendChild(list);
      fs.appendChild(err);
      wrap.appendChild(fs);
      return wrap;
    }

    if (f.type === 'files') return renderFiles(f, st, wrap, err, help);

    var inId = id('in');
    var label = el('label', { 'class': 'bf-label', 'for': inId }, [f.label, reqMark, f.required ? el('span', { 'class': 'u-visually-hidden', text: ' (required)' }) : null]);
    var input;
    if (f.type === 'textarea') input = el('textarea', { id: inId, name: f.name, rows: f.pasteOnly ? 10 : 4, maxlength: max });
    else input = el('input', {
      id: inId, name: f.name, maxlength: max,
      type: f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text',
      autocomplete: f.autocomplete || 'off', inputmode: f.inputmode || (f.type === 'tel' ? 'tel' : null),
      spellcheck: f.type === 'email' ? 'false' : null
    });
    if (req) input.setAttribute('aria-required', f.required ? 'true' : 'false');
    input.setAttribute('aria-describedby', described);
    wrap.appendChild(label);
    if (help) wrap.appendChild(help);
    wrap.appendChild(input);
    wrap.appendChild(err);
    st.fields[f.name].input = input;
    if (f.pasteOnly) { wrap.hidden = true; wrap.classList.add('bf-field--paste'); }
    return wrap;
  }

  function renderFiles(f, st, wrap, err, help) {
    var inId = id('file');
    var input = el('input', { id: inId, type: 'file', multiple: true, 'class': 'bf-drop__input', accept: '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png', 'aria-describedby': err.id + ' ' + inId + '-rules' });
    var zone = el('label', { 'class': 'bf-drop__zone', 'for': inId }, [
      el('span', { 'class': 'bf-drop__icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3"/></svg>' }),
      el('span', { 'class': 'bf-drop__main' }, [el('strong', { text: 'Choose a file' }), el('span', { 'class': 'bf-drop__or', text: ' or drag it here' })]),
      el('span', { 'class': 'bf-drop__rules', id: inId + '-rules', text: 'PDF, Word (.docx), JPG or PNG. Up to 10 MB each, 3 files.' })
    ]);
    var list = el('ul', { 'class': 'bf-files', 'aria-live': 'polite' });
    var drop = el('div', { 'class': 'bf-drop' }, [input, zone]);
    var privacy = el('p', { 'class': 'bf-privacy' }, [el('span', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>' }), PRIVACY]);
    wrap.appendChild(el('p', { 'class': 'bf-label', text: f.label }));
    if (help) wrap.appendChild(help);
    wrap.appendChild(drop);
    wrap.appendChild(list);
    wrap.appendChild(err);
    wrap.appendChild(privacy);
    var rec = st.fields[f.name];
    rec.files = [];
    rec.list = list;
    rec.input = input;
    st.fileField = f.name;

    if (f.paste) {
      var btn = el('button', { type: 'button', 'class': 'btn btn--text bf-paste', 'aria-expanded': 'false', text: 'Paste your resume instead' });
      btn.addEventListener('click', function () {
        var p = st.fields[f.paste];
        if (!p) return;
        var open = p.wrap.hidden;
        p.wrap.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'Hide the paste box' : 'Paste your resume instead';
        if (open) p.input.focus();
      });
      wrap.appendChild(btn);
      setTimeout(function () { var p = st.fields[f.paste]; if (p) btn.setAttribute('aria-controls', p.input.id); }, 0);
    }

    function add(fileList) {
      var msgs = [];
      var pending = Array.prototype.slice.call(fileList || []);
      var jobs = pending.map(function (file) {
        var ext = EXT[extOf(file.name)];
        if (rec.files.length >= CONFIG.maxFiles) { msgs.push(file.name + ': ' + SERVER.file_count); return null; }
        if (!ext) { msgs.push(file.name + ' isn\'t a PDF, Word (.docx), JPG or PNG file.'); return null; }
        if (!file.size) { msgs.push(file.name + ' is empty.'); return null; }
        if (file.size > CONFIG.maxBytes) { msgs.push(file.name + ' ' + SERVER.file_size); return null; }
        rec.files.push(file);   // reserve the slot now; the byte check below can still remove it
        return file.slice(0, 8).arrayBuffer().then(function (buf) {
          var b = new Uint8Array(buf), sig = SIG[ext];
          for (var i = 0; i < sig.length; i++) if (b[i] !== sig[i]) {
            msgs.push(file.name + ' doesn\'t look like a real ' + (ext === 'docx' ? 'Word' : ext.toUpperCase()) + ' file inside.');
            rec.files.splice(rec.files.indexOf(file), 1);
            return;
          }
        });
      });
      return Promise.all(jobs).then(function () {
        drawList();
        if (msgs.length) showErr(rec, msgs.join(' '));
        else clearErr(rec);
        input.value = '';
      });
    }
    function drawList() {
      list.textContent = '';
      rec.files.forEach(function (file, i) {
        var rm = el('button', { type: 'button', 'class': 'bf-files__rm', text: 'Remove' }, []);
        rm.appendChild(el('span', { 'class': 'u-visually-hidden', text: ' ' + file.name }));
        rm.addEventListener('click', function () { rec.files.splice(i, 1); drawList(); input.focus(); });
        list.appendChild(el('li', { 'class': 'bf-files__item' }, [
          el('span', { 'class': 'bf-files__type', 'aria-hidden': 'true', text: EXT[extOf(file.name)] === 'docx' ? 'DOCX' : EXT[extOf(file.name)].toUpperCase() }),
          el('span', { 'class': 'bf-files__name', text: file.name }),
          el('span', { 'class': 'bf-files__size', text: kb(file.size) }), rm
        ]));
      });
    }
    rec.redraw = drawList;
    input.addEventListener('change', function () { add(input.files); });
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function () { zone.classList.remove('is-over'); }); });
    zone.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer) add(e.dataTransfer.files); });
    return wrap;
  }

  /* ---------- values + validation ---------- */
  function valueOf(rec) {
    var f = rec.def;
    if (f.type === 'radio' || f.type === 'checkbox' || f.type === 'consent') {
      var out = [];
      rec.wrap.querySelectorAll('input[name="' + f.name + '"]').forEach(function (i) {
        if (!i.checked) return;
        if (i.value === '__other') { var t = rec.other.value.trim(); out.push(t ? 'Other: ' + t : '__other'); }
        else out.push(i.value);
      });
      return f.type === 'radio' ? (out[0] || '') : out;
    }
    if (f.type === 'files') return rec.files;
    return rec.input.value.trim();
  }
  function showErr(rec, msg) {
    rec.err.textContent = msg; rec.err.hidden = false; rec.wrap.classList.add('is-invalid');
    var t = rec.input && rec.def.type !== 'files' ? rec.input : rec.wrap.querySelector('fieldset');
    if (t) t.setAttribute('aria-invalid', 'true');
  }
  function clearErr(rec) {
    rec.err.textContent = ''; rec.err.hidden = true; rec.wrap.classList.remove('is-invalid');
    var t = rec.input && rec.def.type !== 'files' ? rec.input : rec.wrap.querySelector('fieldset');
    if (t) t.removeAttribute('aria-invalid');
  }
  function check(rec, st) {
    var f = rec.def, v = valueOf(rec);
    if (f.type === 'files' || (f.pasteOnly && rec.wrap.hidden && !v)) return '';
    var empty = !v || (Array.isArray(v) && !v.length);
    var need = f.required;
    if (f.requiredIf) {
      var dep = valueOf(st.fields[f.requiredIf.field]);
      need = need || f.requiredIf['in'].indexOf(dep) >= 0;
    }
    if (f.requiredUnlessFiles && st.fileField && st.fields[st.fileField].files.length) need = false;
    if (Array.isArray(v) ? v.indexOf('__other') >= 0 : v === '__other') return MSG.other;
    if (empty) return need ? (f.type === 'radio' ? MSG.pick : f.type === 'consent' ? MSG.consent : MSG.required) : '';
    if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return MSG.email;
    if (f.type === 'tel' && (v.replace(/\D/g, '').length < 7 || !/^[0-9+().\-\s]+$/.test(v))) return MSG.tel;
    if (f.type === 'consent' && v.length !== f.options.length) return MSG.consent;
    return '';
  }

  /* ---------- the form ---------- */
  function build(mount, def, preset) {
    var st = { def: def, fields: {}, step: 0, token: testToken, widget: null, fileField: null };
    var titleId = id('title');
    var root = el('div', { 'class': 'bf-app', 'aria-labelledby': titleId, role: 'region' });
    var head = el('div', { 'class': 'bf-head' });
    var count = el('p', { 'class': 'bf-count' });
    var title = el('h2', { 'class': 'bf-title', id: titleId, tabindex: '-1' });
    var bar = el('div', { 'class': 'bf-bar', 'aria-hidden': 'true' }, [el('span')]);
    head.appendChild(count); head.appendChild(title); head.appendChild(bar);
    var form = el('form', { 'class': 'bf-form', novalidate: true, autocomplete: 'on' });
    var summary = el('div', { 'class': 'bf-summary', tabindex: '-1', hidden: true });
    form.appendChild(summary);
    var steps = def.steps.map(function (s, i) {
      var sec = el('div', { 'class': 'bf-step', 'data-step': i, hidden: i !== 0 });
      if (s.help) sec.appendChild(el('p', { 'class': 'bf-step__help', text: s.help }));
      s.fields.forEach(function (f) { sec.appendChild(renderField(f, st)); });
      form.appendChild(sec);
      return sec;
    });
    // honeypot: hidden from people, tempting to bots
    form.appendChild(el('div', { 'class': 'bf-hp', 'aria-hidden': 'true' }, [el('label', {}, ['Leave this empty', el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' })])]));
    var ts = el('div', { 'class': 'bf-ts', hidden: true });
    var tsBox = el('div', { 'class': 'bf-ts__box' });
    ts.appendChild(tsBox);
    form.appendChild(ts);
    var status = el('p', { 'class': 'bf-status', role: 'status', 'aria-live': 'polite' });
    var back = el('button', { type: 'button', 'class': 'btn btn--line', text: 'Back' });
    var next = el('button', { type: 'submit', 'class': 'btn btn--dark bf-next' });
    var nav = el('div', { 'class': 'bf-nav' }, [back, next]);
    form.appendChild(nav);
    form.appendChild(status);
    var fine = el('p', { 'class': 'bf-fine' }, ['By sending this, you agree to our ', el('a', { href: '/terms', text: 'terms' }), ' and ', el('a', { href: '/privacy', text: 'privacy policy' }), '. We never sell your answers. Questions? Email ', el('a', { href: 'mailto:breezycareerservices@gmail.com', text: 'breezycareerservices@gmail.com' }), '.']);
    root.appendChild(head); root.appendChild(form); root.appendChild(fine);

    if (preset) Object.keys(preset).forEach(function (k) {
      var rec = st.fields[k];
      if (!rec) return;
      rec.wrap.querySelectorAll('input').forEach(function (i) { if (i.value === preset[k]) i.checked = true; });
    });
    function recheck(e) {   // clear a field's error as soon as it is fixed (uploads manage their own messages)
      var w = e.target.closest('[data-field]');
      if (!w || !w.classList.contains('is-invalid') || e.target.type === 'file') return;
      var rec = st.fields[w.getAttribute('data-field')];
      if (!check(rec, st)) clearErr(rec);
    }
    form.addEventListener('input', recheck);
    form.addEventListener('change', recheck);

    function show(i, focus) {
      st.step = i;
      steps.forEach(function (s, j) { s.hidden = j !== i; });
      var last = i === steps.length - 1;
      count.textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
      title.textContent = def.steps[i].title;
      bar.firstChild.style.setProperty('--pos', ((i + 1) / steps.length * 100).toFixed(1) + '%');
      back.hidden = i === 0;
      next.textContent = last ? 'Send' : 'Next';
      next.className = 'btn ' + (last ? 'btn--primary' : 'btn--dark') + ' bf-next';
      ts.hidden = !last;
      summary.hidden = true;
      if (last) mountTurnstile();
      if (focus) { title.focus({ preventScroll: true }); root.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }

    function mountTurnstile() {
      if (st.token || st.widget != null || testToken) return;
      loadTurnstile().then(function (t) {
        if (!t || st.widget != null) return;
        st.widget = t.render(tsBox, {
          sitekey: CONFIG.turnstileSiteKey, action: def.id, theme: 'light', size: 'flexible',
          callback: function (tok) { st.token = tok; },
          'expired-callback': function () { st.token = ''; },
          'error-callback': function () { st.token = ''; }
        });
      }).catch(function () {
        ts.appendChild(el('p', { 'class': 'bf-err' }, ['The security check could not load (an ad blocker can cause this). You can ', el('a', { href: def.fallback, target: '_blank', rel: 'noopener' }, [def.fallback.indexOf('mailto:') === 0 ? 'email us instead' : 'use our Google Form instead', el('span', { 'class': 'u-visually-hidden', text: def.fallback.indexOf('mailto:') === 0 ? '' : ' (opens in a new tab)' })]), '.']));
      });
    }

    function validateStep(i) {
      var bad = [];
      def.steps[i].fields.forEach(function (f) {
        var rec = st.fields[f.name], msg = check(rec, st);
        if (msg) { showErr(rec, msg); bad.push({ rec: rec, msg: msg }); } else if (f.type !== 'files') clearErr(rec);
      });
      return bad;
    }
    function summarize(bad) {
      summary.textContent = '';
      summary.appendChild(el('p', { 'class': 'bf-summary__h', text: bad.length === 1 ? 'Please fix 1 thing:' : 'Please fix ' + bad.length + ' things:' }));
      var ul = el('ul');
      bad.forEach(function (b) {
        var target = b.rec.input || b.rec.wrap.querySelector('input');
        var a = el('a', { href: '#' + (target ? target.id || '' : ''), text: b.rec.def.label + ': ' + b.msg });
        a.addEventListener('click', function (e) { e.preventDefault(); if (target) target.focus(); });
        ul.appendChild(el('li', {}, [a]));
      });
      summary.appendChild(ul);
      summary.hidden = false;
      summary.focus();
    }

    back.addEventListener('click', function () { if (st.step > 0) show(st.step - 1, true); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (st.sending) return;
      var bad = validateStep(st.step);
      if (bad.length) return summarize(bad);
      if (st.step < steps.length - 1) return show(st.step + 1, true);
      send();
    });

    function readFile(file) {
      return new Promise(function (res, rej) {
        var r = new FileReader();
        r.onload = function () { res(String(r.result).split(',')[1] || ''); };
        r.onerror = function () { rej(r.error); };
        r.readAsDataURL(file);
      });
    }

    function setBusy(on, msg) {
      st.sending = on;
      next.disabled = on; back.disabled = on;
      next.textContent = on ? 'Sending…' : 'Send';
      status.textContent = msg || '';
    }

    function send() {
      if (!st.token) {
        status.textContent = '';
        status.appendChild(el('span', { 'class': 'bf-err', text: 'Please finish the security check above, then press Send.' }));
        return;
      }
      var fields = {};
      Object.keys(st.fields).forEach(function (k) {
        var rec = st.fields[k];
        if (rec.def.type === 'files') return;
        fields[k] = valueOf(rec);
      });
      var files = st.fileField ? st.fields[st.fileField].files : [];
      setBusy(true, files.length ? 'Sending your answers and ' + files.length + (files.length === 1 ? ' file' : ' files') + '…' : 'Sending your answers…');
      Promise.all(files.map(readFile)).then(function (b64) {
        var payload = {
          form: def.id, fields: fields, turnstileToken: st.token,
          honeypot: form.querySelector('input[name=website]').value,
          files: files.map(function (f, i) { return { name: f.name, mime: f.type || '', base64: b64[i] }; })
        };
        var ctl = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 120000);
        return fetch(endpoint, {
          method: 'POST', body: JSON.stringify(payload), redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined
        }).then(function (r) { clearTimeout(timer); return r.json(); });
      }).then(function (res) {
        if (res && res.ok) return done();
        handleError(res || {});
      }).catch(function () {
        handleError({ error: 'network' });
      });
    }

    function resetToken() {
      if (testToken) return;
      st.token = '';
      if (window.turnstile && st.widget != null) window.turnstile.reset(st.widget);
    }

    function handleError(res) {
      setBusy(false);
      resetToken();
      var code = res.error;
      if (code === 'invalid' && res.fields && res.fields.length) {
        var first = null;
        res.fields.forEach(function (fe) {
          var rec = st.fields[fe.field];
          if (!rec) return;
          showErr(rec, MSG[fe.code] || MSG.format);
          if (first == null) def.steps.forEach(function (s, i) { s.fields.forEach(function (f) { if (f.name === fe.field && first == null) first = i; }); });
        });
        if (first != null) {
          show(first, false);
          summarize(res.fields.filter(function (fe) { return st.fields[fe.field]; }).map(function (fe) { return { rec: st.fields[fe.field], msg: MSG[fe.code] || MSG.format }; }));
          return;
        }
      }
      if (/^file_/.test(code) && st.fileField) {
        var rec = st.fields[st.fileField];
        var file = rec.files[res.file];
        var msg = code === 'file_count' ? SERVER.file_count : (file ? '"' + file.name + '" ' : 'One of your files ') + SERVER[code];
        if (rec.def.paste) msg += ' You can also paste your resume instead.';
        def.steps.forEach(function (s, i) { s.fields.forEach(function (f) { if (f.name === st.fileField) show(i, false); }); });
        showErr(rec, msg);
        summarize([{ rec: rec, msg: msg }]);
        return;
      }
      status.textContent = '';
      var p = el('span', { 'class': 'bf-err' });
      if (SERVER[code]) p.textContent = SERVER[code];
      else {
        p.appendChild(document.createTextNode('Something went wrong and your form was not sent. Your answers are still here, so please try again. If it keeps happening, '));
        p.appendChild(el('a', { href: def.fallback, target: '_blank', rel: 'noopener' }, [def.fallback.indexOf('mailto:') === 0 ? 'email us instead' : 'use our Google Form instead', el('span', { 'class': 'u-visually-hidden', text: def.fallback.indexOf('mailto:') === 0 ? '' : ' (opens in a new tab)' })]));
        p.appendChild(document.createTextNode('.'));
      }
      status.appendChild(p);
    }

    function done() {
      var box = el('div', { 'class': 'bf-done', tabindex: '-1' }, [
        el('span', { 'class': 'bf-done__icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><path class="draw" pathLength="1" d="M14 25l7 7 13-15"/></svg>' }),
        el('h2', { 'class': 'bf-done__title', text: def.done.title }),
        el('p', { 'class': 'bf-done__body', text: def.done.body }),
        el('p', { 'class': 'bf-done__more' }, [el('a', { 'class': 'btn btn--line', href: '/resources', text: 'Browse our free guides' }), ' ', el('a', { 'class': 'btn btn--text', href: '/', text: 'Back to home' })])
      ]);
      root.replaceWith(box);
      mount.classList.add('is-done');
      box.focus();
    }

    show(0, false);
    return root;
  }

  /* ---------- mounting ---------- */
  var cache = {};
  function getDef(fid) {
    if (!cache[fid]) cache[fid] = fetch('/assets/pages/form-' + fid + '.json?v=' + CONFIG.version).then(function (r) {
      if (!r.ok) throw new Error('def');
      return r.json();
    });
    return cache[fid];
  }

  function mount(host, fid, preset, focus) {
    var slot = host.querySelector('[data-bform-app]') || host;
    return getDef(fid).then(function (def) {
      var old = slot.querySelector('.bf-app, .bf-done');
      if (old) old.remove();
      var app = build(host, def, preset);
      slot.appendChild(app);
      host.classList.add('is-live');
      host.classList.remove('is-done');
      if (focus) { var t = app.querySelector('.bf-title'); t.focus({ preventScroll: true }); app.scrollIntoView({ block: 'start' }); }
      loadTurnstile().catch(function () {});
    }).catch(function () { host.classList.remove('is-live'); });   // the Google Form fallback stays visible
  }

  function initPicker(host) {
    var picks = host.querySelectorAll('[data-bform-pick]');
    function choose(a, focus) {
      picks.forEach(function (p) { p.setAttribute('aria-pressed', String(p === a)); });
      var preset = a.getAttribute('data-preset') ? JSON.parse(a.getAttribute('data-preset')) : null;
      mount(host, a.getAttribute('data-bform-pick'), preset, focus);
    }
    picks.forEach(function (a) {
      a.setAttribute('role', 'button');
      a.setAttribute('aria-pressed', 'false');
      a.removeAttribute('target');
      var nt = a.querySelector('.u-visually-hidden'); if (nt) nt.remove();
      a.addEventListener('click', function (e) { e.preventDefault(); choose(a, true); });
      a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); choose(a, true); } });
    });
    var want = qs.get('for');
    picks.forEach(function (a) { if (want && a.getAttribute('data-key') === want) choose(a, false); });
  }

  if (!configured) return;   // not deployed yet: pages keep their Google Form links
  document.querySelectorAll('[data-bform]').forEach(function (host) {
    host.classList.add('is-ready');
    var fid = host.getAttribute('data-bform');
    if (fid === 'pick') initPicker(host);
    else mount(host, fid, null, false);
  });
})();

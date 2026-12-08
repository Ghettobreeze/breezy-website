/**
 * Breezy website forms: Apps Script web app.
 *
 * The site POSTs JSON as text/plain (no CORS preflight):
 *   {form, fields:{name:value|[values]}, files:[{name, mime, base64}], turnstileToken, honeypot}
 * and gets back {ok:true} or {ok:false, error:'<code>', fields?:[{field,code}], file?:index}.
 *
 * Files in this project: Code.gs (this), Shared.gs (pure checks, unit-tested in Node), Schemas.gs (generated).
 * Setup: see README-SETUP.md. The Turnstile secret lives in Script Properties (TURNSTILE_SECRET), never here.
 * Privacy: nothing personal is ever logged. Logs carry error codes only.
 */

var CONFIG = {
  NOTIFY_EMAIL: 'breezycareerservices@gmail.com',
  SHEET_NAME: 'Breezy Website Submissions',
  ROOT_FOLDER: 'Breezy Client Uploads',
  HOSTNAMES: ['breezycareerservices.com', 'www.breezycareerservices.com'],
  DAILY_CAP_PER_FORM: 30,      // submissions per form per day, everyone together
  DAILY_CAP_PER_EMAIL: 3,      // submissions per form per day from one email address
  TZ: 'America/Chicago',
  QUIET_TABS: ['Grant Alerts'], // sign-ups that go to the sheet without an email to Shawn
  MAX_BODY_CHARS: 45 * 1024 * 1024
};

var FILE_ERRORS = { file_size: 'file_size', file_empty: 'file_type', file_type: 'file_type' }; // everything else -> file_content

function doPost(e) {
  var out;
  try {
    out = handle_(e);
  } catch (err) {
    console.error('breezy-forms: unexpected error ' + (err && err.name ? err.name : 'unknown'));
    out = { ok: false, error: 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Health check: open the web app URL in a browser and you should see {"ok":true,"service":"breezy-forms"}. */
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, service: 'breezy-forms' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, extra) {
  var o = { ok: false, error: code };
  if (extra) for (var k in extra) o[k] = extra[k];
  if (code !== 'invalid') console.warn('breezy-forms: rejected ' + code);
  return o;
}

function handle_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') return fail_('bad_request');
  if (e.postData.contents.length > CONFIG.MAX_BODY_CHARS) return fail_('file_size');
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return fail_('bad_request'); }

  var env = BreezyShared.checkEnvelope(body, BREEZY_SCHEMAS);
  if (env === 'spam') return fail_('rejected');
  if (env) return fail_(env);
  var schema = BREEZY_SCHEMAS[body.form];

  if (!verifyTurnstile_(body.turnstileToken, body.form)) return fail_('turnstile');

  var files = body.files || [];
  var v = BreezyShared.validateSubmission(schema, body.fields, files.length);
  if (!v.ok) return fail_('invalid', { fields: v.errors });

  var checked = [];
  for (var i = 0; i < files.length; i++) {
    var bytes;
    try { bytes = Utilities.base64Decode(files[i].base64); } catch (x) { return fail_('bad_request', { file: i }); }
    var r = BreezyShared.inspectFile({ name: files[i].name, bytes: bytes }, unzipReader_(bytes));
    if (!r.ok) return fail_(FILE_ERRORS[r.reason] || 'file_content', { file: i });
    checked.push({ bytes: bytes, ext: r.ext, mime: r.mime });
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return fail_('busy');
  var ss;
  try {
    var limited = countSubmission_(body.form, v.values.email || '');
    if (limited) return fail_(limited);
    var today = Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd');
    var id = today + '-' + Utilities.getUuid().slice(0, 8);
    var links = [];
    if (checked.length) {
      var folder = formFolder_(body.form);
      for (var j = 0; j < checked.length; j++) {
        var name = BreezyShared.safeName(today, Utilities.getUuid().replace(/-/g, ''), checked[j].ext);
        var file = folder.createFile(Utilities.newBlob(checked[j].bytes, checked[j].mime, name));
        try { file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (x) { /* already private */ }
        links.push(file.getUrl());
      }
    }
    ss = appendRow_(schema, id, v.values, links);
  } finally {
    lock.releaseLock();
  }
  notify_(schema, ss);
  return { ok: true };
}

/* ---------- Turnstile ---------- */

function verifyTurnstile_(token, form) {
  var secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (!secret) { console.error('breezy-forms: TURNSTILE_SECRET is not set'); return false; }
  var res = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: { secret: secret, response: token, idempotency_key: Utilities.getUuid() },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return false;
  var data;
  try { data = JSON.parse(res.getContentText()); } catch (x) { return false; }
  if (!data.success) return false;
  if (CONFIG.HOSTNAMES.indexOf(String(data.hostname || '').toLowerCase()) < 0) return false;
  if (data.action && data.action !== form) return false;
  return true;
}

/* ---------- limits (no personal data stored: emails are salted hashes) ---------- */

function countSubmission_(form, email) {
  var props = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyyMMdd');
  if (props.getProperty('LIMIT_DAY') !== today) {
    var all = props.getProperties();
    for (var k in all) if (k.indexOf('cnt_') === 0 || k.indexOf('em_') === 0) props.deleteProperty(k);
    props.setProperty('LIMIT_DAY', today);
  }
  var fk = 'cnt_' + form;
  var n = Number(props.getProperty(fk) || 0);
  if (n >= CONFIG.DAILY_CAP_PER_FORM) return 'rate_limited';
  var ek = null, en = 0;
  if (email) {
    ek = 'em_' + hash_(form + '|' + email.toLowerCase());
    en = Number(props.getProperty(ek) || 0);
    if (en >= CONFIG.DAILY_CAP_PER_EMAIL) return 'rate_limited';
  }
  props.setProperty(fk, String(n + 1));
  if (ek) props.setProperty(ek, String(en + 1));
  return '';
}

function hash_(s) {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('HASH_SALT');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('HASH_SALT', salt); }
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + s, Utilities.Charset.UTF_8);
  return d.slice(0, 12).map(function (x) { return ('0' + (x & 0xFF).toString(16)).slice(-2); }).join('');
}

/* ---------- DOCX reader for Shared.checkDocx (Apps Script has no raw inflate; unzip once, lazily) ---------- */

function unzipReader_(bytes) {
  var map = null;
  return function (entry) {
    if (!map) {
      map = {};
      try {
        Utilities.unzip(Utilities.newBlob(bytes, 'application/zip', 'upload.zip')).forEach(function (blob) { map[blob.getName()] = blob; });
      } catch (x) { return null; }
    }
    return map[entry.name] ? map[entry.name].getDataAsString('UTF-8') : null;
  };
}

/* ---------- Drive: private folders, created when missing, never shared ---------- */

function folderById_(key) {
  var id = PropertiesService.getScriptProperties().getProperty(key);
  if (!id) return null;
  try { var f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (x) { return null; }
}

function rootFolder_() {
  var f = folderById_('FOLDER_ROOT');
  if (f) return f;
  var it = DriveApp.getRootFolder().getFoldersByName(CONFIG.ROOT_FOLDER);
  f = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(CONFIG.ROOT_FOLDER);
  PropertiesService.getScriptProperties().setProperty('FOLDER_ROOT', f.getId());
  return f;
}

function formFolder_(form) {
  var key = 'FOLDER_' + form;
  var f = folderById_(key);
  if (f) return f;
  var root = rootFolder_();
  var it = root.getFoldersByName(form);
  f = it.hasNext() ? it.next() : root.createFolder(form);
  PropertiesService.getScriptProperties().setProperty(key, f.getId());
  return f;
}

/* ---------- Sheet: one tab per form, EEO answers on their own tab ---------- */

function spreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (x) { /* recreate below */ } }
  var ss = SpreadsheetApp.create(CONFIG.SHEET_NAME);
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function tab_(ss, name, header) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
    var blank = ss.getSheetByName('Sheet1');
    if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
    return { sheet: sh, header: header };
  }
  var have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  var missing = header.filter(function (h) { return have.indexOf(h) < 0; });
  if (missing.length) {
    sh.getRange(1, have.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    have = have.concat(missing);
  }
  return { sheet: sh, header: have };
}

function cell_(v) {
  return BreezyShared.sheetSafe(Array.isArray(v) ? v.join('; ') : v);
}

function appendRow_(schema, id, values, links) {
  var ss = spreadsheet_();
  var main = [], eeo = [], anyEeo = false;
  schema.fields.forEach(function (f) {
    if (f.type === 'files') return;
    if (f.sensitive) { eeo.push(f); if (values[f.name] && values[f.name].length) anyEeo = true; } else main.push(f);
  });
  var t = tab_(ss, schema.tab, ['Submitted at', 'Submission ID'].concat(main.map(function (f) { return f.label; }), ['Files']));
  var byLabel = { 'Submitted at': new Date(), 'Submission ID': id, 'Files': links.join('\n') };
  main.forEach(function (f) { byLabel[f.label] = cell_(values[f.name]); });
  t.sheet.appendRow(t.header.map(function (h) { return h in byLabel ? byLabel[h] : ''; }));
  if (anyEeo) {
    var te = tab_(ss, schema.tab + ' - EEO (private)', ['Submission ID'].concat(eeo.map(function (f) { return f.label; })));
    var row = { 'Submission ID': id };
    eeo.forEach(function (f) { row[f.label] = cell_(values[f.name]); });
    te.sheet.appendRow(te.header.map(function (h) { return h in row ? row[h] : ''; }));
  }
  return ss;
}

/* ---------- Email: no personal data, no attachments ---------- */

function notify_(schema, ss) {
  if (schema.tab && CONFIG.QUIET_TABS.indexOf(schema.tab) !== -1) return;
  try {
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      name: 'Breezy website',
      subject: 'New ' + schema.title + ' submission',
      body: 'A new ' + schema.title + ' submission came in from breezycareerservices.com.\n\n' +
        'Open the sheet: ' + ss.getUrl() + '\n\n' +
        'Files (if any) are in your private Drive folder "' + CONFIG.ROOT_FOLDER + '".\n' +
        'This email has no personal details on purpose.'
    });
  } catch (x) {
    console.error('breezy-forms: notify failed');
  }
}

/* ---------- one-time setup (run from the editor) ---------- */

/** Run once from the Apps Script editor: grants permissions and creates the sheet and folders. */
function setup() {
  var ss = spreadsheet_();
  Object.keys(BREEZY_SCHEMAS).forEach(function (k) { formFolder_(k); });
  var hasSecret = !!PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  console.log('Sheet: ' + ss.getUrl());
  console.log('Upload folder: ' + rootFolder_().getUrl());
  console.log(hasSecret ? 'TURNSTILE_SECRET is set.' : 'TURNSTILE_SECRET is NOT set yet: add it in Project Settings > Script Properties.');
}

/** Optional: sends yourself the notification email so you can see what it looks like. */
function testNotify() {
  notify_({ title: 'Test' }, spreadsheet_());
}

/* ---------- Privacy policy promise: delete form data 12 months after it arrives ----------
 * Run installPurge() once from the editor; it adds a daily trigger for purgeOld().
 * Deletes (to Drive trash) uploaded files older than 12 months and removes sheet rows whose
 * "Submitted at" is older than 12 months, on every tab including EEO tabs.
 * Client work folders are handled by Shawn (12 months after the last service). */
var PURGE_DAYS = 90;   // policy promises 12 months at most; Shawn chose 3 (Dec 2026)

function purgeOld() {
  var cutoff = new Date(Date.now() - PURGE_DAYS * 864e5);
  var nFiles = 0, q = 'modifiedDate < "' + cutoff.toISOString() + '" and trashed = false';
  (function sweep(folder) {
    var files = folder.searchFiles(q);
    while (files.hasNext()) { files.next().setTrashed(true); nFiles++; }
    var subs = folder.getFolders();
    while (subs.hasNext()) sweep(subs.next());
  })(rootFolder_());
  var ss = spreadsheet_(), nRows = 0;
  ss.getSheets().forEach(function (sh) {
    var data = sh.getDataRange().getValues();
    if (data.length < 2) return;
    var col = data[0].indexOf('Submitted at');
    var idCol = data[0].indexOf('Submission ID');
    for (var r = data.length - 1; r >= 1; r--) {
      var t = col >= 0 ? new Date(data[r][col]) : null;
      if (t && !isNaN(t) && t < cutoff) { sh.deleteRow(r + 1); nRows++; }
    }
  });
  console.log('Purge: ' + nFiles + ' files trashed, ' + nRows + ' rows removed (older than ' + cutoff.toDateString() + ').');
  reviewClientFolders_(cutoff);
}

/* Client work folders are never deleted automatically (some clients are ongoing).
 * On the 1st of each month, email Shawn a list of client folders with no changes in PURGE_DAYS,
 * so he can delete the ones whose service is finished. */
var CLIENTS_FOLDER_ID = '1af4c8mg8jbYVfIMQ3z29mEL_7PKTjO6w';
function reviewClientFolders_(cutoff) {
  if (new Date().getDate() !== 1) return;
  var stale = [], subs = DriveApp.getFolderById(CLIENTS_FOLDER_ID).getFolders();
  while (subs.hasNext()) {
    var f = subs.next(), newest = f.getLastUpdated();
    var files = f.getFiles();
    while (files.hasNext()) { var d = files.next().getLastUpdated(); if (d > newest) newest = d; }
    if (newest < cutoff) stale.push(f.getName() + '  (last change ' + newest.toDateString() + ')  ' + f.getUrl());
  }
  if (!stale.length) return;
  MailApp.sendEmail(CONFIG.NOTIFY_EMAIL, 'Breezy: client folders to review for deletion (' + stale.length + ')',
    'These client folders have had no changes in ' + PURGE_DAYS + ' days. If the service is finished, delete them in Drive ' +
    '(the privacy policy promises deletion within 12 months of the last service).\n\n' + stale.join('\n'));
}

function installPurge() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'purgeOld') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('purgeOld').timeBased().everyDays(1).atHour(3).create();
}

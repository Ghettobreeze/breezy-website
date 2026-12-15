/* Anonymous letter counter. Counts how many free credit letters are printed, copied or downloaded.
   Sends ONLY: event (print|copy|download), letter type, format (builder|docx|pdf) and the page path.
   Never sends anything a visitor typed. No cookies, no localStorage, no IDs. Fire-and-forget.
   Endpoint is the same Apps Script web app as forms.js (form: 'letter-count'). */
(() => {
  const URL = 'https://script.google.com/macros/s/AKfycbx1NorBYwlucEPixH4q09ukvkH1poic-uRQXD4cLrbqmnrAYJBmTOR3At0yNUYi5qEK/exec';
  const clean = (s) => String(s || '').replace(/[^\w.\/-]/g, '').slice(0, 60);
  const count = (event, type, format) => {
    try {
      const body = JSON.stringify({ form: 'letter-count', event: clean(event), type: clean(type), format: clean(format), page: clean(location.pathname) });
      const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
      if (!(navigator.sendBeacon && navigator.sendBeacon(URL, blob))) {
        fetch(URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }).catch(() => {});
      }
    } catch (e) { /* never block the visitor */ }
  };
  window.breezyLetterCount = count;

  // Download links for the free letter files (not the job search tracker).
  const TYPES = [[/Credit-Bureau/i, 'bureau'], [/to-Company/i, 'company'], [/Goodwill/i, 'goodwill'], [/Pay-for-Delete/i, 'pay-for-delete'], [/Validation/i, 'validation'], [/Dispute-Tracker/i, 'tracker']];
  document.addEventListener('click', (e) => {
    try {
      const a = e.target.closest && e.target.closest('a[href*="/downloads/"]');
      if (!a) return;
      const m = /\/downloads\/([^/?#]+)\.(docx|pdf)(?:[?#]|$)/i.exec(a.getAttribute('href') || '');
      if (!m || !/Letter|Dispute|Goodwill|Pay-for-Delete|Validation/i.test(m[1])) return;
      const t = TYPES.find(([re]) => re.test(m[1]));
      count('download', t ? t[1] : m[1], m[2].toLowerCase());
    } catch (err) { /* ignore */ }
  }, true);
})();

/* page: credit. In-browser dispute letter builder (#letter-builder).
   The wording below is copied from /downloads/Credit-Dispute-Letter-to-Credit-Bureau.docx and
   /downloads/Credit-Dispute-Letter-to-Company.docx. If those files change, change this text too.
   Nothing typed here is stored or sent. An anonymous count (letter type and action only) is sent via
   letter-count.js; no names, addresses or account numbers, no localStorage, no cookies. Print uses Breezy.printBlock (guide.js). */
(() => {
  const d = document;
  const box = d.querySelector('[data-lb]'); if (!box) return;
  const form = box.querySelector('[data-lb-form]');
  const paper = box.querySelector('[data-lb-letter]');
  const tips = box.querySelector('[data-lb-tips]');
  const status = box.querySelector('[data-lb-status]');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const BUREAUS = {
    equifax: 'Equifax Information Services LLC, P.O. Box 740256, Atlanta, GA 30374-0256',
    experian: 'Experian, P.O. Box 4500, Allen, TX 75013',
    transunion: 'TransUnion Consumer Solutions, P.O. Box 2000, Chester, PA 19016-2000',
  };
  const TIPS = {
    bureau: [
      'TIP: Send one letter to each credit bureau that shows the error. Pick the right address below and delete the other two. Send copies of your proof, never originals. Certified mail with return receipt gives you proof of delivery.',
      'TIP: Keep a copy of everything you send, plus the certified mail receipt. The bureau generally has 30 days to investigate (45 in some cases). Also send a dispute to the company that reported the item, using the company letter.',
    ],
    company: [
      'TIP: Send this to the company that reported the wrong information (the lender, card company or collector), at the dispute address on its statement or website. This is in addition to the letter you send the credit bureau.',
      'TIP: Keep copies and your mailing receipt. Companies generally must investigate a direct dispute within 30 days.',
    ],
  };

  // today's date, written out
  const today = form.querySelector('[data-lb-today]');
  if (today && !today.value) today.value = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  const val = (n) => (form.elements[n] && 'value' in form.elements[n] ? String(form.elements[n].value || '').trim() : '');
  const checked = (n) => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map((i) => i.value);
  const clip = (s) => s.replace(/[\s.!]+$/, ''); // the template adds its own period
  let blanks = 0;
  const B = (ph, long) => ({ ph, long }); // a blank the reader fills in
  const V = (v, ph, long) => (v ? v : (blanks++, B(ph, long)));

  function build() {
    blanks = 0;
    const kind = checked('kind')[0] || 'bureau';
    box.dataset.lbKind = kind;
    const P = []; // paragraphs: arrays of parts (string | blank), '\n' = line break
    const contact = [V(val('name'), '[Your full name]'), '\n', V(val('street'), '[Street address]'), '\n', V(val('city'), '[City, State ZIP]')];
    const pe = [val('phone'), val('email')].filter(Boolean).join('   ');
    if (pe) contact.push('\n', pe);
    P.push(contact, [V(val('date'), '[Date]')]);
    const act = checked('act')[0];
    if (kind === 'bureau') {
      const b = checked('bureau')[0];
      const addr = (b ? [BUREAUS[b]] : Object.values(BUREAUS)).map((a) => a.replace(/, (?=P\.O\.)/, '\n').replace(/, (?=[^,]+, [A-Z]{2} \d)/, '\n'));
      P.push([addr.join('\n\n')]);
      P.push({ re: true, parts: ['Re: Dispute of inaccurate information in my credit file'] });
      const idl = [];
      if (val('report')) idl.push('Report or confirmation number (if you have one): ' + val('report'), '\n');
      idl.push('Date of birth: ', V(val('dob'), '[MM/DD/YYYY]'), '    Last 4 of Social Security number: ', V(val('ssn'), '[XXXX]'));
      P.push(idl);
      P.push(['To whom it may concern:']);
      P.push(['I am writing to dispute the following information in my credit file. The items I dispute are circled on the attached copy of my credit report.']);
      const item = (n, sfx) => [`Item ${n}: `, V(val('co' + sfx), '[Company name]'), ', account ending in ', V(val('acct' + sfx), '[last 4 digits]'), '. The report says ', V(clip(val('says' + sfx)), '[what it says]', true), '. This is wrong because ', V(clip(val('truth' + sfx)), '[what is true]', true), '. Please ', V(sfx ? checked('act2')[0] : act, '[correct / remove]'), ' this item.'];
      P.push(item(1, ''));
      if (['co2', 'acct2', 'says2', 'truth2'].some((n) => val(n))) P.push(item(2, '2'));
      P.push(['Under the Fair Credit Reporting Act, please investigate these items and correct or delete any information that is inaccurate or can\'t be verified. Please send me the results in writing, along with a free copy of my credit report if it changes.']);
      P.push(['Enclosed are copies of:', '\n', '1. A copy of my credit report with the items circled', '\n', '2. A copy of my ID (driver\'s license or state ID) and a bill or statement showing my current address', '\n', '3. ', V(clip(val('proof')), '[Your proof, for example: payment receipt, account closure letter, bank statement]', true)]);
    } else {
      P.push([V(val('co'), '[Company name]'), '\n', 'Attn: Credit Reporting Disputes', '\n', V(val('coaddr'), '[Company address]', true)]);
      P.push({ re: true, parts: ['Re: Dispute of information you reported to the credit bureaus'] });
      P.push(['Account number ending in: ', V(val('acct'), '[last 4 digits]')]);
      P.push(['To whom it may concern:']);
      const r = checked('rep');
      const rep = r.length ? (r.length === 1 ? r[0] : r.slice(0, -1).join(', ') + ' and ' + r[r.length - 1]) : '';
      P.push(['I am writing to dispute information your company has reported to ', V(rep, '[Equifax / Experian / TransUnion]'), ' about the account above.']);
      P.push(['Your company reported that ', V(clip(val('says')), '[what it says on my report]', true), '. This is inaccurate because ', V(clip(val('truth')), '[what is true]', true), '. Please investigate, correct your records, and tell every credit bureau you report to to ', V(act === 'remove' ? 'delete' : act, '[correct / delete]'), ' this information.']);
      P.push(['Please send me the results of your investigation in writing.']);
      P.push(['Enclosed are copies of:', '\n', '1. The page of my credit report showing the item, with the error circled', '\n', '2. ', V(clip(val('proof')), '[Your proof, for example: payment confirmation, closure letter, bank statement]', true)]);
    }
    P.push(['Sincerely,']);
    P.push({ sign: true });
    P.push([V(val('name'), '[Your printed name]')]);
    return { kind, P };
  }

  const partHTML = (x) => (typeof x === 'string' ? (x === '\n' ? '<br>' : esc(x).replace(/\n/g, '<br>')) : `<em class="lb-blank${x.long ? ' is-long' : ''}">${esc(x.ph)}</em>`);
  const partText = (x) => (typeof x === 'string' ? x : x.ph);

  function render() {
    const { kind, P } = build();
    paper.innerHTML = P.map((p) => {
      if (p.sign) return '<p class="lb-sign" aria-label="Sign here"></p>';
      if (p.re) return `<p class="lb-re">${p.parts.map(partHTML).join('')}</p>`;
      return `<p>${p.map(partHTML).join('')}</p>`;
    }).join('');
    tips.innerHTML = '<strong>Before you mail it</strong>' + TIPS[kind].map((t) => `<p>${esc(t.replace(/^TIP: /, '').replace(' Pick the right address below and delete the other two.', ''))}</p>`).join('');
    status.classList.toggle('is-ready', !blanks);
    status.textContent = blanks ? `${blanks} blank${blanks === 1 ? '' : 's'} left. Fill them in here, or by hand after you print.` : 'Ready to print, sign and mail.';
    return P;
  }
  const asText = () => render().map((p) => (p.sign ? '[Your signature]' : (p.re ? p.parts : p).map(partText).join(''))).join('\n\n');

  let t;
  form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 120); });
  form.addEventListener('change', render);
  form.addEventListener('submit', (e) => e.preventDefault());

  const tally = (ev) => { try { window.breezyLetterCount?.(ev, checked('kind')[0] || 'bureau', 'builder'); } catch (e) {} };
  box.querySelector('[data-lb-print]').addEventListener('click', () => {
    render(); tally('print');
    const W = window.Breezy || {};
    if (W.printBlock) W.printBlock(paper.cloneNode(true)); else window.print();
  });
  box.querySelector('[data-lb-copy]').addEventListener('click', (e) => {
    const b = e.currentTarget, old = b.textContent;
    const done = (ok) => { if (ok) tally('copy'); b.textContent = ok ? 'Copied' : 'Copy failed'; window.Breezy?.say?.(ok ? 'Letter copied.' : 'Copy did not work. Select the letter text instead.'); setTimeout(() => { b.textContent = old; }, 2000); };
    (navigator.clipboard ? navigator.clipboard.writeText(asText()) : Promise.reject()).then(() => done(true), () => done(false));
  });
  box.querySelector('[data-lb-reset]').addEventListener('click', () => {
    const kind = checked('kind')[0];
    form.reset();
    form.querySelector(`input[name=kind][value="${kind || 'bureau'}"]`).checked = true;
    if (today) today.value = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    render(); window.Breezy?.say?.('Cleared.');
    form.querySelector('input[name=name]').focus();
  });
  render();
})();

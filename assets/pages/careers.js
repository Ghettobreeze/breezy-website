/* Careers page tools. Everything runs in this browser tab: nothing is sent, stored or tracked. */
(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const usd=n=>'$'+Math.round(Math.abs(n)).toLocaleString('en-US');
const fill=(ul,arr,cls)=>{ul.textContent='';arr.forEach(t=>{const li=document.createElement('li');if(cls)li.className=cls;li.textContent=t;ul.append(li)})};

/* 1. Skills translator: the data lives in the HTML list, so it still reads as a list without JS */
const tx=$('[data-tx]');
if(tx){
  const chips=$('[data-tx-chips]',tx),out=$('[data-tx-out]',tx);
  tx.classList.add('is-live');
  $$('.tx',tx).forEach(li=>{
    const b=document.createElement('button');b.type='button';b.className='chip';b.setAttribute('aria-pressed','false');
    b.textContent=$('.tx__name',li).textContent;b._li=li;
    b.addEventListener('click',()=>{b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');render()});
    const c=document.createElement('li');c.append(b);chips.append(c);
  });
  function render(){
    const on=$$('[aria-pressed=true]',chips).map(b=>b._li);
    out.hidden=!on.length;if(!on.length)return;
    const sk=new Set,jobs=new Set;
    on.forEach(li=>{$$('.tx__skills li',li).forEach(x=>sk.add(x.textContent));$$('.tx__jobs li',li).forEach(x=>jobs.add(x.textContent))});
    $('[data-tx-n]',out).textContent=sk.size;
    fill($('[data-tx-skills]',out),[...sk]);
    fill($('[data-tx-lines]',out),on.map(li=>$('.tx__line',li).textContent));
    fill($('[data-tx-jobs]',out),[...jobs]);
  }
}

/* 2. Raise calculator */
const rf=$('[data-raise]');
if(rf){
  const v=n=>Math.max(0,parseFloat((rf.elements[n].value||'').replace(/[^0-9.]/g,''))||0);
  const o=k=>$('[data-r-'+k+']',rf);
  function calc(){
    const hourly=rf.elements.per.value==='hour';
    rf.classList.toggle('is-yearly',!hourly);
    const mult=hourly?v('hrs')*52:1,diff=(v('new')-v('now'))*mult,bill=v('bill');
    const ok=diff>0;
    o('res').classList.toggle('is-empty',!ok);
    o('month').textContent=ok?'+'+usd(diff/12):'—';
    o('year').textContent=ok?usd(diff):'—';
    o('check').textContent=ok?usd(diff/26):'—';
    const r=bill?diff/bill:0;
    o('bill').textContent=!ok||!bill?'—':r>=12?'All 12':(r<1?r.toFixed(1):Math.floor(r))+(r>=1&&r<2?' month':' months');
    o('billnote').textContent=ok&&r>=12?'months of that bill, plus '+usd(diff-bill*12)+' spare':'of that bill, covered each year';
  }
  rf.addEventListener('input',calc);rf.addEventListener('submit',e=>{e.preventDefault();calc()});
  $('[data-r-demo]',rf).addEventListener('click',()=>{rf.elements.per.value='year';rf.elements.now.value='65000';rf.elements.new.value='80000';calc();rf.elements.new.focus()});
  calc();
}

/* 3. Resume vs. job keyword matcher: a plain word count, no AI */
const mf=$('[data-matcher]');
if(mf){
  const STOP=new Set(('a an and are as at be been being but by can could do does for from had has have he her his how i if in into is it its just may me more most must my no not of on or our out over own per she should so some such than that the their them then there these they this those through to too up us very was we were what when where which while who why will with would you your yours about above after again all also am any each few get got here like make making makes new now only other same able ability across apply applicant applicants applying candidate candidates company day days duties employer employee employees employment equal etc including include includes ideal job jobs looking opportunity opportunities position positions prefer preferred plus require required requirement requirements responsibilities responsible responsibility role roles seeking strong team teams work working works year years experience experienced excellent knowledge skill skills qualification qualifications qualified minimum least one two three four five well within without based both help join must-have nice want need needs using use used provide providing ensure perform performs other others hour hours week weekly time full part pay benefits salary per '+
  'please submit resume resumes cover letter apply today hiring hire hired').split(' '));
  const stem=w=>{w=w.length>4&&w.endsWith('ies')?w.slice(0,-3)+'y':w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w;return w.length>5&&w.endsWith('ing')?w.slice(0,-3):w.length>4&&w.endsWith('ed')?w.slice(0,-2):w.length>4&&w.endsWith('e')?w.slice(0,-1):w};
  const toks=t=>t.toLowerCase().replace(/[’']/g,'').split(/[^a-z0-9+#]+/).map(w=>w.replace(/^[+#]+/,'')).map(w=>(!w||w.length<2||/^\d+$/.test(w)||STOP.has(w))?null:w);
  function terms(text){
    const t=toks(text),uni=new Map,bi=new Map,show=new Map,first=new Map;
    t.forEach((w,i)=>{if(!w)return;const s=stem(w);uni.set(s,(uni.get(s)||0)+1);if(!show.has(s))show.set(s,w);if(!first.has(s))first.set(s,i);
      const n=t[i+1];if(n){const k=s+' '+stem(n);bi.set(k,(bi.get(k)||0)+1);if(!show.has(k))show.set(k,w+' '+n);if(!first.has(k))first.set(k,i)}});
    return {uni,bi,show,first};
  }
  function run(){
    const job=mf.elements.job.value.slice(0,20000),cv=mf.elements.cv.value.slice(0,20000),res=$('[data-m-out]',mf);
    const say=$('[data-m-say]',mf);
    if(job.trim().split(/\s+/).length<15||cv.trim().split(/\s+/).length<15){res.hidden=true;say.textContent='Paste at least a few lines of the job post and your resume, then press Compare.';return}
    const J=terms(job),R=terms(cv);
    let cand=[];
    J.bi.forEach((c,k)=>{if(c>=2)cand.push([k,c*2.2,c])});
    const inBi=new Map;cand.forEach(([k,,c])=>k.split(' ').forEach(s=>inBi.set(s,Math.max(inBi.get(s)||0,c))));
    J.uni.forEach((c,s)=>{if((inBi.get(s)||0)<c)cand.push([s,c,c])});
    cand.sort((a,b)=>b[1]-a[1]||J.first.get(a[0])-J.first.get(b[0]));
    const strong=cand.filter(c=>c[2]>1);cand=strong.concat(cand.filter(c=>c[2]<2).slice(0,Math.max(0,18-strong.length))).slice(0,24);
    const has=k=>k.includes(' ')?R.bi.has(k):R.uni.has(k);
    const hit=cand.filter(c=>has(c[0])),miss=cand.filter(c=>!has(c[0]));
    const pct=cand.length?Math.round(hit.length/cand.length*100):0;
    const lab=c=>J.show.get(c[0])+(c[2]>1?'  ×'+c[2]:'');
    fill($('[data-m-hit]',mf),hit.map(lab),'kw kw--hit');fill($('[data-m-miss]',mf),miss.map(lab),'kw kw--miss');
    $('[data-m-pct]',mf).textContent=pct+'%';
    $('[data-m-bar]',mf).style.setProperty('--pos',pct+'%');
    $('[data-m-tip]',mf).textContent=pct>=70?'Strong overlap. Check that the top words show up near the top of your resume.':pct>=40?'Some overlap. Look at the missing words: which ones are true about you but not written down yet?':'Low overlap. This job may need a resume written for it, or it may not be the right fit. Both are fine.';
    res.hidden=false;
    say.textContent=hit.length+' of '+cand.length+' key words from the job post are in your resume ('+pct+'%).';
  }
  mf.addEventListener('submit',e=>{e.preventDefault();run()});
  $('[data-m-clear]',mf).addEventListener('click',()=>{mf.reset();$('[data-m-out]',mf).hidden=true;$('[data-m-say]',mf).textContent='Cleared. Nothing was saved.'});
  $('[data-m-demo]',mf).addEventListener('click',()=>{
    mf.elements.job.value='Front Desk Coordinator\nWe are looking for a friendly front desk coordinator to greet patients, schedule appointments and answer phones. You will verify insurance, collect copays and keep patient records confidential. Strong customer service and scheduling skills required. Comfortable with electronic health records and Microsoft Excel. Bilingual Spanish a plus. Patient scheduling and insurance verification experience preferred. Must handle a busy phone line with patience.';
    mf.elements.cv.value='Cashier and shift lead, Corner Market, 2022 to now. Greeted customers, answered phones and handled cash and card payments. Trained four new cashiers. Kept the schedule for weekend shifts. Resolved customer complaints with patience. Volunteer, church food pantry: checked in families, kept sign-in records confidential. Skills: customer service, cash handling, Microsoft Excel, scheduling.';
    run();$('[data-m-say]',mf).textContent='Made-up example loaded. '+$('[data-m-say]',mf).textContent;
  });
}
})();

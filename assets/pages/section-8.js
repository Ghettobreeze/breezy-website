(function(){
  var input=document.querySelector('[data-s8-find]'), none=document.querySelector('[data-s8-none]');
  var items=[].slice.call(document.querySelectorAll('.s8-state'));
  if(input) input.addEventListener('input',function(){
    var q=input.value.trim().toLowerCase(), shown=0;
    items.forEach(function(d){
      var hit=!q||d.getAttribute('data-state').indexOf(q)>-1;
      d.hidden=!hit; if(hit) shown++;
      if(q&&hit&&shown===1&&d.getAttribute('data-state').indexOf(q)===0) d.open=true;
    });
    if(none) none.hidden=shown>0;
  });
  // open any folded section (or state) that contains the target of a link
  function openFor(id,scroll){
    var t=id&&document.getElementById(id); if(!t) return;
    var n=t; while(n){ if(n.tagName==='DETAILS') n.open=true; n=n.parentElement; }
    if(scroll) t.scrollIntoView({block:'start'});
  }
  function onHash(){ if(location.hash.length>1) openFor(decodeURIComponent(location.hash.slice(1)),true); }
  onHash(); window.addEventListener('hashchange',onHash);
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]'); if(!a) return;
    var id=a.getAttribute('href').slice(1); if(id) openFor(id,false);
  });
  // share
  var sb=document.querySelector('[data-s8-share]');
  if(sb) sb.addEventListener('click',function(){
    var url=location.origin+location.pathname, label=sb.querySelector('[data-s8-share-label]');
    var data={title:'Free Section 8 guide: open waitlists + how to apply',text:'Which Section 8 waiting lists are open, how to apply, and how to keep your voucher. Free.',url:url};
    if(navigator.share){ navigator.share(data).catch(function(){}); return; }
    try{ navigator.clipboard.writeText(url).then(function(){ if(label){ label.textContent='Link copied'; setTimeout(function(){label.textContent='Share this guide';},2500);} }); }catch(err){ prompt('Copy this link:',url); }
  });
  // print one checklist
  document.querySelectorAll('[data-s8-print]').forEach(function(b){
    b.addEventListener('click',function(){
      var box=document.getElementById(b.getAttribute('data-s8-print')); if(!box) return;
      var sec=box.closest('.s8-fold'); if(sec) sec.open=true;
      var w=window.open('','_blank','width=700,height=800'); if(!w){ window.print(); return; }
      w.document.write('<!doctype html><title>Section 8 documents checklist</title><style>body{font:16px/1.5 system-ui,sans-serif;padding:24px;color:#111}li{list-style:none;margin:.4rem 0}li::before{content:"\\2610  ";font-size:1.2em}</style>'+box.innerHTML.replace(/<button[\s\S]*?<\/button>/,'')+'<p style="margin-top:2rem;color:#555">From breezycareerservices.com/section-8</p>');
      w.document.close(); w.focus(); w.print();
    });
  });
  window.addEventListener('beforeprint',function(){ document.querySelectorAll('.s8-fold,.s8-state,.s8-q').forEach(function(d){d.open=true;}); });
})();

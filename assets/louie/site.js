(function(){
  if(window.EXPIRED)return;
  var CONFIG={
    premiere:null,              // set to e.g. '2027-01-10T19:00:00-06:00' once the date is confirmed
    bookingEmail:'breezycareerservices@gmail.com'  // swap to Louie's booking email once he picks one
  };
  var toastEl=document.getElementById('toast'),tt;
  function toast(m){toastEl.textContent=m;toastEl.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){toastEl.classList.remove('on')},2200)}
  function copy(text,msg){
    function fallback(){var t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();try{document.execCommand('copy');toast(msg)}catch(e){toast('Press and hold to copy')}t.remove()}
    if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){toast(msg)},fallback)}else fallback();
  }
  var sb=document.getElementById('shareBtn');
  if(sb)sb.addEventListener('click',function(){
    var d={title:'Louie Santana',text:'Louie Santana: rapper, actor and on-air personality. Loyalty Is A Lifestyle.',url:location.href.split('#')[0].split('?')[0]};
    if(navigator.share)navigator.share(d).catch(function(){});else copy(d.url,'Link copied');
  });
  document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){copy(document.getElementById(b.getAttribute('data-copy')).textContent.trim(),'Bio copied')})});
  var sel=document.getElementById('bType');
  if(sel)document.querySelectorAll('a[data-type]').forEach(function(a){a.addEventListener('click',function(){sel.value=a.getAttribute('data-type')})});
  if(CONFIG.premiere&&document.getElementById('count')){var target=new Date(CONFIG.premiere).getTime(),box=document.getElementById('count');
    var tick=function(){var ms=target-Date.now();if(ms<=0){box.hidden=true;return}box.hidden=false;
      box.querySelector('[data-u=d]').textContent=Math.floor(ms/864e5);box.querySelector('[data-u=h]').textContent=Math.floor(ms%864e5/36e5);box.querySelector('[data-u=m]').textContent=Math.floor(ms%36e5/6e4)};
    tick();setInterval(tick,30000)}
  var f=document.getElementById('bookForm'),err=document.getElementById('bErr');
  if(sel){try{var qt=new URLSearchParams(location.search).get('type');if(qt)sel.value=qt}catch(e){}}
  if(f)f.addEventListener('submit',function(e){e.preventDefault();
    var v=function(n){return (f.elements[n].value||'').trim()};
    if(!v('type')){err.textContent='Please choose what the booking is for.';f.elements.type.focus();return}
    if(!v('name')){err.textContent='Please add your name.';f.elements.name.focus();return}
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))){err.textContent='Please enter an email like name@example.com.';f.elements.email.focus();return}
    err.textContent='';
    var body=['Booking request for Louie Santana','','Type: '+v('type'),'Name: '+v('name'),'Company or event: '+(v('org')||'-'),'Email: '+v('email'),'Phone: '+(v('phone')||'-'),'Date: '+(v('date')||'-'),'City and venue: '+(v('where')||'-'),'','Details:',v('details')||'-'].join('\n');
    location.href='mailto:'+CONFIG.bookingEmail+'?subject='+encodeURIComponent('Louie Santana booking: '+v('type')+(v('date')?' ('+v('date')+')':''))+'&body='+encodeURIComponent(body);
    toast('Opening your email app');
  });
})();

(function(){document.querySelectorAll('.yt[data-yt]').forEach(function(box){var b=box.querySelector('.yt-play');if(!b)return;b.addEventListener('click',function(){var f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+box.getAttribute('data-yt')+'?autoplay=1&rel=0&playsinline=1';f.title=box.getAttribute('data-title')||'YouTube video';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;box.innerHTML='';box.appendChild(f)})})})();
(function(){var a=document.querySelector('.top nav a[aria-current=page]');if(a&&a.parentNode.scrollWidth>a.parentNode.clientWidth){a.parentNode.scrollLeft=a.offsetLeft-20}})();

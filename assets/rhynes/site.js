(function(){
if(window.EXPIRED)return;
var CONFIG={inviteEmail:'breezycareerservices@gmail.com'};
var t=document.getElementById('toast'),tt;function toast(m){t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},2200)}
function copy(x,m){function f(){var a=document.createElement('textarea');a.value=x;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast(m)}catch(e){}a.remove()}if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(x).then(function(){toast(m)},f);else f()}
document.querySelectorAll('[data-share]').forEach(function(b){b.addEventListener('click',function(){var d={title:'Mighty Mama & Mighty Son: Our Journey',text:'A story of love, faith and autism by Danielle Rhynes.',url:location.href.split('#')[0].split('?')[0]};if(navigator.share)navigator.share(d).catch(function(){});else copy(d.url,'Link copied')})});
document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){copy(document.getElementById(b.getAttribute('data-copy')).textContent.trim(),'Copied')})});
var a=document.querySelector('.top nav a[aria-current=page]');if(a&&a.parentNode.scrollWidth>a.parentNode.clientWidth)a.parentNode.scrollLeft=a.offsetLeft-20;
var nf=document.getElementById('notifyForm');if(nf)nf.addEventListener('submit',function(e){e.preventDefault();var em=nf.elements.email.value.trim(),ne=document.getElementById('nErr');if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ne.textContent='Please enter an email like name@example.com.';nf.elements.email.focus();return}ne.textContent='';location.href='mailto:'+CONFIG.inviteEmail+'?subject='+encodeURIComponent('Notify me: next Mighty Mama book')+'&body='+encodeURIComponent('Please let me know when Danielle Rhynes releases the next Mighty book.\n\nEmail: '+em);toast('Opening your email app')});
var cf=document.getElementById('joinForm');if(cf)cf.addEventListener('submit',function(e){e.preventDefault();var v=function(n){return(cf.elements[n].value||'').trim()},ce=document.getElementById('cErr');
if(!v('name')){ce.textContent='Please add your name.';cf.elements.name.focus();return}
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))){ce.textContent='Please enter an email like name@example.com.';cf.elements.email.focus();return}
ce.textContent='';var w=[].slice.call(cf.querySelectorAll('input[name=want]:checked')).map(function(x){return x.value});
var body=['I want to join the Mighty Mama community','','Name: '+v('name'),'Email: '+v('email'),'City or area: '+(v('area')||'-'),'I am: '+(v('role')||'-'),'Interested in: '+(w.join(', ')||'-'),'','Anything else:',v('more')||'-'].join('\n');
location.href='mailto:'+CONFIG.inviteEmail+'?subject='+encodeURIComponent('Join the community: '+v('name'))+'&body='+encodeURIComponent(body);toast('Opening your email app')});
var f=document.getElementById('inviteForm');if(!f)return;var err=document.getElementById('fErr'),sel=f.elements.type;
try{var q=new URLSearchParams(location.search).get('type');if(q)sel.value=q}catch(e){}
f.addEventListener('submit',function(e){e.preventDefault();var v=function(n){return(f.elements[n].value||'').trim()};
if(!v('type')){err.textContent='Please choose what you are inviting Danielle to.';sel.focus();return}
if(!v('name')){err.textContent='Please add your name.';f.elements.name.focus();return}
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))){err.textContent='Please enter an email like name@example.com.';f.elements.email.focus();return}
err.textContent='';var body=['Request for Danielle Rhynes','','Type: '+v('type'),'Name: '+v('name'),'Organization: '+(v('org')||'-'),'Email: '+v('email'),'Phone: '+(v('phone')||'-'),'Date: '+(v('date')||'-'),'City or online: '+(v('where')||'-'),'Number of copies (if ordering): '+(v('copies')||'-'),'','Details:',v('details')||'-'].join('\n');
location.href='mailto:'+CONFIG.inviteEmail+'?subject='+encodeURIComponent('Danielle Rhynes: '+v('type'))+'&body='+encodeURIComponent(body);toast('Opening your email app')});
})();
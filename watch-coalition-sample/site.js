document.documentElement.classList.add('js');
const m=document.querySelector('.menu'),n=document.getElementById('nav');
m.onclick=()=>m.setAttribute('aria-expanded',n.classList.toggle('open'));
// Hide dates that have passed (groups end at 8 PM Eastern), so old events never linger.
let f='',all=false;const more=document.querySelector('.all');
function show(){document.querySelectorAll('.evs').forEach(l=>{const max=+(l.dataset.max||(all?99:l.dataset.first));let k=0,left=0;
l.querySelectorAll('.ev').forEach(e=>{const d=e.dataset.d.split('-');const past=Date.now()>Date.UTC(d[0],d[1]-1,+d[2]+1,1);const fits=!past&&(!f||l.dataset.max||e.classList.contains(f)),ok=fits&&k<max;if(fits&&!ok)left++;e.hidden=!ok;if(ok)k++});
if(l.dataset.max)l.closest('.next').hidden=!k;else{document.querySelector('.none').hidden=k>0;more.hidden=!left}})}
show();if(more)more.onclick=()=>{all=true;show()};
document.querySelectorAll('.filter button').forEach(b=>b.onclick=()=>{f=b.dataset.f;document.querySelectorAll('.filter button').forEach(x=>x.setAttribute('aria-pressed',x===b));show()});

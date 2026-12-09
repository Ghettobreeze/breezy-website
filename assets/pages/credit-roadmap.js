/* Card balance (utilization) calculator for /credit-roadmap. Nothing leaves the page. */
(function(){
  var box=document.querySelector('[data-util]');if(!box)return;
  var rows=box.querySelector('[data-util-rows]'),out=box.querySelector('[data-util-out]'),n=0;
  function money(v){return '$'+Math.round(v).toLocaleString('en-US');}
  function add(){
    n++;var d=document.createElement('div');d.className='util__row';
    d.innerHTML='<span class="util__name">Card '+n+'</span>'+
      '<label>Limit<input type="number" inputmode="decimal" min="0" step="1" data-l placeholder="1000"></label>'+
      '<label>Balance<input type="number" inputmode="decimal" min="0" step="1" data-b placeholder="250"></label>';
    rows.appendChild(d);
  }
  function calc(){
    var L=0,B=0,cards=[];
    rows.querySelectorAll('.util__row').forEach(function(r,i){
      var l=parseFloat(r.querySelector('[data-l]').value)||0,b=parseFloat(r.querySelector('[data-b]').value)||0;
      if(l>0){L+=l;B+=b;cards.push({i:i+1,l:l,b:b});}
    });
    if(!L){out.innerHTML='<p>Enter a limit and balance to see your numbers.</p>';return;}
    var pct=B/L*100,cls=pct<10?'good':pct<30?'ok':'high';
    var h='<p class="util__big util__big--'+cls+'"><strong>'+pct.toFixed(1)+'%</strong> overall ('+money(B)+' of '+money(L)+')</p>';
    h+='<ul class="util__list">';
    cards.forEach(function(c){var p=c.b/c.l*100;h+='<li>Card '+c.i+': '+p.toFixed(0)+'%'+(p>=30?' · high, pay this one down first':'')+'</li>';});
    h+='</ul>';
    var to30=Math.max(0,B-L*0.3),to10=Math.max(0,B-L*0.1);
    if(to30>0)h+='<p>Pay down <strong>'+money(to30)+'</strong> before your statements close to get under 30%.</p>';
    if(to10>0)h+='<p>Pay down <strong>'+money(to10)+'</strong> to get under 10%, where very good scores live.</p>';
    else h+='<p>You\'re under 10%. Nice. Keep paying before the statement closes.</p>';
    out.innerHTML=h;
  }
  add();add();
  box.querySelector('[data-util-add]').addEventListener('click',function(){add();});
  rows.addEventListener('input',calc);
})();

/* Down payment calculator for /car-buying. Nothing leaves the page. */
(function(){
  var box=document.querySelector('[data-carcalc]');if(!box)return;
  var out=box.querySelector('[data-carcalc-out]');
  function v(k){var el=box.querySelector('[data-k="'+k+'"]');return Math.max(0,parseFloat(el.value)||0);}
  function money(x){return '$'+Math.round(x).toLocaleString('en-US');}
  function pay(P,apr,n){if(P<=0)return 0;var r=apr/1200;return r?P*r/(1-Math.pow(1+r,-n)):P/n;}
  function calc(){
    var price=v('price'),down=Math.min(v('down'),price),apr=v('apr'),n=v('term')||60,tp=v('pay'),bills=v('bills'),save=v('save'),ins=v('ins');
    if(!price){out.innerHTML='<p>Enter the car price to see your numbers.</p>';return;}
    var p0=pay(price,apr,n),p1=pay(price-down,apr,n);
    var i0=p0*n-price,i1=p1*n-(price-down),saved=Math.max(0,i0-i1);
    var left=save-down,monthsLeft=bills>0?left/bills:0;
    var total=p1+ins,share=tp?total/tp*100:0,slack=tp-bills-total;
    var h='<div class="carcalc__cards">';
    h+='<div class="carcalc__card"><span>Your payment</span><strong>'+money(p1)+'/mo</strong><em>'+money(p0)+'/mo with $0 down</em></div>';
    h+='<div class="carcalc__card"><span>Total interest</span><strong>'+money(i1)+'</strong><em>'+money(i0)+' with $0 down</em></div>';
    h+='<div class="carcalc__card"><span>Your down payment saves</span><strong>'+money(saved)+'</strong><em>in interest over '+n+' months</em></div>';
    h+='<div class="carcalc__card"><span>Savings left after</span><strong class="'+(left<bills?'bad':'')+'">'+money(left)+'</strong><em>'+(bills?'about '+monthsLeft.toFixed(1)+' months of bills':'add your bills to compare')+'</em></div>';
    h+='</div><ul class="carcalc__notes">';
    if(tp){
      h+='<li>Payment plus insurance is <strong>'+share.toFixed(0)+'%</strong> of your take-home pay'+(share>20?', <strong>over our 20% ceiling</strong> before gas and repairs.':share>15?', above our 15% comfort line once you add gas and repairs.':', a comfortable share. Remember gas and repairs on top.')+'</li>';
      h+='<li>After the car and your other bills, you\'d have about <strong>'+money(slack)+'</strong> a month left'+(slack<200?'. That\'s tight.':'.')+'</li>';
    }
    if(bills&&left<bills)h+='<li><strong>This down payment leaves you with less than a month of bills saved.</strong> Consider putting less down, or a cheaper car.</li>';
    if(down>0&&apr<10&&bills&&left<bills*3)h+='<li>At '+apr+'%, your '+money(down)+' down only saves '+money(saved)+'. Keeping more of it in savings may be worth more to you.</li>';
    if(apr>=15&&down>0&&left>=bills)h+='<li>At '+apr+'%, money down pays off well, and you\'d still keep a cushion. That\'s a reasonable use of savings.</li>';
    if(apr>=15)h+='<li>At this rate, a better rate is your biggest win. Try a credit union pre-approval, and see our <a href="/credit-roadmap">credit roadmap</a>.</li>';
    if(n>=72)h+='<li>'+n+' months is a long loan. You\'ll likely owe more than the car is worth for a long time.</li>';
    h+='</ul>';
    out.innerHTML=h;
  }
  box.addEventListener('input',calc);box.addEventListener('change',calc);calc();
})();

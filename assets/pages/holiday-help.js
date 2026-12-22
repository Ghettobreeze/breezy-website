(function(){
  var list=document.querySelector('.hh-tabs');if(!list)return;
  var tabs=[].slice.call(list.querySelectorAll('[role="tab"]'));
  function show(t,focus){tabs.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;var p=document.getElementById(x.getAttribute('aria-controls'));if(p)p.hidden=!on});if(focus)t.focus()}
  // Open today's tab automatically (Central time)
  var d;try{d=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'numeric',day:'numeric'}).format(new Date())}catch(e){d=''}
  var start=tabs[0];if(d==='12/24')start=tabs[1];else if(d==='12/25')start=tabs[3];
  show(start,false);
  tabs.forEach(function(t,i){
    t.addEventListener('click',function(){show(t,false)});
    t.addEventListener('keydown',function(e){var k=e.key,j=i;if(k==='ArrowRight')j=(i+1)%tabs.length;else if(k==='ArrowLeft')j=(i-1+tabs.length)%tabs.length;else if(k==='Home')j=0;else if(k==='End')j=tabs.length-1;else return;e.preventDefault();show(tabs[j],true)});
  });
})();

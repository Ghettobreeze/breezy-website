(function(){
  var input=document.querySelector('[data-s8-find]'), none=document.querySelector('[data-s8-none]');
  if(!input) return;
  var items=[].slice.call(document.querySelectorAll('.s8-state'));
  input.addEventListener('input',function(){
    var q=input.value.trim().toLowerCase(), shown=0;
    items.forEach(function(d){
      var hit=!q||d.getAttribute('data-state').indexOf(q)>-1;
      d.hidden=!hit; if(hit) shown++;
      if(q&&hit&&shown===1&&d.getAttribute('data-state').indexOf(q)===0) d.open=true;
    });
    none.hidden=shown>0;
  });
  function openHash(){if(location.hash.indexOf('#s8-')===0){var t=document.getElementById(location.hash.slice(1)); if(t&&t.tagName==='DETAILS'){t.open=true;t.scrollIntoView({block:'start'});}}}
  openHash(); window.addEventListener('hashchange',openHash);
  window.addEventListener('beforeprint',function(){items.forEach(function(d){d.open=true;});});
})();

/* page: home. The "stretch our font" toy in the Built by Breezy section. Runs only in the browser; nothing is sent. */
(function () {
  var box = document.querySelector('[data-stretch]'); if (!box) return;
  var input = box.querySelector('[data-stretch-input]'), word = box.querySelector('[data-stretch-word]');
  if (!input || !word) return;
  function set() { word.style.setProperty('--w', input.value + '%'); }
  input.addEventListener('input', set); set();
})();

// Design I, Industry page: badge text and the mobile sticky Meet & Greet bar.
// (Numbers count-up, burger menu, dropdowns and FAQ accordions come from site.js, design-d.js and design-h.js.)
(function () {
  var mock = document.querySelector('[data-h-mock]');
  if (mock) mock.textContent = 'DESIGN I · Industry page · internal mockup';

  var bar = document.querySelector('[data-hi-bar]');
  var cta = document.querySelector('[data-hi-hero-cta]');
  var close = document.querySelector('[data-hi-close]');
  if (!bar || !cta || !close) return;
  var narrow = window.matchMedia('(max-width: 760px)');
  var ticking = false;
  function update() {
    ticking = false;
    var on = narrow.matches &&
      cta.getBoundingClientRect().bottom < 0 &&                    // hero button scrolled away
      close.getBoundingClientRect().top > window.innerHeight * 0.85; // closing block not reached yet
    bar.classList.toggle('is-on', on);
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  update();
})();

document.querySelectorAll('.lang [data-l]').forEach(function(b){
  b.addEventListener('click', function(){ setLanguage(b.getAttribute('data-l')); });
});
function setLanguage(l){
  document.documentElement.lang = l;
  try { localStorage.setItem('lang', l); } catch(e){}
  window.dispatchEvent(new Event('resize'));   /* link widths changed: re-measure the bar */
}

/* The big name scrolls with the page while shrinking, then docks in the
   top bar (left edge of the text column) and stays there. */
(function(){
  var name = document.getElementById('name'),
      bar  = document.querySelector('header.site'),
      brand = document.getElementById('brand'),
      dist, scaleEnd;

  /* zero-size markers sitting on the text baseline, used to align baselines exactly */
  function marker(parent){
    var m = document.createElement('span');
    m.setAttribute('aria-hidden','true');
    m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
    parent.appendChild(m); return m;
  }
  var nameMark = marker(name.querySelector('a')),
      navMark  = marker(document.querySelector('nav.links a'));

  function measure(){
    name.style.transform = 'none';
    var r = name.getBoundingClientRect(),
        sy = window.scrollY,
        C = r.top + sy + r.height/2,                       /* transform origin (vertical centre), page coords */
        B = nameMark.getBoundingClientRect().top + sy,     /* name baseline, page coords */
        NB = navMark.getBoundingClientRect().top;          /* nav baseline, viewport coords (bar is sticky at top) */
    /* shrink the serif name to the width of the monospace name in the bar, then cross-fade */
    scaleEnd = Math.min(1, brand.getBoundingClientRect().width / r.width);
    /* scroll position at which the scaled name's baseline meets the nav baseline */
    dist = Math.max(1, C + scaleEnd * (B - C) - NB);
    update();
  }
  function update(){
    var y = window.scrollY,
        p = Math.min(1, Math.max(0, y / dist)),
        s = 1 + (scaleEnd - 1) * p,
        pin = Math.max(0, y - dist);                     /* keep it in the bar once docked */
    var FADE = 40,                                      /* once docked, cross-fade serif → mono over the next 40px */
        q = Math.min(1, Math.max(0, (y - dist) / FADE));
    name.style.transform = 'translate3d(0,' + pin + 'px,0) scale(' + s + ')';
    name.style.opacity = 1 - q;
    name.style.visibility = q >= 1 ? 'hidden' : '';
    brand.style.opacity = q;
    bar.classList.toggle('docked', q >= 1);
  }
  var ticking = false;
  window.addEventListener('scroll', function(){
    if (!ticking){ ticking = true; requestAnimationFrame(function(){ update(); ticking = false; }); }
  }, {passive:true});
  window.addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);
  measure();
})();

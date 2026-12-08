/* js/ui/tabmotion.js — gerak tab bawah (HANYA tampilan): penanda yang meluncur & meregang antar-tab, ikon memantul,
   riak sentuhan, dan arah geser layar. Tidak menyentuh data, rute, atau jadwal belajar; bila gagal, tampilan tetap utuh (CSS saja). */
(function () {
  'use strict';
  try {
    var bar = document.getElementById('tabbar'), main = document.getElementById('screens');
    if (!bar || !main) return;
    var glide = document.createElement('span'), cur = null, anim = null;
    var calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    glide.className = 'tab-glide'; glide.setAttribute('aria-hidden', 'true');

    function tabs() { return Array.prototype.slice.call(bar.querySelectorAll('.tab')); }
    function active() { return bar.querySelector('.tab[aria-current="page"]'); }
    function box(t) { return { x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }; }
    function T(x, y, s) { return 'translate(' + x + 'px,' + y + 'px)' + (s ? ' scale(' + s + ')' : ''); }
    function put(b) {                                   // taruh penanda tanpa gerakan
      if (anim) { anim.cancel(); anim = null; }
      glide.style.width = b.w + 'px'; glide.style.height = b.h + 'px'; glide.style.transform = T(b.x, b.y);
    }
    function glideTo(to) {                              // luncur dari posisi saat ini (juga bila tombol ditekan di tengah gerakan)
      var m = window.DOMMatrixReadOnly ? new DOMMatrixReadOnly(getComputedStyle(glide).transform) : null;
      if (!m || !glide.animate) return put(to);
      var dx = to.x - m.e, dy = to.y - m.f, vert = Math.abs(dy) > Math.abs(dx);
      if (anim) anim.cancel();
      if (!dx && !dy) return put(to);
      glide.style.width = to.w + 'px'; glide.style.height = to.h + 'px';
      var me = anim = glide.animate([
        { transform: T(m.e, m.f), easing: 'cubic-bezier(.45,0,.55,1)' },
        { transform: T(m.e + dx / 2, m.f + dy / 2, vert ? '.9,1.22' : '1.24,.9'), offset: 0.4, easing: 'cubic-bezier(.2,1.2,.4,1)' },
        { transform: T(to.x, to.y) }
      ], { duration: 520 });
      glide.style.transform = T(to.x, to.y);
      me.onfinish = function () { if (anim === me) anim = null; };
    }
    function pop(t) {                                   // ikon & label memantul di tab yang baru aktif
      t.classList.remove('tab-pop'); void t.offsetWidth; t.classList.add('tab-pop');
      setTimeout(function () { t.classList.remove('tab-pop'); }, 700);
    }
    function sync() {
      var t = active(); if (!t) return;
      if (!glide.parentNode) { bar.insertBefore(glide, bar.firstChild); bar.classList.add('has-glide'); }
      var b = box(t);
      if (!cur || calm.matches || !t.offsetWidth) put(b);
      else if (t !== cur) { glideTo(b); pop(t); }
      cur = t;
    }
    function relayout() { var t = active(); if (t && glide.parentNode) put(box(t)); }

    new MutationObserver(sync).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(bar); else window.addEventListener('resize', relayout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

    // arah geser layar mengikuti urutan tab; dipasang sebelum rute di app.js berjalan
    window.addEventListener('hashchange', function () {
      var m = /^#\/([a-z]+)/.exec(location.hash), id = m ? m[1] : 'home', all = tabs(), j = all.indexOf(active()), i = -1;
      all.forEach(function (t, k) { if (t.getAttribute('data-tab') === id) i = k; });
      if (i >= 0 && j >= 0 && i !== j) main.setAttribute('data-dir', i > j ? 'r' : 'l');
    });

    // riak sentuhan dari titik jari
    bar.addEventListener('pointerdown', function (e) {
      var t = e.target.closest ? e.target.closest('.tab') : null;
      if (!t || calm.matches) return;
      var r = t.getBoundingClientRect(), s = document.createElement('span');
      s.className = 'tab-ripple'; s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px';
      t.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 700);
    }, { passive: true });
  } catch (e) { /* gerak hanyalah hiasan: abaikan kegagalan */ }
})();

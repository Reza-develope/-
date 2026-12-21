/* =====================================================================
   js/ui/createdeck-ux.js — micro-interaksi Create Deck. Hanya perilaku tampilan; tidak menyentuh data, penyimpanan, atau FSRS.
   • Kolom yang difokus digeser ke area yang tidak tertutup papan ketik Android maupun bilah format (visualViewport).
   • Transisi halus saat pratinjau berpindah antara sisi Depan dan Belakang (kelas cd-swap, gaya di css/createdeck.css).
   ===================================================================== */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc) return;
  var timer = 0;
  var calm = function () { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); };

  doc.addEventListener('focusin', function (e) {
    var t = e.target, box = t && t.closest && t.closest('.my-form .field, .my-form .tag-box');
    if (!box) return;
    clearTimeout(timer);
    timer = setTimeout(function () {                                  // tunggu papan ketik selesai naik
      if (!box.isConnected) return;
      var vv = root.visualViewport, bar = box.closest('.my-form').querySelector('.rte-bar');
      var off = vv ? vv.offsetTop : 0, view = vv ? vv.height : root.innerHeight;
      var top = off + 64, bottom = off + view - (bar ? bar.offsetHeight : 0) - 24;
      var r = box.getBoundingClientRect();
      if (r.top < top || r.bottom > bottom) box.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    }, 320);
  });

  doc.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.cp-seg button');
    if (!b) return;
    var st = b.closest('.cp') && b.closest('.cp').querySelector('.cp-stage');
    if (!st) return;
    st.classList.remove('cd-swap'); void st.offsetWidth; st.classList.add('cd-swap');
    setTimeout(function () { st.classList.remove('cd-swap'); }, 260);
  });
})(window);

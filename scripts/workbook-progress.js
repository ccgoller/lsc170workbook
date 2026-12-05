/* Site-wide Reading Progress Bar — pinned under #quarto-header (or top: 0 when hidden) */
(function () {
  'use strict';

  function initSiteReadingProgress() {
    if (document.getElementById('lsc-reading-progress')) return;

    var bar = document.createElement('div');
    bar.id = 'lsc-reading-progress';
    bar.className = 'lsc-reading-progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Page reading progress');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', '0');

    var fill = document.createElement('div');
    fill.className = 'lsc-reading-progress-fill';
    bar.appendChild(fill);
    document.body.appendChild(bar);

    var header = document.getElementById('quarto-header');

    function update() {
      var topPx = 0;
      if (header && !header.classList.contains('headroom--unpinned')) {
        var rect = header.getBoundingClientRect();
        if (rect.bottom > 0) topPx = Math.max(0, Math.round(rect.bottom));
      }
      bar.style.top = topPx + 'px';

      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))) : 100;
      fill.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(pct));
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    if (header && window.MutationObserver) {
      new MutationObserver(update).observe(header, { attributes: true, attributeFilter: ['class'] });
    }
    update();
  }

  if (document.readyState !== 'loading') initSiteReadingProgress();
  else document.addEventListener('DOMContentLoaded', initSiteReadingProgress);
})();

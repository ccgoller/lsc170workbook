/* Site-wide Reading Progress Bar + Per-Page / Per-Section PDF Links */
(function () {
  'use strict';

  function getPageInfo() {
    var path = window.location.pathname || '';
    var file = path.split('/').pop() || 'index.html';
    if (!file || file.indexOf('.html') === -1) file = 'index.html';
    var stem = file.replace(/\.html$/, '');

    var sectionPdf = null;
    var sectionLabel = null;
    if (/^module-[1-7]$/.test(stem)) {
      sectionPdf = 'pdfs/section-1-malaria.pdf';
      sectionLabel = 'Section 1 PDF';
    } else if (/^sandfly-(intro|module-[1-7])$/.test(stem)) {
      sectionPdf = 'pdfs/section-2-sandflies.pdf';
      sectionLabel = 'Section 2 PDF';
    }

    return {
      stem: stem,
      pagePdf: 'pdfs/' + stem + '.pdf',
      sectionPdf: sectionPdf,
      sectionLabel: sectionLabel
    };
  }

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

  function initPdfLinks() {
    var info = getPageInfo();

    // 1. Add per-page and per-section PDF links to the page header
    var header = document.getElementById('title-block-header');
    if (header && !document.getElementById('lsc-pdf-actions')) {
      var wrap = document.createElement('div');
      wrap.id = 'lsc-pdf-actions';
      wrap.className = 'lsc-pdf-actions';

      var pageLink = document.createElement('a');
      pageLink.className = 'lsc-pdf-btn';
      pageLink.href = info.pagePdf;
      pageLink.setAttribute('download', '');
      pageLink.innerHTML = '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i> Download Page PDF';
      wrap.appendChild(pageLink);

      if (info.sectionPdf) {
        var secLink = document.createElement('a');
        secLink.className = 'lsc-pdf-btn';
        secLink.href = info.sectionPdf;
        secLink.setAttribute('download', '');
        secLink.innerHTML = '<i class="bi bi-journal-arrow-down" aria-hidden="true"></i> Download ' + info.sectionLabel;
        wrap.appendChild(secLink);
      }

      header.appendChild(wrap);
    }

    // 2. Also add to the navbar Download dropdown
    var downloadToggle = document.getElementById('quarto-navigation-tool-dropdown-0');
    if (downloadToggle && downloadToggle.nextElementSibling) {
      var menu = downloadToggle.nextElementSibling;
      if (!menu.querySelector('.lsc-nav-page-pdf')) {
        var liPage = document.createElement('li');
        liPage.innerHTML =
          '<a class="dropdown-item quarto-navbar-tools-item lsc-nav-page-pdf" href="' + info.pagePdf + '" download>' +
          '<i class="bi bi-file-earmark-pdf pe-1" aria-hidden="true"></i>Download This Page (PDF)</a>';
        menu.insertBefore(liPage, menu.firstChild);

        if (info.sectionPdf) {
          var liSec = document.createElement('li');
          liSec.innerHTML =
            '<a class="dropdown-item quarto-navbar-tools-item" href="' + info.sectionPdf + '" download>' +
            '<i class="bi bi-journal-arrow-down pe-1" aria-hidden="true"></i>Download ' + info.sectionLabel + '</a>';
          menu.insertBefore(liSec, liPage.nextSibling);
        }
      }
    }
  }

  function initAll() {
    initSiteReadingProgress();
    initPdfLinks();
  }

  if (document.readyState !== 'loading') initAll();
  else document.addEventListener('DOMContentLoaded', initAll);
})();

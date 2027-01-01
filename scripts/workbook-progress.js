/* Site-wide Reading Progress Bar, PDF & Slide Links, Active Nav, Mobile Menu/TOC & Table A11y */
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
      file: file,
      stem: stem,
      pagePdf: 'pdfs/' + stem + '.pdf',
      // every page has a slide deck except the page that lists the decks
      slides: stem === 'slides' ? null : 'slides/' + stem + '.html',
      sectionPdf: sectionPdf,
      sectionLabel: sectionLabel
    };
  }

  function resolveBasename(href) {
    if (!href) return '';
    try {
      var u = new URL(href, window.location.href);
      var parts = (u.pathname || '').split('/');
      var last = parts.pop() || 'index.html';
      if (!last || last.indexOf('.html') === -1) return 'index.html';
      return last;
    } catch (e) {
      return '';
    }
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

  function relabelItemText(link, newText) {
    var icon = link.querySelector('i');
    link.textContent = '';
    if (icon) {
      link.appendChild(icon);
      link.appendChild(document.createTextNode(' ' + newText));
    } else {
      link.textContent = newText;
    }
  }

  function initPdfLinks() {
    var info = getPageInfo();

    // 1. Add slide deck, per-page PDF and per-section PDF links to the page header
    var header = document.getElementById('title-block-header');
    if (header && !document.getElementById('lsc-pdf-actions')) {
      var wrap = document.createElement('div');
      wrap.id = 'lsc-pdf-actions';
      wrap.className = 'lsc-pdf-actions';

      if (info.slides) {
        var slidesLink = document.createElement('a');
        slidesLink.className = 'lsc-pdf-btn';
        slidesLink.href = info.slides;
        slidesLink.innerHTML = '<i class="bi bi-easel" aria-hidden="true"></i> View Slides';
        wrap.appendChild(slidesLink);
      }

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

    // 2. Also add to the navbar Download dropdown and clarify full-book labels
    var downloadToggle = document.getElementById('quarto-navigation-tool-dropdown-0');
    if (downloadToggle && downloadToggle.nextElementSibling) {
      var menu = downloadToggle.nextElementSibling;
      var existingItems = menu.querySelectorAll('a.dropdown-item');
      for (var i = 0; i < existingItems.length; i++) {
        var item = existingItems[i];
        var label = (item.textContent || '').trim();
        if (label === 'Download PDF') {
          relabelItemText(item, 'Download Full Book (PDF)');
        } else if (label === 'Download ePub' || label === 'Download EPUB') {
          relabelItemText(item, 'Download Full Book (EPUB)');
        }
      }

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

        if (info.slides) {
          var liSlides = document.createElement('li');
          liSlides.innerHTML =
            '<a class="dropdown-item quarto-navbar-tools-item" href="' + info.slides + '">' +
            '<i class="bi bi-easel pe-1" aria-hidden="true"></i>View Slides for This Page</a>';
          menu.insertBefore(liSlides, menu.firstChild);
        }
      }
    }
  }

  function initActiveNav() {
    var currentFile = getPageInfo().file;
    var links = document.querySelectorAll('.navbar .nav-link, .navbar .dropdown-item');
    for (var i = 0; i < links.length; i++) {
      links[i].classList.remove('active', 'lsc-nav-parent-active');
      links[i].removeAttribute('aria-current');
    }

    for (var j = 0; j < links.length; j++) {
      var el = links[j];
      if (el.classList.contains('dropdown-toggle') || el.getAttribute('data-bs-toggle') === 'dropdown') continue;
      var href = el.getAttribute('href');
      if (!href || href === '#' || href.slice(-1) === '#' || href.indexOf('javascript:') === 0) continue;
      if (resolveBasename(href) === currentFile) {
        el.classList.add('active');
        el.setAttribute('aria-current', 'page');
        var parentMenu = el.closest('.dropdown-menu');
        if (parentMenu) {
          var parentLi = parentMenu.closest('.nav-item.dropdown');
          var toggle = parentLi ? parentLi.querySelector(':scope > .nav-link') : null;
          if (toggle) toggle.classList.add('lsc-nav-parent-active');
        }
      }
    }
  }

  function initMobileNavDismiss() {
    var collapse = document.getElementById('navbarCollapse');
    var header = document.getElementById('quarto-header');
    var toggler = document.querySelector('.navbar .navbar-toggler');
    if (!collapse || !toggler) return;

    function closeCollapse(restoreFocus) {
      if (!collapse.classList.contains('show')) return;
      if (window.bootstrap && window.bootstrap.Collapse) {
        window.bootstrap.Collapse.getOrCreateInstance(collapse).hide();
      } else {
        toggler.click();
      }
      if (restoreFocus) toggler.focus();
    }

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!collapse.classList.contains('show')) return;
      if (collapse.querySelector('.dropdown-menu.show')) return;
      closeCollapse(true);
    });

    document.addEventListener('click', function (e) {
      if (!collapse.classList.contains('show')) return;
      if (header && header.contains(e.target)) return;
      closeCollapse(false);
    });
  }

  function stripIds(node) {
    if (node.removeAttribute) node.removeAttribute('id');
    var withIds = node.querySelectorAll ? node.querySelectorAll('[id]') : [];
    for (var i = 0; i < withIds.length; i++) {
      withIds[i].removeAttribute('id');
    }
  }

  function initMobileToc() {
    var toc = document.getElementById('TOC');
    if (!toc || document.querySelector('.lsc-mobile-toc')) return;
    var list = toc.querySelector('ul');
    var links = toc.querySelectorAll('a[href*="#"]');
    if (!list || !links.length) return;

    var main = document.getElementById('quarto-document-content');
    var titleHeader = document.getElementById('title-block-header');
    if (!main) return;

    var nav = document.createElement('nav');
    nav.className = 'lsc-mobile-toc';
    nav.setAttribute('aria-label', 'On this page');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lsc-mobile-toc-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'lsc-mobile-toc-body');
    btn.innerHTML = '<span>On this page</span><i class="bi bi-chevron-down lsc-mobile-toc-icon" aria-hidden="true"></i>';

    var body = document.createElement('div');
    body.id = 'lsc-mobile-toc-body';
    body.className = 'lsc-mobile-toc-body';
    body.hidden = true;

    var clonedList = list.cloneNode(true);
    clonedList.classList.remove('collapse');
    var nestedCollapsed = clonedList.querySelectorAll('ul.collapse');
    for (var c = 0; c < nestedCollapsed.length; c++) {
      nestedCollapsed[c].classList.remove('collapse');
    }
    stripIds(clonedList);
    body.appendChild(clonedList);

    nav.appendChild(btn);
    nav.appendChild(body);

    function setOpen(open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      body.hidden = !open;
    }

    btn.addEventListener('click', function () {
      setOpen(body.hidden);
    });

    body.addEventListener('click', function (e) {
      if (e.target.closest('a[href*="#"]')) {
        setOpen(false);
      }
    });

    if (titleHeader && titleHeader.parentNode === main) {
      main.insertBefore(nav, titleHeader.nextSibling);
    } else {
      main.insertBefore(nav, main.firstChild);
    }
  }

  function findTableLabel(table) {
    var cap = table.querySelector('caption');
    if (cap && cap.textContent.trim()) return cap.textContent.trim();

    var node = table.parentElement && table.parentElement !== document.getElementById('quarto-document-content')
      ? table.parentElement
      : table;
    while (node) {
      var prev = node.previousElementSibling;
      while (prev) {
        if (/^H[2-4]$/.test(prev.tagName) && prev.textContent.trim()) {
          return prev.textContent.trim() + ' table';
        }
        prev = prev.previousElementSibling;
      }
      if (node.id === 'quarto-document-content') break;
      node = node.parentElement;
    }
    return 'Data table';
  }

  function initTablesAndNavA11y() {
    var main = document.getElementById('quarto-document-content');
    if (main) {
      var tables = main.querySelectorAll('table');
      for (var i = 0; i < tables.length; i++) {
        var table = tables[i];
        if (!table.rows || table.rows.length === 0) continue;
        var ths = table.querySelectorAll('thead th');
        for (var j = 0; j < ths.length; j++) {
          if (!ths[j].hasAttribute('scope')) {
            ths[j].setAttribute('scope', 'col');
          }
        }
        if (!table.closest('.lsc-table-wrap') && !table.closest('.table-responsive')) {
          var wrap = document.createElement('div');
          wrap.className = 'lsc-table-wrap';
          wrap.setAttribute('tabindex', '0');
          wrap.setAttribute('role', 'region');
          wrap.setAttribute('aria-label', findTableLabel(table));
          table.parentNode.insertBefore(wrap, table);
          wrap.appendChild(table);
        }
      }
    }

    var pageNavLinks = document.querySelectorAll('.page-navigation a[aria-label]');
    for (var k = 0; k < pageNavLinks.length; k++) {
      var raw = pageNavLinks[k].getAttribute('aria-label');
      if (raw && raw.indexOf('*') !== -1) {
        pageNavLinks[k].setAttribute('aria-label', raw.replace(/\*/g, ''));
      }
    }
  }

  function initAll() {
    initSiteReadingProgress();
    initPdfLinks();
    initActiveNav();
    initMobileNavDismiss();
    initMobileToc();
    initTablesAndNavA11y();
  }

  if (document.readyState !== 'loading') initAll();
  else document.addEventListener('DOMContentLoaded', initAll);
})();

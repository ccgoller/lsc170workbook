/* ==========================================================================
   Delftia Background Chapter — Simplified Interactive Helpers
   Aligned with go.ncsu.edu/lsc170 (helpers.js style + Quarto in-text citations)
   - Sticky reading progress bar + Chapter to-do checklist progress bar
   - Cell blueprint toggles, discovery timeline, 6-species filter,
     gold biomineralization assay (<canvas>), .quiz-q knowledge checks,
     and localStorage reflection notes
   ========================================================================== */
(function () {
  'use strict';

  var TODO_KEYS = [
    'dlf-todo-cell',
    'dlf-todo-timeline',
    'dlf-todo-species',
    'dlf-todo-gold',
    'dlf-todo-quiz'
  ];

  var markTodoComplete = function () {};

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    initReadingProgress();
    initTodoChecklist();
    initAnatomyExplorer();
    initTimeline();
    initSpeciesFilter();
    initGoldSimulator();
    initQuizFromDom();
    initReflectionNotes();
  });

  /* 1. Sticky Reading Progress Bar (pinned directly under #quarto-header) */
  function initReadingProgress() {
    var bar  = document.getElementById('dlf-reading-progress');
    var fill = document.getElementById('dlf-reading-progress-fill');
    var header = document.getElementById('quarto-header');
    if (!bar || !fill) return;

    function syncPositionAndProgress() {
      var topPx = 0;
      if (header) {
        var rect = header.getBoundingClientRect();
        if (rect.bottom > 0) topPx = Math.max(0, Math.round(rect.bottom));
      }
      bar.style.setProperty('--dlf-header-bottom', topPx + 'px');

      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))) : 0;
      fill.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(pct));
    }

    window.addEventListener('scroll', syncPositionAndProgress, { passive: true });
    window.addEventListener('resize', syncPositionAndProgress, { passive: true });
    syncPositionAndProgress();
  }

  /* 2. Chapter To-Do List + Visual Completion Progress Bar */
  function initTodoChecklist() {
    var checkboxes = Array.prototype.slice.call(document.querySelectorAll('.dlf-todo-cb'));
    var statusEl   = document.getElementById('dlf-todo-status');
    var barEl      = document.getElementById('dlf-todo-bar');
    var fillEl     = document.getElementById('dlf-todo-bar-fill');
    var resetBtn   = document.getElementById('dlf-todo-reset');
    if (!checkboxes.length) return;

    function updateProgress() {
      var done = checkboxes.filter(function (cb) { return cb.checked; }).length;
      var total = checkboxes.length;
      var pct = Math.round((done / total) * 100);
      if (statusEl) {
        statusEl.textContent = done + ' of ' + total + ' complete (' + pct + '%)';
      }
      if (fillEl) fillEl.style.width = pct + '%';
      if (barEl) barEl.setAttribute('aria-valuenow', String(pct));
    }

    checkboxes.forEach(function (cb) {
      var key = cb.getAttribute('data-todo-key');
      try {
        if (key && localStorage.getItem(key) === '1') cb.checked = true;
      } catch (e) {}

      cb.addEventListener('change', function () {
        try {
          if (key) localStorage.setItem(key, cb.checked ? '1' : '0');
        } catch (e) {}
        updateProgress();
      });
    });

    markTodoComplete = function (key) {
      checkboxes.forEach(function (cb) {
        if (cb.getAttribute('data-todo-key') === key && !cb.checked) {
          cb.checked = true;
          try { localStorage.setItem(key, '1'); } catch (e) {}
          updateProgress();
        }
      });
    };

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        checkboxes.forEach(function (cb) {
          cb.checked = false;
          var key = cb.getAttribute('data-todo-key');
          try { if (key) localStorage.removeItem(key); } catch (e) {}
        });
        updateProgress();
      });
    }

    updateProgress();
  }

  /* Helper: WAI-ARIA horizontal tablist keyboard navigation */
  function wireTablistKeyboard(tabs, activateFn) {
    var list = Array.prototype.slice.call(tabs);
    list.forEach(function (tab, i) {
      tab.addEventListener('keydown', function (e) {
        var nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (i + 1) % list.length;
        else if (e.key === 'ArrowLeft') nextIdx = (i - 1 + list.length) % list.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = list.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          list[nextIdx].focus();
          activateFn(list[nextIdx]);
        }
      });
    });
  }

  /* 3. Cell Blueprint Explorer */
  function initAnatomyExplorer() {
    var buttons  = document.querySelectorAll('[data-anatomy-part]');
    var hotspots = document.querySelectorAll('.dlf-hotspot');
    var panels   = document.querySelectorAll('.dlf-anatomy-panel');
    if (!buttons.length || !panels.length) return;

    function selectPart(key, userTriggered) {
      buttons.forEach(function (btn) {
        var active = btn.getAttribute('data-anatomy-part') === key;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      hotspots.forEach(function (hs) {
        hs.classList.toggle('is-active', hs.getAttribute('data-anatomy-target') === key);
      });
      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-part') !== key;
      });
      if (userTriggered) markTodoComplete(TODO_KEYS[0]);
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectPart(btn.getAttribute('data-anatomy-part'), true);
      });
    });

    hotspots.forEach(function (hs) {
      hs.addEventListener('click', function () {
        selectPart(hs.getAttribute('data-anatomy-target'), true);
      });
    });

    selectPart('delftibactin', false);
  }

  /* 4. Discovery Timeline (WAI-ARIA Tablist + Steppers) */
  function initTimeline() {
    var steps   = Array.prototype.slice.call(document.querySelectorAll('.dlf-timeline-step'));
    var panels  = Array.prototype.slice.call(document.querySelectorAll('.dlf-timeline-panel'));
    var prevBtn = document.getElementById('dlf-tl-prev');
    var nextBtn = document.getElementById('dlf-tl-next');
    var counter = document.getElementById('dlf-tl-counter');
    if (!steps.length || !panels.length) return;

    var activeIdx = 2; // Default: 1999 (Genus Delftia named)

    function activateByIndex(idx, userTriggered) {
      if (idx < 0 || idx >= steps.length) return;
      activeIdx = idx;
      var stepEl = steps[idx];
      var year   = stepEl.getAttribute('data-year');
      var yearTextEl = stepEl.querySelector('.dlf-timeline-year');
      var yearLabel  = yearTextEl ? yearTextEl.textContent : year;

      steps.forEach(function (s, i) {
        var active = i === idx;
        s.classList.toggle('is-active', active);
        s.classList.toggle('is-past', i < idx);
        s.setAttribute('aria-selected', active ? 'true' : 'false');
        s.setAttribute('tabindex', active ? '0' : '-1');
      });

      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-year-panel') !== year;
      });

      if (prevBtn) prevBtn.disabled = idx === 0;
      if (nextBtn) nextBtn.disabled = idx === steps.length - 1;
      if (counter) counter.textContent = yearLabel + ' — Milestone ' + (idx + 1) + ' of ' + steps.length;
      if (userTriggered) markTodoComplete(TODO_KEYS[1]);
    }

    steps.forEach(function (step, i) {
      step.addEventListener('click', function () { activateByIndex(i, true); });
    });

    wireTablistKeyboard(steps, function (targetEl) {
      var i = steps.indexOf(targetEl);
      if (i !== -1) activateByIndex(i, true);
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (activeIdx > 0) activateByIndex(activeIdx - 1, true);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (activeIdx < steps.length - 1) activateByIndex(activeIdx + 1, true);
      });
    }

    activateByIndex(activeIdx, false);
  }

  /* 5. Six-Species Habitat Filter */
  function initSpeciesFilter() {
    var btns   = document.querySelectorAll('[data-clade]');
    var cards  = document.querySelectorAll('.dlf-species-card');
    var status = document.getElementById('dlf-filter-status');
    if (!btns.length || !cards.length) return;

    var allBtn = document.querySelector('[data-clade="all"]');
    if (allBtn) allBtn.textContent = 'All (' + cards.length + ')';

    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var clade = btn.getAttribute('data-clade');
        btns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        var shown = 0;
        cards.forEach(function (card) {
          var match = clade === 'all' || card.getAttribute('data-clade-card') === clade;
          card.hidden = !match;
          if (match) shown++;
        });
        if (status) {
          status.textContent = 'Showing ' + shown + ' of ' + cards.length + ' species.';
        }
        markTodoComplete(TODO_KEYS[2]);
      });
    });
  }

  /* 6. Virtual Gold Biomineralization Simulator (<canvas>) */
  function initGoldSimulator() {
    var canvas = document.getElementById('dlf-gold-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');

    var strainBtns = document.querySelectorAll('[data-strain]');
    var slider     = document.getElementById('dlf-au-slider');
    var auLabel    = document.getElementById('dlf-au-label');
    var resetBtn   = document.getElementById('dlf-sim-reset');
    var pauseBtn   = document.getElementById('dlf-sim-pause');
    var mSurvival  = document.getElementById('dlf-metric-survival');
    var mNano      = document.getElementById('dlf-metric-nano');
    var mSoluble   = document.getElementById('dlf-metric-soluble');
    var notes      = document.querySelectorAll('.dlf-sim-explain');

    var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var state = { strain: 'wt', auIndex: 2, particles: [], paused: prefersReduced };
    var auLevels = [0, 50, 200];

    function syncPauseBtn() {
      if (!pauseBtn) return;
      pauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
      pauseBtn.textContent = state.paused ? '▶ Resume' : '⏸ Pause';
    }

    function resizeCanvas() {
      var rect = canvas.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      var w = Math.max(280, rect.width || 440);
      var h = Math.max(190, rect.height || 210);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnParticles() {
      var w = (canvas.width / (window.devicePixelRatio || 1)) || 440;
      var h = (canvas.height / (window.devicePixelRatio || 1)) || 210;
      var count = state.auIndex === 0 ? 0 : (state.auIndex === 1 ? 22 : 48);
      state.particles = [];
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * Math.PI * 2;
        var dist  = 65 + Math.random() * 115;
        state.particles.push({
          x: w / 2 + Math.cos(angle) * dist,
          y: h / 2 + Math.sin(angle) * (dist * 0.56),
          vx: (Math.random() - 0.5) * 0.85,
          vy: (Math.random() - 0.5) * 0.85,
          precipitated: state.paused && state.strain === 'wt' && dist < 96,
          r: 3.4 + Math.random() * 1.6
        });
      }
    }

    function showExplain(stateKey) {
      notes.forEach(function (el) {
        el.hidden = el.getAttribute('data-sim-state') !== stateKey;
      });
    }

    function updateReadouts() {
      var au = auLevels[state.auIndex];
      if (auLabel) auLabel.textContent = au + ' μM Au³⁺';
      if (slider) slider.setAttribute('aria-valuetext', au + ' micromolar dissolved gold ions');

      if (au === 0) {
        if (mSurvival) mSurvival.textContent = '99%';
        if (mNano)     mNano.textContent     = '0 NPs';
        if (mSoluble)  mSoluble.textContent  = '0 μM';
        showExplain('control');
      } else if (state.strain === 'wt') {
        if (au === 50) {
          if (mSurvival) mSurvival.textContent = '96%';
          if (mNano)     mNano.textContent     = 'Active halo';
          if (mSoluble)  mSoluble.textContent  = '< 5 μM';
          showExplain('wt-50');
        } else {
          if (mSurvival) mSurvival.textContent = '89%';
          if (mNano)     mNano.textContent     = 'Dense Au⁰ halo';
          if (mSoluble)  mSoluble.textContent  = '< 18 μM';
          showExplain('wt-200');
        }
      } else {
        if (au === 50) {
          if (mSurvival) mSurvival.textContent = '28%';
          if (mNano)     mNano.textContent     = 'None';
          if (mSoluble)  mSoluble.textContent  = '48 μM';
          showExplain('mut-50');
        } else {
          if (mSurvival) mSurvival.textContent = '< 3%';
          if (mNano)     mNano.textContent     = 'None';
          if (mSoluble)  mSoluble.textContent  = '196 μM';
          showExplain('mut-200');
        }
      }
    }

    function drawRod(cx, cy, rw, rh, fill, stroke, dashed) {
      var r = rh / 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - rw / 2 + r, cy - r);
      ctx.lineTo(cx + rw / 2 - r, cy - r);
      ctx.arc(cx + rw / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(cx - rw / 2 + r, cy + r);
      ctx.arc(cx - rw / 2 + r, cy, r, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = stroke;
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();
    }

    function renderFrame() {
      var dpr = window.devicePixelRatio || 1;
      var w = canvas.width / dpr;
      var h = canvas.height / dpr;
      var cx = w / 2;
      var cy = h / 2;
      var isDark = document.body.classList.contains('quarto-dark') ||
                   document.documentElement.getAttribute('data-bs-theme') === 'dark';

      ctx.fillStyle = isDark ? '#1d2227' : '#f8f9fa';
      ctx.fillRect(0, 0, w, h);

      var haloRx = 92;
      var haloRy = 56;
      if (state.strain === 'wt' && state.auIndex > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, haloRx, haloRy, 0, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(242, 196, 92, 0.12)' : '#fdf6e2';
        ctx.fill();
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isDark ? '#ff9b9f' : '#b8191f';
        ctx.stroke();
        ctx.restore();
      }

      var stressed = state.strain === 'mutant' && state.auIndex > 0;
      drawRod(
        cx, cy, 108, 38,
        stressed ? (isDark ? '#4a2529' : '#e9ecef') : '#b8191f',
        stressed ? (isDark ? '#ff9b9f' : '#4a4a4a') : '#6e0e12',
        stressed
      );

      ctx.fillStyle = stressed && !isDark ? '#24272b' : '#ffffff';
      ctx.font = '700 11px "Helvetica Neue", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.strain === 'wt' ? 'Wild-Type' : 'Δdel Mutant', cx, cy + 4);

      state.particles.forEach(function (p) {
        if (!p.precipitated && !state.paused) {
          p.x += p.vx;
          p.y += p.vy;
          var dx = cx - p.x;
          var dy = cy - p.y;
          p.vx += dx * 0.0005;
          p.vy += dy * 0.0005;
          if (p.x < 10 || p.x > w - 10) p.vx *= -1;
          if (p.y < 10 || p.y > h - 10) p.vy *= -1;

          var normDist = Math.sqrt(Math.pow((p.x - cx) / haloRx, 2) + Math.pow((p.y - cy) / haloRy, 2));
          if (state.strain === 'wt' && normDist <= 1.02 && normDist >= 0.56) {
            p.precipitated = true;
            p.vx = 0;
            p.vy = 0;
          }
        }

        ctx.beginPath();
        if (p.precipitated) {
          ctx.arc(p.x, p.y, p.r + 1.5, 0, Math.PI * 2);
          ctx.fillStyle = '#e3b13b';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = isDark ? '#171a1d' : '#664600';
          ctx.stroke();
        } else {
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? '#ff9b9f' : '#b8191f';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = isDark ? '#171a1d' : '#4a4a4a';
          ctx.stroke();
        }
      });

      if (!state.paused) requestAnimationFrame(renderFrame);
    }

    strainBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.strain = btn.getAttribute('data-strain');
        strainBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        spawnParticles();
        updateReadouts();
        markTodoComplete(TODO_KEYS[3]);
        if (state.paused) renderFrame();
      });
    });

    if (slider) {
      slider.addEventListener('input', function () {
        state.auIndex = parseInt(slider.value, 10) || 0;
        spawnParticles();
        updateReadouts();
        markTodoComplete(TODO_KEYS[3]);
        if (state.paused) renderFrame();
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        state.paused = !state.paused;
        syncPauseBtn();
        if (!state.paused) requestAnimationFrame(renderFrame);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        spawnParticles();
        if (state.paused) renderFrame();
      });
    }

    window.addEventListener('resize', function () {
      resizeCanvas();
      spawnParticles();
      if (state.paused) renderFrame();
    });

    syncPauseBtn();
    resizeCanvas();
    spawnParticles();
    updateReadouts();
    renderFrame();
  }

  /* 7. Workbook-Style Knowledge Checks (<fieldset class="quiz-q"> with Quarto Citations) */
  function initQuizFromDom() {
    var source    = document.getElementById('dlf-quiz-source');
    var container = document.getElementById('dlf-quiz-container');
    if (!source || !container) return;

    var items = Array.prototype.slice.call(source.querySelectorAll('.dlf-quiz-item'));
    if (!items.length) return;

    items.forEach(function (item, qIdx) {
      var correctIdx = parseInt(item.getAttribute('data-correct') || '0', 10);
      var stemNode   = item.querySelector('.dlf-quiz-stem');
      var listItems  = Array.prototype.slice.call(item.querySelectorAll('ol > li'));
      var explainEl  = item.querySelector('.dlf-quiz-explain');
      var qId        = 'dlf-kc-' + (qIdx + 1);
      var fbId       = qId + '-fb';

      var fieldset = document.createElement('fieldset');
      fieldset.className = 'quiz-q';
      fieldset.setAttribute('aria-describedby', fbId);

      var legend = document.createElement('legend');
      legend.className = 'quiz-legend';
      var prefix = document.createElement('span');
      prefix.textContent = 'Knowledge check ' + (qIdx + 1) + ': ';
      legend.appendChild(prefix);
      if (stemNode) {
        while (stemNode.firstChild) legend.appendChild(stemNode.firstChild);
      }
      fieldset.appendChild(legend);

      var fb = document.createElement('div');
      fb.id = fbId;
      fb.className = 'quiz-feedback';
      fb.setAttribute('role', 'status');
      fb.setAttribute('aria-live', 'polite');
      fb.setAttribute('aria-atomic', 'true');

      var explainCloneSource = explainEl ? explainEl.cloneNode(true) : null;

      listItems.forEach(function (li, oIdx) {
        var optId = qId + '-opt-' + oIdx;
        var label = document.createElement('label');
        label.className = 'quiz-option';
        label.setAttribute('for', optId);

        var input = document.createElement('input');
        input.type = 'radio';
        input.name = qId;
        input.id   = optId;

        input.addEventListener('change', function () {
          var ok = oIdx === correctIdx;
          fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'no');
          fb.innerHTML = '';
          if (ok) {
            var okLead = document.createElement('span');
            okLead.textContent = '✔ Correct! ';
            fb.appendChild(okLead);
            if (explainCloneSource) {
              var fresh = explainCloneSource.cloneNode(true);
              while (fresh.firstChild) fb.appendChild(fresh.firstChild);
            }
            markTodoComplete(TODO_KEYS[4]);
          } else {
            fb.textContent = '✘ Not quite. Re-read the section above and try another answer.';
          }
        });

        var textWrap = document.createElement('span');
        while (li.firstChild) textWrap.appendChild(li.firstChild);

        label.appendChild(input);
        label.appendChild(textWrap);
        fieldset.appendChild(label);
      });

      fieldset.appendChild(fb);
      container.appendChild(fieldset);
    });
  }

  /* 8. Browser-Saved Reflection Notes (matches helpers.js notes() in LSC 170) */
  function initReflectionNotes() {
    var textarea = document.getElementById('dlf-notes-input');
    var status   = document.getElementById('dlf-notes-status');
    var clearBtn = document.getElementById('dlf-notes-clear');
    var copyBtn  = document.getElementById('dlf-notes-copy');
    if (!textarea) return;

    var STORAGE_KEY = 'lsc170_delftia_reflection_v1';
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved) textarea.value = saved;
    } catch (e) {}

    textarea.addEventListener('input', function () {
      try {
        localStorage.setItem(STORAGE_KEY, textarea.value);
        if (status) status.textContent = 'Saved automatically in this browser.';
      } catch (e) {}
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && textarea.value) {
          navigator.clipboard.writeText(textarea.value).then(function () {
            if (status) status.textContent = 'Copied to clipboard.';
          });
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        textarea.value = '';
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        if (status) status.textContent = 'Notes cleared.';
      });
    }
  }
})();

/* ==========================================================================
   SECTOR 05 // CENTERED IDENTITY & HEXAGONAL SATELLITES (STAR-MERGED)
   Coordinates scroll-driven convergence of all background stars into every
   hexagonal icon structure, label block, and centered PARTH MANDORE identity,
   plus native top-layer <dialog> message modal isolation.
   ========================================================================== */
(function (global) {
  'use strict';

  // Elements solidify smoothly right as background stars finish merging (0.946 -> 0.988)
  var PROJECTION_SCHEDULE = [
    { id: 'identity', panelStart: 0.944, panelEnd: 0.972 },
    { id: 'github',   panelStart: 0.950, panelEnd: 0.976 },
    { id: 'linkedin', panelStart: 0.952, panelEnd: 0.978 },
    { id: 'email',    panelStart: 0.954, panelEnd: 0.980 },
    { id: 'phone',    panelStart: 0.956, panelEnd: 0.982 },
    { id: 'resume',   panelStart: 0.958, panelEnd: 0.984 },
    { id: 'inquiry',  panelStart: 0.960, panelEnd: 0.986 }
  ];

  var NODE_SELECTORS = [
    '.orbit-node-github',
    '.orbit-node-linkedin',
    '.orbit-node-email',
    '.orbit-node-phone',
    '.orbit-node-resume',
    '.orbit-node-message'
  ];

  var state = {
    initialized: false,
    running: false,
    masterT: 0.0,
    centerEl: null,
    headerEl: null,
    arrayStageEl: null,
    beamsLayerEl: null,
    nodeRecords: [],
    panelsById: {},
    resizeObserver: null,
    themeObserver: null,
    lastLayoutSig: '',
    lastAppliedT: -1,
    reducedMotion: false
  };

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function smooth01(a, b, x) {
    var u = clamp01((x - a) / Math.max(0.0001, b - a));
    return u * u * (3.0 - 2.0 * u);
  }

  function checkReducedMotion() {
    state.reducedMotion = Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function queryElements() {
    state.centerEl = document.getElementById('centralIdentityZone');
    state.headerEl = document.getElementById('dispatchIdentityHeader');
    state.arrayStageEl = document.getElementById('projectionArrayStage');
    state.beamsLayerEl = document.getElementById('projectionBeamsLayer');
    if (state.beamsLayerEl) {
      state.beamsLayerEl.innerHTML = '';
    }
    state.nodeRecords = NODE_SELECTORS.map(function (sel) {
      var node = document.querySelector('#dispatch ' + sel);
      if (!node) return null;
      return {
        node: node,
        hex: node.querySelector('.orbit-medallion-hex'),
        meta: node.querySelector('.orbit-node-meta')
      };
    }).filter(Boolean);

    state.panelsById = {};
    PROJECTION_SCHEDULE.forEach(function (item) {
      var el = document.querySelector('#dispatch [data-proj-id="' + item.id + '"]');
      if (el) {
        state.panelsById[item.id] = el;
      }
    });
  }

  function syncFormModalPlacement() {
    var isSpace = document.documentElement.getAttribute('data-theme') === 'space';
    var formContainer = document.getElementById('contactFormContainer');
    var classicSlot = document.getElementById('dispatchFormSlot');
    var dialog = document.getElementById('spaceContactDialog');
    var dialogBody = document.getElementById('spaceContactDialogBody');
    if (!formContainer || !classicSlot || !dialog || !dialogBody) return;

    if (isSpace) {
      if (formContainer.parentElement !== dialogBody) {
        dialogBody.appendChild(formContainer);
      }
    } else {
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      }
      if (formContainer.parentElement !== classicSlot) {
        classicSlot.appendChild(formContainer);
      }
    }
  }

  function bindDialogControls() {
    var dialog = document.getElementById('spaceContactDialog');
    var openBtn = document.getElementById('openMessageDialogBtn');
    var closeBtn = document.getElementById('closeContactDialogBtn');
    if (!dialog || dialog.dataset.dialogBound === '1') return;
    dialog.dataset.dialogBound = '1';

    if (openBtn) {
      openBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        syncFormModalPlacement();
        if (typeof dialog.showModal === 'function' && !dialog.open) {
          dialog.showModal();
          var firstInput = document.getElementById('formName');
          if (firstInput && typeof firstInput.focus === 'function') {
            firstInput.focus();
          }
        }
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        if (dialog.open && typeof dialog.close === 'function') {
          dialog.close();
        }
      });
    }

    dialog.addEventListener('close', function () {
      dialog.returnValue = '';
    });

    if (!('closedBy' in global.HTMLDialogElement.prototype)) {
      var pressedOutside = false;
      var isOutside = function (ev) {
        var r = dialog.getBoundingClientRect();
        return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
      };
      dialog.addEventListener('pointerdown', function (ev) {
        pressedOutside = isOutside(ev);
      });
      dialog.addEventListener('pointerup', function (ev) {
        if (pressedOutside && isOutside(ev) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      });
    }

    if (!state.themeObserver && typeof MutationObserver !== 'undefined') {
      state.themeObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          if (mutations[i].attributeName === 'data-theme') {
            syncFormModalPlacement();
            break;
          }
        }
      });
      state.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  function toRectObj(r) {
    return {
      left: Math.round(r.left),
      top: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height)
    };
  }

  function syncConstellationAnchors(forceSync) {
    if (!state.headerEl || !global.GalaxyJourney) return;
    if (typeof global.GalaxyJourney.setContactConstellationLayout !== 'function' &&
        typeof global.GalaxyJourney.setPortraitViewportRect !== 'function') {
      return;
    }

    var hRect = state.headerEl.getBoundingClientRect();
    if (!hRect || hRect.width < 20 || hRect.height < 20) return;

    var hexRects = [];
    var metaRects = [];
    for (var i = 0; i < state.nodeRecords.length; i++) {
      var rec = state.nodeRecords[i];
      if (rec.hex) {
        var hr = rec.hex.getBoundingClientRect();
        if (hr && hr.width > 12 && hr.height > 12) {
          hexRects.push(toRectObj(hr));
        }
      }
      if (rec.meta) {
        var mr = rec.meta.getBoundingClientRect();
        if (mr && mr.width > 8 && mr.height > 8) {
          metaRects.push(toRectObj(mr));
        }
      }
    }

    var centerRect = toRectObj(hRect);
    var sig = centerRect.left + ',' + centerRect.top + ',' + centerRect.width + ',' + centerRect.height + '|' +
      hexRects.map(function (r) { return r.left + ',' + r.top + ',' + r.width + ',' + r.height; }).join(';') + '|' +
      metaRects.map(function (r) { return r.left + ',' + r.top + ',' + r.width; }).join(';');
    if (!forceSync && sig === state.lastLayoutSig) return;
    state.lastLayoutSig = sig;

    if (typeof global.GalaxyJourney.setContactConstellationLayout === 'function') {
      global.GalaxyJourney.setContactConstellationLayout({
        centerRect: centerRect,
        hexRects: hexRects,
        metaRects: metaRects
      });
    } else {
      global.GalaxyJourney.setPortraitViewportRect(centerRect);
    }
  }

  function applyProgressToDOM(t, forceApply) {
    if (!forceApply && Math.abs(t - state.lastAppliedT) < 0.0002) return;
    state.lastAppliedT = t;

    var holoP = state.reducedMotion
      ? (t >= 0.940 ? 1.0 : 0.0)
      : smooth01(0.942, 0.974, t);

    if (state.centerEl) {
      state.centerEl.style.setProperty('--holo-p', holoP.toFixed(3));
    }

    PROJECTION_SCHEDULE.forEach(function (item) {
      var panel = state.panelsById[item.id];
      if (!panel) return;
      var panelP = state.reducedMotion
        ? smooth01(item.panelStart, item.panelStart + 0.012, t)
        : smooth01(item.panelStart, item.panelEnd, t);
      panel.style.setProperty('--p', panelP.toFixed(3));
    });
  }

  function updateFlightProgress(masterT) {
    var t = Math.max(0.0, Math.min(1.0, typeof masterT === 'number' ? masterT : 0.0));
    state.masterT = t;

    if (!state.initialized) {
      init();
    }

    if (t >= 0.888) {
      syncConstellationAnchors(false);
    }
    applyProgressToDOM(t, false);
  }

  function handleResize() {
    checkReducedMotion();
    syncConstellationAnchors(true);
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    checkReducedMotion();
    queryElements();
    syncFormModalPlacement();
    bindDialogControls();
    syncConstellationAnchors(true);

    if (typeof ResizeObserver !== 'undefined') {
      state.resizeObserver = new ResizeObserver(function () {
        syncConstellationAnchors(false);
      });
      if (state.arrayStageEl) state.resizeObserver.observe(state.arrayStageEl);
      if (state.headerEl) state.resizeObserver.observe(state.headerEl);
    }
    global.addEventListener('resize', handleResize, { passive: true });
  }

  function start() {
    if (!state.initialized) init();
    state.running = true;
    syncConstellationAnchors(true);
  }

  function stop() {
    state.running = false;
  }

  function destroy() {
    stop();
    if (state.resizeObserver) {
      state.resizeObserver.disconnect();
      state.resizeObserver = null;
    }
    if (state.themeObserver) {
      state.themeObserver.disconnect();
      state.themeObserver = null;
    }
    global.removeEventListener('resize', handleResize);
    state.initialized = false;
  }

  function getMetrics() {
    var t = state.masterT;
    var inquiryEl = state.panelsById.inquiry;
    var inquiryP = inquiryEl ? parseFloat(inquiryEl.style.getPropertyValue('--p') || '0') : 0;
    var holoP = state.centerEl ? parseFloat(state.centerEl.style.getPropertyValue('--holo-p') || '0') : 0;

    return {
      projector: t < 0.888 ? 'off' : (t < 0.942 ? 'star-merge' : (t < 0.986 ? 'projecting' : 'full')),
      originAlpha: Number((isFinite(holoP) ? holoP : 0).toFixed(2)),
      beamHeightPct: Math.round(holoP * 100),
      figureAlpha: Number((isFinite(holoP) ? holoP : 0).toFixed(2)),
      nameRing: t >= 0.944 ? 'active' : 'off',
      formOpacity: Number((isFinite(inquiryP) ? inquiryP : 0).toFixed(2)),
      beamCount: 0
    };
  }

  var api = {
    init: init,
    start: start,
    stop: stop,
    updateFlightProgress: updateFlightProgress,
    recomputeBeams: function () {
      syncConstellationAnchors(true);
    },
    getMetrics: getMetrics,
    destroy: destroy
  };

  global.LuminousIdentityStage = api;
  global.HologramProjectorStage = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

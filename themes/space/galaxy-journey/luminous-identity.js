/* ==========================================================================
   SECTOR 05 // LIVING STAR PORTRAIT & HEXAGONAL CONTACT SATELLITES
   Coordinates scroll- + time-smoothed star collection of the 19,641-dot
   Living Portrait from C:\...\Living-ASCII-Portrait-main right after
   Sector 04 Constellations, centered above PARTH MANDORE with the 6
   hexagonal contact nodes flanking left and right, plus live blinking,
   cursor gaze tracking, interactive pointer ripples, and top-layer modal.
   ========================================================================== */
(function (global) {
  'use strict';

  var PROJECTION_SCHEDULE = [
    { id: 'identity', panelStart: 0.938, panelEnd: 0.974, collectMin: 0.56, collectMax: 0.92 },
    { id: 'github',   panelStart: 0.948, panelEnd: 0.978, collectMin: 0.64, collectMax: 0.93 },
    { id: 'linkedin', panelStart: 0.950, panelEnd: 0.980, collectMin: 0.67, collectMax: 0.95 },
    { id: 'email',    panelStart: 0.952, panelEnd: 0.982, collectMin: 0.70, collectMax: 0.96 },
    { id: 'phone',    panelStart: 0.954, panelEnd: 0.984, collectMin: 0.73, collectMax: 0.97 },
    { id: 'resume',   panelStart: 0.956, panelEnd: 0.985, collectMin: 0.76, collectMax: 0.98 },
    { id: 'inquiry',  panelStart: 0.958, panelEnd: 0.986, collectMin: 0.79, collectMax: 1.00 }
  ];

  var NODE_SELECTORS = [
    '.orbit-node-github',
    '.orbit-node-linkedin',
    '.orbit-node-email',
    '.orbit-node-phone',
    '.orbit-node-resume',
    '.orbit-node-message'
  ];

  var COLLECT_T_START = 0.892;
  var COLLECT_T_END = 0.970;
  var R_HAIR = 1;
  var R_EYE_L = 3;
  var R_EYE_R = 4;
  var BUCKETS = 16;

  var state = {
    initialized: false,
    running: false,
    masterT: 0.0,
    collectTarget: 0.0,
    collectCurrent: 0.0,
    collectSettledAt: -1,
    centerEl: null,
    stageEl: null,
    headerEl: null,
    dispatchEl: null,
    arrayStageEl: null,
    beamsLayerEl: null,
    canvasEl: null,
    ctx: null,
    nodeRecords: [],
    panelsById: {},
    resizeObserver: null,
    themeObserver: null,
    lastLayoutSig: '',
    lastAppliedSig: '',
    reducedMotion: false
  };

  var pData = null;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function smooth01(a, b, x) {
    var u = clamp01((x - a) / Math.max(0.0001, b - a));
    return u * u * (3.0 - 2.0 * u);
  }

  function smootherstep01(x) {
    var u = clamp01(x);
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0);
  }

  function hash01(n) {
    var s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function checkReducedMotion() {
    state.reducedMotion = Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function isSpaceActive() {
    return document.documentElement.getAttribute('data-theme') === 'space';
  }

  // =========================================================================
  // PORTRAIT SIMULATION STATE (ported cleanly from Living-ASCII-Portrait-main)
  // =========================================================================
  function initPortraitEngine() {
    var DATA = global.PORTRAIT_DATA;
    if (!DATA || !DATA.cells || pData) return;

    var COLS = DATA.cols;
    var ROWS = DATA.rows;
    var SRC_W = DATA.srcW;
    var SRC_H = DATA.srcH;
    var CELL_W = SRC_W / COLS;
    var CELL_H = SRC_H / ROWS;
    var RAMP_LEN = DATA.ramp.length;
    var rawCells = DATA.cells;
    var N = rawCells.length;

    var minCellX = SRC_W, maxCellX = 0, minCellY = SRC_H, maxCellY = 0;
    for (var k = 0; k < N; k++) {
      var cell0 = rawCells[k];
      if (cell0[2] <= 0) continue;
      var cx0 = (cell0[0] + 0.5) * CELL_W;
      var cy0 = (cell0[1] + 0.5) * CELL_H;
      if (cx0 < minCellX) minCellX = cx0;
      if (cx0 > maxCellX) maxCellX = cx0;
      if (cy0 < minCellY) minCellY = cy0;
      if (cy0 > maxCellY) maxCellY = cy0;
    }

    var subMinX = Math.max(0, minCellX - CELL_W * 0.5);
    var subMaxX = Math.min(SRC_W, maxCellX + CELL_W * 0.5);
    var subMinY = Math.max(0, minCellY - CELL_H * 0.5);
    var subMaxY = Math.min(SRC_H, maxCellY + CELL_H * 0.5);
    var subW = Math.max(80, subMaxX - subMinX);
    var subH = Math.max(80, subMaxY - subMinY);
    var subCx = (subMinX + subMaxX) * 0.5;
    var subCy = (subMinY + subMaxY) * 0.5;

    var baseX = new Float32Array(N);
    var baseY = new Float32Array(N);
    var baseIdx = new Uint8Array(N);
    var baseLum = new Uint8Array(N);
    var regionArr = new Uint8Array(N);
    var hairWeight = new Float32Array(N);
    var eyeU = new Float32Array(N);
    var eyeV = new Float32Array(N);
    var seedA = new Float32Array(N);
    var seedB = new Float32Array(N);
    var featherAlpha = new Float32Array(N);

    // Cosmic star-collection trajectories (normalized viewport offset from portrait center)
    var scDirX = new Float32Array(N);
    var scDirY = new Float32Array(N);
    var scDist = new Float32Array(N);
    var scSwirl = new Float32Array(N);
    var scSpawn = new Float32Array(N);
    var scLock = new Float32Array(N);
    var isGuideStar = new Uint8Array(N);

    // Interactive cursor displacement buffers
    var curOffX = new Float32Array(N);
    var curOffY = new Float32Array(N);
    var curVelX = new Float32Array(N);
    var curVelY = new Float32Array(N);

    for (var i = 0; i < N; i++) {
      var cell = rawCells[i];
      var col = cell[0];
      var row = cell[1];
      var idx = cell[2];
      var lum = cell[3];
      var reg = cell[4];
      var hw = cell[5] / 100;
      var uInt = cell[8];
      var vInt = cell[9];

      var bx = (col + 0.5) * CELL_W;
      var by = (row + 0.5) * CELL_H;
      baseX[i] = bx;
      baseY[i] = by;
      baseIdx[i] = idx;
      baseLum[i] = lum;
      regionArr[i] = reg;
      hairWeight[i] = hw;

      if (reg === R_EYE_L || reg === R_EYE_R) {
        eyeU[i] = uInt / 100;
        eyeV[i] = vInt / 100;
      }

      var r1 = hash01(i * 1.13 + row * 7.3 + col * 3.1);
      var r2 = hash01(i * 2.71 + col * 11.9 + row * 1.7);
      var r3 = hash01(i * 4.37 + row * 5.9 + col * 13.3);
      seedA[i] = r1;
      seedB[i] = r2;

      // Soft bottom feather across the bottom ~7% of shirt so bust dissolves gracefully above nameplate
      var yNorm = (by - subMinY) / subH;
      featherAlpha[i] = yNorm > 0.925 ? (1.0 - smooth01(0.925, 1.0, yNorm) * 0.85) : 1.0;

      // Radial cosmic scatter across the visible viewport around center portrait
      var dxNorm = (bx - subCx) / (subW * 0.5);
      var dyNorm = (by - subCy) / (subH * 0.5);
      var baseTheta = Math.atan2(dyNorm, dxNorm);
      var scatterTheta = baseTheta + (r1 - 0.5) * 2.15 + (r3 > 0.5 ? 0.45 : -0.45);
      scDirX[i] = Math.cos(scatterTheta);
      scDirY[i] = Math.sin(scatterTheta);
      scDist[i] = 0.14 + Math.sqrt(r2) * 0.36;
      scSwirl[i] = (r3 > 0.5 ? 1 : -1) * (0.10 + r1 * 0.18);

      // Luminous contour / eye / peak highlight stars start forming first; halftone fill finishes cleanly
      var lumWeight = lum / 255.0;
      var radDist = clamp01(Math.hypot(dxNorm, dyNorm) * 0.7);
      var isFeature = (reg === R_EYE_L || reg === R_EYE_R) || (lum > 184 && r1 > 0.25);
      isGuideStar[i] = (isFeature || r3 > 0.74) ? 1 : 0;

      var tStart = isFeature
        ? (0.01 + r2 * 0.20)
        : (0.04 + (1.0 - lumWeight) * 0.16 + radDist * 0.10 + r2 * 0.22);
      var dur = 0.32 + r3 * 0.28;
      scSpawn[i] = clamp(tStart, 0.01, 0.52);
      scLock[i] = clamp(scSpawn[i] + dur, 0.34, 0.98);
    }

    var paletteRgb = new Array(BUCKETS);
    for (var b = 0; b < BUCKETS; b++) {
      var bt = b / (BUCKETS - 1);
      var bv = Math.round(92 + bt * 163);
      var pr = Math.min(255, Math.round(bv * (0.97 + 0.03 * bt)));
      var pg = Math.min(255, Math.round(bv * (0.985 + 0.015 * bt)));
      var pb = Math.min(255, Math.round(bv + (bt > 0.65 ? (bt - 0.65) * 10 : 0)));
      paletteRgb[b] = 'rgb(' + pr + ',' + pg + ',' + pb + ')';
    }

    var PALETTE_CACHE = {
      subMinX: subMinX,
      subMinY: subMinY,
      subW: subW,
      subH: subH,
      N: N,
      CELL_W: CELL_W,
      RAMP_LEN: RAMP_LEN,
      EYE_MID_X: ((DATA.eyes.left.cx + DATA.eyes.right.cx) * 0.5) * SRC_W,
      EYE_MID_Y: ((DATA.eyes.left.cy + DATA.eyes.right.cy) * 0.5) * SRC_H,
      REST_EYE_U: (DATA.eyes && typeof DATA.eyes.restU === 'number') ? DATA.eyes.restU : -0.06,
      REST_EYE_V: (DATA.eyes && typeof DATA.eyes.restV === 'number') ? DATA.eyes.restV : -0.02,
      ANATOMICAL_EYES: Boolean(DATA.eyes && DATA.eyes.anatomicalEyes),
      baseX: baseX,
      baseY: baseY,
      baseIdx: baseIdx,
      baseLum: baseLum,
      regionArr: regionArr,
      hairWeight: hairWeight,
      eyeU: eyeU,
      eyeV: eyeV,
      seedA: seedA,
      seedB: seedB,
      featherAlpha: featherAlpha,
      scDirX: scDirX,
      scDirY: scDirY,
      scDist: scDist,
      scSwirl: scSwirl,
      scSpawn: scSpawn,
      scLock: scLock,
      isGuideStar: isGuideStar,
      curOffX: curOffX,
      curOffY: curOffY,
      curVelX: curVelX,
      curVelY: curVelY,
      paletteRgb: paletteRgb,

      // Per-frame bucket draw buffers
      bucketChar: Array.from({ length: BUCKETS }, function () { return new Uint8Array(N); }),
      bucketX: Array.from({ length: BUCKETS }, function () { return new Float32Array(N); }),
      bucketY: Array.from({ length: BUCKETS }, function () { return new Float32Array(N); }),
      bucketAlpha: Array.from({ length: BUCKETS }, function () { return new Float32Array(N); }),
      bucketCnt: new Int32Array(BUCKETS),
      glowChar: new Uint8Array(N),
      glowX: new Float32Array(N),
      glowY: new Float32Array(N),
      glowAlpha: new Float32Array(N),
      glowCnt: 0,

      // Viewport & sprite atlas state
      vw: 0,
      vh: 0,
      dpr: 1,
      rectLeft: 0,
      rectTop: 0,
      rectW: 0,
      rectH: 0,
      scale: 1,
      offX: 0,
      offY: 0,
      cachePad: 24,
      cacheOffsetX: 0,
      cacheOffsetY: 0,
      staticCacheCanvas: document.createElement('canvas'),
      staticCacheCtx: null,
      staticCacheReady: false,
      lastCacheSig: '',
      dotAtlas: null,
      dotAtlasCellPx: 0,
      dotSpriteBoxCss: 0,
      dotSpriteHalfCss: 0,
      glowAtlas: null,
      glowAtlasCellPx: 0,
      glowBoxCss: 0,
      glowHalfCss: 0,

      eye: {
        blink: 0,
        blinkState: 'idle',
        blinkTimer: 0,
        nextBlinkIn: 1.6,
        doubleBlinkPending: false,
        gazeX: 0,
        gazeY: 0,
        targetGazeX: 0,
        targetGazeY: 0,
        idleSaccadeTimer: 1.4,
        idleTargetX: 0,
        idleTargetY: 0,
        shimmerPulse: 0
      },

      cursor: {
        sx: -9999,
        sy: -9999,
        px: -9999,
        py: -9999,
        prevPx: -9999,
        prevPy: -9999,
        vx: 0,
        vy: 0,
        speed: 0,
        active: false,
        idleTime: 10,
        rippleCooldown: 0
      },
      ripples: [],
      rafId: 0,
      lastFrameNow: 0
    };

    PALETTE_CACHE.staticCacheCtx = PALETTE_CACHE.staticCacheCanvas.getContext('2d', { alpha: true });
    pData = PALETTE_CACHE;
  }

  function rebuildDotSprites(pitchPx, curDpr) {
    if (!pData) return;
    var scaleBoost = clamp(3.35 / Math.max(0.85, pitchPx), 1.0, 2.25);
    var maxPitchRad = pitchPx * 0.29;
    var maxRadCss = Math.max(0.45, Math.min(maxPitchRad, pitchPx * 0.155 * scaleBoost));
    var boxCss = Math.ceil((Math.max(maxRadCss, 0.7) * 2 + 2) * 2) * 0.5;
    pData.dotAtlasCellPx = Math.max(8, Math.ceil(boxCss * curDpr));
    pData.dotSpriteBoxCss = pData.dotAtlasCellPx / curDpr;
    pData.dotSpriteHalfCss = pData.dotSpriteBoxCss * 0.5;
    var halfPx = pData.dotAtlasCellPx * 0.5;

    var atlas = document.createElement('canvas');
    atlas.width = pData.RAMP_LEN * pData.dotAtlasCellPx;
    atlas.height = BUCKETS * pData.dotAtlasCellPx;
    var actx = atlas.getContext('2d');

    var minDrawPx = 0.44;
    for (var b = 0; b < BUCKETS; b++) {
      actx.fillStyle = pData.paletteRgb[b];
      var cy = b * pData.dotAtlasCellPx + halfPx;
      for (var s = 1; s < pData.RAMP_LEN; s++) {
        var st = (s - 1) / Math.max(1, pData.RAMP_LEN - 2);
        var rawRadCss = pitchPx * (0.052 + 0.102 * Math.pow(st, 0.82)) * scaleBoost;
        var radCss = Math.min(maxPitchRad, rawRadCss);
        var idealRadPx = radCss * curDpr;
        // Preserve proportional tonal energy on small pitches via alpha attenuation instead of hard radius clamping (prevents 1x DPR moire)
        var radPx = Math.max(minDrawPx, idealRadPx);
        var covAlpha = idealRadPx < minDrawPx ? clamp(Math.pow(idealRadPx / minDrawPx, 1.45), 0.16, 1.0) : 1.0;
        var cx = s * pData.dotAtlasCellPx + halfPx;
        actx.globalAlpha = covAlpha;
        actx.beginPath();
        actx.arc(cx, cy, radPx, 0, Math.PI * 2);
        actx.fill();
      }
    }
    actx.globalAlpha = 1.0;
    pData.dotAtlas = atlas;

    pData.glowAtlasCellPx = Math.max(12, Math.ceil(pData.dotAtlasCellPx * 1.75));
    pData.glowBoxCss = pData.glowAtlasCellPx / curDpr;
    pData.glowHalfCss = pData.glowBoxCss * 0.5;
    var gHalfPx = pData.glowAtlasCellPx * 0.5;

    var gAtlas = document.createElement('canvas');
    gAtlas.width = pData.RAMP_LEN * pData.glowAtlasCellPx;
    gAtlas.height = pData.glowAtlasCellPx;
    var gctx = gAtlas.getContext('2d');
    for (var s2 = 1; s2 < pData.RAMP_LEN; s2++) {
      var st2 = (s2 - 1) / Math.max(1, pData.RAMP_LEN - 2);
      var gRadCss = Math.max(1.4, pitchPx * (0.24 + 0.36 * Math.pow(st2, 0.80)) * Math.min(1.65, scaleBoost));
      var gRadPx = Math.min(gHalfPx - 0.5, gRadCss * curDpr);
      var cx2 = s2 * pData.glowAtlasCellPx + gHalfPx;
      var grad = gctx.createRadialGradient(cx2, gHalfPx, 0, cx2, gHalfPx, gRadPx);
      grad.addColorStop(0, 'rgba(242, 247, 255, 0.90)');
      grad.addColorStop(0.45, 'rgba(242, 247, 255, 0.36)');
      grad.addColorStop(1, 'rgba(242, 247, 255, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(cx2, gHalfPx, gRadPx, 0, Math.PI * 2);
      gctx.fill();
    }
    pData.glowAtlas = gAtlas;
  }

  function syncPortraitProjectionMetrics() {
    if (!pData || !state.canvasEl || !state.stageEl) return false;
    var vw = global.innerWidth || document.documentElement.clientWidth || 1366;
    var vh = global.innerHeight || document.documentElement.clientHeight || 768;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);

    var sr = state.stageEl.getBoundingClientRect();
    if (!sr || sr.width < 24 || sr.height < 24) return false;

    var sizeChanged = (vw !== pData.vw || vh !== pData.vh || dpr !== pData.dpr);
    if (sizeChanged) {
      pData.vw = vw;
      pData.vh = vh;
      pData.dpr = dpr;
      state.canvasEl.width = Math.round(vw * dpr);
      state.canvasEl.height = Math.round(vh * dpr);
    }

    var newScale = Math.min(sr.width / pData.subW, sr.height / pData.subH);
    var drawnW = pData.subW * newScale;
    var drawnH = pData.subH * newScale;
    var drawLeft = sr.left + (sr.width - drawnW) * 0.5;
    var drawTop = sr.top + (sr.height - drawnH) * 0.5;

    pData.rectLeft = drawLeft;
    pData.rectTop = drawTop;
    pData.rectW = drawnW;
    pData.rectH = drawnH;
    pData.scale = newScale;
    pData.offX = drawLeft - pData.subMinX * newScale;
    pData.offY = drawTop - pData.subMinY * newScale;

    var cacheSig = Math.round(drawnW) + 'x' + Math.round(drawnH) + '@' + dpr;
    if (cacheSig !== pData.lastCacheSig || !pData.dotAtlas) {
      pData.lastCacheSig = cacheSig;
      pData.staticCacheReady = false;
      var pad = pData.cachePad;
      var cw = Math.max(16, Math.ceil((drawnW + pad * 2) * dpr));
      var ch = Math.max(16, Math.ceil((drawnH + pad * 2) * dpr));
      pData.staticCacheCanvas.width = cw;
      pData.staticCacheCanvas.height = ch;
      rebuildDotSprites(pData.CELL_W * newScale, dpr);
    }
    return true;
  }

  function updateEyeSystem(dt, settledTime) {
    var eye = pData.eye;
    var cur = pData.cursor;

    if (state.reducedMotion) {
      eye.blink = 0;
      eye.gazeX = 0;
      eye.gazeY = 0;
      eye.shimmerPulse = 0.5;
      return;
    }

    if (eye.blinkState === 'idle') {
      eye.nextBlinkIn -= dt;
      if (eye.nextBlinkIn <= 0) {
        eye.blinkState = 'closing';
        eye.blinkTimer = 0;
      }
    } else if (eye.blinkState === 'closing') {
      eye.blinkTimer += dt;
      var pc = clamp01(eye.blinkTimer / 0.095);
      eye.blink = pc * pc * (2.2 - 1.2 * pc);
      if (pc >= 1) {
        eye.blink = 1;
        eye.blinkState = 'hold';
        eye.blinkTimer = 0;
      }
    } else if (eye.blinkState === 'hold') {
      eye.blinkTimer += dt;
      eye.blink = 1;
      if (eye.blinkTimer >= 0.06) {
        eye.blinkState = 'opening';
        eye.blinkTimer = 0;
      }
    } else if (eye.blinkState === 'opening') {
      eye.blinkTimer += dt;
      var po = clamp01(eye.blinkTimer / 0.165);
      var inv = 1 - po;
      eye.blink = inv * inv * inv;
      if (po >= 1) {
        eye.blink = 0;
        eye.blinkState = 'idle';
        if (eye.doubleBlinkPending) {
          eye.doubleBlinkPending = false;
          eye.nextBlinkIn = 0.22 + Math.random() * 0.14;
        } else {
          eye.nextBlinkIn = 3.4 + Math.random() * 2.8;
          eye.doubleBlinkPending = Math.random() < 0.08;
        }
      }
    }

    eye.idleSaccadeTimer -= dt;
    if (eye.idleSaccadeTimer <= 0) {
      eye.idleSaccadeTimer = 1.6 + Math.random() * 2.2;
      eye.idleTargetX = (Math.random() - 0.5) * 0.42;
      eye.idleTargetY = (Math.random() - 0.5) * 0.10;
    }

    var cursorWeight = cur.active ? clamp01(1 - cur.idleTime / 4.5) : 0;
    if (cursorWeight > 0.02) {
      var dx = cur.px - pData.EYE_MID_X;
      var dy = cur.py - pData.EYE_MID_Y;
      var cx = Math.atan(dx / 155) * (2 / Math.PI) * 0.36;
      var cy = Math.atan(dy / 135) * (2 / Math.PI) * 0.14;
      eye.targetGazeX = cx * cursorWeight + eye.idleTargetX * (1 - cursorWeight);
      eye.targetGazeY = cy * cursorWeight + eye.idleTargetY * (1 - cursorWeight);
    } else {
      eye.targetGazeX = eye.idleTargetX;
      eye.targetGazeY = eye.idleTargetY;
    }

    var lerpRate = 1 - Math.exp(-dt * 7.5);
    eye.gazeX += (eye.targetGazeX - eye.gazeX) * lerpRate;
    eye.gazeY += (eye.targetGazeY - eye.gazeY) * lerpRate;
    eye.shimmerPulse = 0.5 + 0.5 * Math.sin(settledTime * 2.15) * Math.cos(settledTime * 0.87 + 0.5);
  }

  function evaluateEyeCell(i, origLum) {
    var eye = pData.eye;
    var u = pData.eyeU[i];
    var v = pData.eyeV[i];
    var b = eye.blink;

    if (pData.ANATOMICAL_EYES) {
      var lidTop = -0.22 + b * 1.02;
      var lidBot = 0.78 - b * 0.12;
      var dome = Math.cos(u * 1.2) * 22 + Math.sin((v + 0.55) * 1.2) * 14;
      var microTex = (pData.seedA[i] - 0.5) * 8;
      var lidSkinLum = clamp(144 + dome + microTex, 86, 188);

      if (v < lidTop - 0.13) {
        return { lum: lidSkinLum, shimmer: 0 };
      }
      if (v <= lidTop + 0.11) {
        var edgeDist = Math.abs(v - lidTop) / 0.12;
        return { lum: 14 + edgeDist * edgeDist * 44, shimmer: 0 };
      }
      if (v > lidBot) {
        return { lum: clamp(lidSkinLum * 0.94, 80, 178), shimmer: 0 };
      }

      var eyeMidV = (lidTop + 0.11 + lidBot) * 0.5;
      var scleraShade = 172 + (1 - u * u) * 24 - smooth01(0.0, 0.30, lidTop + 0.14 - v) * 24;
      var irisU = pData.REST_EYE_U + eye.gazeX;
      var irisV = eyeMidV + pData.REST_EYE_V + eye.gazeY * 0.50;
      var dIris = Math.hypot((u - irisU) / 0.30, (v - irisV) / 0.56);
      var irisMask = 1 - smooth01(0.55, 0.95, dIris);
      var lum = scleraShade * (1 - irisMask) + 20 * irisMask;

      var dCatch = Math.hypot((u - (irisU + 0.09)) / 0.13, (v - (irisV - 0.11)) / 0.20);
      var catchAmt = (1 - smooth01(0.0, 1.0, dCatch)) * (1 - b);
      var shimmer = catchAmt * (0.55 + 0.18 * eye.shimmerPulse);
      lum = clamp(lum + catchAmt * 125, 14, 245);
      return { lum: lum, shimmer: shimmer };
    }

    return { lum: origLum, shimmer: 0 };
  }

  function updateCursorAndRipples(dt) {
    var cur = pData.cursor;
    cur.idleTime += dt;
    cur.rippleCooldown = Math.max(0, cur.rippleCooldown - dt);

    if (cur.active && pData.scale > 0.001) {
      var newPx = (cur.sx - pData.offX) / pData.scale;
      var newPy = (cur.sy - pData.offY) / pData.scale;
      if (cur.prevPx < -5000) {
        cur.prevPx = newPx;
        cur.prevPy = newPy;
      }
      var rawVx = (newPx - cur.prevPx) / Math.max(dt, 0.008);
      var rawVy = (newPy - cur.prevPy) / Math.max(dt, 0.008);
      var damp = 1 - Math.exp(-dt * 24);
      cur.vx += (clamp(rawVx, -900, 900) - cur.vx) * damp;
      cur.vy += (clamp(rawVy, -900, 900) - cur.vy) * damp;
      cur.speed = Math.hypot(cur.vx, cur.vy);
      cur.px = newPx;
      cur.py = newPy;
      cur.prevPx = newPx;
      cur.prevPy = newPy;

      // Spawn ripple only while cursor is near/inside the portrait area
      var nearPortrait = cur.sx >= pData.rectLeft - 45 && cur.sx <= pData.rectLeft + pData.rectW + 45 &&
                         cur.sy >= pData.rectTop - 45 && cur.sy <= pData.rectTop + pData.rectH + 45;
      if (nearPortrait && cur.speed > 38 && cur.rippleCooldown <= 0 && !state.reducedMotion) {
        if (pData.ripples.length >= 8) pData.ripples.shift();
        pData.ripples.push({
          x: newPx,
          y: newPy,
          radius: 10,
          maxRadius: 125 + Math.min(80, cur.speed * 0.15),
          strength: Math.min(1.0, 0.48 + cur.speed / 400),
          age: 0,
          life: 0.68
        });
        cur.rippleCooldown = 0.065;
      }
    } else {
      var decay = Math.exp(-dt * 7);
      cur.vx *= decay;
      cur.vy *= decay;
      cur.speed *= decay;
      cur.prevPx = -9999;
      cur.prevPy = -9999;
    }

    for (var r = pData.ripples.length - 1; r >= 0; r--) {
      var rp = pData.ripples[r];
      rp.age += dt;
      var p = rp.age / rp.life;
      if (p >= 1) {
        pData.ripples.splice(r, 1);
      } else {
        rp.radius = 10 + (rp.maxRadius - 10) * (1 - (1 - p) * (1 - p));
      }
    }
  }

  function buildStaticPortraitCache() {
    if (!pData || !pData.dotAtlas) return;
    var pad = pData.cachePad;
    var cwCss = pData.rectW + pad * 2;
    var chCss = pData.rectH + pad * 2;
    var sctx = pData.staticCacheCtx;
    var dpr = pData.dpr;
    var cellPx = pData.dotAtlasCellPx;
    var box = pData.dotSpriteBoxCss;
    var half = pData.dotSpriteHalfCss;
    var gCellPx = pData.glowAtlasCellPx;
    var gBox = pData.glowBoxCss;
    var gHalf = pData.glowHalfCss;
    var scale = pData.scale;
    var cacheOffX = pad - pData.subMinX * scale;
    var cacheOffY = pad - pData.subMinY * scale;

    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, cwCss, chCss);

    var N = pData.N;
    for (var i = 0; i < N; i++) {
      var reg = pData.regionArr[i];
      if (reg === R_EYE_L || reg === R_EYE_R) continue;
      var cIdx = pData.baseIdx[i];
      var cLum = pData.baseLum[i];
      if (cIdx <= 0 || cLum < 16) continue;
      var fAlpha = pData.featherAlpha[i];
      if (fAlpha < 0.99) sctx.globalAlpha = fAlpha;
      var sx = cacheOffX + pData.baseX[i] * scale;
      var sy = cacheOffY + pData.baseY[i] * scale;
      var bIdx = clamp(Math.floor(((cLum - 16) / 239) * (BUCKETS - 1)), 0, BUCKETS - 1);
      sctx.drawImage(
        pData.dotAtlas,
        cIdx * cellPx, bIdx * cellPx, cellPx, cellPx,
        sx - half, sy - half, box, box
      );
      if (fAlpha < 0.99) sctx.globalAlpha = 1.0;
    }

    if (pData.glowAtlas) {
      sctx.save();
      sctx.globalCompositeOperation = 'lighter';
      sctx.globalAlpha = 0.17;
      for (var j = 0; j < N; j++) {
        var reg2 = pData.regionArr[j];
        if (reg2 === R_EYE_L || reg2 === R_EYE_R) continue;
        var cIdx2 = pData.baseIdx[j];
        var cLum2 = pData.baseLum[j];
        if (cIdx2 <= 0 || cLum2 <= 202) continue;
        var fA2 = pData.featherAlpha[j];
        var sx2 = cacheOffX + pData.baseX[j] * scale;
        var sy2 = cacheOffY + pData.baseY[j] * scale;
        if (fA2 < 0.99) sctx.globalAlpha = 0.17 * fA2;
        sctx.drawImage(
          pData.glowAtlas,
          cIdx2 * gCellPx, 0, gCellPx, gCellPx,
          sx2 - gHalf, sy2 - gHalf, gBox, gBox
        );
        if (fA2 < 0.99) sctx.globalAlpha = 0.17;
      }
      sctx.restore();
    }

    pData.staticCacheReady = true;
  }

  function renderPortraitFrame(now) {
    if (!pData) return;
    pData.rafId = 0;

    if (document.hidden || !isSpaceActive() || state.masterT < 0.888) {
      if (state.ctx && pData.vw > 0 && pData.vh > 0) {
        state.ctx.setTransform(1, 0, 0, 1, 0, 0);
        state.ctx.clearRect(0, 0, state.canvasEl.width, state.canvasEl.height);
      }
      return;
    }

    var rawDt = (now - (pData.lastFrameNow || now)) * 0.001;
    var dt = clamp(rawDt, 0.001, 0.05);
    pData.lastFrameNow = now;

    // Hybrid rate-limited collection progress so both slow scrub & instant jump show swirling star assembly
    if (state.reducedMotion) {
      state.collectCurrent = state.collectTarget;
    } else {
      var diff = state.collectTarget - state.collectCurrent;
      if (Math.abs(diff) < 0.0005) {
        state.collectCurrent = state.collectTarget;
      } else if (diff > 0) {
        state.collectCurrent += Math.min(diff, dt * 0.54);
      } else {
        state.collectCurrent += Math.max(diff, -dt * 1.05);
      }
    }

    if (state.collectCurrent >= 0.999 && state.collectSettledAt < 0) {
      state.collectSettledAt = now * 0.001;
    } else if (state.collectCurrent < 0.99) {
      state.collectSettledAt = -1;
    }

    // Keep DOM name/hexagon reveals synchronized with star collection completion
    applyProgressToDOM(state.masterT, false);

    if (!syncPortraitProjectionMetrics()) {
      schedulePortraitLoop(now);
      return;
    }

    var ctx = state.ctx;
    var vw = pData.vw;
    var vh = pData.vh;
    var dpr = pData.dpr;
    var cp = state.collectCurrent;

    if (cp <= 0.002) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      if (Math.abs(state.collectTarget - state.collectCurrent) > 0.001) {
        schedulePortraitLoop(now);
      }
      return;
    }

    var tSec = now * 0.001;
    var settledTime = state.collectSettledAt >= 0 ? Math.max(0, tSec - state.collectSettledAt) : 0;
    updateCursorAndRipples(dt);
    updateEyeSystem(dt, settledTime);

    var scale = pData.scale;
    var offX = pData.offX;
    var offY = pData.offY;
    var cur = pData.cursor;
    var ripples = pData.ripples;
    var interactRamp = cp >= 0.96 ? smooth01(0.96, 1.0, cp) : 0;
    var scatterFade = smooth01(0.890, 0.918, state.masterT);
    var isCollecting = cp < 0.999;

    var curRadius = 114;
    var curRadiusSq = curRadius * curRadius;
    var springK = 60.0;
    var damping = Math.exp(-dt * 10.5);
    var anyMovingNonEye = isCollecting || ripples.length > 0 || !pData.staticCacheReady;

    var cellPx = pData.dotAtlasCellPx;
    var box = pData.dotSpriteBoxCss;
    var half = pData.dotSpriteHalfCss;
    var gCellPx = pData.glowAtlasCellPx;
    var gBox = pData.glowBoxCss;
    var gHalf = pData.glowHalfCss;

    // Fast 1-blit cached path when collection finished and cursor displacement settled
    if (!anyMovingNonEye) {
      // Check if any displacement vector still decaying before committing to static cache blit
      for (var cCheck = 0; cCheck < pData.N; cCheck++) {
        if (pData.curOffX[cCheck] !== 0 || pData.curOffY[cCheck] !== 0) {
          anyMovingNonEye = true;
          break;
        }
      }
    }

    // Check active cursor hover near portrait before taking static fast path
    if (!anyMovingNonEye && cur.active && !state.reducedMotion) {
      var nearHover = cur.sx >= pData.rectLeft - 60 && cur.sx <= pData.rectLeft + pData.rectW + 60 &&
                      cur.sy >= pData.rectTop - 60 && cur.sy <= pData.rectTop + pData.rectH + 60;
      if (nearHover && cur.idleTime < 0.8) {
        anyMovingNonEye = true;
      }
    }

    if (!anyMovingNonEye && pData.staticCacheReady) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      var pad = pData.cachePad;
      ctx.drawImage(
        pData.staticCacheCanvas,
        pData.rectLeft - pad,
        pData.rectTop - pad,
        pData.rectW + pad * 2,
        pData.rectH + pad * 2
      );

      // Draw live blinking + gaze-tracking eyes cleanly on top
      var N0 = pData.N;
      for (var ei = 0; ei < N0; ei++) {
        var regE = pData.regionArr[ei];
        if (regE !== R_EYE_L && regE !== R_EYE_R) continue;
        var resE = evaluateEyeCell(ei, pData.baseLum[ei]);
        var eLum = resE.lum;
        if (eLum < 28) continue;
        var eIdx = clamp(Math.floor(Math.pow(eLum / 255, 0.90) * (pData.RAMP_LEN - 1)), 1, pData.RAMP_LEN - 1);
        var esx = offX + pData.baseX[ei] * scale;
        var esy = offY + pData.baseY[ei] * scale;
        var ebIdx = clamp(Math.floor(((eLum - 16) / 239) * (BUCKETS - 1)), 0, BUCKETS - 1);
        ctx.drawImage(
          pData.dotAtlas,
          eIdx * cellPx, ebIdx * cellPx, cellPx, cellPx,
          esx - half, esy - half, box, box
        );
      }

      if (!state.reducedMotion) {
        schedulePortraitLoop(now);
      }
      return;
    }

    if (!pData.staticCacheReady && pData.dotAtlas) {
      buildStaticPortraitCache();
    }

    // Dynamic pass: star-collection convergence + cursor spring displacement + ripples
    pData.bucketCnt.fill(0);
    pData.glowCnt = 0;

    var portraitCx = pData.rectLeft + pData.rectW * 0.5;
    var portraitCy = pData.rectTop + pData.rectH * 0.5;
    var skyExtent = Math.hypot(vw, vh) * 0.58;
    var N = pData.N;

    for (var i = 0; i < N; i++) {
      var origIdx = pData.baseIdx[i];
      var origLum = pData.baseLum[i];
      if (origIdx <= 0 || origLum < 16) continue;

      var reg = pData.regionArr[i];
      var tx = offX + pData.baseX[i] * scale;
      var ty = offY + pData.baseY[i] * scale;
      var lum = origLum;
      var charIdx = origIdx;
      var extraGlow = 0;
      var dotAlpha = pData.featherAlpha[i] * scatterFade;

      if (reg === R_EYE_L || reg === R_EYE_R) {
        if (cp >= 0.85) {
          var eyeRes = evaluateEyeCell(i, origLum);
          lum = eyeRes.lum;
          charIdx = lum < 28 ? 0 : clamp(Math.floor(Math.pow(lum / 255, 0.90) * (pData.RAMP_LEN - 1)), 1, pData.RAMP_LEN - 1);
          extraGlow += eyeRes.shimmer * 0.78;
        }
        if (charIdx <= 0) continue;
      }

      var sx, sy;

      if (isCollecting && !state.reducedMotion) {
        var sp = pData.scSpawn[i];
        var lk = pData.scLock[i];
        var flightU = clamp01((cp - sp) / Math.max(0.01, lk - sp));
        var conv = smootherstep01(flightU);

        // Origin far out in deep-space starfield around the whole screen
        var radPx = pData.scDist[i] * skyExtent;
        var originX = portraitCx + pData.scDirX[i] * radPx;
        var originY = portraitCy + pData.scDirY[i] * radPx * 0.86;

        // Graceful spiral inward sweep (zero straight-line robotic slide)
        var ddx = tx - originX;
        var ddy = ty - originY;
        var arcFactor = Math.sin(conv * Math.PI) * pData.scSwirl[i];
        sx = originX + ddx * conv - ddy * arcFactor;
        sy = originY + ddy * conv + ddx * arcFactor;

        if (flightU < 1.0) {
          anyMovingNonEye = true;
          // Guide stars gleam brightly across dark sky; dense halftone infill stays translucent until condensing
          var guide = pData.isGuideStar[i] === 1;
          var skyFloor = guide ? 0.86 : 0.24;
          var preSpawn = smooth01(0.0, sp + 0.06, cp);
          dotAlpha *= preSpawn * (skyFloor + (1.0 - skyFloor) * Math.pow(conv, 1.25));
          if (guide && flightU > 0.02) {
            lum = Math.max(lum, 208);
            charIdx = Math.max(charIdx, 8);
            extraGlow += 0.58 * (1.0 - conv * 0.35);
          } else {
            lum = Math.max(lum, 145);
          }
        } else {
          // Crisp brief arrival sparkle right when star locks into Parth's portrait
          var sinceLock = cp - lk;
          if (sinceLock < 0.14) {
            var gleam = 1.0 - sinceLock / 0.14;
            var g2 = gleam * gleam;
            lum = Math.min(255, lum + g2 * 72);
            extraGlow += g2 * 0.48;
          }
        }
      } else {
        // Settled portrait coordinates in portrait space for spring interaction
        var px = pData.baseX[i];
        var py = pData.baseY[i];
        var forceX = 0;
        var forceY = 0;
        var rippleGlint = 0;

        if (!state.reducedMotion && interactRamp > 0.01) {
          var resp = reg === R_HAIR ? 1.50 : ((reg === R_EYE_L || reg === R_EYE_R) ? 0.34 : 1.05);
          if (cur.active) {
            var cdx = px - cur.px;
            var cdy = py - cur.py;
            var d2 = cdx * cdx + cdy * cdy;
            if (d2 < curRadiusSq && d2 > 0.001) {
              var cdist = Math.sqrt(d2);
              var falloff = 1 - cdist / curRadius;
              var smoothF = falloff * falloff * (3 - 2 * falloff);
              var nx = cdx / cdist;
              var ny = cdy / cdist;
              var push = 720 * smoothF * resp * interactRamp;
              forceX += nx * push - ny * push * 0.20;
              forceY += ny * push + nx * push * 0.20;
              if (cur.speed > 12) {
                var drag = smoothF * (reg === R_HAIR ? (0.45 * pData.hairWeight[i] + 0.25) : 0.28) * 0.85 * interactRamp;
                forceX += cur.vx * drag;
                forceY += cur.vy * drag;
              }
              rippleGlint += smoothF * 44 * resp;
            }
          }

          for (var r2 = 0; r2 < ripples.length; r2++) {
            var rp2 = ripples[r2];
            var rdx = px - rp2.x;
            var rdy = py - rp2.y;
            var rdist = Math.hypot(rdx, rdy);
            var band = Math.abs(rdist - rp2.radius);
            if (band < 32 && rdist > 1) {
              var wave = Math.cos((band / 32) * Math.PI * 0.5);
              var env = (1 - rp2.age / rp2.life) * rp2.strength * wave * wave;
              var rPush = 580 * env * resp * interactRamp;
              forceX += (rdx / rdist) * rPush;
              forceY += (rdy / rdist) * rPush;
              rippleGlint += env * 52;
            }
          }
        }

        var vx = (pData.curVelX[i] + (forceX - pData.curOffX[i] * springK) * dt) * damping;
        var vy = (pData.curVelY[i] + (forceY - pData.curOffY[i] * springK) * dt) * damping;
        var ox = pData.curOffX[i] + vx * dt;
        var oy = pData.curOffY[i] + vy * dt;
        var maxDisp = reg === R_HAIR ? 34 : ((reg === R_EYE_L || reg === R_EYE_R) ? 8 : 20);
        var dMag = Math.hypot(ox, oy);
        if (dMag > maxDisp) {
          var ds = maxDisp / dMag;
          ox *= ds;
          oy *= ds;
        }
        pData.curVelX[i] = vx;
        pData.curVelY[i] = vy;
        pData.curOffX[i] = ox;
        pData.curOffY[i] = oy;

        if (Math.abs(ox) <= 0.04 && Math.abs(oy) <= 0.04 && Math.abs(vx) <= 0.25 && Math.abs(vy) <= 0.25 && forceX === 0 && forceY === 0) {
          pData.curOffX[i] = 0;
          pData.curOffY[i] = 0;
          pData.curVelX[i] = 0;
          pData.curVelY[i] = 0;
        }

        sx = offX + (px + ox) * scale;
        sy = offY + (py + oy) * scale;

        if (rippleGlint > 0.5) {
          lum = clamp(lum + rippleGlint, 0, 255);
          if (rippleGlint > 10) {
            charIdx = clamp(charIdx + Math.round(rippleGlint / 24), 1, pData.RAMP_LEN - 1);
          }
          extraGlow += Math.min(0.45, rippleGlint / 90);
        }
      }

      if (dotAlpha <= 0.02 || sx < -24 || sx > vw + 24 || sy < -24 || sy > vh + 24) continue;

      var bIdx = clamp(Math.floor(((lum - 16) / 239) * (BUCKETS - 1)), 0, BUCKETS - 1);
      var pos = pData.bucketCnt[bIdx]++;
      pData.bucketChar[bIdx][pos] = charIdx;
      pData.bucketX[bIdx][pos] = sx;
      pData.bucketY[bIdx][pos] = sy;
      pData.bucketAlpha[bIdx][pos] = dotAlpha;

      if (lum > 194 || extraGlow > 0.14) {
        var gStr = clamp(((lum - 188) / 70) * 0.55 + extraGlow, 0.12, 1.0) * dotAlpha;
        pData.glowChar[pData.glowCnt] = charIdx;
        pData.glowX[pData.glowCnt] = sx;
        pData.glowY[pData.glowCnt] = sy;
        pData.glowAlpha[pData.glowCnt] = gStr;
        pData.glowCnt++;
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    if (pData.dotAtlas) {
      for (var b = 0; b < BUCKETS; b++) {
        var cnt = pData.bucketCnt[b];
        if (cnt === 0) continue;
        var srcY = b * cellPx;
        var chars = pData.bucketChar[b];
        var xs = pData.bucketX[b];
        var ys = pData.bucketY[b];
        var als = pData.bucketAlpha[b];
        for (var j = 0; j < cnt; j++) {
          var ci = chars[j];
          if (ci <= 0) continue;
          var aVal = als[j];
          if (aVal < 0.99) ctx.globalAlpha = aVal;
          ctx.drawImage(
            pData.dotAtlas,
            ci * cellPx, srcY, cellPx, cellPx,
            xs[j] - half, ys[j] - half, box, box
          );
          if (aVal < 0.99) ctx.globalAlpha = 1.0;
        }
      }

      if (pData.glowCnt > 0 && pData.glowAtlas) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var g = 0; g < pData.glowCnt; g++) {
          var ga = pData.glowAlpha[g];
          if (ga > 0.15) {
            var gci = pData.glowChar[g];
            if (gci > 0) {
              ctx.globalAlpha = Math.min(0.32, ga * 0.24);
              ctx.drawImage(
                pData.glowAtlas,
                gci * gCellPx, 0, gCellPx, gCellPx,
                pData.glowX[g] - gHalf, pData.glowY[g] - gHalf, gBox, gBox
              );
            }
          }
        }
        ctx.restore();
      }
    }

    if (!state.reducedMotion || Math.abs(state.collectTarget - state.collectCurrent) > 0.001) {
      schedulePortraitLoop(now);
    }
  }

  function schedulePortraitLoop() {
    if (!pData || pData.rafId || document.hidden || !isSpaceActive() || state.masterT < 0.888) return;
    pData.rafId = requestAnimationFrame(renderPortraitFrame);
  }

  function stopPortraitLoop() {
    if (pData && pData.rafId) {
      cancelAnimationFrame(pData.rafId);
      pData.rafId = 0;
    }
  }

  // =========================================================================
  // DOM DISPATCH & THREE.JS CONSTELLATION SYNCHRONIZATION
  // =========================================================================
  function queryElements() {
    state.dispatchEl = document.getElementById('dispatch');
    state.centerEl = document.getElementById('centralIdentityZone');
    state.stageEl = document.getElementById('spacePortraitStage');
    state.headerEl = document.getElementById('dispatchIdentityHeader');
    state.arrayStageEl = document.getElementById('projectionArrayStage');
    state.beamsLayerEl = document.getElementById('projectionBeamsLayer');
    state.canvasEl = document.getElementById('spacePortraitCanvas');
    if (state.canvasEl && !state.ctx) {
      state.ctx = state.canvasEl.getContext('2d', { alpha: true });
    }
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
    var isSpace = isSpaceActive();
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
            if (!isSpaceActive()) {
              stopPortraitLoop();
            } else if (state.masterT >= 0.888) {
              schedulePortraitLoop();
            }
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
    if (!hRect || hRect.width < 20 || hRect.height < 12) return;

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
    var pRect = (state.stageEl && state.stageEl.getBoundingClientRect) ? toRectObj(state.stageEl.getBoundingClientRect()) : null;
    var sig = centerRect.left + ',' + centerRect.top + ',' + centerRect.width + ',' + centerRect.height + '|' +
      (pRect ? pRect.left + ',' + pRect.top + ',' + pRect.width + ',' + pRect.height : '') + '|' +
      hexRects.map(function (r) { return r.left + ',' + r.top + ',' + r.width + ',' + r.height; }).join(';') + '|' +
      metaRects.map(function (r) { return r.left + ',' + r.top + ',' + r.width; }).join(';');
    if (!forceSync && sig === state.lastLayoutSig) return;
    state.lastLayoutSig = sig;

    if (typeof global.GalaxyJourney.setContactConstellationLayout === 'function') {
      global.GalaxyJourney.setContactConstellationLayout({
        centerRect: centerRect,
        portraitRect: pRect,
        hexRects: hexRects,
        metaRects: metaRects
      });
    } else {
      global.GalaxyJourney.setPortraitViewportRect(centerRect);
    }
  }

  function applyProgressToDOM(t, forceApply) {
    var cp = state.collectCurrent;
    var sig = t.toFixed(4) + ':' + cp.toFixed(3);
    if (!forceApply && sig === state.lastAppliedSig) return;
    state.lastAppliedSig = sig;

    var holoP;
    if (state.reducedMotion) {
      holoP = t >= 0.935 ? 1.0 : 0.0;
    } else {
      holoP = Math.min(smooth01(0.938, 0.974, t), smooth01(0.56, 0.92, cp));
    }

    if (state.centerEl) {
      state.centerEl.style.setProperty('--holo-p', holoP.toFixed(3));
    }

    PROJECTION_SCHEDULE.forEach(function (item) {
      var panel = state.panelsById[item.id];
      if (!panel) return;
      var panelP;
      if (state.reducedMotion) {
        panelP = smooth01(item.panelStart, item.panelStart + 0.012, t);
      } else {
        panelP = Math.min(
          smooth01(item.panelStart, item.panelEnd, t),
          smooth01(item.collectMin, item.collectMax, cp)
        );
      }
      panel.style.setProperty('--p', panelP.toFixed(3));
    });
  }

  function updateFlightProgress(masterT) {
    var t = Math.max(0.0, Math.min(1.0, typeof masterT === 'number' ? masterT : 0.0));
    state.masterT = t;

    if (!state.initialized) {
      init();
    }

    if (t <= 0.888) {
      state.collectTarget = 0.0;
      if (t <= 0.880) {
        state.collectCurrent = 0.0;
        state.collectSettledAt = -1;
      }
    } else {
      state.collectTarget = smooth01(COLLECT_T_START, COLLECT_T_END, t);
      syncConstellationAnchors(false);
    }

    applyProgressToDOM(t, false);

    if (t >= 0.888 && isSpaceActive()) {
      schedulePortraitLoop();
    } else if (t < 0.885 && state.collectCurrent <= 0.002) {
      stopPortraitLoop();
      if (state.ctx && pData && pData.vw > 0 && pData.vh > 0) {
        state.ctx.setTransform(1, 0, 0, 1, 0, 0);
        state.ctx.clearRect(0, 0, state.canvasEl.width, state.canvasEl.height);
      }
    }
  }

  function handleResize() {
    checkReducedMotion();
    syncPortraitProjectionMetrics();
    syncConstellationAnchors(true);
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    checkReducedMotion();
    initPortraitEngine();
    queryElements();
    syncFormModalPlacement();
    bindDialogControls();
    syncPortraitProjectionMetrics();
    syncConstellationAnchors(true);

    if (typeof ResizeObserver !== 'undefined') {
      state.resizeObserver = new ResizeObserver(function () {
        syncPortraitProjectionMetrics();
        syncConstellationAnchors(false);
      });
      if (state.arrayStageEl) state.resizeObserver.observe(state.arrayStageEl);
      if (state.stageEl) state.resizeObserver.observe(state.stageEl);
      if (state.headerEl) state.resizeObserver.observe(state.headerEl);
    }

    global.addEventListener('resize', handleResize, { passive: true });

    // Interactive gaze & wave ripples on the portrait
    global.addEventListener('pointermove', function (e) {
      if (!pData || !isSpaceActive() || state.masterT < 0.94) return;
      pData.cursor.sx = e.clientX;
      pData.cursor.sy = e.clientY;
      pData.cursor.active = true;
      pData.cursor.idleTime = 0;
    }, { passive: true });

    global.addEventListener('pointerdown', function (e) {
      if (!pData || !isSpaceActive() || state.masterT < 0.96 || !pData.scale) return;
      if (e.target && e.target.closest && (e.target.closest('.orbit-node-link, button, a, dialog'))) return;
      pData.cursor.sx = e.clientX;
      pData.cursor.sy = e.clientY;
      pData.cursor.active = true;
      pData.cursor.idleTime = 0;
      var nearPortrait = e.clientX >= pData.rectLeft - 35 && e.clientX <= pData.rectLeft + pData.rectW + 35 &&
                         e.clientY >= pData.rectTop - 35 && e.clientY <= pData.rectTop + pData.rectH + 35;
      if (nearPortrait && !state.reducedMotion) {
        if (pData.ripples.length >= 8) pData.ripples.shift();
        pData.ripples.push({
          x: (e.clientX - pData.offX) / pData.scale,
          y: (e.clientY - pData.offY) / pData.scale,
          radius: 9,
          maxRadius: 185,
          strength: 1.0,
          age: 0,
          life: 0.72
        });
      }
    }, { passive: true });

    global.addEventListener('pointerleave', function () {
      if (!pData) return;
      pData.cursor.active = false;
      pData.cursor.vx = 0;
      pData.cursor.vy = 0;
      pData.cursor.speed = 0;
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopPortraitLoop();
      } else if (isSpaceActive() && state.masterT >= 0.888) {
        if (pData) pData.lastFrameNow = performance.now();
        schedulePortraitLoop();
      }
    });
  }

  function start() {
    if (!state.initialized) init();
    state.running = true;
    syncPortraitProjectionMetrics();
    syncConstellationAnchors(true);
    if (isSpaceActive() && state.masterT >= 0.888) {
      schedulePortraitLoop();
    }
  }

  function stop() {
    state.running = false;
    stopPortraitLoop();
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
      figureAlpha: Number(state.collectCurrent.toFixed(2)),
      nameRing: t >= 0.944 ? 'active' : 'off',
      formOpacity: Number((isFinite(inquiryP) ? inquiryP : 0).toFixed(2)),
      beamCount: 0,
      portraitCollect: Number(state.collectCurrent.toFixed(3))
    };
  }

  var api = {
    init: init,
    start: start,
    stop: stop,
    updateFlightProgress: updateFlightProgress,
    recomputeBeams: function () {
      syncPortraitProjectionMetrics();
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

/* EduYoung 2027 · Concept B "Atlas"
 * The option space as one surface. DOM + SVG + CSS transforms, no WebGL.
 * Camera: independent critically damped springs on x, y and log(scale);
 * drag tracks 1:1, release hands velocity to the spring with momentum
 * projection; rubber-band at the edges. Every reply re-lays the surface. */
(function () {
  'use strict';
  var E = window.EYEngine;
  if (!E) return;
  var L = E.labels;
  var STORE = E.store('atlas');
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var MOBILE = window.matchMedia('(max-width: 767px)');

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // engine strings may contain dashes used as separators; the concept's type rules ban them
  function clean(s) { return String(s == null ? '' : s).replace(/\s*[—–]\s*/g, ': '); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  // engine whatHappensNext appends '으로' to every channel (전화으로/이메일으로); see ENGINE-ISSUES.md
  function fixJosa(t) { return String(t).replace(/(전화|이메일)으로/g, '$1로'); }
  function josa(w, a, b) {
    w = String(w); if (a === '으로') { var c = w.charCodeAt(w.length - 1); if (c >= 0xAC00 && c <= 0xD7A3) { var j = (c - 0xAC00) % 28; return j === 0 || j === 8 ? b : a; } return b; }
    return E.josa(w, a, b);
  }

  // ------------------------------------------------------------ geometry constants
  var GRID = 400, GX0 = -2000, GY0 = -1600, COLS = 'ABCDEFGHIJKL';
  var AX_Y = 820, X0 = -560, K1 = 64, K2 = 22;   // prep months: 64u, course months: 22u (scale change marked)
  var LANE_Y0 = 1410, LANE_DY = 132, MS_ROW = 100;
  var BOUNDS = { x0: -1750, x1: 2000, y0: -1150, y1: 1700 };
  function gridRef(x, y) {
    var c = Math.floor((x - GX0) / GRID), r = Math.floor((y - GY0) / GRID) + 1;
    return (COLS[clamp(c, 0, COLS.length - 1)] || 'A') + clamp(r, 1, 12);
  }
  function geo(lon, lat) { return [530 + (lon - 115) * 24, (-lat - 30) * 28]; }

  // ------------------------------------------------------------ copy
  var COND_LABEL = { applicant: '지금 상황', field: '분야', city: '도시', start: '시작 시기', english: '영어', child: '자녀 학년', accompany: '거주 방식', priorDegree: '학부 전공' };
  var COND_ORDER = ['applicant', 'field', 'city', 'start', 'english', 'child', 'accompany', 'priorDegree'];
  var FIT = { recommended: '먼저 볼 길', possible: '가능한 길', stretch: '조건 확인 후 가능한 길', alternative: '다른 길', living: '생활 방식' };
  var WHO = { school: '학교 확인', migration: '이민 담당 상담사', adviser: '상담사', student: '직접 정하기' };
  var NOTE_K = { route: '상담사가 확인할 질문', info: '비용 안내', human: '상담 연결', warn: '일정 주의' };
  var ASK = {
    field: '어떤 공부를 생각하고 있어요? 정하지 않았다면 큰 분야만 골라도 돼요.',
    city: '마음에 둔 도시가 있어요? 없으면 오른쪽 도시들을 둘러보고 골라도 돼요.',
    start: '언제쯤 시작하고 싶어요? 대략적인 시기만 알려 주면 그때부터 거꾸로 준비 일정을 잡아 볼게요.',
    english: '영어 점수가 있으면 알려 주세요. 없으면 체감 수준만 골라도 돼요.',
    child: '자녀가 지금 몇 학년이에요? 학년에 따라 학교 선택이 달라져요.',
    priorDegree: '학부 전공이 회계나 경영 쪽이에요? 전공에 따라 맞는 과정이 달라져요.',
    accompany: '자녀 혼자 지내나요, 부모 한 분이 함께 지내나요?',
    applicant: '지금 어떤 상황에 가까워요?'
  };
  var GAP_TEXT = { field: '분야 미정', city: '도시 미정', start: '시작 시기 미정', english: '영어 수준 미입력', child: '자녀 학년 미입력', accompany: '거주 방식 미정', priorDegree: '학부 전공 미입력', applicant: '현재 상황 미입력' };
  var TYPES = [
    { id: 'english', t: '영어 과정', d: '생활 영어, 시험 대비, 진학 영어. 기간은 레벨에 따라 달라요.', token: '어학연수' },
    { id: 'vet', t: '직업교육 디플로마', d: '실무 중심 과정. 학위 과정으로 이어지는 경우도 있어요(학교 확인 필요).', token: '디플로마 과정' },
    { id: 'bachelor', t: '학사', d: '학위 과정. 기간과 입학 조건은 학교마다 달라요.', token: '학사 과정' },
    { id: 'master', t: '석사·대학원', d: '학부 졸업 후. 대학원 디플로마로 짧게 시작하는 길도 있어요.', token: '석사 과정' },
    { id: 'secondary', t: '중·고등학교', d: '공립·사립 국제학생 프로그램. 숙소와 보호 방식을 함께 정해요.', token: '자녀 중고등학교' },
    { id: 'primary', t: '초등학교', d: '자녀 학년과 부모 동반 여부에 따라 준비가 달라져요.', token: '자녀 초등학교' }
  ];
  var FIELDS = ['accounting', 'nursing', 'it', 'business', 'design', 'engineering', 'hospitality', 'earlychildhood', 'socialwork'];
  var CITY_GEO = {
    perth: [115.86, -31.95, 'b'], adelaide: [138.6, -34.93, 'bl'], melbourne: [144.96, -37.81, 'l'], hobart: [147.33, -42.88, 'b'],
    canberra: [149.13, -35.28, 'br'], sydney: [151.21, -33.87, 'r'], brisbane: [153.03, -27.47, 'L1'], goldcoast: [153.4, -28.0, 'L2'],
    sunshinecoast: [153.07, -26.65, 'L0'], cairns: [145.77, -16.92, 'r']
  };
  // simplified outline (own drawing, approximate): mainland + Tasmania
  var AUS = [[129, -14.9], [130.8, -12.4], [136.8, -12.2], [135.9, -15], [140.8, -17.5], [141.6, -12.6], [142.5, -10.7], [145.4, -15], [146, -18.5], [149.2, -21.1], [153, -25.2], [153.6, -28.6], [152.9, -31.4], [151.2, -33.9], [150.1, -36.3], [149.9, -37.5], [146.4, -39.1], [144.4, -38.3], [141, -38.1], [139.7, -37], [138.5, -35.6], [137.8, -33], [135.9, -34.8], [134, -32.9], [131.2, -31.5], [126, -32.3], [123.6, -33.9], [118, -35], [115, -34.3], [115.7, -31.6], [114.9, -29], [113.4, -24.5], [114.1, -21.8], [116.7, -20.6], [121, -19.5], [122.2, -17], [125, -15], [128.2, -15]];
  var TAS = [[144.7, -40.7], [148.3, -40.9], [148, -43.2], [146, -43.6], [145.2, -42.2]];
  var CITY_LINE = {};
  Object.keys(L.CITY).forEach(function (c) { var l = E.buildPlan({ city: c }).life.city; CITY_LINE[c] = /정하지 않았다면/.test(l) ? '' : l; });

  // ------------------------------------------------------------ state
  var BLANK = { v: 1, msgs: [], profile: {}, qfa: [], notes: [], lastUnderstood: [], chosen: null, chosenBy: null, share: {}, channel: 'kakao', contact: { name: '', reach: '' }, sent: false, registered: false, portal: { decided: null, slot: null, docs: {} }, tokens: [], skipped: {}, view: null };
  var S = Object.assign({}, JSON.parse(JSON.stringify(BLANK)), STORE.load());
  if (!S.v) S = JSON.parse(JSON.stringify(BLANK));
  var plan = null, prevPlanSig = null, lastSend = { t: 0, text: '' };
  function save() { STORE.save(S); }

  function hasAsked() { return S.msgs.some(function (m) { return m.me; }); }
  function level(p) { return p.field && L.FIELD[p.field] ? L.FIELD[p.field].level : null; }
  function condValue(key, p) {
    p = p || S.profile; var v = p[key];
    if (v == null) return '';
    switch (key) {
      case 'applicant': return L.APPLICANT[v] ? L.APPLICANT[v].ko : v;
      case 'field': return L.FIELD[v] ? L.FIELD[v].ko : v;
      case 'city': return L.CITY[v] ? L.CITY[v].ko : v;
      case 'start': return v.asap ? '가능한 한 빨리' : v.month ? v.year + '년 ' + v.month + '월' : v.year + '년 중';
      case 'english': return v.score ? v.test + ' ' + (v.test === 'IELTS' ? Number(v.score).toFixed(1) : v.score) : L.ENGLISH_LEVEL[v.level] || '';
      case 'child': return v.grade ? v.grade.ko : v.age ? v.age + '세' : '';
      case 'accompany': return v ? '부모 동반' : '자녀 혼자(홈스테이 등)';
      case 'priorDegree': return { accounting: '회계', business: '경영·경제 계열', other: '다른 전공' }[v] || v;
    }
    return String(v);
  }
  function nextAsk(p) {
    var miss = E.missing(p).filter(function (k) { return !S.skipped[k]; });
    if (!miss.length) return null;
    var k = miss[0];
    var q;
    if (k === 'start' && level(p) === 'school') q = E.questions.startChild;
    else if (k === 'city' && p.cityCandidates && p.cityCandidates.length > 1) { q = E.nextQuestion(p); if (!q || q.key !== 'city') q = E.questions.city; }
    else q = E.questions[k];
    if (!q) return null;
    var ko = (k === 'city' && p.cityCandidates && p.cityCandidates.length > 1) ? clean(q.ko) : (k === 'start' && level(p) === 'school' ? clean(q.ko) : ASK[k] || clean(q.ko));
    return { key: k, ko: ko, options: q.options.slice() };
  }
  function laneOptions() { return plan ? plan.options.filter(function (o) { return o.kind !== 'living'; }) : []; }
  function chosenOption() {
    var opts = laneOptions(); if (!opts.length) return null;
    var c = S.chosen && opts.filter(function (o) { return o.id === S.chosen; })[0];
    if (!c) { c = opts[0]; if (S.chosenBy === 'user') S.chosenBy = null; }
    if (S.chosenBy !== 'user') S.chosen = opts[0].id;
    return c || opts[0];
  }
  function computePlan() {
    plan = S.profile.field ? E.buildPlan(S.profile) : null;
    if (plan) chosenOption();
  }
  function planSig(pl) {
    if (!pl) return null;
    var lo = pl.options.filter(function (o) { return o.kind !== 'living'; });
    return { top: lo[0] && lo[0].id, topName: lo[0] && lo[0].short, tight: pl.timeline.tight, start: pl.timeline.startLabel || null, city: pl.goal.city, field: pl.goal.field, n: lo.length };
  }

  // ------------------------------------------------------------ DOM refs
  var body = document.body, viewport = $('#viewport'), world = $('#world'), layer = $('#layer'), edges = $('#edges');
  var qcard = $('#qcard'), qInput = $('#qInput'), composer = $('#composer'), qErr = $('#qErr'), qReply = $('#qReply'), qThread = $('#qThread');
  var insp = $('#insp'), inspBody = $('#inspBody'), inspTitle = $('#inspTitle'), inspRef = $('#inspRef');
  var panel = $('#panel'), panelBody = $('#panelBody'), panelTitle = $('#panelTitle');
  var minimap = $('#minimap'), listInner = $('#listInner'), announcer = $('#announcer'), toastEl = $('#toast');
  var rulerX = $('.ruler--x'), rulerY = $('.ruler--y'), zoomVal = $('#zoomVal'), gridRefEl = $('#gridRef');
  var mdock = $('#mdock');
  $('#qAway').setAttribute('tabindex', '0');

  function announce(t) { announcer.textContent = ''; setTimeout(function () { announcer.textContent = t; }, 30); }
  var toastT;
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3600); }

  // ------------------------------------------------------------ camera
  var W = 1, H = 1;
  var cam = { x: 100, y: -60, ls: Math.log(0.5), vx: 0, vy: 0, vls: 0, tx: 100, ty: -60, tls: Math.log(0.5), resp: 0.42, running: false, dirty: true };
  var SMIN = 0.18, SMAX = 1.6;
  function scale() { return Math.exp(cam.ls); }
  function measure() { var r = viewport.getBoundingClientRect(); W = r.width || window.innerWidth; H = r.height || window.innerHeight; }
  function w2s(x, y) { var s = scale(); return { x: W / 2 + (x - cam.x) * s, y: H / 2 + (y - cam.y) * s }; }
  function s2w(x, y) { var s = scale(); return { x: cam.x + (x - W / 2) / s, y: cam.y + (y - H / 2) / s }; }
  function rubber(over, dim) { var c = 0.55; return (over * dim * c) / (dim + c * Math.abs(over)); }
  function clampCenter(x, y) { return { x: clamp(x, BOUNDS.x0, BOUNDS.x1), y: clamp(y, BOUNDS.y0, BOUNDS.y1) }; }
  function flyTo(x, y, s, opts) {
    opts = opts || {};
    var c = clampCenter(x, y);
    cam.tx = c.x; cam.ty = c.y; cam.tls = Math.log(clamp(s == null ? scale() : s, SMIN, SMAX));
    cam.resp = opts.resp || 0.42;
    if (opts.vx != null) { cam.vx = opts.vx; cam.vy = opts.vy; }
    if (RM.matches || opts.instant) { cam.x = cam.tx; cam.y = cam.ty; cam.ls = cam.tls; cam.vx = cam.vy = cam.vls = 0; cam.dirty = true; apply(); return; }
    startLoop();
  }
  function setNow(x, y, ls) { cam.x = cam.tx = x; cam.y = cam.ty = y; if (ls != null) cam.ls = cam.tls = ls; cam.vx = cam.vy = cam.vls = 0; cam.dirty = true; requestApply(); }
  var applyReq = false;
  function requestApply() { if (applyReq) return; applyReq = true; requestAnimationFrame(function () { applyReq = false; apply(); }); }
  var lastT = 0, settleT;
  function startLoop() { if (cam.running) return; cam.running = true; lastT = performance.now(); world.classList.add('is-moving'); requestAnimationFrame(tick); }
  function spring(pos, vel, target, dt, resp) {
    var w = 2 * Math.PI / resp, k = w * w, c = 2 * w; // damping ratio 1: no overshoot
    var a = -k * (pos - target) - c * vel; vel += a * dt; pos += vel * dt; return [pos, vel];
  }
  function tick(now) {
    var dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    var steps = Math.ceil(dt / 0.004), h = dt / steps, r;
    for (var i = 0; i < steps; i++) {
      r = spring(cam.x, cam.vx, cam.tx, h, cam.resp); cam.x = r[0]; cam.vx = r[1];
      r = spring(cam.y, cam.vy, cam.ty, h, cam.resp); cam.y = r[0]; cam.vy = r[1];
      r = spring(cam.ls, cam.vls, cam.tls, h, cam.resp); cam.ls = r[0]; cam.vls = r[1];
    }
    cam.dirty = true; apply();
    var done = Math.abs(cam.x - cam.tx) < 0.3 && Math.abs(cam.y - cam.ty) < 0.3 && Math.abs(cam.ls - cam.tls) < 0.0008 && Math.abs(cam.vx) < 2 && Math.abs(cam.vy) < 2 && Math.abs(cam.vls) < 0.01;
    if (done || drag.active) { if (done) { cam.x = cam.tx; cam.y = cam.ty; cam.ls = cam.tls; cam.vx = cam.vy = cam.vls = 0; apply(); } cam.running = false; settle(); return; }
    requestAnimationFrame(tick);
  }
  function settle() { clearTimeout(settleT); settleT = setTimeout(function () { if (!cam.running && !drag.active) world.classList.remove('is-moving'); }, 160); }
  var lodNow = '';
  function apply() {
    if (!cam.dirty) return; cam.dirty = false;
    var s = scale();
    world.style.transform = 'translate3d(' + (W / 2 - cam.x * s).toFixed(2) + 'px,' + (H / 2 - cam.y * s).toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
    var lod = s < 0.6 ? 'far' : s < 0.98 ? 'mid' : 'near';
    if (lod !== lodNow) { world.dataset.lod = lod; lodNow = lod; }
    zoomVal.textContent = Math.round(s * 100) + '%';
    gridRefEl.textContent = gridRef(cam.x, cam.y);
    drawRulers(s); drawViewRect(); placeCard();
  }
  function drawRulers(s) {
    if (MOBILE.matches) return;
    var hx = '', hy = '', here = gridRef(cam.x, cam.y), hc = here[0], hr = here.slice(1);
    for (var c = 0; c < COLS.length; c++) {
      var sx = w2s(GX0 + c * GRID + GRID / 2, 0).x;
      if (sx > 10 && sx < W - 10) hx += '<span style="left:' + sx.toFixed(1) + 'px"' + (COLS[c] === hc ? ' class="is-here"' : '') + '>' + COLS[c] + '</span>';
    }
    for (var r = 1; r <= 12; r++) {
      var sy = w2s(0, GY0 + (r - 1) * GRID + GRID / 2).y - 18;
      if (sy > 10 && sy < H - 30) hy += '<span style="top:' + sy.toFixed(1) + 'px"' + (String(r) === hr ? ' class="is-here"' : '') + '>' + r + '</span>';
    }
    rulerX.innerHTML = hx; rulerY.innerHTML = hy;
  }

  // ------------------------------------------------------------ question card pinned to the origin
  var cardSize = { w: 492, h: 260 };
  function measureCard() { var wasAway = qcard.classList.contains('is-away') || qcard.classList.contains('is-compact'); if (!wasAway) { cardSize.w = qcard.offsetWidth; cardSize.h = qcard.offsetHeight; } }
  function rightInset() { if (MOBILE.matches) return 0; if (!panel.hidden) return panel.offsetWidth + 24; if (!insp.hidden) return insp.offsetWidth + 24; return 0; }
  function placeCard() {
    if (MOBILE.matches) return;
    var s = scale(), p = w2s(0, 0);
    var l = 18 + 14, t = 18 + 12, r = W - 14 - rightInset(), b = H - 14;
    var inside = p.x > l && p.x < r && p.y > t && p.y < b;
    var compact = s < 0.34 && hasAsked();
    var away = !inside;
    qcard.classList.toggle('is-away', away);
    qcard.classList.toggle('is-compact', compact && !away);
    // reviewer: the card body is display:none when away/compact; keep keyboard focus on the pill instead of losing it to <body>
    if ((away || compact) && qcard.querySelector('.qcard__body').contains(document.activeElement)) $('#qAway').focus({ preventScroll: true });
    var x, y;
    if (away || compact) {
      var cw = qcard.offsetWidth || 140, ch = qcard.offsetHeight || 44;
      x = clamp(p.x - cw / 2, l, r - cw); y = clamp(p.y - ch / 2, t, b - ch);
      var ang = Math.atan2(p.y - (y + ch / 2), p.x - (x + cw / 2)) * 180 / Math.PI + 90;
      $('.qcard__arrow', qcard).style.transform = 'rotate(' + (away ? ang : 0).toFixed(0) + 'deg)';
    } else {
      x = clamp(p.x - cardSize.w / 2, l, Math.max(l, r - cardSize.w)); y = clamp(p.y - cardSize.h / 2, t, Math.max(t, b - cardSize.h));
    }
    qcard.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
  }

  // ------------------------------------------------------------ pointer: drag / momentum / pinch / lasso
  var drag = { active: false, moved: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, hist: [], suppress: false, lasso: false };
  var pointers = new Map(), pinch = null;
  viewport.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { startPinch(); return; }
    var lassoMode = body.dataset.mode === 'share' && (body.dataset.tool === 'lasso' || e.shiftKey) && !e.target.closest('.nbtn');
    drag = { active: true, moved: false, id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, hist: [{ x: e.clientX, y: e.clientY, t: performance.now() }], suppress: false, lasso: lassoMode };
    cam.tx = cam.x; cam.ty = cam.y; cam.tls = cam.ls; cam.vx = cam.vy = cam.vls = 0; // grab mid-flight: start from the presentation value
  });
  viewport.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { movePinch(); return; }
    if (!drag.active || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; viewport.classList.add('is-dragging'); world.classList.add('is-moving'); try { viewport.setPointerCapture(e.pointerId); } catch (err) {} }
    if (drag.lasso) { drawLasso(e); return; }
    var s = scale(), nx = drag.cx - dx / s, ny = drag.cy - dy / s;
    if (nx < BOUNDS.x0) nx = BOUNDS.x0 - rubber(BOUNDS.x0 - nx, W / s); else if (nx > BOUNDS.x1) nx = BOUNDS.x1 + rubber(nx - BOUNDS.x1, W / s);
    if (ny < BOUNDS.y0) ny = BOUNDS.y0 - rubber(BOUNDS.y0 - ny, H / s); else if (ny > BOUNDS.y1) ny = BOUNDS.y1 + rubber(ny - BOUNDS.y1, H / s);
    cam.x = cam.tx = nx; cam.y = cam.ty = ny; cam.dirty = true; requestApply();
    drag.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (drag.hist.length > 6) drag.hist.shift();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) { pinch = null; settle(); } return; }
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false; viewport.classList.remove('is-dragging');
    if (!drag.moved) { settle(); return; }
    drag.suppress = true; setTimeout(function () { drag.suppress = false; }, 0);
    if (drag.lasso) { finishLasso(); settle(); return; }
    var h = drag.hist, a = h[0], z = h[h.length - 1], dt = Math.max(16, z.t - a.t) / 1000;
    var vx = (z.x - a.x) / dt, vy = (z.y - a.y) / dt;
    if (performance.now() - z.t > 80) { vx = vy = 0; }
    var s = scale(), d = 0.996, proj = function (v) { return (v / 1000) * d / (1 - d); };
    var tx = cam.x - proj(vx) / s, ty = cam.y - proj(vy) / s;
    flyTo(tx, ty, s, { vx: -vx / s, vy: -vy / s, resp: 0.55 });
  }
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('click', function (e) { if (drag.suppress) { e.stopPropagation(); e.preventDefault(); } }, true);
  function startPinch() {
    var p = Array.from(pointers.values()); drag.active = false;
    pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), ls: cam.ls, mid: s2w((p[0].x + p[1].x) / 2 - viewport.getBoundingClientRect().left, (p[0].y + p[1].y) / 2 - viewport.getBoundingClientRect().top) };
    world.classList.add('is-moving');
  }
  function movePinch() {
    var p = Array.from(pointers.values()); if (p.length < 2) return;
    var rect = viewport.getBoundingClientRect();
    var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), mx = (p[0].x + p[1].x) / 2 - rect.left, my = (p[0].y + p[1].y) / 2 - rect.top;
    var ls = clamp(pinch.ls + Math.log(d / pinch.d), Math.log(SMIN), Math.log(SMAX)), s = Math.exp(ls);
    setNow(pinch.mid.x - (mx - W / 2) / s, pinch.mid.y - (my - H / 2) / s, ls);
  }
  viewport.addEventListener('wheel', function (e) {
    e.preventDefault();
    var rect = viewport.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
    if (e.shiftKey && !e.ctrlKey) { var s0 = scale(); setNow(cam.x + (e.deltaY || e.deltaX) / s0, cam.y); return; }
    var dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    var anchor = s2w(mx, my);
    var ls = clamp(cam.ls - dy * (e.ctrlKey ? 0.01 : 0.0016), Math.log(SMIN), Math.log(SMAX)), s = Math.exp(ls);
    world.classList.add('is-moving'); settle();
    setNow(anchor.x - (mx - W / 2) / s, anchor.y - (my - H / 2) / s, ls);
  }, { passive: false });

  // lasso (handover: choose what to share by drawing around nodes)
  var lassoEl = $('#lasso'), lassoRect = null;
  function drawLasso(e) {
    var rect = viewport.getBoundingClientRect();
    var x0 = drag.sx - rect.left, y0 = drag.sy - rect.top, x1 = e.clientX - rect.left, y1 = e.clientY - rect.top;
    lassoRect = { l: Math.min(x0, x1), t: Math.min(y0, y1), r: Math.max(x0, x1), b: Math.max(y0, y1) };
    lassoEl.hidden = false;
    lassoEl.style.cssText = 'left:' + lassoRect.l + 'px;top:' + lassoRect.t + 'px;width:' + (lassoRect.r - lassoRect.l) + 'px;height:' + (lassoRect.b - lassoRect.t) + 'px';
  }
  function finishLasso() {
    lassoEl.hidden = true; if (!lassoRect) return;
    var vr = viewport.getBoundingClientRect(), keys = {};
    $$('.node[data-share]', layer).forEach(function (n) {
      var b = n.getBoundingClientRect();
      var l = b.left - vr.left, t = b.top - vr.top;
      if (l < lassoRect.r && l + b.width > lassoRect.l && t < lassoRect.b && t + b.height > lassoRect.t) keys[n.dataset.share] = 1;
    });
    var ks = Object.keys(keys);
    ks.forEach(function (k) { S.share[k] = true; });
    lassoRect = null; save(); render(); renderPanel();
    toast(ks.length ? '범위 안의 항목 ' + ks.length + '개를 공유 목록에 넣었어요.' : '범위 안에 공유할 수 있는 항목이 없어요.');
  }

  // keyboard: arrows pan, +/- zoom, 0 fit, / question
  document.addEventListener('keydown', function (e) {
    var t = e.target, tag = t.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
    if (e.key === 'Escape') {
      if (!insp.hidden) { closeInspector(true); e.preventDefault(); return; }
      if (!panel.hidden) { closePanel(); e.preventDefault(); return; }
    }
    if (typing || body.dataset.view !== 'map' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (t.closest && (t.closest('.insp') || t.closest('.panel'))) return;
    var s = scale(), step = 140 / s;
    switch (e.key) {
      case 'ArrowLeft': flyTo(cam.tx - step, cam.ty, null, { resp: 0.26 }); break;
      case 'ArrowRight': flyTo(cam.tx + step, cam.ty, null, { resp: 0.26 }); break;
      case 'ArrowUp': flyTo(cam.tx, cam.ty - step, null, { resp: 0.26 }); break;
      case 'ArrowDown': flyTo(cam.tx, cam.ty + step, null, { resp: 0.26 }); break;
      case '+': case '=': zoomBy(1.35); break;
      case '-': case '_': zoomBy(1 / 1.35); break;
      case '0': fitAll(); break;
      case '/': goQuestion(); break;
      default: return;
    }
    e.preventDefault();
  });
  function zoomBy(f) { flyTo(cam.tx, cam.ty, Math.exp(cam.tls) * f, { resp: 0.3 }); }
  $('#zoomIn').addEventListener('click', function () { zoomBy(1.35); });
  $('#zoomOut').addEventListener('click', function () { zoomBy(1 / 1.35); });
  $('#zoomFit').addEventListener('click', fitAll);
  function contentBounds() {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    nodes.forEach(function (n) { if (n.leaving) return; b.x0 = Math.min(b.x0, n.x); b.y0 = Math.min(b.y0, n.y); b.x1 = Math.max(b.x1, n.x + n.w); b.y1 = Math.max(b.y1, n.y + (n.h || 80)); });
    return b;
  }
  function fitBounds(b, opt) {
    opt = opt || {};
    var padL = MOBILE.matches ? 30 : 230, padR = 60 + rightInset(), padT = 50, padB = MOBILE.matches ? 70 : 90;
    var s = Math.min((W - padL - padR) / (b.x1 - b.x0), (H - padT - padB) / (b.y1 - b.y0));
    s = clamp(s, opt.min || SMIN, opt.max || 0.9);
    var cx = (b.x0 + b.x1) / 2 + (padR - padL) / 2 / s, cy = (b.y0 + b.y1) / 2 + (padB - padT) / 2 / s;
    flyTo(cx, cy, s, opt);
  }
  function fitAll() { fitBounds(contentBounds(), { max: 0.6 }); }
  function goQuestion() {
    if (body.dataset.view !== 'map' || MOBILE.matches) { qInput.focus(); return; }
    var s = Math.max(scale(), 0.62);
    flyTo(0, hasAsked() ? 60 : -20, s);
    setTimeout(function () { qInput.focus({ preventScroll: true }); }, RM.matches ? 0 : 260);
  }
  $('#qAway').addEventListener('click', goQuestion);

  // minimap
  var MM = { w: 240, h: 160 };
  function mmMap(x, y) { var bw = BOUNDS.x1 - BOUNDS.x0 + 1400, bh = BOUNDS.y1 - BOUNDS.y0 + 900; var k = Math.min(MM.w / bw, MM.h / bh); return { x: (x - BOUNDS.x0 + 700) * k, y: (y - BOUNDS.y0 + 450) * k, k: k }; }
  function mmUnmap(px, py) { var o = mmMap(0, 0); return { x: (px - o.x) / o.k, y: (py - o.y) / o.k }; }
  function mapSVG(cls) {
    var out = '';
    var pts = AUS.map(function (a) { var g = geo(a[0], a[1]), m = mmMap(g[0], g[1]); return m.x.toFixed(1) + ',' + m.y.toFixed(1); }).join(' ');
    var tp = TAS.map(function (a) { var g = geo(a[0], a[1]), m = mmMap(g[0], g[1]); return m.x.toFixed(1) + ',' + m.y.toFixed(1); }).join(' ');
    out += '<polygon class="mm-aus" points="' + pts + '"/><polygon class="mm-aus" points="' + tp + '"/>';
    nodes.forEach(function (n) { if (n.leaving || n.region) return; var m = mmMap(n.x + n.w / 2, n.y + (n.h || 60) / 2); out += '<rect class="mm-node' + (n.lit ? ' is-lit' : '') + '" x="' + (m.x - 1.5).toFixed(1) + '" y="' + (m.y - 1.5).toFixed(1) + '" width="3" height="3"/>'; });
    if (routePts.length) out += '<polyline class="mm-route" points="' + routePts.map(function (p) { var m = mmMap(p[0], p[1]); return m.x.toFixed(1) + ',' + m.y.toFixed(1); }).join(' ') + '"/>';
    return out + (cls || '');
  }
  function drawMinimap() { minimap.innerHTML = mapSVG('<rect class="mm-view" id="mmView"/>'); drawViewRect(); }
  function drawViewRect() {
    var r = $('#mmView', minimap); if (!r) return;
    var a = s2w(0, 0), b = s2w(W, H), m0 = mmMap(a.x, a.y), m1 = mmMap(b.x, b.y);
    r.setAttribute('x', m0.x.toFixed(1)); r.setAttribute('y', m0.y.toFixed(1)); r.setAttribute('width', Math.max(4, m1.x - m0.x).toFixed(1)); r.setAttribute('height', Math.max(4, m1.y - m0.y).toFixed(1));
  }
  var mmDrag = false;
  function mmGo(e, instant) { var r = minimap.getBoundingClientRect(); var p = mmUnmap((e.clientX - r.left) * MM.w / r.width, (e.clientY - r.top) * MM.h / r.height); if (instant) { var c = clampCenter(p.x, p.y); setNow(c.x, c.y); } else flyTo(p.x, p.y); }
  minimap.addEventListener('pointerdown', function (e) { mmDrag = true; minimap.setPointerCapture(e.pointerId); mmGo(e); });
  minimap.addEventListener('pointermove', function (e) { if (mmDrag) mmGo(e, true); });
  minimap.addEventListener('pointerup', function () { mmDrag = false; });

  // ------------------------------------------------------------ node reconciliation
  var nodes = new Map(); // id -> {el, x, y, w, h, lit}
  var routePts = [];
  function nodeHTML(spec) {
    var inner = spec.html + '<span class="pick" aria-hidden="true">✓</span>';
    if (spec.passive) return '<div class="node__in">' + spec.html + '</div>';
    return '<div class="node__in"><button type="button" class="nbtn" data-node="' + esc(spec.id) + '" aria-label="' + esc(spec.label) + '">' + inner + '</button></div>';
  }
  function upsertAll(specs) {
    var seen = {}, active = document.activeElement, activeId = active && active.dataset && active.dataset.node;
    var first = nodes.size === 0;
    specs.forEach(function (spec, i) {
      seen[spec.id] = 1;
      var n = nodes.get(spec.id), html = nodeHTML(spec);
      if (!n || n.leaving) {
        if (n && n.el.parentNode) n.el.parentNode.removeChild(n.el);
        var el = document.createElement('div');
        el.dataset.id = spec.id;
        n = { el: el, html: '' };
        nodes.set(spec.id, n);
        if (!first && !RM.matches && spec.bloom !== false) {
          el.classList.add('is-new');
          var ox = spec.from ? spec.from[0] : 0, oy = spec.from ? spec.from[1] : 0;
          var ang = Math.atan2(spec.y - oy, spec.x - ox);
          el.style.setProperty('--fx', (-Math.cos(ang) * 28).toFixed(1) + 'px');
          el.style.setProperty('--fy', (-Math.sin(ang) * 28).toFixed(1) + 'px');
          el.style.setProperty('--stagger', i);
        }
      }
      n.x = spec.x; n.y = spec.y; n.w = spec.w || 200; n.h = spec.h || 80; n.lit = !!spec.lit; n.region = !!spec.passive; n.leaving = false; n.spec = spec;
      var el2 = n.el;
      el2.className = 'node ' + (spec.cls || '') + (spec.lit ? ' is-lit' : '') + (spec.share && S.share[spec.share] ? ' is-shared' : '') + (el2.classList.contains('is-new') ? ' is-new' : '');
      if (spec.share) el2.dataset.share = spec.share; else delete el2.dataset.share;
      el2.style.transform = 'translate(' + spec.x + 'px,' + spec.y + 'px)';
      if (spec.w) el2.style.width = spec.w + 'px';
      if (n.html !== html) { el2.innerHTML = html; n.html = html; }
      if (layer.children[i] !== el2) layer.insertBefore(el2, layer.children[i] || null);
    });
    nodes.forEach(function (n, id) {
      if (seen[id] || n.leaving) return;
      n.leaving = true; n.el.classList.add('is-leaving');
      setTimeout(function () { if (n.leaving && n.el.parentNode) { n.el.parentNode.removeChild(n.el); nodes.delete(id); } }, RM.matches ? 0 : 240);
    });
    // reveal new nodes with a short stagger from their source
    var fresh = $$('.node.is-new', layer);
    if (fresh.length) requestAnimationFrame(function () { requestAnimationFrame(function () { fresh.forEach(function (el, k) { setTimeout(function () { el.classList.remove('is-new'); }, Math.min(k * 22, 360)); }); }); });
    if (activeId && document.activeElement !== active) { var again = layer.querySelector('[data-node="' + activeId + '"]'); if (again) again.focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------ layout: specs for the whole surface
  function estH(text, cpl, line, base) { return base + Math.ceil(String(text).length / cpl) * line; }
  function cardWorld() { var sE = 0.55; return { hw: (cardSize.w || 492) / 2 / sE, hh: (cardSize.h || 240) / 2 / sE }; }
  function buildSpecs() {
    var CW = cardWorld();
    var sp = [], p = S.profile, asked = hasAsked(), ask = asked ? nextAsk(p) : null, portalMode = body.dataset.mode === 'portal';
    var lit = { city: p.city, field: p.field };

    // ---- portal tasks first (today's tasks, lit)
    var tl = plan && plan.timeline;
    var lanes = laneOptions(), chosen = chosenOption();
    var laneTop = LANE_Y0;
    if (portalMode && plan) {
      var po = E.portal(plan), docsLeft = po.outstanding.filter(function (d) { return S.portal.docs[d.id] !== 'done' && d.status === 'todo'; });
      var tasks = [
        { id: 'task:compare', k: '오늘 할 일', t: '진행할 경로 표시하기', done: !!S.portal.decided },
        { id: 'task:slot', k: '오늘 할 일', t: '첫 상담 시간 확인하기', done: !!S.portal.slot },
        { id: 'task:docs', k: '오늘 할 일', t: docsLeft.length ? '서류 ' + docsLeft.length + '개 올리기' : '서류 확인 완료', done: !docsLeft.length }
      ];
      tasks.forEach(function (tk, i) {
        sp.push({ id: tk.id, x: -1230, y: laneTop - 60 + i * 120, w: 250, h: 96, cls: 'n-task', lit: !tk.done,
          label: (tk.done ? '완료: ' : '오늘 할 일: ') + tk.t, html: '<span class="task' + (tk.done ? ' is-done' : '') + '"><span class="task__k">' + (tk.done ? '완료' : tk.k) + '</span><span class="task__t">' + esc(tk.t) + '</span></span>' });
      });
    }

    // ---- conditions row: known (solid) + gaps (dashed)
    if (asked) {
      var conds = COND_ORDER.filter(function (k) { return p[k] != null && condValue(k) !== ''; });
      var gaps = E.missing(p).filter(function (k) { return !(ask && ask.key === k); });
      var row = conds.map(function (k) { return { k: k, gap: false }; }).concat(gaps.map(function (k) { return { k: k, gap: true }; }));
      var span = 228, x0 = -row.length * span / 2 + 9;
      row.forEach(function (c, i) {
        var x = x0 + i * span, y = Math.min(-330, -CW.hh - 118);
        if (!c.gap) {
          var isNew = S.lastUnderstood.indexOf(c.k) > -1;
          sp.push({ id: 'cond:' + c.k, x: x, y: y, w: 210, h: 96, cls: 'n-cond', share: c.k, from: [0, 0],
            label: COND_LABEL[c.k] + ': ' + condValue(c.k) + '. 눌러서 바꿀 수 있어요.',
            html: '<span class="cond">' + (isNew ? '<span class="cond__new">방금 이해함</span>' : '') + '<span class="cond__k">' + COND_LABEL[c.k] + '</span><span class="cond__v">' + esc(condValue(c.k)) + '</span><span class="n-ref lod-near">' + gridRef(x, y) + '</span></span>' });
        } else {
          sp.push({ id: 'gap:' + c.k, x: x, y: y, w: 210, h: 90, cls: 'n-gap', from: [0, 0],
            label: '빈 칸: ' + GAP_TEXT[c.k] + '. 눌러서 채울 수 있어요.',
            html: '<span class="gap" style="width:210px"><span class="gap__k">빈 칸</span><span class="gap__t">' + GAP_TEXT[c.k] + '</span></span>' });
        }
      });
    }

    // ---- ask node + satellites (quick replies placed as nodes to pick)
    if (ask && !portalMode) {
      var askY = Math.max(220, CW.hh + 28);
      sp.push({ id: 'ask:' + ask.key, x: -220, y: askY, w: 440, h: estH(ask.ko, 19, 32, 60), cls: 'n-ask', from: [0, 0],
        label: '더 알려 주세요: ' + ask.ko, html: '<span class="ask"><span class="ask__k">더 알려 주세요 · ' + gridRef(0, 300) + '</span><span class="ask__q">' + esc(ask.ko) + '</span></span>' });
      var n = ask.options.length, gap = 184, sx = -n * gap / 2 + 8, sy = askY + estH(ask.ko, 19, 32, 60) + 60;
      ask.options.forEach(function (o, i) {
        sp.push({ id: 'sat:' + ask.key + ':' + i, x: sx + i * gap, y: sy, w: 168, h: 58, cls: 'n-sat', from: [0, askY],
          label: '답하기: ' + o, html: '<span class="sat">' + esc(o) + '</span>', act: { key: ask.key, opt: o } });
      });
    }

    // ---- notes column (visa/work routed, cost info, human, tight timing)
    var notes = S.notes.slice();
    if (plan && tl && tl.start) {
      if (tl.monthsUntil < 0) notes.unshift({ type: 'warn', ko: tl.startLabel + '은 이미 지났어요. 다른 시작 시기를 골라 주세요.' });
      else if (tl.tight) notes.unshift({ type: 'warn', ko: tl.startLabel + '까지 약 ' + tl.monthsUntil + '개월이에요. 지원, 서류, 비자 준비를 한꺼번에 해야 해서 빠듯해요.' });
    }
    if (!portalMode) {
      var ny = -170;
      notes.forEach(function (nt, i) {
        var h = estH(nt.ko, 16, 26, 52);
        sp.push({ id: 'note:' + nt.type + ':' + i, x: Math.min(-830, -CW.hw - 330), y: ny, w: 300, h: h, cls: 'n-note', from: [0, 0], share: nt.type === 'route' && S.qfa.length ? 'questions' : null,
          label: NOTE_K[nt.type] + ': ' + nt.ko, html: '<span class="note note--' + nt.type + '"><span class="note__k">' + NOTE_K[nt.type] + '</span><span class="note__t">' + esc(nt.ko) + '</span></span>' });
        ny += h + 18;
      });
    }

    // ---- route region: time axis, milestones, lanes, uncertainties, life
    routePts = [];
    var axisEnd = X0 + 15 * K1, startX = null, ms = [], laneY = {}, chosenEnd = null;
    if (plan) {
      var monthsUntil = tl.start ? tl.monthsUntil : null;
      startX = tl.start ? X0 + Math.max(0, monthsUntil) * K1 : X0 + 6 * K1;
      // goal plate
      sp.push({ id: 'goal', x: -1000, y: AX_Y - 130, w: 380, h: 96, cls: 'n-goal', share: 'goal', from: [0, 0],
        label: '목표: ' + plan.goal.ko, html: '<span class="lane" style="width:380px;border-color:var(--line-3)"><span class="lane__fit">목표</span><span class="lane__t">' + esc(plan.goal.ko) + '</span></span>' });
      // milestones hang from the axis; overdue ones sit in the past (left of 지금)
      if (tl.start) {
        tl.milestones.forEach(function (m, i) {
          var mm = monthsUntil + m.offset;
          if (m.offset === 0) return; // the start itself is the start node
          var x = X0 + mm * K1, row = i % 4, y = AX_Y + 50 + row * MS_ROW;
          ms.push({ m: m, x: x, y: y, i: i });
          sp.push({ id: 'ms:' + i, x: x, y: y, w: 224, h: 90, cls: 'n-ms' + (m.overdue ? '' : ' on-route'), share: 'plan', from: [X0, AX_Y],
            label: m.label + ' ' + m.title + (m.overdue ? ', 이미 지난 시점이라 지금 함께 해야 해요' : '') + (m.note ? '. ' + clean(m.note) : ''),
            html: '<span class="ms' + (m.overdue ? ' is-overdue' : '') + (m.thisMonth ? ' is-this' : '') + '"><span class="ms__m">' + m.at.year + '.' + String(m.at.month).padStart(2, '0') + (m.overdue ? ' · 지남' : m.thisMonth ? ' · 이번 달' : '') + '</span><span class="ms__t">' + esc(m.title) + '</span></span>' });
        });
      }
      // start node
      sp.push({ id: 'start', x: startX - 110, y: AX_Y - 150, w: 220, h: 80, cls: 'n-start', share: 'start', from: [X0, AX_Y], lit: true,
        label: (tl.start ? tl.startLabel + ' 시작' : '시작 시기 미정') + (tl.tight ? ', 일정이 빠듯해요' : ''),
        html: '<span class="pt"><span class="pt__m">' + (tl.start ? tl.start.year + '.' + String(tl.start.month).padStart(2, '0') : '시기 미정') + (tl.tight ? ' · 빠듯함' : '') + '</span><span class="pt__t">' + (tl.start ? '개강' : '시작 시기를 정하면 여기부터') + '</span></span>' });
      // alternative starts when tight
      var placed = [startX];
      (tl.alternatives || []).forEach(function (a, i) {
        var ax = X0 + a.monthsUntil * K1, up = placed.some(function (px) { return Math.abs(px - ax) < 245; });
        placed.push(ax);
        sp.push({ id: 'alt:' + a.year + '-' + a.month, x: ax - 115, y: AX_Y - 150 - (up ? 116 : 0), w: 230, h: 76, cls: 'n-alt', from: [startX, AX_Y],
          label: a.label + ' 시작으로 다시 그리기', html: '<span class="alt"><span class="alt__k">이 시기라면 덜 빠듯해요</span><span class="alt__t">' + esc(a.label) + ' 시작</span></span>', act: { alt: a.year + '-' + String(a.month).padStart(2, '0') } });
      });
      sp.push({ id: 'lanehead', x: X0 - 340, y: laneTop - 100, w: 300, h: 40, passive: true, bloom: false, html: '<div class="axis-lab is-scale">선택지 · 같은 축척으로 비교</div>' });
      // lanes: alternative routes side by side, length = duration months (engine ranges)
      lanes.forEach(function (o, i) {
        var y = laneTop + i * LANE_DY; laneY[o.id] = y;
        var segs = laneSegments(o, startX);
        var end = segs[segs.length - 1].to;
        if (o.id === chosen.id) chosenEnd = { x: end, y: y, segs: segs, o: o };
        axisEnd = Math.max(axisEnd, end + 40);
        sp.push({ id: 'lane:' + o.id, x: X0 - 340, y: y - 42, w: 300, h: 88, cls: 'n-lane' + (o.id === chosen.id ? ' is-chosen' : ''), share: 'plan', from: [X0, AX_Y], lit: o.id === chosen.id,
          label: o.name + ', ' + FIT[o.fit] + ', ' + clean(o.duration.ko) + (o.id === chosen.id ? ', 지금 그려진 경로' : ', 눌러서 자세히 보거나 이 경로로 바꿀 수 있어요'),
          html: '<span class="lane"><span class="lane__fit">' + FIT[o.fit] + (o.id === chosen.id ? ' · 그려진 경로' : '') + '</span><span class="lane__t">' + esc(o.name) + '</span><span class="lane__d lod-mid">' + monthsText(o) + '</span></span>' });
        sp.push({ id: 'laneend:' + o.id, x: end + 18, y: y - 12, w: 260, h: 28, cls: 'n-laneend', passive: true, bloom: false,
          html: '<span class="lane-end' + (o.id === chosen.id ? ' is-chosen-end' : '') + '">' + monthsText(o) + '</span>' });
      });
      var living = plan.options.filter(function (o) { return o.kind === 'living'; })[0];
      var lanesBottom = laneTop + lanes.length * LANE_DY;
      if (living) {
        var ly = lanesBottom; laneY.living = ly;
        sp.push({ id: 'lane:living', x: X0 - 340, y: ly - 42, w: 300, h: 88, cls: 'n-lane', share: 'accompany', from: [X0, AX_Y],
          label: '생활 방식: ' + living.name, html: '<span class="lane"><span class="lane__fit">생활 방식</span><span class="lane__t">' + esc(living.name) + '</span><span class="lane__d lod-mid">학교 기간과 함께</span></span>' });
        lanesBottom += LANE_DY;
      }
      // uncertainties as marked "?" nodes on the edges they belong to
      plan.uncertainties.forEach(function (u, i) {
        if (u.who === 'student') return; // shown as gaps near the question
        var pos = uncPos(u, startX, ms, chosenEnd, laneY, laneTop, i);
        sp.push({ id: 'unc:' + i, x: pos[0], y: pos[1], w: 34, h: 34, cls: 'n-unc', from: [pos[0], pos[1] + 40],
          label: '확인 필요: ' + clean(u.ko) + ' (' + WHO[u.who] + ')', html: '<span class="unc"><span>?</span></span><span class="unc__lab lod-mid">' + WHO[u.who] + '</span>' });
      });
      // life cluster (imagined, not claimed)
      var lifeY = lanesBottom + 40;
      var life = plan.life;
      [{ k: '그 도시', t: life.city }].concat(life.moments.map(function (m) { var a = m.split(':'); return { k: a[0], t: a.slice(1).join(':').trim() || m }; })).forEach(function (m, i) {
        sp.push({ id: 'life:' + i, x: startX + i * 270, y: lifeY, w: 250, h: 110, cls: 'n-life', from: [startX, AX_Y],
          label: '생활 장면 예시, ' + m.k + ': ' + m.t, html: '<span class="life"><span class="life__k">생활 장면 예시 · ' + esc(m.k) + '</span><span class="life__t">' + esc(m.t) + '</span></span>' });
      });
      BOUNDS.y1 = Math.max(1700, lifeY + 260); BOUNDS.x1 = Math.max(2000, axisEnd + 300);
    }
    // axis labels (passive)
    axisLabels(sp, plan, startX, axisEnd);

    // ---- overview regions (always present, faint until approached)
    regionSpecs(sp, lit, asked);
    return sp;
  }
  function monthsText(o) {
    var m = o.duration.months, segs = englishSeg(o);
    var a = m[0], b = m[1];
    var t = (a === b ? '약 ' + a + '개월' : '약 ' + a + '~' + b + '개월');
    if (segs) t = '영어 과정 + ' + (o.kind === 'pathway' && o.id === 'pathway' && S.profile.field === 'nursing' ? '학사 약 36개월' : '본 과정');
    return t + ' · 학교 확인 필요';
  }
  function englishSeg(o) { return o.kind === 'pathway' && level(S.profile) !== 'english' ? (S.profile.field === 'nursing' ? [3, 7] : [3, 8]) : null; }
  // the engine's nursing pathway range starts below direct entry; draw the English part
  // separately so the comparison stays honest (see ENGINE-ISSUES.md)
  function laneSegments(o, startX) {
    var segs = [], x = startX, m = o.duration.months, eng = englishSeg(o);
    if (eng) {
      segs.push({ from: x, to: x + eng[0] * K2, kind: 'solid', label: '영어' });
      segs.push({ from: x + eng[0] * K2, to: x + eng[1] * K2, kind: 'dash' });
      x = x + eng[1] * K2;
      var base = S.profile.field === 'nursing' ? [36, 36] : [Math.max(1, m[0] - eng[0]), Math.max(1, m[1] - eng[1])];
      segs.push({ from: x, to: x + base[0] * K2, kind: 'solid' });
      if (base[1] > base[0]) segs.push({ from: x + base[0] * K2, to: x + base[1] * K2, kind: 'dash' });
      return segs;
    }
    segs.push({ from: x, to: x + m[0] * K2, kind: 'solid' });
    if (m[1] > m[0]) segs.push({ from: x + m[0] * K2, to: x + m[1] * K2, kind: 'dash' });
    return segs;
  }
  function uncPos(u, startX, ms, chosenEnd, laneY, laneTop, i) {
    var t = u.ko;
    if (/입학 가능 여부/.test(t)) return [startX - 17, AX_Y - 206];
    if (/비자/.test(t) && u.who === 'migration' && !/18세/.test(t)) { var v = ms.filter(function (m) { return /비자/.test(m.m.title); })[0]; if (v) return [v.x + 210, v.y + 20]; return [startX + 160, AX_Y - 60]; }
    if (/18세/.test(t) && laneY.living) return [startX + 40, laneY.living - 58];
    if (/학비/.test(t)) return [X0 - 4, laneTop - 106];
    if (/영어 점수/.test(t) && chosenEnd) return [startX + 40, chosenEnd.y - 58];
    if (chosenEnd) return [chosenEnd.x + 20, chosenEnd.y + 22 + (i % 2) * 44];
    return [X0 - 380, laneTop + 80 + i * 50];
  }
  function axisLabels(sp, pl, startX, axisEnd) {
    var tl = pl && pl.timeline, now = E.today();
    var maxPre = tl && tl.start ? Math.max(0, tl.monthsUntil) : 14;
    for (var m = 0; m <= maxPre; m += 2) {
      if (m > 0 && tl && tl.start && maxPre - m < 2) continue; // keep clear of the start tick
      var d = new Date(now.getFullYear(), now.getMonth() + m, 1);
      sp.push({ id: 'ax:' + m, x: X0 + m * K1 - (m === 0 ? 8 : 0), y: m === 0 ? AX_Y - 26 : AX_Y + 12, w: 1, h: 20, passive: true, bloom: false, cls: 'n-ax',
        html: '<span class="axis-lab' + (m === 0 ? ' is-now' : '') + '">' + (m === 0 ? '지금 ' : '') + d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '</span>' });
    }
    if (tl && tl.start) {
      for (var k = 6; X0 + Math.max(0, tl.monthsUntil) * K1 + k * K2 < axisEnd - 20; k += 6) {
        var d2 = new Date(tl.start.year, tl.start.month - 1 + k, 1);
        sp.push({ id: 'axc:' + k, x: startX + k * K2, y: AX_Y + 12, w: 1, h: 20, passive: true, bloom: false, cls: 'n-ax',
          html: '<span class="axis-lab">' + d2.getFullYear() + '.' + String(d2.getMonth() + 1).padStart(2, '0') + '</span>' });
      }
      sp.push({ id: 'ax:scale', x: startX + 12, y: AX_Y - 44, w: 240, h: 20, passive: true, bloom: false, cls: 'n-ax',
        html: '<span class="axis-lab is-scale">개강 이후 축척 약 1/3 →</span>' });
    }
    if (!pl) {
      sp.push({ id: 'region:time', x: -860, y: AX_Y - 170, w: 380, h: 120, passive: true, bloom: false,
        html: '<div class="n-region"><h2>시간</h2><p>NOW → START · 질문하면 여기에 경로를 그려요</p></div>' });
    }
  }
  function regionSpecs(sp, lit, asked) {
    var p = S.profile, tokens = {}; S.tokens.forEach(function (t) { tokens[t.type + ':' + t.key] = 1; });
    sp.push({ id: 'region:field', x: -1020, y: -900, w: 260, h: 120, passive: true, bloom: false, html: '<div class="n-region"><h2>분야</h2><p>FIELD · A1-F2</p></div>' });
    FIELDS.forEach(function (f, i) {
      var r1 = i < 5, cx = r1 ? -580 + i * 290 : -435 + (i - 5) * 290, x = cx - 130, y = r1 ? -700 : -860;
      sp.push({ id: 'field:' + f, x: x, y: y, w: 260, h: 88, cls: 'n-ov' + (tokens['field:' + f] ? ' is-token' : ''), lit: lit.field === f, bloom: false,
        label: '분야 ' + L.FIELD[f].ko + (lit.field === f ? ', 지금 질문의 분야' : asked ? '' : ', 눌러서 질문에 넣기'),
        html: '<span class="ov"><span class="ov__t">' + L.FIELD[f].ko + '</span><span class="ov__d mono" style="font-size:13px">' + L.FIELD[f].en.toUpperCase() + '</span><span class="n-ref">' + gridRef(x, y) + '</span></span>' });
    });
    sp.push({ id: 'region:type', x: -1440, y: -640, w: 300, h: 120, passive: true, bloom: false, html: '<div class="n-region"><h2>과정 종류</h2><p>STUDY TYPE · A3-A6</p></div>' });
    var lvl = level(p);
    TYPES.forEach(function (t, i) {
      var x = -1440, y = -470 + i * 160;
      var on = (t.id === 'english' && lvl === 'english') || (t.id === 'vet' && lvl === 'vet') || (t.id === p.field) || (t.id === 'master' && plan && plan.options.some(function (o) { return o.kind === 'master'; })) || (t.id === 'bachelor' && plan && plan.options.some(function (o) { return o.kind === 'bachelor'; }));
      sp.push({ id: 'type:' + t.id, x: x, y: y, w: 280, h: 130, cls: 'n-ov' + (tokens['type:' + t.id] ? ' is-token' : ''), lit: !!on, bloom: false,
        label: '과정 종류 ' + t.t + '. ' + t.d, html: '<span class="ov" style="width:280px"><span class="ov__t">' + t.t + '</span><span class="ov__d">' + t.d + '</span><span class="n-ref">' + gridRef(x, y) + '</span></span>' });
    });
    sp.push({ id: 'region:city', x: 700, y: -760, w: 360, h: 120, passive: true, bloom: false, html: '<div class="n-region"><h2>도시</h2><p>CITY · 위치는 대략적이에요</p></div>' });
    Object.keys(CITY_GEO).forEach(function (c) {
      var g = CITY_GEO[c], pt = geo(g[0], g[1]), pos = g[2];
      var lx = 14, ly = 10, lead = '';
      if (pos === 'b') { lx = -40; ly = 16; } else if (pos === 'bl') { lx = -150; ly = 14; } else if (pos === 'l') { lx = -170; ly = -10; } else if (pos === 'br') { lx = 10; ly = 22; }
      else if (pos[0] === 'L') { var k = +pos[1]; lx = -230; ly = -78 + k * 66 + (pt[1] < 0 ? 0 : 0) - (pt[1] + 94) + (-94); lead = '<span class="city__lead" style="left:-60px;top:' + (ly + 22) + 'px;width:60px;transform:rotate(' + (Math.atan2(-(ly + 22), 60) * 180 / Math.PI).toFixed(0) + 'deg)"></span>'; }
      var isLit = lit.city === c;
      sp.push({ id: 'city:' + c, x: Math.round(pt[0]), y: Math.round(pt[1]), w: 1, h: 1, cls: 'n-city' + (tokens['city:' + c] ? ' is-token' : ''), lit: isLit, bloom: false,
        label: '도시 ' + L.CITY[c].ko + (isLit ? ', 지금 질문의 도시' : '') + (CITY_LINE[c] ? '. ' + CITY_LINE[c] : ''),
        html: '<span class="city"><span class="city__dot"></span>' + (isLit && asked ? '<span class="city__pin" title="끌어서 다른 도시로 옮기기"></span>' : '') + lead + '<span class="city__lab" style="left:' + lx + 'px;top:' + ly + 'px">' + L.CITY[c].ko + '<small>' + L.CITY[c].en.toUpperCase() + ' · ' + gridRef(pt[0], pt[1]) + '</small>' + (CITY_LINE[c] ? '<span class="city__line lod-near">' + esc(CITY_LINE[c]) + '</span>' : '') + '</span></span>' });
    });
  }

  // ------------------------------------------------------------ edges (SVG)
  var lastRouteKey = '';
  function drawEdges() {
    var o = 3000, out = [], p = S.profile;
    function P(x, y) { return (x + o).toFixed(1) + ' ' + (y + o).toFixed(1); }
    // atlas grid crosses
    for (var gx = GX0; gx <= 2400; gx += GRID) for (var gy = GY0; gy <= 2400; gy += GRID) out.push('<path class="e e--soft" d="M' + P(gx - 9, gy) + 'H' + (gx + 9 + o) + 'M' + P(gx, gy - 9) + 'V' + (gy + 9 + o) + '"/>');
    // Australia outline
    out.push('<path class="e e--soft" style="stroke:var(--line-2)" d="M' + AUS.map(function (a) { var g = geo(a[0], a[1]); return P(g[0], g[1]); }).join('L') + 'Z M' + TAS.map(function (a) { var g = geo(a[0], a[1]); return P(g[0], g[1]); }).join('L') + 'Z"/>');
    var asked = hasAsked();
    // condition -> overview links (understanding tied to the vocabulary of the surface)
    if (asked) {
      var ck = nodes.get('cond:city'), cf = nodes.get('cond:field');
      if (ck && p.city) { var g = CITY_GEO[p.city], pt = geo(g[0], g[1]); out.push('<path class="e e--link" d="M' + P(ck.x + 210, ck.y + 40) + 'C' + P(ck.x + 520, ck.y + 40) + ' ' + P(pt[0] - 200, pt[1]) + ' ' + P(pt[0] - 8, pt[1]) + '"/>'); }
      if (cf && p.field && nodes.get('field:' + p.field)) { var fn = nodes.get('field:' + p.field); out.push('<path class="e e--link" d="M' + P(cf.x + 105, cf.y) + 'C' + P(cf.x + 105, cf.y - 140) + ' ' + P(fn.x + 130, fn.y + 230) + ' ' + P(fn.x + 130, fn.y + 92) + '"/>'); }
      nodes.forEach(function (n, id) { if (/^cond:|^gap:/.test(id) && !n.leaving) out.push('<path class="e e--soft" d="M' + P(n.x + 105, n.y + 96) + 'L' + P(0, -120) + '"/>'); });
      var an = null; nodes.forEach(function (n, id) { if (/^ask:/.test(id) && !n.leaving) an = n; });
      if (an) { out.push('<path class="e" d="M' + P(0, 160) + 'V' + (an.y + o) + '"/>'); nodes.forEach(function (n, id) { if (/^sat:/.test(id) && !n.leaving) out.push('<path class="e e--dash" style="stroke:var(--signal-line)" d="M' + P(0, an.y + an.h) + 'L' + P(n.x + 84, n.y) + '"/>'); }); }
      nodes.forEach(function (n, id) { if (/^note:/.test(id) && !n.leaving) out.push('<path class="e e--soft" d="M' + P(n.x + 300, n.y + 30) + 'L' + P(-250, 0) + '"/>'); });
    }
    // time axis
    var tl = plan && plan.timeline, startX = null, axisEnd = X0 + 15 * K1;
    nodes.forEach(function (n, id) { if (/^laneend:/.test(id) && !n.leaving) axisEnd = Math.max(axisEnd, n.x + 20); });
    out.push('<path class="e e--axis" d="M' + P(X0 - 40, AX_Y) + 'H' + (axisEnd + o) + '"/>');
    out.push('<path class="e" style="stroke:var(--fg-1);stroke-width:2" d="M' + P(X0, AX_Y - 26) + 'V' + (AX_Y + 26 + o) + '"/>');
    var preEnd = tl && tl.start ? X0 + Math.max(0, tl.monthsUntil) * K1 : X0 + 15 * K1;
    for (var m = 1; X0 + m * K1 <= preEnd; m++) out.push('<path class="e e--tick" d="M' + P(X0 + m * K1, AX_Y - 6) + 'V' + (AX_Y + 6 + o) + '"/>');
    routePts = [];
    var routeHTML = '';
    if (plan) {
      startX = tl.start ? X0 + Math.max(0, tl.monthsUntil) * K1 : X0 + 6 * K1;
      // past zone (time that has already gone) when prep should have started earlier
      var past = tl.milestones.filter(function (mm) { return mm.overdue; });
      if (past.length) {
        var minX = X0 + (tl.monthsUntil + tl.milestones[0].offset) * K1 - 20;
        out.push('<rect x="' + (minX + o) + '" y="' + (AX_Y - 20 + o) + '" width="' + (X0 - minX) + '" height="' + (MS_ROW * 3 + 150) + '" fill="url(#hatch)" />');
      }
      // milestone leaders
      nodes.forEach(function (n, id) {
        if (!/^ms:/.test(id) || n.leaving) return;
        var mm = plan.timeline.milestones[+id.split(':')[1]];
        out.push('<path class="e ' + (mm.overdue ? 'e--hatchpath' : 'e--tick') + '" d="M' + P(n.x, AX_Y) + 'V' + (n.y + o) + '"/>');
        if (mm.overdue) out.push('<path class="e e--hatchpath" d="M' + P(n.x + 100, n.y + 78) + 'Q' + P(X0 - 30, n.y + 90) + ' ' + P(X0, AX_Y + 30) + '"/>');
      });
      // lanes
      var chosen = chosenOption(), lanes = laneOptions(), laneTop = LANE_Y0;
      lanes.forEach(function (op, i) {
        var y = laneTop + i * LANE_DY, segs = laneSegments(op, startX), isC = op.id === chosen.id;
        out.push('<path class="e e--soft" d="M' + P(X0 - 40, y) + 'H' + (startX + o) + '"/>');
        segs.forEach(function (sg) { if (!isC) out.push('<path class="e ' + (sg.kind === 'dash' ? 'e--lane-dash' : 'e--lane') + '" d="M' + P(sg.from, y) + 'H' + (sg.to + o) + '"/><path class="e e--tick" d="M' + P(sg.to, y - 7) + 'V' + (y + 7 + o) + '"/>'); });
      });
      if (nodes.get('lane:living')) { var lv = nodes.get('lane:living'), cy = lv.y + 42, cs = laneSegments(chosen, startX); out.push('<path class="e e--lane-dash" d="M' + P(startX, cy) + 'H' + (cs[cs.length - 1].to + o) + '"/>'); }
      // the drawn route through chosen nodes: 지금 -> prep (comb) -> 개강 -> chosen lane -> end
      var cy2 = laneTop + lanes.indexOf(chosen) * LANE_DY, csegs = laneSegments(chosen, startX);
      routePts = [[X0, AX_Y], [startX, AX_Y], [startX, cy2], [csegs[csegs.length - 1].to, cy2]];
      var solidEnd = csegs.filter(function (s2) { return s2.kind === 'solid'; }).pop().to;
      var d = 'M' + P(X0, AX_Y) + 'H' + (startX + o) + 'V' + (cy2 + o);
      csegs.forEach(function (sg) { d += (sg.kind === 'dash' ? 'M' : 'L') + P(sg.from, cy2) + (sg.kind === 'dash' ? '' : 'H' + (sg.to + o)); });
      routeHTML += '<path class="e e--route" id="routePath" d="' + d + '"/>';
      csegs.forEach(function (sg) { if (sg.kind === 'dash') routeHTML += '<path class="e e--route-dash" d="M' + P(sg.from, cy2) + 'H' + (sg.to + o) + '"/>'; routeHTML += '<path class="e e--route" style="stroke-width:2" d="M' + P(sg.to, cy2 - 10) + 'V' + (cy2 + 10 + o) + '"/>'; });
      if (!tl.start) routeHTML = routeHTML.replace('class="e e--route" id="routePath"', 'class="e e--route-dash" id="routePath"');
      // milestone ticks on route
      nodes.forEach(function (n, id) { if (/^ms:/.test(id) && !n.leaving && !plan.timeline.milestones[+id.split(':')[1]].overdue) routeHTML += '<path class="e e--route" style="stroke-width:2" d="M' + P(n.x, AX_Y - 8) + 'V' + (AX_Y + 8 + o) + '"/>'; });
      // link from the question to 지금, from 개강 to life
      out.push('<path class="e e--link" d="M' + P(-250, 120) + 'C' + P(-400, 420) + ' ' + P(X0, 420) + ' ' + P(X0, AX_Y - 30) + '"/>');
      var l0 = nodes.get('life:0'); if (l0) out.push('<path class="e e--dash" d="M' + P(startX, cy2) + 'V' + (l0.y + o) + '"/>');
      // uncertainty connectors
      nodes.forEach(function (n, id) { if (/^unc:/.test(id) && !n.leaving) out.push('<path class="e e--dash" style="stroke:var(--fg-2)" d="M' + P(n.x + 17, n.y + 17) + 'l-24 18"/>'); });
      // portal task links
      if (body.dataset.mode === 'portal') {
        var tc = nodes.get('task:compare'), ts = nodes.get('task:slot'), td = nodes.get('task:docs');
        if (tc) out.push('<path class="e e--link" d="M' + P(tc.x + 250, tc.y + 40) + 'H' + (X0 - 340 + o) + '"/>');
        if (ts) out.push('<path class="e e--link" d="M' + P(ts.x + 125, ts.y) + 'C' + P(ts.x + 125, AX_Y) + ' ' + P(X0 - 200, AX_Y) + ' ' + P(X0 - 6, AX_Y) + '"/>');
        var docMs = null; nodes.forEach(function (n, id) { if (/^ms:/.test(id) && /서류/.test(plan.timeline.milestones[+id.split(':')[1]].title)) docMs = n; });
        if (td && docMs) out.push('<path class="e e--link" d="M' + P(td.x + 250, td.y + 40) + 'C' + P(docMs.x - 100, td.y + 40) + ' ' + P(docMs.x + 100, docMs.y + 140) + ' ' + P(docMs.x + 100, docMs.y + 78) + '"/>');
      }
    }
    edges.innerHTML = '<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="8" fill="rgba(232,238,241,.14)"/></pattern></defs>' + out.join('') + routeHTML;
    // draw the route on when it changes (explains the path; instant with reduced motion)
    var key = plan ? JSON.stringify([S.chosen, plan.timeline.startLabel, S.profile.city, S.profile.english]) : '';
    var rp = $('#routePath', edges);
    if (rp && key !== lastRouteKey && !RM.matches && lastRouteKey !== null) {
      var len = rp.getTotalLength ? rp.getTotalLength() : 2000;
      rp.style.setProperty('--len', len.toFixed(0)); rp.classList.add('draw');
    }
    lastRouteKey = key;
  }

  // ------------------------------------------------------------ question card content
  function renderCard() {
    var asked = hasAsked();
    qcard.classList.toggle('is-asked', asked);
    var lastMe = null, lastAi = null;
    for (var i = S.msgs.length - 1; i >= 0; i--) { if (!lastAi && !S.msgs[i].me) lastAi = S.msgs[i]; if (S.msgs[i].me) { lastMe = S.msgs[i]; break; } }
    if (asked && lastMe) {
      qThread.hidden = false;
      var turns = S.msgs.filter(function (m) { return m.me; }).length;
      qThread.innerHTML = '<p class="qcard__quote" id="qQuote">' + esc(lastMe.text) + '</p><p class="qcard__meta">' + (turns > 1 ? turns + '번째 질문 · ' : '') + (lastMe.text.length > 90 ? '<button type="button" class="qcard__more" data-act="more">전체 보기</button> · ' : '') + '<button type="button" class="qcard__more" data-act="view-list">대화 전체는 목록에서</button></p>';
    } else qThread.hidden = true;
    if (lastAi) { qReply.hidden = false; qReply.innerHTML = lastAi.short || lastAi.html || esc(lastAi.text); } else qReply.hidden = true;
    qInput.placeholder = asked ? (nextAsk(S.profile) ? '답하거나 더 적어 보세요…' : '바꾸고 싶은 조건이나 더 궁금한 걸 적어 보세요…') : '예) 경영학 전공인데 멜버른에서 회계를 공부해 보고 싶어요…';
    $('#qSend').textContent = asked ? '보내기' : '물어보기';
    var refEl = $('.qcard__ref', qcard); refEl.textContent = gridRef(0, 0) + (asked ? ' · 내 질문' : ' · 여기서 시작');
    renderTokens();
    measureCard(); placeCard();
  }
  function renderTokens() {
    $('#tokens').innerHTML = S.tokens.map(function (t, i) { return '<span class="token">' + esc(t.text) + '<button type="button" data-act="untoken" data-i="' + i + '" aria-label="' + esc(t.text) + ' 빼기">×</button></span>'; }).join('');
  }

  // ------------------------------------------------------------ conversation
  function composeReply(r, prevSig) {
    var parts = [], p = r.profile, ask = nextAsk(p);
    var und = r.understood.map(clean).filter(function (x) { return !/비교$/.test(x) || true; });
    if (und.length) parts.push('이렇게 이해했어요: <b>' + und.map(esc).join(', ') + '</b>.');
    else if (r.intents.indexOf('visa') > -1 || r.intents.indexOf('work') > -1) parts.push('비자와 학업 중 일할 수 있는 범위는 이 데모가 답하지 않아요. 이민 담당 상담사가 확인할 질문으로 따로 남겼어요.');
    else if (r.intents.indexOf('human') > -1) parts.push('상담사 연결을 원하면 오른쪽 위 버튼에서 보낼 내용을 고르면 돼요.');
    else if (r.intents.indexOf('cost') > -1) parts.push('비용은 학교와 도시마다 차이가 커서 샘플 수치로만 보여 드려요.');
    else parts.push('정한 게 없으면 하나씩 같이 골라요.');
    if (und.length && (r.intents.indexOf('visa') > -1 || r.intents.indexOf('work') > -1)) parts.push('비자·일 관련 질문은 상담사 확인 항목으로 남겼어요.');
    if (und.length && r.intents.indexOf('human') > -1) parts.push('상담사에게 보낼 내용은 오른쪽 위에서 직접 고를 수 있어요.');
    var tl = plan && plan.timeline;
    if (tl && tl.start && tl.tight && tl.monthsUntil >= 0) parts.push(tl.startLabel + '까지는 약 ' + tl.monthsUntil + '개월이라 빠듯해요. 다른 시작 시기도 같이 표시했어요.');
    if (tl && tl.start && tl.monthsUntil < 0) parts.push(tl.startLabel + '은 이미 지났어요.');
    if (ask) parts.push('아래에서 하나만 더 골라 주세요.');
    else if (plan) parts.push(prevSig ? '경로를 다시 그렸어요.' : '필요한 건 모였어요. 아래 시간 축에 경로를 그렸어요.');
    return parts.join(' ');
  }
  // editorial rule: the card never repeats what the surface already shows; it points to it
  function pointerLine(r) {
    var p = r.profile, ask = nextAsk(p), tl = plan && plan.timeline, bits = [];
    var n = S.lastUnderstood.length;
    if (n) bits.push('이해한 ' + n + '가지를 위에 놓았어요.');
    else if (r.intents.indexOf('visa') > -1 || r.intents.indexOf('work') > -1) bits.push('비자·취업 질문은 답하지 않고 왼쪽에 이민 담당 상담사 확인 항목으로 남겼어요.');
    else if (r.intents.indexOf('human') > -1) bits.push('상담사 연결은 오른쪽 위 버튼에서 요청할 수 있어요.');
    else if (!hasPlanFields(p)) bits.push('하나씩 같이 골라요.');
    if (n && (r.intents.indexOf('visa') > -1 || r.intents.indexOf('work') > -1)) bits.push('비자 질문은 왼쪽에 따로 남겼어요.');
    if (tl && tl.start && tl.tight && tl.monthsUntil >= 0) bits.push('일정이 빠듯해서 다른 시작 시기도 그렸어요.');
    if (ask) bits.push('<b>아래 질문 하나만</b> 답해 주세요.');
    else if (plan) bits.push('<b>아래 시간 축</b>에 경로를 그렸어요.');
    return bits.join(' ');
  }
  function hasPlanFields(p) { return !!(p.field || p.city || p.start); }
  function submitText(raw, opts) {
    opts = opts || {};
    var typed = String(raw || '').trim();
    var tokenText = S.tokens.map(function (t) { return t.text; }).join(' ');
    var text = (opts.raw ? typed : (tokenText ? tokenText + ' ' : '') + typed).trim();
    var display = opts.display || text;
    if (!text && !opts.allowEmpty) { showErr(S.tokens.length ? '' : '질문을 적거나 주변의 도시·분야를 골라 주세요.'); return false; }
    var now = Date.now();
    if (text === lastSend.text && now - lastSend.t < 1500) return false; // rapid repeat
    lastSend = { t: now, text: text };
    showErr('');
    var prevSig = planSig(plan);
    // engine parseChild reads '모르겠고 2028년' as 고2 (grade); break that pattern before parsing (see ENGINE-ISSUES #10)
    var r = E.respond(text.replace(/(초|중|고)\s*(?=\d{3,})/g, '$1, '), { profile: S.profile, questionsForAdviser: S.qfa });
    S.profile = r.profile; S.qfa = r.questionsForAdviser;
    S.lastUnderstood = Object.keys(r.detected).filter(function (k) { return COND_LABEL[k]; });
    if (r.detected.start) delete S.skipped.start;
    r.notes.forEach(function (n) {
      if (n.type === 'warn' || n.type === 'update') return;
      if (!S.notes.some(function (x) { return x.type === n.type && x.ko === n.ko; })) S.notes.push({ type: n.type, ko: clean(n.ko) });
    });
    if (r.notes.some(function (n) { return n.type === 'human'; })) { $('#adviserBtn').classList.add('is-called'); }
    S.msgs.push({ me: true, text: display });
    S.tokens = [];
    computePlan();
    var html = composeReply(r, prevSig);
    S.msgs.push({ me: false, html: html, short: pointerLine(r), text: html.replace(/<[^>]+>/g, '') });
    save();
    var hadPlan = !!prevSig;
    render();
    diffNotice(prevSig, planSig(plan), true);
    // camera: show what bloomed
    if (!MOBILE.matches && body.dataset.view === 'map') {
      setTimeout(function () {
        if (nextAsk(S.profile)) { var ib = innerBounds(); if (plan) ib.y1 = Math.max(ib.y1, AX_Y - 90); fitBounds(ib, { max: 0.8, min: 0.52 }); }
        else if (plan) focusRoute();
        else fitBounds(innerBounds(), { max: 0.8, min: 0.42 });
      }, 60);
    }
    var cnt = { cond: 0, sat: 0, lane: laneOptions().length };
    nodes.forEach(function (n, id) { if (/^cond:/.test(id)) cnt.cond++; if (/^sat:/.test(id)) cnt.sat++; });
    var ask = nextAsk(S.profile);
    announce(S.msgs[S.msgs.length - 1].text + ' 지도에 조건 ' + cnt.cond + '개' + (ask ? ', 질문 1개와 답 선택지 ' + cnt.sat + '개' : '') + (cnt.lane ? ', 경로 ' + cnt.lane + '개' : '') + '가 표시돼요.');
    return true;
  }
  function innerBounds() {
    var b = { x0: -560, y0: -440, x1: 560, y1: 420 };
    nodes.forEach(function (n, id) { if (n.leaving || !/^(cond|gap|ask|sat|note):/.test(id)) return; b.x0 = Math.min(b.x0, n.x); b.x1 = Math.max(b.x1, n.x + n.w); b.y0 = Math.min(b.y0, n.y); b.y1 = Math.max(b.y1, n.y + n.h); });
    return b;
  }
  function focusRoute() {
    var b = { x0: X0 - 380, y0: AX_Y - 300, x1: X0 + 760, y1: LANE_Y0 + laneOptions().length * LANE_DY - 20 };
    var st = nodes.get('start'); if (st) b.x1 = Math.max(b.x1, st.x + 560);
    fitBounds(b, { max: 0.78, min: 0.58 }); // reviewer: 0.58 keeps 19px world labels at >= 11px on screen
  }
  function diffNotice(a, b, fromChat) {
    if (!a || !b) return;
    var msgs = [];
    if (a.top !== b.top && b.topName) msgs.push('먼저 볼 길이 ‘' + a.topName + '’에서 ‘' + b.topName + '’' + josa(b.topName, '으로', '로') + ' 바뀌었어요.');
    if (a.tight && !b.tight && b.start) msgs.push(b.start + ' 시작이면 준비 기간이 빠듯하지 않아요.');
    if (!a.tight && b.tight && b.start) msgs.push(b.start + ' 시작은 준비 기간이 빠듯해요.');
    if (a.city !== b.city && b.city) msgs.push('도시를 ' + b.city + josa(b.city, '으로', '로') + ' 바꿨어요. 확인할 학교도 ' + b.city + ' 기준이에요.');
    if (a.start !== b.start && b.start && !msgs.length) msgs.push('시작 시기를 ' + b.start + josa(b.start, '으로', '로') + ' 바꿔 일정을 다시 그렸어요.');
    if (!msgs.length) return;
    toast(msgs.join(' '));
    if (!fromChat) announce(msgs.join(' '));
    return msgs;
  }
  function showErr(t) { qErr.hidden = !t; qErr.textContent = t || ''; qInput.setAttribute('aria-invalid', t ? 'true' : 'false'); }
  composer.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitText(qInput.value)) { qInput.value = ''; autoGrow(); }
  });
  qInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit ? composer.requestSubmit() : composer.dispatchEvent(new Event('submit', { cancelable: true })); } });
  function autoGrow() { qInput.style.height = 'auto'; qInput.style.height = Math.min(qInput.scrollHeight + 2, MOBILE.matches ? 120 : 168) + 'px'; if (!MOBILE.matches) requestAnimationFrame(function () { measureCard(); placeCard(); }); }
  qInput.addEventListener('input', function () { autoGrow(); if (!qErr.hidden && qInput.value.trim()) showErr(''); });

  function applyEdit(key, value) {
    var prevSig = planSig(plan);
    if (key === 'english' && value === '') value = null;
    S.profile = E.edit(S.profile, key, value);
    if (value === '' || value == null) S.skipped[key] = true; else delete S.skipped[key];
    S.lastUnderstood = [];
    computePlan();
    var v = condValue(key);
    S.msgs.push({ me: false, sys: true, text: '조건 변경 · ' + COND_LABEL[key] + ': ' + (v || '미정') });
    var after = planSig(plan);
    var d = diffNotice(prevSig, after, false);
    if (d) S.msgs.push({ me: false, text: d.join(' '), html: esc(d.join(' ')) });
    else { var vv = v || '미정'; toast(COND_LABEL[key] + josa(COND_LABEL[key], '을', '를') + ' ' + vv + josa(vv, '으로', '로') + ' 바꿨어요.'); announce('조건을 바꿨어요. ' + COND_LABEL[key] + ': ' + vv); }
    save(); render();
    if (insp.dataset.node) openInspector(insp.dataset.node, { keepFocus: true });
  }

  // ------------------------------------------------------------ editors (shared by inspector and list)
  function monthOptions() {
    var out = [], now = E.today();
    for (var i = 1; i <= 26; i++) { var d = new Date(now.getFullYear(), now.getMonth() + i, 1); out.push([d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월']); }
    return out;
  }
  function editor(key, idp) {
    var p = S.profile, id = (idp || 'ed') + '-' + key, opts = [], cur = '';
    switch (key) {
      case 'city': opts = Object.keys(L.CITY).map(function (c) { return [c, L.CITY[c].ko]; }); cur = p.city || ''; break;
      case 'field': opts = Object.keys(L.FIELD).map(function (f) { return [f, L.FIELD[f].ko]; }); cur = p.field || ''; break;
      case 'start': opts = monthOptions(); cur = p.start && p.start.month ? p.start.year + '-' + String(p.start.month).padStart(2, '0') : ''; if (cur && !opts.some(function (o) { return o[0] === cur; })) opts.unshift([cur, condValue('start')]); break;
      case 'english': opts = [['none', '점수 없음'], ['low', '기초'], ['mid', '중급'], ['high', '상급']].concat(['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0'].map(function (v) { return [v, 'IELTS ' + v]; })); cur = p.english ? (p.english.score ? (p.english.test === 'IELTS' ? Number(p.english.score).toFixed(1) : '') : p.english.level) : ''; if (p.english && p.english.score && p.english.test !== 'IELTS') { opts.unshift(['_keep', p.english.test + ' ' + p.english.score]); cur = '_keep'; } break;
      case 'child': ['초등학교', '중학교', '고등학교'].forEach(function (st, si) { for (var n = 1; n <= (si ? 3 : 6); n++) opts.push([st + ' ' + n + '학년', st + ' ' + n + '학년']); }); cur = p.child && p.child.grade ? p.child.grade.ko : ''; break;
      case 'accompany': opts = [['true', '부모 동반'], ['false', '자녀 혼자(홈스테이 등)']]; cur = p.accompany == null ? '' : String(p.accompany); break;
      case 'priorDegree': opts = [['accounting', '회계'], ['business', '경영·경제 계열'], ['other', '다른 전공']]; cur = p.priorDegree || ''; break;
      case 'applicant': opts = Object.keys(L.APPLICANT).map(function (a) { return [a, L.APPLICANT[a].ko]; }); cur = p.applicant || ''; break;
    }
    return '<div class="field"><label for="' + id + '">' + COND_LABEL[key] + '</label><select id="' + id + '" data-edit="' + key + '"><option value="">미정</option>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select><span class="field-print" hidden>' + esc(condValue(key) || '미정') + '</span></div>';
  }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.edit) {
      var k = t.dataset.edit, v = t.value;
      if (v === '_keep') return;
      if (k === 'accompany') v = v === '' ? '' : v === 'true';
      applyEdit(k, v);
    }
  });

  // ------------------------------------------------------------ inspector
  function nodeSpec(id) { var n = nodes.get(id); return n && n.spec; }
  function inspectorContent(id) {
    var p = S.profile, asked = hasAsked(), parts = id.split(':'), type = parts[0], key = parts[1], h = '', title = '', ref = '';
    var n = nodes.get(id); if (n) ref = gridRef(n.x, n.y);
    if (type === 'city') {
      title = L.CITY[key].ko; var line = CITY_LINE[key];
      h += line ? '<p>' + esc(line) + '</p><p class="fine">분위기를 상상하기 위한 묘사예요. 실제 경험은 사람마다 달라요.</p>' : '<p class="muted">이 도시의 분위기 설명은 아직 없어요. 상담에서 물어볼 수 있어요.</p>';
      if (!asked) h += actions([['token', '질문에 넣기', 'city', key]]);
      else if (p.city === key) h += '<p class="callout callout--signal">지금 여정표의 도시예요.</p>';
      else h += actions([['edit', L.CITY[key].ko + josa(L.CITY[key].ko, '으로', '로') + ' 바꿔서 다시 그리기', 'city', key]]);
      h += '<p class="fine">지도 위 분홍 핀을 다른 도시로 끌어도 바꿀 수 있어요.</p>';
    } else if (type === 'field') {
      title = L.FIELD[key].ko;
      h += '<p class="muted">' + L.FIELD[key].en + '</p>';
      if (!asked) h += actions([['token', '질문에 넣기', 'field', key]]);
      else if (p.field === key) h += '<p class="callout callout--signal">지금 여정표의 분야예요.</p>';
      else h += actions([['edit', L.FIELD[key].ko + josa(L.FIELD[key].ko, '으로', '로') + ' 바꿔서 다시 그리기', 'field', key]]);
    } else if (type === 'type') {
      var t = TYPES.filter(function (x) { return x.id === key; })[0]; title = t.t;
      h += '<p>' + esc(t.d) + '</p>' + actions([['token', '질문에 넣기', 'type', key]]);
    } else if (type === 'cond') {
      title = COND_LABEL[key] + ': ' + condValue(key);
      if (S.lastUnderstood.indexOf(key) > -1) h += '<p class="callout callout--signal">방금 질문에서 이렇게 이해했어요. 틀렸다면 바로 고쳐 주세요.</p>';
      h += editor(key, 'insp');
      h += '<p class="fine">바꾸면 선택지와 일정을 다시 그려요.</p>';
    } else if (type === 'gap') {
      title = GAP_TEXT[key];
      var q = (key === 'start' && level(p) === 'school') ? E.questions.startChild : E.questions[key];
      h += '<p>' + esc(ASK[key] || (q && clean(q.ko)) || '') + '</p>';
      if (q) h += '<div class="opts">' + q.options.map(function (o) { return '<button type="button" class="chip" data-act="answer" data-key="' + key + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      h += editor(key, 'insp');
    } else if (type === 'ask') {
      var a = nextAsk(p); title = '더 알려 주세요';
      if (a) { h += '<p>' + esc(a.ko) + '</p><div class="opts">' + a.options.map(function (o) { return '<button type="button" class="chip" data-act="answer" data-key="' + a.key + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div><p class="fine">직접 적고 싶으면 질문 카드에 쓰면 돼요.</p>' + actions([['focus', '직접 적기']]); }
    } else if (type === 'note') {
      var nt = noteFromId(id); title = NOTE_K[nt.type];
      h += '<p>' + esc(nt.ko) + '</p>';
      if (nt.type === 'route' && S.qfa.length) h += '<h3>상담사에게 남긴 질문</h3><ul>' + S.qfa.map(function (q2) { return '<li>' + esc(q2) + '</li>'; }).join('') + '</ul>';
      if (nt.type === 'route' || nt.type === 'human') h += actions([['share', '상담사에게 보낼 내용 고르기']]);
      if (nt.type === 'warn' && plan && plan.timeline.alternatives.length) h += '<h3>다른 시작 시기</h3>' + actions(plan.timeline.alternatives.map(function (al) { return ['alt', al.label + ' 시작으로 다시 그리기', al.year + '-' + String(al.month).padStart(2, '0')]; }));
    } else if (type === 'goal') {
      title = '목표'; h += '<p>' + esc(plan.goal.ko) + '</p>' + (plan.who ? '<p class="muted">' + esc(plan.who) + '</p>' : '') + '<p class="fine">' + esc(clean(plan.disclaimer)) + '</p>';
    } else if (type === 'ms') {
      var m = plan.timeline.milestones[+key]; title = m.title;
      h += '<dl class="kv"><dt>시점</dt><dd>' + esc(m.label) + (m.overdue ? ' (이미 지난 시점)' : m.thisMonth ? ' (이번 달)' : '') + '</dd>' + (m.note ? '<dt>메모</dt><dd>' + esc(clean(m.note)) + '</dd>' : '') + '</dl>';
      if (m.overdue) h += '<p class="callout callout--hatch">일반적인 준비 순서로는 이미 지난 시점이에요. 지금 다른 준비와 함께 해야 해서 일정이 빠듯해요.</p>';
      h += '<p class="fine">' + esc(clean(plan.timeline.note)) + '</p>';
    } else if (type === 'start') {
      var tl = plan.timeline; title = tl.start ? tl.startLabel + ' 개강' : '시작 시기 미정';
      if (tl.start) h += '<p>' + (tl.monthsUntil >= 0 ? '지금부터 약 ' + tl.monthsUntil + '개월 뒤예요.' : '이미 지난 시점이에요.') + '</p>';
      if (tl.tight) h += '<p class="callout callout--hatch">보통은 개강 ' + tl.lead + '개월쯤 전부터 준비를 시작해요. 지원, 서류, 비자를 짧은 기간에 함께 해야 해요.</p>';
      if (tl.alternatives.length) h += '<h3>다른 시작 시기로 다시 그리기</h3>' + actions(tl.alternatives.map(function (al) { return ['alt', al.label + ' (지금부터 약 ' + al.monthsUntil + '개월)', al.year + '-' + String(al.month).padStart(2, '0')]; }));
      h += editor('start', 'insp');
    } else if (type === 'alt') {
      title = key.replace('-', '년 ').replace(/^(\d+)년 0?(\d+)$/, '$1년 $2월') + ' 시작';
      h += '<p>이 시기로 시작하면 준비 기간을 더 둘 수 있어요. 실제 입학 가능 여부와 마감은 학교 확인이 필요해요.</p>' + actions([['alt', '이 시기로 다시 그리기', key]]);
    } else if (type === 'lane') {
      if (key === 'living') { var lv = plan.options.filter(function (o) { return o.kind === 'living'; })[0]; title = lv.name; h += optionDetail(lv); h += editor('accompany', 'insp'); }
      else {
        var o = plan.options.filter(function (x) { return x.id === key; })[0]; title = o.name;
        h += optionDetail(o);
        var isC = chosenOption().id === o.id;
        h += isC ? '<p class="callout callout--signal">지금 지도에 그려진 경로예요.</p>' : actions([['choose', '이 경로로 다시 그리기', o.id]]);
      }
    } else if (type === 'unc') {
      var u = plan.uncertainties[+key]; title = '확인이 필요해요';
      h += '<p>' + esc(clean(u.ko)) + '</p><dl class="kv"><dt>누가 확인</dt><dd>' + WHO[u.who] + '</dd></dl><p class="fine">데모는 이 내용을 판단하지 않아요.</p>';
      if (u.who === 'migration' || u.who === 'adviser') h += actions([['share', '상담 요청에 넣기']]);
    } else if (type === 'life') {
      title = '생활 장면 예시'; h += '<p>' + esc(nodes.get(id).spec.label.replace(/^생활 장면 예시, /, '')) + '</p><p class="fine">' + esc(plan.life.note) + '</p>';
    } else if (type === 'task') {
      title = { compare: '진행할 경로 표시하기', slot: '첫 상담 시간 확인하기', docs: '서류 올리기' }[key];
      h += portalTaskHTML(key);
    } else if (type === 'sat') {
      return null;
    }
    return { title: title, ref: ref, html: h };
  }
  function actions(list) {
    return '<div class="insp__actions">' + list.map(function (a, i) {
      var cls = i === 0 ? 'btn btn--signal btn--block' : 'btn btn--line btn--block';
      if (a[0] === 'token') return '<button type="button" class="' + cls + '" data-act="token" data-type="' + a[2] + '" data-key="' + a[3] + '">' + esc(a[1]) + '</button>';
      if (a[0] === 'edit') return '<button type="button" class="' + cls + '" data-act="edit" data-key="' + a[2] + '" data-val="' + esc(a[3]) + '">' + esc(a[1]) + '</button>';
      if (a[0] === 'alt') return '<button type="button" class="' + (i === 0 ? cls : 'btn btn--line btn--block') + '" data-act="alt" data-val="' + esc(a[2]) + '">' + esc(a[1]) + '</button>';
      if (a[0] === 'choose') return '<button type="button" class="' + cls + '" data-act="choose" data-val="' + esc(a[2]) + '">' + esc(a[1]) + '</button>';
      if (a[0] === 'share') return '<button type="button" class="' + cls + '" data-act="share">' + esc(a[1]) + '</button>';
      if (a[0] === 'focus') return '<button type="button" class="btn btn--line btn--block" data-act="focus">' + esc(a[1]) + '</button>';
      return '';
    }).join('') + '</div>';
  }
  function optionDetail(o) {
    var row = plan.comparison.rows.filter(function (r) { return r.id === o.id; })[0];
    var h = '<p><span class="tag">' + FIT[o.fit] + '</span></p><dl class="kv"><dt>기간</dt><dd>' + esc(clean(o.duration.ko)) + '</dd>';
    if (row && row.earliest && row.earliest !== '—') h += '<dt>가장 빠른 시작</dt><dd>' + esc(clean(row.earliest)) + ' (학교 확인 필요)</dd>';
    if (row && row.english) h += '<dt>영어 조건</dt><dd>' + esc(clean(row.english)) + '</dd>';
    h += '<dt>샘플 비용</dt><dd>' + esc(o.sampleCost.ko) + '<br><span class="sample">' + esc(o.sampleCost.note) + '</span></dd></dl>';
    h += '<h3>좋은 점</h3><ul>' + o.pros.map(function (x) { return '<li>' + esc(clean(x)) + '</li>'; }).join('') + '</ul>';
    h += '<h3>따져 볼 점</h3><ul>' + o.cons.map(function (x) { return '<li>' + esc(clean(x)) + '</li>'; }).join('') + '</ul>';
    h += '<h3>순서</h3><ol>' + o.steps.map(function (x) { return '<li>' + esc(clean(x)) + '</li>'; }).join('') + '</ol>';
    return h;
  }
  function noteFromId(id) {
    var parts = id.split(':'), i = +parts[2], notes = S.notes.slice(), tl = plan && plan.timeline;
    if (plan && tl && tl.start && (tl.tight || tl.monthsUntil < 0)) notes.unshift({ type: 'warn', ko: nodes.get(id).spec.label.replace(/^[^:]+: /, '') });
    return notes[i] || { type: parts[1], ko: '' };
  }
  var inspReturn = null;
  function openInspector(id, opt) {
    opt = opt || {};
    var c = inspectorContent(id); if (!c) return;
    if (!opt.keepFocus) inspReturn = document.activeElement;
    insp.dataset.node = id;
    inspTitle.textContent = c.title; inspRef.textContent = c.ref ? c.ref + ' · ' + kindLabel(id) : kindLabel(id); inspBody.innerHTML = c.html;
    if (insp.hidden) {
      insp.hidden = false; insp.classList.add('is-entering'); insp.style.removeProperty('--sheet-y');
      requestAnimationFrame(function () { requestAnimationFrame(function () { insp.classList.remove('is-entering'); }); });
    }
    if (!opt.keepFocus) setTimeout(function () { inspTitle.focus({ preventScroll: true }); }, 30);
    var n = nodes.get(id);
    if (n && !MOBILE.matches && body.dataset.view === 'map') ensureVisible(n);
    placeCard();
  }
  function kindLabel(id) { return { city: '도시', field: '분야', type: '과정 종류', cond: '이해한 조건', gap: '빈 칸', ask: '질문', note: '메모', goal: '목표', ms: '준비 단계', start: '개강', alt: '다른 시작 시기', lane: '경로', unc: '확인 필요', life: '생활 장면 예시', task: '오늘 할 일' }[id.split(':')[0]] || ''; }
  function closeInspector(restore) {
    if (insp.hidden) return;
    insp.classList.add('is-leaving'); delete insp.dataset.node;
    setTimeout(function () { insp.hidden = true; insp.classList.remove('is-leaving'); placeCard(); }, RM.matches ? 0 : 300);
    if (restore && inspReturn && document.contains(inspReturn)) inspReturn.focus({ preventScroll: true });
  }
  $('#inspClose').addEventListener('click', function () { closeInspector(true); });
  function ensureVisible(n) {
    var s = scale(), a = w2s(n.x, n.y), b = w2s(n.x + n.w, n.y + n.h), pad = 40, r = W - rightInset();
    var need = s < 0.55 || a.x < 30 || b.x > r - pad || a.y < 30 || b.y > H - 30;
    if (!need) return;
    var ns = Math.max(s, 0.68), cx = n.x + n.w / 2 + (rightInset() / 2) / ns, cy = n.y + n.h / 2;
    flyTo(cx, cy, ns);
  }
  // mobile sheet: drag the grip down to dismiss (1:1, velocity decides)
  (function () {
    var grip = $('#inspGrip'), st = null;
    grip.addEventListener('pointerdown', function (e) { st = { y: e.clientY, t: performance.now(), dy: 0, h: [] }; grip.setPointerCapture(e.pointerId); insp.classList.add('is-dragging'); });
    grip.addEventListener('pointermove', function (e) { if (!st) return; var dy = e.clientY - st.y; st.dy = dy < 0 ? -rubber(-dy, 200) : dy; insp.style.setProperty('--sheet-y', st.dy + 'px'); st.h.push({ y: e.clientY, t: performance.now() }); if (st.h.length > 5) st.h.shift(); });
    function end() {
      if (!st) return; insp.classList.remove('is-dragging');
      var hh = st.h, v = hh.length > 1 ? (hh[hh.length - 1].y - hh[0].y) / Math.max(16, hh[hh.length - 1].t - hh[0].t) * 1000 : 0;
      if (st.dy > 120 || v > 650) { closeInspector(true); } else insp.style.setProperty('--sheet-y', '0px');
      st = null;
    }
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  })();

  // drag the city pin onto another city (re-route)
  var pinDrag = null;
  layer.addEventListener('pointerdown', function (e) {
    var dot = e.target.closest('.n-city.is-lit .city__dot, .n-city.is-lit .city__lab, .n-city.is-lit .city__pin');
    if (!dot || !hasAsked() || body.dataset.mode === 'share') return;
    e.stopPropagation();
    var el = dot.closest('.node'); pinDrag = { el: el, id: el.dataset.id, sx: e.clientX, sy: e.clientY, moved: false, x0: nodes.get(el.dataset.id).x, y0: nodes.get(el.dataset.id).y };
    el.setPointerCapture(e.pointerId); el.style.transition = 'none';
  });
  layer.addEventListener('pointermove', function (e) {
    if (!pinDrag) return; var s = scale(), dx = (e.clientX - pinDrag.sx) / s, dy = (e.clientY - pinDrag.sy) / s;
    if (!pinDrag.moved && Math.hypot(dx * s, dy * s) < 6) return; pinDrag.moved = true;
    pinDrag.el.style.transform = 'translate(' + (pinDrag.x0 + dx) + 'px,' + (pinDrag.y0 + dy) + 'px)'; pinDrag.el.style.zIndex = 5;
    pinDrag.cur = { x: pinDrag.x0 + dx, y: pinDrag.y0 + dy };
  });
  layer.addEventListener('pointerup', function (e) {
    if (!pinDrag) return; var pd = pinDrag; pinDrag = null; pd.el.style.transition = ''; pd.el.style.zIndex = '';
    if (!pd.moved) return;
    drag.suppress = true; setTimeout(function () { drag.suppress = false; }, 0);
    // drop target = where the pointer is, not where the node origin went
    var vr = viewport.getBoundingClientRect(), wp = s2w(e.clientX - vr.left, e.clientY - vr.top);
    var best = null, bd = Math.max(110, 40 / scale());
    Object.keys(CITY_GEO).forEach(function (c) { var g = CITY_GEO[c], pt = geo(g[0], g[1]), d = Math.hypot(pt[0] - wp.x, pt[1] - wp.y); if (d < bd) { bd = d; best = c; } });
    pd.el.style.transform = 'translate(' + pd.x0 + 'px,' + pd.y0 + 'px)';
    if (best && best !== S.profile.city) applyEdit('city', best); else toast('도시 핀은 다른 도시 위에 놓아야 바뀌어요.');
  });

  // ------------------------------------------------------------ actions (delegated)
  document.addEventListener('click', function (e) {
    var nb = e.target.closest('.nbtn');
    if (nb && layer.contains(nb)) { onNode(nb.dataset.node); return; }
    var a = e.target.closest('[data-act]'); if (!a) return;
    var act = a.dataset.act;
    switch (act) {
      case 'answer': answer(a.dataset.key, a.dataset.opt); break;
      case 'token': addToken(a.dataset.type, a.dataset.key); break;
      case 'untoken': S.tokens.splice(+a.dataset.i, 1); save(); render(); qInput.focus(); break;
      case 'edit': applyEdit(a.dataset.key, a.dataset.val); break;
      case 'alt': applyEdit('start', a.dataset.val); break;
      case 'choose': choose(a.dataset.val); break;
      case 'share': openShare(); break;
      case 'focus': closeInspector(); goQuestion(); break;
      case 'more': var q = $('#qQuote'); if (q) { q.style.webkitLineClamp = 'unset'; q.style.display = 'block'; a.remove(); measureCard(); placeCard(); } break;
      case 'view-list': setView('list'); break;
      case 'view-map': setView('map'); break;
      case 'print': doPrint(); break;
      case 'reset': resetAll(); break;
      case 'zoom-node': setView('map'); var n = nodes.get(a.dataset.node); if (n) { flyTo(n.x + n.w / 2, n.y + n.h / 2, 0.85); setTimeout(function () { var b = layer.querySelector('[data-node="' + a.dataset.node + '"]'); if (b) b.focus({ preventScroll: true }); }, 400); } break;
      case 'portal': enterPortal(); break;
      case 'sel-core': shareSelect(true); break;
      case 'sel-none': shareSelect(false); break;
      case 'tool': body.dataset.tool = a.dataset.val; $$('[data-act="tool"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.val === a.dataset.val)); }); break;
      case 'send': sendDemo(); break;
      case 'decide': S.portal.decided = a.dataset.val; S.chosen = a.dataset.val; S.chosenBy = 'user'; save(); computePlan(); render(); renderPanel(); toast('진행할 경로를 표시했어요. 지도에서 그 경로로 다시 그렸어요.'); break;
      case 'slot': S.portal.slot = a.dataset.val; save(); render(); renderPanel(); toast('상담 시간을 골랐어요. 데모라 예약되지 않았어요.'); break;
      case 'doc': S.portal.docs[a.dataset.val] = 'done'; save(); render(); renderPanel(); toast('서류를 올린 것으로 표시했어요(데모).'); break;
      case 'exit-portal': S.registered = false; save(); closePanel(); break;
    }
  });
  function onNode(id) {
    if (body.dataset.mode === 'share') { var n = nodes.get(id); var k = n && n.spec.share; if (k) { S.share[k] = !S.share[k]; save(); render(); renderPanel(); announce((S.share[k] ? '공유에 넣었어요: ' : '공유에서 뺐어요: ') + shareLabel(k)); } return; }
    var spec = nodeSpec(id); if (!spec) return;
    if (spec.act && spec.act.opt) { answer(spec.act.key, spec.act.opt); return; }
    if (spec.act && spec.act.alt) { applyEdit('start', spec.act.alt); return; }
    if (/^(city|field|type):/.test(id) && !hasAsked()) { var pr = id.split(':'); addToken(pr[0], pr[1]); return; }
    if (/^task:/.test(id) && body.dataset.mode === 'portal') { renderPanel(id.split(':')[1]); return; }
    if (MOBILE.matches || body.dataset.view === 'map') openInspector(id);
  }
  function answer(key, opt) {
    var t = E.optionToText(key, opt);
    closeInspector();
    // engine 2027.1.1 marks '아직 고민 중' as a skip option, but optionToText still returns text for it (re-ask loop)
    if (!t || (E.isSkipOption && E.isSkipOption(opt))) {
      S.skipped[key] = true;
      S.msgs.push({ me: true, text: opt });
      var msg = key === 'field' ? '분야는 천천히 정해도 돼요. 위쪽 분야를 둘러보다가 하나를 눌러 보세요.' : key === 'city' ? '도시는 나중에 정해도 돼요. 오른쪽 도시들을 눌러 분위기를 비교해 보세요.' : '좋아요, ' + (COND_LABEL[key] || '이 부분') + josa(COND_LABEL[key] || '이 부분', '은', '는') + ' 정하지 않은 채로 둘게요.';
      computePlan();
      var routeReady = plan && !nextAsk(S.profile);
      if (routeReady && !/경로/.test(msg)) msg += ' 필요한 건 모였어요. 아래 시간 축에 경로를 그렸어요.';
      S.msgs.push({ me: false, text: msg, html: esc(msg) });
      save(); render(); announce(msg);
      if (!MOBILE.matches && body.dataset.view === 'map') { if (routeReady) setTimeout(focusRoute, 60); else fitBounds(innerBounds(), { max: 0.8, min: 0.42 }); }
      keepFocus();
      return;
    }
    submitText(t, { raw: true, display: opt });
    keepFocus();
  }
  // reviewer: the answered satellite is re-rendered away; without this, keyboard focus fell back to <body>
  // When the plan is complete the camera flies to the route and the card collapses to the "질문으로" pill,
  // so focus goes to the chosen route lane; while questions remain it goes back to the composer.
  function keepFocus() {
    if (MOBILE.matches) return;
    var a = document.activeElement;
    if (!(!a || a === document.body || !document.body.contains(a) || a.closest('.is-leaving'))) return;
    var lane = plan && !nextAsk(S.profile) && body.dataset.view === 'map' && S.chosen && layer.querySelector('[data-node="lane:' + S.chosen + '"]');
    if (lane) { pointerFocus = true; lane.focus({ preventScroll: true }); setTimeout(function () { pointerFocus = false; }, 50); }
    else qInput.focus({ preventScroll: true });
  }
  function addToken(type, key) {
    var text = type === 'city' ? L.CITY[key].ko + '에서' : type === 'field' ? L.FIELD[key].ko : (TYPES.filter(function (t) { return t.id === key; })[0] || {}).token;
    if (S.tokens.some(function (t) { return t.type === type && t.key === key; })) { S.tokens = S.tokens.filter(function (t) { return !(t.type === type && t.key === key); }); }
    else { if (type === 'city') S.tokens = S.tokens.filter(function (t) { return t.type !== 'city'; }); S.tokens.push({ type: type, key: key, text: text }); }
    save(); render(); closeInspector();
    announce('질문에 넣은 말: ' + (S.tokens.map(function (t) { return t.text; }).join(', ') || '없음'));
    if (!MOBILE.matches && body.dataset.view === 'map') { /* keep the student where they are; the card shows the token */ }
  }
  function choose(id) {
    S.chosen = id; S.chosenBy = 'user'; save(); render();
    var o = plan.options.filter(function (x) { return x.id === id; })[0];
    toast('‘' + o.short + '’ 경로로 다시 그렸어요.'); announce(o.name + ' 경로로 다시 그렸어요.');
    if (insp.dataset.node) openInspector(insp.dataset.node, { keepFocus: true });
  }

  // ------------------------------------------------------------ handover (share)
  function shareItems() { return E.shareItems({ profile: S.profile, plan: plan, questionsForAdviser: S.qfa, messages: S.msgs.filter(function (m) { return !m.sys; }) }); }
  function shareLabel(k) { var it = shareItems().filter(function (i) { return i.key === k; })[0]; return it ? it.label : k; }
  function shareSelect(on) { shareItems().forEach(function (it) { S.share[it.key] = on ? !!it.def : false; }); save(); render(); renderPanel(); announce(on ? '여정표 핵심 항목을 골랐어요. 대화 기록 전체는 빼 두었어요.' : '모든 항목을 뺐어요.'); }
  var panelReturn = null;
  function openShare() {
    closeInspector();
    if (location.hash !== '#share') { location.hash = 'share'; return; }
    applyHash();
  }
  function enterShareMode() {
    body.dataset.mode = 'share';
    if (!body.dataset.tool) body.dataset.tool = MOBILE.matches ? 'pan' : 'lasso';
    $('#adviserBtn').classList.remove('is-called');
    panelReturn = panelReturn || document.activeElement;
    showPanel('상담사에게 보낼 것 고르기');
    render(); renderPanel();
    if (!MOBILE.matches && body.dataset.view === 'map' && plan) setTimeout(function () { fitBounds(contentBoundsCore(), { max: 0.72, min: 0.5 }); }, 80);
  }
  // handover: frame the shareable items legibly (min 50%); lanes are a pan away
  function contentBoundsCore() { var y0 = Infinity; nodes.forEach(function (n, id) { if (/^cond:/.test(id)) y0 = Math.min(y0, n.y); }); return { x0: -1060, y0: (isFinite(y0) ? y0 : -400) - 40, x1: 760, y1: AX_Y - 40 }; }
  function showPanel(title) {
    panelTitle.textContent = title;
    if (panel.hidden) { panel.hidden = false; panel.classList.add('is-entering'); requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.remove('is-entering'); }); }); }
    setTimeout(function () { panelTitle.focus({ preventScroll: true }); placeCard(); }, 40);
  }
  function closePanel() {
    if (location.hash === '#share' || location.hash === '#portal') { history.pushState(null, '', location.pathname + location.search); }
    leaveModes();
  }
  function leaveModes() {
    body.dataset.mode = hasAsked() ? 'consult' : 'explore'; delete body.dataset.tool;
    if (!panel.hidden) { panel.classList.add('is-leaving'); setTimeout(function () { panel.hidden = true; panel.classList.remove('is-leaving'); placeCard(); }, RM.matches ? 0 : 300); }
    render();
    if (panelReturn && document.contains(panelReturn)) panelReturn.focus({ preventScroll: true }); panelReturn = null;
  }
  $('#panelClose').addEventListener('click', closePanel);
  $('#adviserBtn').addEventListener('click', function () { if (body.dataset.mode === 'share') { panelTitle.focus(); return; } openShare(); });
  function renderPanel(focusTask) {
    if (body.dataset.mode === 'portal') { panelBody.innerHTML = portalHTML(); return; }
    if (body.dataset.mode !== 'share') return;
    var items = shareItems();
    var h = '';
    if (S.sent) {
      h += '<div class="demo-box"><span>' + esc(E.DEMO_NOTICE) + '</span></div>';
      h += '<h3>실제 서비스라면 다음은</h3><ol class="steps-next">' + E.whatHappensNext(S.channel).map(function (x) { return '<li>' + esc(fixJosa(x.ko)) + '</li>'; }).join('') + '</ol>';
      h += '<h3>보내려고 고른 내용</h3>' + previewHTML(items);
      h += '<div class="insp__actions"><button type="button" class="btn btn--signal btn--block" data-act="portal">등록하고 포털 미리 보기 (데모)</button><button type="button" class="btn btn--line btn--block" id="resend">고른 내용 고치기</button></div>';
      panelBody.innerHTML = h;
      $('#resend').addEventListener('click', function () { S.sent = false; save(); renderPanel(); });
      return;
    }
    h += '<p>체크한 항목만 상담사가 볼 수 있어요. 아무것도 미리 체크해 두지 않았어요.</p>';
    if (!MOBILE.matches && body.dataset.view === 'map') h += '<div class="tools" role="group" aria-label="지도에서 고르는 방법"><button type="button" class="chip" data-act="tool" data-val="lasso" aria-pressed="' + (body.dataset.tool === 'lasso') + '">범위로 고르기</button><button type="button" class="chip" data-act="tool" data-val="pan" aria-pressed="' + (body.dataset.tool !== 'lasso') + '">지도 이동</button></div><p class="fine">지도에서 항목을 누르거나, 빈 곳을 끌어 범위를 그리면 그 안의 항목이 들어가요.</p>';
    if (items.length) {
      h += '<div class="tools"><button type="button" class="btn btn--line" data-act="sel-core">여정표 핵심만 고르기</button><button type="button" class="btn btn--ghost" data-act="sel-none">모두 빼기</button></div>';
      h += '<ul class="checks">' + items.map(function (it) { return '<li><label class="check"><input type="checkbox" data-share-key="' + it.key + '"' + (S.share[it.key] ? ' checked' : '') + '><span><b>' + esc(it.label) + '</b><span>' + esc(it.value) + '</span></span></label></li>'; }).join('') + '</ul>';
    } else h += '<p class="callout">아직 공유할 내용이 없어요. 연락 방법만 골라도 돼요. 질문을 먼저 해 보면 상담사가 상황을 더 빨리 알 수 있어요.</p>';
    h += '<h3>보낼 내용 미리 보기</h3>' + previewHTML(items);
    h += '<fieldset class="radios"><legend>연락받을 방법</legend>' + [['kakao', '카카오톡'], ['phone', '전화'], ['email', '이메일'], ['video', '화상']].map(function (c) { return '<label class="radio"><input type="radio" name="ch" value="' + c[0] + '"' + (S.channel === c[0] ? ' checked' : '') + '><span>' + c[1] + '</span></label>'; }).join('') + '</fieldset>';
    h += '<div class="field"><label for="cName">이름 (선택)</label><input type="text" id="cName" name="demo-name" autocomplete="off" value="' + esc(S.contact.name) + '"></div>';
    h += '<div class="field"><label for="cReach">연락처 (선택)</label><input type="text" id="cReach" name="demo-contact" autocomplete="off" inputmode="text" value="' + esc(S.contact.reach) + '"><small>데모라서 어디에도 전송되지 않아요. 비워 둬도 돼요.</small></div>';
    h += '<h3>실제 서비스라면 보낸 뒤에는</h3><ol class="steps-next">' + E.whatHappensNext(S.channel).map(function (x) { return '<li>' + esc(fixJosa(x.ko)) + '</li>'; }).join('') + '</ol>';
    h += '<p class="fine">상담팀: Harry, Jane, Jimmy, Simon, Tevin. 데모에서는 누구에게도 전달되지 않아요.</p>';
    h += '<div class="demo-box"><span>' + esc(E.DEMO_NOTICE) + '</span></div>';
    h += '<button type="button" class="btn btn--signal btn--block" data-act="send">상담 요청 보내기 (데모)</button>';
    panelBody.innerHTML = h;
  }
  function previewHTML(items) {
    var sel = items.filter(function (it) { return S.share[it.key]; });
    if (!sel.length) return '<div class="preview"></div>';
    var extra = '';
    if (S.share.plan && plan) { var c = chosenOption(); extra = '<dt>그려진 경로</dt><dd>' + esc(c.name) + '</dd>'; }
    if (S.share.questions && S.qfa.length) extra += '<dt>질문 원문</dt><dd>' + S.qfa.map(esc).join('<br>') + '</dd>';
    return '<div class="preview"><dl>' + sel.map(function (it) { return '<dt>' + esc(it.label) + '</dt><dd>' + esc(it.value) + '</dd>'; }).join('') + extra + '</dl></div>';
  }
  panel.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.shareKey) { S.share[t.dataset.shareKey] = t.checked; save(); render(); var pv = panelBody.querySelector('.preview'); if (pv) pv.outerHTML = previewHTML(shareItems()); }
    if (t.name === 'ch') { S.channel = t.value; save(); renderPanel(); var r = panelBody.querySelector('input[name="ch"][value="' + t.value + '"]'); if (r) r.focus(); }
  });
  panel.addEventListener('input', function (e) { if (e.target.id === 'cName') S.contact.name = e.target.value; if (e.target.id === 'cReach') S.contact.reach = e.target.value; save(); });
  function sendDemo() { S.sent = true; save(); renderPanel(); panelTitle.textContent = '보내지 않았어요 (데모)'; panelTitle.focus(); announce(E.DEMO_NOTICE); }

  // ------------------------------------------------------------ portal
  function enterPortal() { S.registered = true; save(); if (location.hash !== '#portal') { location.hash = 'portal'; return; } applyHash(); }
  function enterPortalMode() {
    if (!plan) { toast('포털은 여정표가 있어야 보여요. 질문부터 해 주세요.'); closePanel(); return; }
    body.dataset.mode = 'portal'; delete body.dataset.tool;
    showPanel('포털 미리 보기 · 오늘 할 일');
    render(); renderPanel();
    if (!MOBILE.matches && body.dataset.view === 'map') setTimeout(function () { fitBounds({ x0: -1260, y0: 420, x1: X0 + 700, y1: LANE_Y0 + 3 * 120 + 40 }, { max: 0.62, min: 0.3 }); }, 80);
  }
  function portalTaskHTML(key) {
    var po = E.portal(plan), h = '';
    if (key === 'compare') {
      h += '<p>공유한 여정표의 선택지를 보고 진행할 경로를 표시해 주세요. 표시하면 지도의 경로가 바뀌어요.</p><fieldset class="radios" style="display:grid">' + laneOptions().map(function (o) { return '<button type="button" class="chip' + (S.portal.decided === o.id ? ' is-on' : '') + '" data-act="decide" data-val="' + o.id + '" aria-pressed="' + (S.portal.decided === o.id) + '">' + esc(o.name) + ' · ' + FIT[o.fit] + '</button>'; }).join('') + '</fieldset>';
      if (S.portal.decided) h += '<p class="callout callout--signal">표시했어요. 상담에서 이 경로부터 확인해요.</p>';
    } else if (key === 'slot') {
      h += '<p>첫 상담 시간을 골라 주세요. ' + esc(po.appointment.note) + '</p><div class="opts">' + po.appointment.slots.map(function (s2) { return '<button type="button" class="chip' + (S.portal.slot === s2.iso ? ' is-on' : '') + '" data-act="slot" data-val="' + s2.iso + '" aria-pressed="' + (S.portal.slot === s2.iso) + '">' + esc(s2.ko) + '</button>'; }).join('') + '</div>';
      if (S.portal.slot) { var sl = po.appointment.slots.filter(function (s3) { return s3.iso === S.portal.slot; })[0]; h += '<p class="callout callout--signal">골랐어요: ' + esc(sl ? sl.ko : '') + '. 데모라 예약되지 않았어요.</p>'; }
    } else if (key === 'docs') {
      h += '<ul class="docs">' + po.documents.map(function (d) {
        var st = S.portal.docs[d.id] === 'done' ? 'done' : d.status;
        var lab = { done: '완료', todo: '올려야 해요', blocked: '먼저 정할 것', review: '검토 예정', optional: '선택', waiting: '대기' }[st];
        if (st === 'review') d = Object.assign({}, d, { why: '등록 후 상담사가 검토해요' });
        return '<li><span>' + esc(d.ko) + '</span><span class="st st--' + st + '">' + lab + '</span>' + (d.why && st !== 'done' ? '<small>' + esc(d.why) + '</small>' : '') + (st === 'todo' ? '<button type="button" class="btn btn--line" data-act="doc" data-val="' + d.id + '" style="grid-column:1/-1;justify-self:start">올렸어요 (데모)</button>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    return h;
  }
  function portalHTML() {
    var po = E.portal(plan), h = '';
    h += '<p class="fine">등록하면 이 지도가 학생 포털로 이어져요. 데모라 계정을 만들지 않아요.</p>';
    h += '<div class="callout"><b>상담사 메시지 예시 (데모)</b><br>실제 서비스에서는 상담사가 여기에 첫 메시지를 남겨요.</div>';
    h += '<h3>1. 진행할 경로 표시하기</h3>' + portalTaskHTML('compare');
    h += '<h3>2. 첫 상담 시간 확인하기</h3>' + portalTaskHTML('slot');
    h += '<h3>3. 서류</h3>' + portalTaskHTML('docs');
    if (po.nextMilestone) h += '<h3>다가오는 단계</h3><p>' + esc(po.nextMilestone.label) + ' · ' + esc(po.nextMilestone.title) + '</p>';
    h += '<div class="insp__actions"><button type="button" class="btn btn--line btn--block" data-act="print">여정표 저장·인쇄</button><button type="button" class="btn btn--ghost btn--block" data-act="exit-portal">포털 미리 보기 닫기</button></div>';
    return h;
  }

  // ------------------------------------------------------------ list view (linear, same content; print document)
  function renderList() {
    var p = S.profile, asked = hasAsked(), ask = asked ? nextAsk(p) : null, h = '';
    h += '<div class="print-only print-head"><img src="brand/eduyoung-stacked-core-color.svg" alt="EduYoung" width="90" height="60"><p>내 유학 여정표 (데모)<br>' + new Date().toLocaleDateString('ko-KR') + ' 기준 · 금액은 샘플 수치</p></div>';
    if (MOBILE.matches) h += '<button type="button" class="l-mapcard" data-act="view-map" aria-label="지도 펼치기. 같은 내용을 지도로 볼 수 있어요."><svg viewBox="0 0 240 160" aria-hidden="true">' + mapSVG('') + '</svg><span>지도 펼치기</span></button>';
    h += '<section class="l-sec" aria-labelledby="lQ"><h1 class="l-lead" id="lQ">' + (asked ? '내 질문과 지금까지 이해한 것' : '호주 유학, 어떤 점이 궁금해요?') + '</h1>';
    if (!asked) h += '<p class="l-sub">생각이 정리되지 않아도 괜찮아요. 아래 도시나 분야를 눌러 질문에 넣을 수도 있어요.</p>';
    h += '<div class="l-composer-slot" id="lComposer"></div>';
    if (asked) {
      var li = function (m) { return '<li class="' + (m.me ? 'from-me' : '') + '"><small>' + (m.me ? '나' : m.sys ? '조건 변경' : 'Atlas 데모') + '</small>' + (m.me ? esc(m.text) : m.sys ? esc(m.text) : (m.html || esc(m.text))) + '</li>'; };
      var recent = S.msgs.slice(-2), older = S.msgs.slice(0, -2);
      if (older.length) h += '<details class="l-hist"><summary>앞의 대화 ' + older.length + '개 보기</summary><ol class="l-msgs" aria-label="앞의 대화">' + older.map(li).join('') + '</ol></details>';
      h += '<ol class="l-msgs" aria-label="최근 대화">' + recent.map(li).join('') + '</ol>';
      var keys = COND_ORDER.filter(function (k) { return p[k] != null || E.missing(p).indexOf(k) > -1; });
      h += '<h2 class="sr">조건</h2><div class="l-cond">' + keys.map(function (k) { return editor(k, 'list'); }).join('') + '</div>';
    }
    h += '</section>';
    if (ask) {
      h += '<section class="l-sec" aria-labelledby="lAsk"><h2 id="lAsk">더 알려 주세요 <span class="mono">' + gridRef(0, 300) + '</span></h2><p>' + esc(ask.ko) + '</p><div class="opts">' + ask.options.map(function (o) { return '<button type="button" class="chip" data-act="answer" data-key="' + ask.key + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div></section>';
    }
    var notes = S.notes;
    if (asked && notes.length) h += '<section class="l-sec" aria-labelledby="lN"><h2 id="lN">메모</h2><ul class="l-uncs">' + notes.map(function (n) { return '<li><span class="who">' + NOTE_K[n.type] + '</span><span>' + esc(n.ko) + '</span></li>'; }).join('') + '</ul>' + (S.qfa.length ? '<p class="fine">상담사에게 남긴 질문: ' + S.qfa.map(esc).join(' / ') + '</p>' : '') + '</section>';
    if (plan) {
      var tl = plan.timeline, c = chosenOption();
      h += '<section class="l-sec" aria-labelledby="lGoal"><h2 id="lGoal">목표</h2><p class="l-lead" style="font-size:1.25rem">' + esc(plan.goal.ko) + '</p>' + (plan.who ? '<p class="muted">' + esc(plan.who) + '</p>' : '') + '</section>';
      if (tl.start && (tl.tight || tl.monthsUntil < 0)) h += '<div class="callout callout--hatch">' + (tl.monthsUntil < 0 ? esc(tl.startLabel) + '은 이미 지났어요.' : esc(tl.startLabel) + '까지 약 ' + tl.monthsUntil + '개월이에요. 보통은 ' + tl.lead + '개월쯤 전부터 준비해요.') + (tl.alternatives.length ? '<div class="opts">' + tl.alternatives.map(function (a) { return '<button type="button" class="chip" data-act="alt" data-val="' + a.year + '-' + String(a.month).padStart(2, '0') + '">' + esc(a.label) + ' 시작으로 다시 그리기</button>'; }).join('') + '</div>' : '') + '</div>';
      h += '<section class="l-sec" aria-labelledby="lOpt"><h2 id="lOpt">선택지와 비교 <span class="mono">' + gridRef(X0 - 200, LANE_Y0) + '</span></h2>';
      laneOptions().forEach(function (o) {
        var isC = o.id === c.id;
        h += '<div class="l-opt' + (isC ? ' is-chosen' : '') + '"><h3>' + esc(o.name) + ' <span class="tag' + (isC ? ' tag--signal' : '') + '">' + FIT[o.fit] + (isC ? ' · 그려진 경로' : '') + '</span></h3><p class="muted">' + esc(clean(o.duration.ko)) + '</p><p><b>좋은 점</b> ' + o.pros.map(clean).map(esc).join(' / ') + '<br><b>따져 볼 점</b> ' + o.cons.map(clean).map(esc).join(' / ') + '</p><p class="sample">' + esc(o.sampleCost.ko) + ' · ' + esc(o.sampleCost.note) + '</p>' + (isC ? '' : '<button type="button" class="btn btn--line" data-act="choose" data-val="' + o.id + '">이 경로로 다시 그리기</button>') + '</div>';
      });
      var living = plan.options.filter(function (o) { return o.kind === 'living'; })[0];
      if (living) h += '<div class="l-opt"><h3>' + esc(living.name) + ' <span class="tag">생활 방식</span></h3><p><b>좋은 점</b> ' + living.pros.map(clean).map(esc).join(' / ') + '<br><b>따져 볼 점</b> ' + living.cons.map(clean).map(esc).join(' / ') + '</p><p class="sample">' + esc(living.sampleCost.ko) + ' · ' + esc(living.sampleCost.note) + '</p></div>';
      h += '<div class="l-table-wrap" tabindex="0" role="region" aria-label="선택지 비교표"><table class="l-table"><caption class="sr">선택지 비교</caption><thead><tr><th scope="col">선택지</th>' + plan.comparison.dimensions.map(function (d) { return '<th scope="col">' + esc(d.ko) + '</th>'; }).join('') + '</tr></thead><tbody>' + plan.comparison.rows.map(function (r) { return '<tr><th scope="row">' + esc(r.short) + '</th>' + plan.comparison.dimensions.map(function (d) { return '<td>' + esc(clean(r[d.key] === '—' ? '해당 없음' : r[d.key])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></section>';
      // ordered stages = list mode of the drawn route
      h += '<section class="l-sec" aria-labelledby="lRoute"><h2 id="lRoute">경로: ' + esc(c.short) + ' <span class="mono">' + gridRef(X0, AX_Y) + '</span></h2><ol class="l-stages">';
      h += '<li class="is-key"><span class="mono">' + E.today().getFullYear() + '.' + String(E.today().getMonth() + 1).padStart(2, '0') + '</span><b>지금</b></li>';
      tl.milestones.forEach(function (m) { if (m.offset === 0) return; h += '<li class="' + (m.overdue ? 'is-overdue' : '') + '"><span class="mono">' + m.at.year + '.' + String(m.at.month).padStart(2, '0') + (m.overdue ? ' · 이미 지난 시점' : '') + '</span><b>' + esc(m.title) + '</b>' + (m.note ? '<span>' + esc(clean(m.note)) + '</span>' : '') + '</li>'; });
      h += '<li class="is-key"><span class="mono">' + (tl.start ? tl.start.year + '.' + String(tl.start.month).padStart(2, '0') : '시기 미정') + '</span><b>' + esc(c.name) + ' 시작</b><span>' + c.steps.map(clean).map(esc).join(' → ') + '</span></li>';
      h += '<li><span class="mono">' + esc(monthsText(c)) + '</span><b>과정 마무리</b></li></ol>';
      if (!tl.start) h += '<p class="fine">시작 시기를 정하면 준비 일정이 함께 그려져요.</p>';
      h += '<p class="fine">' + esc(clean(tl.note || '')) + '</p></section>';
      h += '<section class="l-sec" aria-labelledby="lUnc"><h2 id="lUnc">확인이 필요한 것</h2><ul class="l-uncs">' + plan.uncertainties.map(function (u) { return '<li><span class="who">' + WHO[u.who] + '</span><span>' + esc(clean(u.ko)) + '</span></li>'; }).join('') + '</ul></section>';
      h += '<section class="l-sec" aria-labelledby="lNext"><h2 id="lNext">다음 단계</h2><ol class="steps-next">' + plan.nextSteps.map(function (s) { return '<li>' + esc(clean(s.ko)) + ' <span class="fine">(' + (s.owner === 'student' ? '내가' : '상담사와') + ')</span></li>'; }).join('') + '</ol></section>';
      h += '<section class="l-sec" aria-labelledby="lLife"><h2 id="lLife">그곳에서의 생활 (예시)</h2><p>' + esc(plan.life.city) + '</p><ul>' + plan.life.moments.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul><p class="fine">' + esc(plan.life.note) + '</p></section>';
      h += '<section class="l-sec no-print"><div class="l-actions"><button type="button" class="btn btn--line" data-act="print">저장·인쇄</button><button type="button" class="btn btn--signal" data-act="share">상담사에게 보낼 것 고르기</button></div><p class="fine">여정표는 이 브라우저에 자동으로 저장돼요. 연락처 없이 인쇄하거나 PDF로 저장할 수 있어요.</p></section>';
    } else {
      // overview as lists (same vocabulary as the surface regions)
      h += '<section class="l-sec" aria-labelledby="lCity"><h2 id="lCity">도시</h2><div class="l-grid">' + Object.keys(CITY_GEO).map(function (c) { var g = CITY_GEO[c], pt = geo(g[0], g[1]); return '<button type="button" class="l-cell chip' + (S.tokens.some(function (t) { return t.key === c; }) ? ' is-on' : '') + '" data-act="token" data-type="city" data-key="' + c + '" style="display:block;border:0;min-height:0"><span class="mono">' + gridRef(pt[0], pt[1]) + '</span><b>' + L.CITY[c].ko + '</b>' + (CITY_LINE[c] ? '<span>' + esc(CITY_LINE[c]) + '</span>' : '') + '</button>'; }).join('') + '</div></section>';
      h += '<section class="l-sec" aria-labelledby="lType"><h2 id="lType">과정 종류</h2><div class="l-grid">' + TYPES.map(function (t, i) { return '<button type="button" class="l-cell chip' + (S.tokens.some(function (x) { return x.key === t.id; }) ? ' is-on' : '') + '" data-act="token" data-type="type" data-key="' + t.id + '" style="display:block;border:0;min-height:0"><span class="mono">' + gridRef(-1440, -470 + i * 160) + '</span><b>' + t.t + '</b><span>' + esc(t.d) + '</span></button>'; }).join('') + '</div></section>';
      h += '<section class="l-sec" aria-labelledby="lField"><h2 id="lField">분야</h2><div class="opts">' + FIELDS.map(function (f) { return '<button type="button" class="chip' + (S.tokens.some(function (t) { return t.key === f; }) ? ' is-on' : '') + '" data-act="token" data-type="field" data-key="' + f + '">' + L.FIELD[f].ko + '</button>'; }).join('') + '</div></section>';
    }
    h += '<div class="l-foot">EduYoung (Young Education Centre Pty Ltd) · 1998년 브리즈번에서 시작 · 상담과 학교 지원은 무료예요.<br>' + esc(clean(plan ? plan.disclaimer : '데모예요. 실제 AI가 아니고, 입력한 내용은 이 브라우저에만 저장돼요.')) + '<br><button type="button" class="btn btn--ghost no-print" data-act="reset" style="margin-top:10px;padding-left:0">처음부터 다시</button></div>';
    var hadFocusInList = listInner.contains(document.activeElement) && document.activeElement.id;
    var fid = hadFocusInList ? document.activeElement.id : null;
    listInner.innerHTML = h;
    placeComposer();
    if (fid && $('#' + fid)) $('#' + fid).focus({ preventScroll: true });
  }

  // composer lives in the card (desktop map), at the top of the list (desktop list) or docked (mobile)
  function placeComposer() {
    var target;
    if (MOBILE.matches) target = mdock;
    else if (body.dataset.view === 'list') target = $('#lComposer');
    else target = $('.qcard__body', qcard);
    if (target && composer.parentNode !== target) { var had = document.activeElement === qInput; target.appendChild(composer); if (had) qInput.focus({ preventScroll: true }); }
    mdock.hidden = !(MOBILE.matches && body.dataset.view === 'list');
  }

  // ------------------------------------------------------------ view + modes
  function setView(v, opts) {
    opts = opts || {};
    body.dataset.view = v; S.view = v; save();
    $('#surfaceMain').hidden = v === 'list'; $('#list').hidden = v === 'map';
    $$('[data-view-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.viewBtn === v)); });
    closeInspector();
    render();
    if (v === 'map') { measure(); cam.dirty = true; apply(); if (MOBILE.matches) mobileBack(); if (!opts.quiet) setTimeout(function () { viewport.focus({ preventScroll: true }); }, 30); }
    else { window.scrollTo(0, 0); if (!opts.quiet) $('#list').focus({ preventScroll: true }); }
  }
  function mobileBack() {
    if ($('.m-back')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--line m-back'; b.textContent = '← 목록으로'; b.dataset.act = 'view-list';
    $('#surfaceMain').appendChild(b);
    // reviewer: open on something readable (labels >= 10px) instead of a 25% overview; "전체" still shows everything
    var askN = null; nodes.forEach(function (n, id) { if (!askN && /^ask:/.test(id) && !n.leaving) askN = n; });
    if (!hasAsked()) setNow(150, -100, Math.log(0.28));
    else if (askN) setNow(askN.x + askN.w / 2, askN.y + 120, Math.log(0.55));
    else if (plan) setNow(X0 - 15, AX_Y + 300, Math.log(0.55));
    else fitBounds(innerBounds(), { max: 0.6, min: 0.25, instant: true });
  }
  $$('[data-view-btn]').forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.viewBtn); }); });
  $('#printBtn').addEventListener('click', doPrint);
  function doPrint() { renderList(); window.print(); }
  function resetAll() {
    STORE.clear(); S = JSON.parse(JSON.stringify(BLANK)); plan = null; S.view = MOBILE.matches ? 'list' : 'map';
    $('#adviserBtn').classList.remove('is-called');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    body.dataset.mode = 'explore'; panel.hidden = true; closeInspector();
    setView(S.view, { quiet: true }); initialCamera(); toast('처음 상태로 돌아왔어요.');
    qInput.focus();
  }
  function applyHash() {
    var h = location.hash.replace('#', '');
    if (h === 'list') { history.replaceState(null, '', location.pathname + location.search); setView('list'); return; }
    if (h === 'share') { enterShareMode(); return; }
    if (h === 'portal') { if (S.registered) { enterPortalMode(); return; } history.replaceState(null, '', location.pathname + location.search); }
    if (body.dataset.mode === 'share' || body.dataset.mode === 'portal') leaveModes();
  }
  window.addEventListener('hashchange', applyHash);

  // ------------------------------------------------------------ render all
  function render() {
    if (body.dataset.mode !== 'share' && body.dataset.mode !== 'portal') body.dataset.mode = hasAsked() ? (plan ? 'route' : 'consult') : 'explore';
    $('#printBtn').hidden = !plan;
    renderCard();
    upsertAll(buildSpecs());
    drawEdges();
    drawMinimap();
    renderList();
    cam.dirty = true; requestApply();
  }
  function initialCamera() {
    measure();
    var s0 = clamp(Math.min(W / 2880, H / 1640), 0.3, 0.6);
    if (MOBILE.matches) s0 = 0.28;
    if (!hasAsked()) setNow(-30, -40, Math.log(s0));
    else if (plan) { setNow(0, 0, Math.log(0.5)); focusRoute(); cam.x = cam.tx; cam.y = cam.ty; cam.ls = cam.tls; cam.dirty = true; apply(); }
    else { fitBounds(innerBounds(), { max: 0.8, min: 0.42, instant: true }); }
  }

  // keyboard-safe mobile composer (visualViewport)
  if (window.visualViewport) {
    var vv = window.visualViewport;
    var onVV = function () { var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', kb + 'px'); };
    vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV);
  }
  window.addEventListener('resize', function () { measure(); placeComposer(); cam.dirty = true; apply(); });
  MOBILE.addEventListener && MOBILE.addEventListener('change', function () { setView(MOBILE.matches ? 'list' : 'map', { quiet: true }); });
  // focusing an off-screen node makes the browser scroll the overflow:hidden viewport;
  // undo that scroll so the camera stays the only thing that moves the surface
  [viewport, $('#surfaceMain')].forEach(function (el) { el.addEventListener('scroll', function () { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }); });
  // focus follow: keyboard focus on a node keeps it on screen
  layer.addEventListener('focusin', function (e) { var b = e.target.closest('.nbtn'); if (!b || drag.active || pointerFocus) return; var n = nodes.get(b.dataset.node); if (n && body.dataset.view === 'map') ensureVisible(n); });
  var pointerFocus = false;
  document.addEventListener('pointerdown', function () { pointerFocus = true; setTimeout(function () { pointerFocus = false; }, 400); }, true);

  // ------------------------------------------------------------ boot
  computePlan();
  body.dataset.view = S.view || (MOBILE.matches ? 'list' : 'map');
  if (MOBILE.matches && !S.view) body.dataset.view = 'list';
  $('#surfaceMain').hidden = body.dataset.view === 'list'; $('#list').hidden = body.dataset.view === 'map';
  $$('[data-view-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.viewBtn === body.dataset.view)); });
  world.classList.add('no-anim');
  lastRouteKey = null;
  render();
  initialCamera();
  requestAnimationFrame(function () { world.classList.remove('no-anim'); lastRouteKey = plan ? lastRouteKey : ''; });
  if (location.hash) applyHash();
  if (body.dataset.view === 'map' && MOBILE.matches) mobileBack();
  // test hook (read-only): lets the Playwright journeys check camera + plan state
  window.__atlas = { state: function () { return JSON.parse(JSON.stringify(S)); }, plan: function () { return plan; }, cam: function () { return { x: cam.x, y: cam.y, s: scale() }; } };
})();

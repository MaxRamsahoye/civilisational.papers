// The backgrounds of the top section and the author's band, as on the
// Civilisational Map, The Metacrisis Defined and the author's page: a slowly
// shifting topographic map. A smooth noise field is traced at evenly spaced
// heights by marching squares, every fifth contour heavier, in the ink of the
// section it lies in. The ground swells into a low hill under the cursor, and
// a click on open ground pushes the land aside for a moment. Each moves only
// while its section is on screen, and is still for those who ask for less
// motion.
//   <div class="pp-topo"> at the top of the page: down to the foot of .pp-hero
//     (or of the element its data-host names, and data-below pixels more)
//   <div class="pp-topo pp-topo-in"> inside a section: the section's size
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var P = new Uint8Array(512);
  (function () {
    var a = [], i, j, k, seed = 11;
    for (i = 0; i < 256; i++) a[i] = i;
    for (i = 255; i > 0; i--) { seed = (seed * 16807) % 2147483647; j = seed % (i + 1); k = a[i]; a[i] = a[j]; a[j] = k; }
    for (i = 0; i < 512; i++) P[i] = a[i & 255];
  })();
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lat(x, y, z) { return P[P[P[x & 255] + (y & 255)] + (z & 255)] / 127.5 - 1; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function noise(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    return lerp(lerp(lerp(lat(X, Y, Z), lat(X + 1, Y, Z), u), lerp(lat(X, Y + 1, Z), lat(X + 1, Y + 1, Z), u), v),
                lerp(lerp(lat(X, Y, Z + 1), lat(X + 1, Y, Z + 1), u), lerp(lat(X, Y + 1, Z + 1), lat(X + 1, Y + 1, Z + 1), u), v), w);
  }
  // (time runs across the lattice's diagonal, never along an axis, so the
  // land never pauses where the blend between lattice points flattens)
  var R2 = Math.SQRT1_2, R6 = 1 / Math.sqrt(6), R3 = 1 / Math.sqrt(3);
  function tnoise(x, y, t) { return noise(x * R2 + y * R6 + t * R3, -x * R2 + y * R6 + t * R3, -2 * y * R6 + t * R3); }
  function field(x, y, t) { return tnoise(x, y, t) * 0.7 + tnoise(x * 2.1 + 17, y * 2.1 + 9, t * 1.6) * 0.3; }
  var SEG = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [0, 1, 3, 2], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };
  var HILL = 0.34, HILL_R = 117, PUSH = 150, PUSH_R = 165, LIFE = 4, STEP = 0.075, CELL = 9;
  function shove(age) { return (1 - Math.exp(-age * 12)) * Math.exp(-age * 1.3); }
  function moving() { return !(reduce && reduce.matches); }

  function topo(wrap, n) {
  var inside = wrap.classList.contains('pp-topo-in'), hero = document.querySelector(wrap.dataset.host || '.pp-hero');
  var below = +wrap.dataset.below || 0;
  if (!inside && !hero) return;
  var cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
  // (each its own stretch of country)
  var OX = n * 41.7, OY = n * 23.3;
  // (or, with data-group, one stretch shared with the others in that element:
  // each placed at its own offset in it, on one clock, so the land runs on
  // unbroken from one to the next)
  var group = wrap.dataset.group ? wrap.closest(wrap.dataset.group) : null, GX = 0, GY = 0;
  if (group) { OX = 7 * 41.7; OY = 7 * 23.3; }
  var W = 0, H = 0, dpr = 1, clock = 0, prev = 0, frame = 0, raf = 0, seen = true, grid = null, cols = 0, rows = 0;
  var hover = { x: 0, y: 0, on: false, h: 0 }, pushes = [];
  function draw() {
    if (!W || !H) return;
    var t = (group && moving() ? performance.now() / 1000 : clock) * 0.025, S = 1 / 230, n = pushes.length, i, j, k;
    for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
      var x = i * CELL, y = j * CELL, sx = x, sy = y, z = 0;
      for (k = 0; k < n; k++) {
        var r = pushes[k], dx = x - r.x, dy = y - r.y, d2 = dx * dx + dy * dy;
        if (d2 > 9 * PUSH_R * PUSH_R) continue;
        var d = Math.sqrt(d2) || 1, m = PUSH * r.amp * Math.exp(-d2 / (PUSH_R * PUSH_R));
        sx -= dx / d * Math.min(m, d * 0.9); sy -= dy / d * Math.min(m, d * 0.9);
      }
      if (hover.h > 0.001) { var hx = x - hover.x, hy = y - hover.y; z = HILL * hover.h * Math.exp(-(hx * hx + hy * hy) / (HILL_R * HILL_R)); }
      grid[j * (cols + 1) + i] = field((sx + GX) * S + OX, (sy + GY) * S + OY, t) + z;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = getComputedStyle(wrap).getPropertyValue('--canvas-ink').trim() || '#888';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var lvk = -13; lvk <= 13; lvk++) {
      var lv = lvk * STEP, idx = lvk % 5 === 0;
      ctx.globalAlpha = idx ? 0.42 : 0.22; ctx.lineWidth = idx ? 1.4 : 0.85;
      ctx.beginPath();
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
        var a = grid[j * (cols + 1) + i], b = grid[j * (cols + 1) + i + 1], c = grid[(j + 1) * (cols + 1) + i + 1], dd = grid[(j + 1) * (cols + 1) + i];
        var mm = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (dd > lv ? 1 : 0);
        if (mm === 0 || mm === 15) continue;
        var px = i * CELL, py = j * CELL;
        var pts = [[px + CELL * (lv - a) / (b - a), py], [px + CELL, py + CELL * (lv - b) / (c - b)], [px + CELL * (lv - dd) / (c - dd), py + CELL], [px, py + CELL * (lv - a) / (dd - a)]];
        var segs = SEG[mm];
        for (var s = 0; s < segs.length; s += 2) { var p = pts[segs[s]], q = pts[segs[s + 1]]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    wrap.classList.add('is-drawn');
  }
  function live() { return !document.hidden && seen; }
  function loop(now) {
    raf = 0;
    var dt = prev ? now - prev : 16; if (dt > 250) dt = 16; prev = now;
    clock += dt / 1000;
    hover.h += ((hover.on ? 1 : 0) - hover.h) * (1 - Math.exp(-dt / 1000 * (hover.on ? 18 : 1.7)));
    for (var k = pushes.length - 1; k >= 0; k--) { var r = pushes[k]; r.age += dt / 1000; r.amp = shove(r.age); if (r.age > LIFE) pushes.splice(k, 1); }
    if (frame++ % 2 === 0) draw();
    start();
  }
  function start() { if (!raf && live() && moving()) raf = requestAnimationFrame(loop); }
  function size() {
    // (at the top of the page: as tall as the top section)
    if (!inside) wrap.style.height = Math.ceil(hero.getBoundingClientRect().bottom + window.scrollY + below) + 'px';
    if (group) { var gr = group.getBoundingClientRect(), wr = wrap.getBoundingClientRect(); GX = wr.left - gr.left; GY = wr.top - gr.top; }
    var w = wrap.clientWidth, h = wrap.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== W || h !== H) {
      W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); grid = new Float32Array((cols + 1) * (rows + 1));
    }
    draw();
  }
  // the cursor, in the section's own coordinates
  function at(e) { var r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, inside: e.clientY >= r.top && e.clientY <= r.bottom }; }
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var p = at(e);
    if (!p.inside) { hover.on = false; return; }
    if (!hover.on && hover.h < 0.01) { hover.x = p.x; hover.y = p.y; }
    hover.x = p.x; hover.y = p.y; hover.on = true;
  }, { passive: true });
  root.addEventListener('pointerleave', function () { hover.on = false; });
  document.addEventListener('click', function (e) {
    var p = at(e);
    if (!live() || !p.inside || e.target.closest('a, button, input, h1, h2, h3, p, li, .feature, .cover, .menu-page, .top-nav')) return;
    pushes.push({ x: p.x, y: p.y, age: 0, amp: 0 }); if (pushes.length > 6) pushes.shift();
    if (window.tcpChime) window.tcpChime();   // (a click on the land sounds as a click on a link does)
  });
  // only while the top section is in view
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; prev = 0; start(); }).observe(wrap);
  }
  // the theme and the band colour are on <html>: redraw in the new ink at once
  new MutationObserver(function () { draw(); prev = 0; start(); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  document.addEventListener('visibilitychange', function () { prev = 0; start(); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 120); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(size, 120); }).observe(inside ? wrap : hero);
  size(); start();
  }

  document.querySelectorAll('.pp-topo').forEach(topo);
})();

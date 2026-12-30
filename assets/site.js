// The theme (shared with the article sites through localStorage), the click
// ripple, the current category in the top menu, and the entries easing in.
(function () {
  var root = document.documentElement;
  var systemDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

  /* ---------- theme ---------- */

  // (a page always in the dark theme: Cite, AI notes)
  var locked = root.getAttribute('data-theme-lock');

  function currentTheme() {
    if (locked) return locked;
    var t;
    try { t = localStorage.getItem('tcp.theme'); } catch (e) {}
    if (t === 'light' || t === 'dark') return t;
    return systemDark && systemDark.matches ? 'dark' : 'light';
  }

  function applyTheme(theme, fromSystem) {
    if (locked) return;
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    var icon = document.querySelector('link[rel=icon][data-dark]');
    if (icon) icon.href = icon.getAttribute(theme === 'dark' ? 'data-dark' : 'data-light');
    if (!fromSystem) try {
      localStorage.setItem('tcp.theme', theme);
      localStorage.setItem('tcp.themeSystem', systemDark && systemDark.matches ? 'dark' : 'light');
    } catch (e) {}
  }

  function toggleTheme() {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  if (systemDark && systemDark.addEventListener) systemDark.addEventListener('change', function () {
    try { localStorage.removeItem('tcp.theme'); } catch (e) {}
    applyTheme(currentTheme(), true);
  });

  document.querySelector('.theme-toggle').addEventListener('click', toggleTheme);

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 't' || e.key === 'T') toggleTheme();
    // b: the light theme's band colour, light blue / cream / sage.
    // Kept under this site's own name (tcp.), so the papers' sites, on the
    // same address, keep their own band colours
    if (e.key === 'b' || e.key === 'B') {
      var root = document.documentElement;
      if (root.getAttribute('data-theme') === 'dark') return;
      var bands = ['blue', 'cream', 'sage'];
      var cur = bands.filter(function (b) { return root.classList.contains('band-' + b); })[0] || 'blue';
      var next = bands[(bands.indexOf(cur) + 1) % bands.length];
      bands.forEach(function (b) { root.classList.remove('band-' + b); });
      if (next !== 'blue') root.classList.add('band-' + next);
      try { localStorage.setItem('tcp.bandColour', next); } catch (err) {}
    }
  });

  /* ---------- copy the email address ---------- */

  document.querySelectorAll('.copy-email').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var done = function () {
        btn.textContent = 'Copied';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(btn.dataset.email).then(done, function () {});
    });
  });

  /* ---------- cite a paper: one panel open at a time, closed by a click
     elsewhere or Escape; its buttons copy the citation or its BibTeX ---------- */

  var cites = [].slice.call(document.querySelectorAll('details.cite'));
  cites.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) cites.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  // a copy button: the text goes with its italics where the clipboard takes
  // HTML, and as plain text everywhere else
  function copyText(btn, plain, rich) {
    var label = btn.textContent;
    var done = function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = label; }, 1600);
    };
    if (rich && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([plain], { type: 'text/plain' }),
        'text/html': new Blob([rich], { type: 'text/html' })
      })]).then(done, function () { navigator.clipboard.writeText(plain).then(done, function () {}); });
    } else if (navigator.clipboard) navigator.clipboard.writeText(plain).then(done, function () {});
  }
  // on the cite page the reader can leave the web address out
  var citeMain = document.querySelector('[data-cite-style]');
  var noUrl = function () { return citeMain && citeMain.getAttribute('data-cite-url') === 'off'; };
  var copyOf = function (b) {
    var short = noUrl() && b.dataset.copyShort !== undefined;
    return { plain: short ? b.dataset.copyShort : b.dataset.copy,
             rich: short ? b.dataset.copyHtmlShort : b.dataset.copyHtml };
  };
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () { var c = copyOf(btn); copyText(btn, c.plain, c.rich); });
  });

  /* ---------- the cite page: one format shown at a time, remembered;
     Copy all takes every citation in it ---------- */

  if (citeMain) {
    var styleBtns = [].slice.call(document.querySelectorAll('.ct-styles [data-style]'));
    var setStyle = function (k) {
      citeMain.setAttribute('data-cite-style', k);
      styleBtns.forEach(function (b) { b.setAttribute('aria-checked', b.dataset.style === k ? 'true' : 'false'); });
    };
    var saved = null;
    try { saved = localStorage.getItem('tcp.citeStyle'); } catch (e) {}
    if (saved && styleBtns.some(function (b) { return b.dataset.style === saved; })) setStyle(saved);
    styleBtns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        setStyle(b.dataset.style);
        try { localStorage.setItem('tcp.citeStyle', b.dataset.style); } catch (e) {}
      });
      // arrow keys move along the formats, as in any radio group
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = styleBtns[(i + d + styleBtns.length) % styleBtns.length];
        n.focus(); n.click();
      });
    });
    var urlBtn = document.querySelector('[data-url-toggle]');
    var setUrl = function (on) {
      citeMain.setAttribute('data-cite-url', on ? 'on' : 'off');
      if (urlBtn) urlBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    };
    var savedUrl = null;
    try { savedUrl = localStorage.getItem('tcp.citeUrl'); } catch (e) {}
    if (savedUrl === 'off') setUrl(false);
    if (urlBtn) urlBtn.addEventListener('click', function () {
      var on = noUrl();
      setUrl(on);
      try { localStorage.setItem('tcp.citeUrl', on ? 'on' : 'off'); } catch (e) {}
    });
    var all = document.querySelector('[data-copy-all]');
    if (all) all.addEventListener('click', function () {
      var k = citeMain.getAttribute('data-cite-style');
      var btns = [].slice.call(document.querySelectorAll('.ct-' + k + ' .ct-copy'));
      var cs = btns.map(copyOf);
      var plain = cs.map(function (c) { return c.plain; }).join(k === 'bibtex' ? '\n\n' : '\n');
      var rich = k === 'bibtex' ? null : cs.map(function (c) { return '<p>' + c.rich + '</p>'; }).join('');
      copyText(all, plain, rich);
    });
  }
  document.addEventListener('click', function (e) {
    cites.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    cites.forEach(function (d) { if (d.open) { d.open = false; d.querySelector('summary').focus(); } });
  });

  /* ---------- ripple ---------- */

  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var r = document.createElement('div');
    r.className = 'click-ripple';
    r.style.left = e.clientX + 'px';
    r.style.top = e.clientY + 'px';
    r.style.color = getComputedStyle(e.target.closest('.site-footer') || document.body).color;
    document.body.appendChild(r);
    r.addEventListener('animationend', function () { r.remove(); });
  });

  /* ---------- entries ease in as they are reached ---------- */

  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  // a mark in the opening row goes to its paper, which is then shown at once
  document.querySelectorAll('.marks a').forEach(function (a) {
    a.addEventListener('click', function () {
      var el = document.querySelector(a.getAttribute('href'));
      if (el) el.classList.add('in');
    });
  });
  if (location.hash) {
    var el = document.querySelector(location.hash);
    if (el) {
      el.classList.add('in');
      el.querySelectorAll && el.querySelectorAll('.reveal').forEach(function (x) { x.classList.add('in'); });
    }
  }

  /* ---------- reading progress along the right edge, and the up arrow ---------- */

  var edgeFill = document.querySelector('.progress-edge-fill');
  var upBtn = document.querySelector('.scroll-top-btn');
  var band = document.querySelector('.pp-author');
  if (edgeFill || upBtn) {
    var onScroll = function () {
      var doc = document.documentElement;
      var top = doc.scrollTop || document.body.scrollTop;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var pct = scrollable > 0 ? Math.min(1, Math.max(0, top / scrollable)) : 0;
      if (edgeFill) edgeFill.style.transform = 'scaleY(' + pct + ')';
      if (upBtn) {
        upBtn.classList.toggle('visible', top > window.innerHeight * 0.8);
        var b = upBtn.getBoundingClientRect();
        upBtn.classList.toggle('over-band', !!band && band.getBoundingClientRect().top < b.top + b.height / 2);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }
  // from All papers down (on the glossary, from its first concepts): the
  // site's name top right and the progress ring top left, counting from
  // there to the end of the page
  var allSec = document.getElementById('all') || document.querySelector('.gl-letter');
  var ringFill = document.querySelector('.progress-ring-fill');
  if (allSec && ringFill) {
    var LEN = 2 * Math.PI * ringFill.r.baseVal.value;
    ringFill.style.strokeDasharray = LEN + ' ' + LEN;
    var onRing = function () {
      var doc = document.documentElement;
      var top = doc.scrollTop || document.body.scrollTop;
      var start = allSec.getBoundingClientRect().top + top;
      var end = doc.scrollHeight - doc.clientHeight;
      var pct = end > start ? Math.min(1, Math.max(0, (top - start) / (end - start))) : 0;
      ringFill.style.strokeDashoffset = LEN * (1 - pct);
      document.body.classList.toggle('past-all', top >= start - 1);
      document.body.classList.toggle('corners-on-band', !!band && band.getBoundingClientRect().top < 60);
    };
    window.addEventListener('scroll', onRing, { passive: true });
    window.addEventListener('resize', onRing);
    onRing();
  }

  if (upBtn) upBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* Backspace, as on the papers' sites: below the top it presses the up
     arrow and glides there; at the top (or still gliding there from the
     last press) it goes back to the page before, if that was on this site */
  var GLIDE_MS = 900, toTopAt = 0;
  window.addEventListener('scroll', function () { if (window.scrollY <= 2) toTopAt = 0; }, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.documentElement.classList.contains('menu-open')) return;
    e.preventDefault();
    if (window.scrollY > 2 && Date.now() - toTopAt > GLIDE_MS) {
      toTopAt = Date.now();
      if (upBtn) {
        upBtn.classList.add('key-hover');
        clearTimeout(upBtn.keyHoverTimer);
        upBtn.keyHoverTimer = setTimeout(function () { upBtn.classList.remove('key-hover'); }, 600);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      var from = null;
      try { from = document.referrer && new URL(document.referrer); } catch (err) {}
      if (from && from.host === location.host && history.length > 1) history.back();
    }
  });

  /* ---------- the schematic: drawn in when it comes into view, then cycling ---------- */

  var map = document.querySelector('.pp-map');
  if (map && 'IntersectionObserver' in window) {
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cols = Array.prototype.slice.call(map.querySelectorAll('.map-col'));
    var lit = -1, timer = null, visible = false, hovering = false, drawn = false;
    var light = function (n) {
      cols.forEach(function (c, k) { c.classList.toggle('is-lit', k === n); });
      lit = n;
    };
    var step = function () { light((lit + 1) % cols.length); };
    var manual = false;   // a domain chosen by hand holds until it is chosen again
    var run = function () {
      var go = drawn && visible && !hovering && !manual && !still;
      if (go && !timer) { step(); timer = setInterval(step, 2400); }
      if (!go && timer) { clearInterval(timer); timer = null; }
    };
    // pointing at a domain (its box or its node) chooses it; the cycle
    // waits while the pointer is on the schematic and resumes from there.
    // On touch screens a tap chooses a domain and holds it; a second tap
    // on it lets the cycle go on.
    cols.forEach(function (c, k) {
      c.addEventListener('mouseenter', function () { light(k); });
      c.addEventListener('pointerup', function (e) {
        if (e.pointerType === 'mouse' || e.target.closest('.map-tiles a')) return;
        if (manual && lit === k) { manual = false; }
        else { manual = true; light(k); }
        drawn = true;
        run();
      });
    });
    var node = map.querySelectorAll('.map-node');
    Array.prototype.forEach.call(node, function (b, k) {
      b.addEventListener('focus', function () { hovering = true; light(k); run(); });
      b.addEventListener('blur', function () { hovering = false; run(); });
    });
    if (!still) map.classList.add('map-pending');
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        visible = e.isIntersecting;
        if (visible && map.classList.contains('map-pending')) {
          map.classList.remove('map-pending');
          // the boxes are in after about two seconds; the cycle starts then
          setTimeout(function () { map.classList.add('map-drawn'); drawn = true; run(); }, 2000);
        } else if (visible && still) {
          drawn = true;
        }
        run();
      });
    // in once it is a quarter of the way up the screen: a share of it in
    // view would never come where it is stacked taller than the screen
    }, { threshold: 0, rootMargin: '0px 0px -25% 0px' }).observe(map);
    map.addEventListener('mouseenter', function () { hovering = true; run(); });
    map.addEventListener('mouseleave', function () { hovering = false; run(); });
  }

  /* ---------- on phones: the menu button, and the menu's own page ---------- */

  var menuBtn = document.querySelector('.menu-btn');
  var menuPage = document.getElementById('menu-page');
  if (menuBtn && menuPage) {
    var menuClose = menuPage.querySelector('.menu-close');
    var setMenu = function (open) {
      menuPage.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) menuClose.focus(); else menuBtn.focus({ preventScroll: true });
    };
    menuBtn.addEventListener('click', function () { setMenu(true); });
    menuClose.addEventListener('click', function () { setMenu(false); });
    // a link closes the menu as it goes (on this page, to its section)
    menuPage.querySelectorAll('.menu-links a').forEach(function (a) {
      a.addEventListener('click', function () {
        menuPage.classList.remove('is-open');
        document.documentElement.classList.remove('menu-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuPage.classList.contains('is-open')) setMenu(false);
    });
    // turned to a wider screen, the menu goes back to the top of the page
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860 && menuPage.classList.contains('is-open')) setMenu(false);
    });
  }
  /* ---------- sound, the same as on the papers' sites: a soft piano-like
     note on links and buttons (walking the C major pentatonic a step or two
     at a time, with a quieter answering note), a rising chord on the theme,
     an arpeggio on reaching the end of a page; M turns it off or on ---------- */
  var audioCtx = null;
  var soundOn = true;
  // C major pentatonic, C4 to E5
  var pianoNotes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  var noteIndex = 2;
  var chimeEnd = 0;   // when the last note has rung out, in the audio's own time
  function ctx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  // a soft sine tone with a gentle swell and a long fade, and a faint octave
  function softTone(ac, freq, when, peak, decay) {
    [[1, 1, 1], [2, 0.12, 0.6]].forEach(function (h) {
      var osc = ac.createOscillator(), g = ac.createGain(), d = decay * h[2];
      osc.type = 'sine'; osc.frequency.value = freq * h[0];
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(peak * h[1], when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, when + d);
      osc.connect(g).connect(ac.destination);
      osc.start(when); osc.stop(when + d);
    });
    // (their delay included, as on Bluetooth headphones)
    chimeEnd = Math.max(chimeEnd, when + decay + (ac.outputLatency || ac.baseLatency || 0));
  }
  // short: a click that leaves for another page, a quick note (0.18 s), so
  // the page need not wait long for it
  function chime(short) {
    if (!soundOn) return;
    try {
      var ac = ctx(); if (!ac) return;
      var steps = [-2, -1, 1, 2];
      var next = noteIndex + steps[Math.floor(Math.random() * steps.length)];
      if (next < 0 || next >= pianoNotes.length) next = noteIndex - (next - noteIndex);
      noteIndex = next;
      var now = ac.currentTime;
      softTone(ac, pianoNotes[noteIndex], now, short ? 0.08 : 0.045, short ? 0.18 : 2.8);
      var answer = pianoNotes[Math.min(noteIndex + 2, pianoNotes.length - 1)];
      if (answer !== pianoNotes[noteIndex]) softTone(ac, answer, now + (short ? 0.04 : 0.16), short ? 0.032 : 0.018, short ? 0.13 : 2.4);
    } catch (e) {}
  }
  // the theme: three notes rising to light, falling to dark
  function themeSound(toDark) {
    if (!soundOn) return;
    try {
      var ac = ctx(); if (!ac) return;
      var notes = toDark ? [392.00, 329.63, 261.63] : [261.63, 329.63, 392.00], start = ac.currentTime;
      notes.forEach(function (f, i) { softTone(ac, f, start + i * 0.17, 0.05, 2.2); });
    } catch (e) {}
  }
  // the end of the page: a rising arpeggio
  function doneChime() {
    if (!soundOn) return;
    try {
      var ac = ctx(); if (!ac) return;
      var start = ac.currentTime;
      [261.63, 329.63, 392.00, 523.25].forEach(function (f, i) { softTone(ac, f, start + i * 0.22, 0.04, 2.6); });
    } catch (e) {}
  }
  window.tcpChime = function () { chime(); };   // (for the topography, assets/topo.js)
  // (the sound starts on the press rather than the release, so the note
  // begins as soon as possible)
  document.addEventListener('pointerdown', function () { if (soundOn) ctx(); }, true);
  // (a link to another page, in this tab, leaves once its note has rung out,
  // by the audio's own clock, as the audio can take a moment to start; after
  // 200 ms at least, as on the papers' sites; at most 1.4 s, and soon if the
  // audio never starts)
  function leaveAfterChime(href) {
    var since = Date.now();
    (function check() {
      var ac = audioCtx, waited = Date.now() - since;
      var done = waited >= 200 && (!ac || ac.state === 'closed' || waited > 1400 ||
        (ac.state !== 'running' && waited > 600) ||
        (ac.state === 'running' && ac.currentTime >= chimeEnd + 0.02));
      if (done) location.href = href; else setTimeout(check, 30);
    })();
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button');
    if (!el) return;
    // the theme toggle has its own sound (its own handler has already switched the theme)
    if (el.classList.contains('theme-toggle')) { themeSound(root.getAttribute('data-theme') === 'dark'); return; }
    var leaving = el.tagName === 'A' && !e.defaultPrevented && e.button === 0 &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    var href = el.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || el.hasAttribute('download') ||
        (el.target && el.target !== '_self') || !/^https?:$/.test(el.protocol)) leaving = false;
    // (a link to a place on this same page only scrolls, so it stays; one to
    // this page itself, with no #place, reloads it, and so waits as well)
    if (leaving && el.hash && el.pathname === location.pathname && el.search === location.search && el.host === location.host) leaving = false;
    chime(leaving);
    if (!leaving || !soundOn) return;
    e.preventDefault();
    leaveAfterChime(el.href);
  });
  var reachedEnd = false;
  window.addEventListener('scroll', function () {
    var doc = document.documentElement;
    var max = doc.scrollHeight - doc.clientHeight, y = doc.scrollTop || document.body.scrollTop;
    if (max > 40 && y >= max - 2) { if (!reachedEnd) { reachedEnd = true; doneChime(); } }
    else if (y < max - 200) reachedEnd = false;
  }, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'm' || e.key === 'M') { soundOn = !soundOn; if (soundOn) chime(); }
  });
  /* the library: the top menu shows for two seconds, then fades into a
     three-line arrow (matching the menu button's three lines); hovering the arrow (or tabbing to it) opens the menu again, and
     it folds once the pointer has left it */
  var peekNav = document.documentElement.classList.contains('menu-peek') && document.querySelector('.top-nav');
  if (peekNav) {
    var rootEl = document.documentElement, foldTimer = null;
    var peek = document.createElement('button');
    peek.type = 'button'; peek.className = 'nav-peek'; peek.setAttribute('aria-label', 'Show the menu');
    peek.innerHTML = '<svg viewBox="0 0 22 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 1l10 4 10-4M1 6l10 4 10-4M1 11l10 4 10-4"/></svg>';
    peekNav.parentNode.insertBefore(peek, peekNav.nextSibling);
    var fold = function () { rootEl.classList.add('nav-folded'); };
    var unfold = function () { clearTimeout(foldTimer); rootEl.classList.remove('nav-folded'); };
    var foldSoon = function (ms) { clearTimeout(foldTimer); foldTimer = setTimeout(fold, ms); };
    foldSoon(2000);
    peek.addEventListener('mouseenter', unfold);
    peek.addEventListener('click', unfold);
    peekNav.addEventListener('mouseenter', function () { clearTimeout(foldTimer); });
    peekNav.addEventListener('mouseleave', function () { foldSoon(600); });
    peekNav.addEventListener('focusin', unfold);
    peekNav.addEventListener('focusout', function () { foldSoon(600); });
    peek.addEventListener('focus', function () { unfold(); var a = peekNav.querySelector('a'); if (a) a.focus(); });
  }
  /* companions/: side by side or one above the other, remembered */
  var cpBtns = document.querySelectorAll('[data-cp-view]');
  if (cpBtns.length) {
    var cpShow = function (v) {
      document.documentElement.classList.toggle('cp-split-on', v === 'split');
      cpBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cp-view') === v ? 'true' : 'false'); });
    };
    cpShow(document.documentElement.classList.contains('cp-split-on') ? 'split' : 'bands');
    cpBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-cp-view');
        cpShow(v);
        try { localStorage.setItem('tcp.companionsView', v); } catch (e) {}
        window.dispatchEvent(new Event('resize'));   // (the topography redraws at its new size)
      });
    });
  }
})();

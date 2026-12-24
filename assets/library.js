/* The library: the shelf cycles through the papers by itself, and any paper
   can be taken down by hand. The chosen paper's card travels from its place
   on the shelf to the left of the stage; the one before goes back to its
   place; then the chosen paper's details rise in on the right. */
(function () {
  var books = Array.prototype.slice.call(document.querySelectorAll('.lib-book'));
  var entries = Array.prototype.slice.call(document.querySelectorAll('.lib-entry'));
  var slot = document.querySelector('.lib-slot');
  var shelf = document.querySelector('.lib-shelf');
  var stage = document.querySelector('.lib-stage');
  var countN = document.querySelector('.lib-count-n');
  var timerFill = document.querySelector('.lib-timer-fill');
  if (!books.length || !slot) return;

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FLY = 760;          // ms a card takes to travel
  var CYCLE = 3750;       // ms each paper is shown when cycling
  var HOLD = 7500;        // ms a paper chosen by hand is held before cycling on
  var EASE = 'cubic-bezier(0.22, 0.7, 0.18, 1)';
  var cur = -1, card = null, detailTimer = null;
  var SITE_TITLE = 'The Civilisational Papers', baseTitle = 'Library · ' + SITE_TITLE;
  var copyBtn = document.querySelector('.lib-copy');

  // each paper has its own address, library/<slug>/, a page of its own that
  // opens the library on that paper (and carries its own link preview)
  function slugOf(i) { return books[i].getAttribute('data-slug'); }
  function linkOf(i) { return new URL(slugOf(i) + '/', document.baseURI).href; }
  function indexOf(slug) {
    for (var k = 0; k < books.length; k++) if (slugOf(k) === slug) return k;
    return -1;
  }

  // the address bar follows a paper chosen by hand; while the shelf cycles
  // by itself it shows the library
  function setAddress(i) {
    try {
      if (i === null) {
        history.replaceState(null, '', new URL('./', document.baseURI).href);
        document.title = baseTitle;
      } else {
        history.replaceState(null, '', linkOf(i));
        document.title = books[i].getAttribute('aria-label') + ' · ' + SITE_TITLE;
      }
    } catch (e) {}
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // where a book's cover sits on the screen, and the stage's card, as centres and heights
  function box(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }

  // a copy of a book's cover, as a card
  // (a link to the paper's site, as its cover is on the main page, where it has one)
  function makeCard(i) {
    var href = books[i].getAttribute('data-href');
    var c = document.createElement(href ? 'a' : 'div');
    c.className = 'lib-card';
    if (href) { c.href = href; c.tabIndex = -1; c.setAttribute('aria-label', books[i].getAttribute('aria-label')); }
    c.appendChild(books[i].querySelector('.cover').cloneNode(true));
    return c;
  }

  // the transform that puts the stage's card over book i on the shelf
  function onShelf(i) {
    var from = box(books[i].querySelector('.cover'));
    var to = box(slot);
    var s = from.h / to.h;
    return 'translate(' + (from.x - to.x) + 'px,' + (from.y - to.y) + 'px) scale(' + s + ') ' +
           'perspective(' + (books[i].offsetWidth * 7 / s) + 'px) rotateY(38deg)';
  }

  function showDetail(i, delay) {
    clearTimeout(detailTimer);
    entries.forEach(function (e) {
      if (!e.hidden && +e.getAttribute('data-i') !== i) {
        e.classList.add('is-leaving');
      }
    });
    detailTimer = setTimeout(function () {
      entries.forEach(function (e) {
        var me = +e.getAttribute('data-i') === i;
        e.classList.remove('is-leaving');
        if (!me) { e.hidden = true; return; }
        if (!e.hidden) return;
        e.classList.add('is-entering');
        e.hidden = false;
        void e.offsetWidth;
        e.classList.remove('is-entering');
      });
    }, delay);
    if (countN) countN.textContent = pad(i + 1);
  }

  // keep the chosen book in view when the shelf is wider than the screen
  function bringIntoView(i) {
    if (shelf.scrollWidth <= shelf.clientWidth) return;
    var b = books[i].getBoundingClientRect(), s = shelf.getBoundingClientRect();
    var target = shelf.scrollLeft + (b.left + b.width / 2) - (s.left + s.width / 2);
    shelf.scrollTo({ left: target, behavior: reduced ? 'auto' : 'smooth' });
  }

  function select(i, animate, byHand) {
    document.querySelectorAll('details.cite[open]').forEach(function (d) { d.open = false; });
    i = (i + books.length) % books.length;
    if (byHand !== undefined) setAddress(byHand ? i : null);
    if (copyBtn) copyBtn.textContent = 'Copy link';
    if (i === cur) return;
    var prev = cur, old = card;
    cur = i;
    bringIntoView(i);

    // the card before goes back to its place on the shelf
    if (old) {
      if (animate && !reduced && prev >= 0) {
        old.style.transition = 'transform ' + (FLY * 0.85) + 'ms ' + EASE;
        old.style.zIndex = 1;
        old.style.transform = onShelf(prev);
        setTimeout(function () {
          old.remove();
          if (cur !== prev) books[prev].classList.remove('is-out');
        }, FLY * 0.85);
      } else {
        old.remove();
        if (prev >= 0) books[prev].classList.remove('is-out');
      }
    }

    // the chosen card leaves the shelf and lands on the stage
    books[i].classList.add('is-out');
    books.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    var group = books[i].closest('.lib-group');
    document.querySelectorAll('.lib-group').forEach(function (g) { g.classList.toggle('is-current', g === group); });
    card = makeCard(i);
    card.style.zIndex = 2;
    slot.appendChild(card);
    if (animate && !reduced) {
      card.style.transform = onShelf(i);
      void card.offsetWidth;
      card.style.transition = 'transform ' + FLY + 'ms ' + EASE;
      card.style.transform = 'none';
      showDetail(i, FLY * 0.55);
    } else {
      showDetail(i, 0);
    }
  }

  /* ---------- cycling: one paper after another, paused while you look ---------- */

  var elapsed = 0, limit = CYCLE, last = null, hovering = false;

  function hold() { elapsed = 0; limit = HOLD; }

  function tick(t) {
    // and a citation open on the stage holds the paper there while it is read
    if (last !== null && !hovering && !document.hidden && !document.querySelector('details.cite[open]')) {
      elapsed += Math.min(100, t - last);
    }
    last = t;
    if (elapsed >= limit) {
      elapsed = 0;
      limit = CYCLE;
      select(cur + 1, true, false);
    }
    if (timerFill) timerFill.style.transform = 'scaleX(' + Math.min(1, elapsed / limit) + ')';
    requestAnimationFrame(tick);
  }

  // only reading the stage pauses the cycle: the pointer resting on the
  // shelf after a paper is chosen there does not hold it up
  [stage].forEach(function (el) {
    el.addEventListener('mouseenter', function () { hovering = true; });
    el.addEventListener('mouseleave', function () { hovering = false; });
  });

  /* ---------- choosing by hand ---------- */

  books.forEach(function (b, k) {
    b.addEventListener('click', function () { hold(); select(k, true, true); });
  });

  var prevBtn = document.querySelector('.lib-prev');
  var nextBtn = document.querySelector('.lib-next');
  if (prevBtn) prevBtn.addEventListener('click', function () { hold(); select(cur - 1, true, true); });
  if (nextBtn) nextBtn.addEventListener('click', function () { hold(); select(cur + 1, true, true); });

  // copy the address of the paper on the stage
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var url = linkOf(cur);
    var done = function () { copyBtn.textContent = 'Copied'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
    } else {
      window.prompt('Copy this link:', url);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { hold(); select(cur + 1, true, true); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { hold(); select(cur - 1, true, true); e.preventDefault(); }
  });

  // the stage's card follows the page when it is resized
  window.addEventListener('resize', function () { if (cur >= 0) bringIntoView(cur); });

  // the paper to open on: the page's own (library/<slug>/), or one named
  // after a # (library/#slug), or else the first
  var start = indexOf(document.body.getAttribute('data-start') || '');
  if (start < 0 && location.hash) {
    start = indexOf(decodeURIComponent(location.hash.slice(1)));
    if (start >= 0) setAddress(start);
  }
  var linked = start >= 0;
  if (!linked) start = 0;
  // a paper reached by its own link stays on the stage until another is chosen
  if (linked) { elapsed = 0; limit = Infinity; }

  select(start, false);
  // the first paper comes down from the shelf once the page has settled
  if (!reduced) {
    if (card) card.remove();
    card = null;
    books[start].classList.remove('is-out');
    cur = -1;
    setTimeout(function () { select(start, true); }, 500);
    requestAnimationFrame(tick);
  }
})();

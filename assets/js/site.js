/* Light/dark toggle. The initial theme is set inline in head.html. */
(function () {
  var btn = document.querySelector('.theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var root = document.documentElement;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
})();

/* Branched menu (_includes/branched-menu.html), after React Bits' "Branched Menu".
   Draws the trunk-and-branch lines, traces a highlighted line to the chosen item,
   folds sections open/closed and filters the list it points at (data-bmenu="<list id>").
   The choice is kept in the address (#thoughts), so links to a category work. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var ROW = 36, PAD = 6, INDENT = 40, TRUNK = 14, RADIUS = 10, MARK = 16;
  var r = Math.min(RADIUS, ROW / 2 - 2), endX = INDENT - 8;
  function rowY(k) { return PAD + k * ROW + ROW / 2; }
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    return e;
  }

  document.querySelectorAll('[data-bmenu]').forEach(function (nav) {
    var list = document.getElementById(nav.getAttribute('data-bmenu'));
    var marker = nav.querySelector('.bmenu__marker');
    var choices = [].slice.call(nav.querySelectorAll('[data-value]'));
    var active = null;
    nav.classList.add('is-live');

    /* Lines for every section: a trunk, one rounded elbow per item, and a hidden
       accent copy of each route ("reach") that is drawn in when that item is chosen. */
    nav.querySelectorAll('.bmenu__section').forEach(function (sec) {
      var head = sec.querySelector('.bmenu__head');
      var tree = sec.querySelector('.bmenu__tree');
      if (!tree) return;
      var kids = [].slice.call(tree.querySelectorAll('.bmenu__item'));
      var h = PAD * 2 + kids.length * ROW;
      tree.style.height = h + 'px';
      var svg = svgEl('svg', { 'class': 'bmenu__lines', width: INDENT, height: h, 'aria-hidden': 'true' });
      svg.appendChild(svgEl('path', { 'class': 'bmenu__base', d: 'M ' + TRUNK + ' 0 V ' + (rowY(kids.length - 1) - r) }));
      kids.forEach(function (kid, k) {
        var y = rowY(k), arc = ' A ' + r + ' ' + r + ' 0 0 0 ' + (TRUNK + r) + ' ' + y + ' H ' + endX;
        svg.appendChild(svgEl('path', { 'class': 'bmenu__base', d: 'M ' + TRUNK + ' ' + (y - r) + arc }));
        var len = y - r + Math.PI * r / 2 + (endX - TRUNK - r);
        var reach = svgEl('path', { 'class': 'bmenu__reach', d: 'M ' + TRUNK + ' 0 V ' + (y - r) + arc });
        reach.style.strokeDasharray = len;
        reach.style.strokeDashoffset = len;
        svg.appendChild(reach);
        kid._reach = reach; kid._len = len;
      });
      tree.insertBefore(svg, tree.firstChild);
      if (head.tagName === 'BUTTON') head.addEventListener('click', function () { setOpen(sec, !sec.hasAttribute('data-open')); });
    });

    function setOpen(sec, on) {
      sec.toggleAttribute('data-open', on);
      var head = sec.querySelector('.bmenu__head');
      head.setAttribute('aria-expanded', on);
      sec.querySelectorAll('.bmenu__item').forEach(function (a) { a.tabIndex = on ? 0 : -1; });
      place(true);
    }

    /* The small accent bar on the trunk sits beside the chosen item's section heading. */
    function place(glide) {
      var item = choices.filter(function (c) { return c.getAttribute('data-value') === active; })[0];
      var sec = item && item.closest('.bmenu__section');
      var head = sec && sec.querySelector('.bmenu__head');
      var on = head && (item === head || sec.hasAttribute('data-open'));
      if (!glide) marker.style.transition = 'none';
      if (on) marker.style.top = (head.offsetTop + (head.offsetHeight - MARK) / 2) + 'px';
      marker.toggleAttribute('data-on', !!on);
      if (!glide) { void marker.offsetHeight; marker.style.transition = ''; }
    }

    function select(value, glide) {
      var item = choices.filter(function (c) { return c.getAttribute('data-value') === value; })[0];
      if (!item) { value = 'all'; item = choices.filter(function (c) { return c.getAttribute('data-value') === 'all'; })[0]; }
      active = value;
      choices.forEach(function (c) {
        var on = c === item;
        c.toggleAttribute('data-active', on);
        if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
        if (c._reach) c._reach.style.strokeDashoffset = on ? 0 : c._len;
      });
      var sec = item && item.closest('.bmenu__section');
      if (sec && item !== sec.querySelector('.bmenu__head') && !sec.hasAttribute('data-open')) setOpen(sec, true);
      place(glide);
      if (!list) return;
      var shown = 0;
      list.querySelectorAll('[data-kind]').forEach(function (w) {
        var on = value === 'all' || w.getAttribute('data-kind') === value;
        w.hidden = !on;
        if (on) shown++;
      });
      var title = list.querySelector('[data-works-title]'), count = list.querySelector('[data-works-count]');
      if (title && item) title.textContent = item.querySelector('.bmenu__label') ? item.querySelector('.bmenu__label').textContent : item.firstChild.textContent;
      if (count) count.textContent = shown + ' piece' + (shown === 1 ? '' : 's');
    }

    choices.forEach(function (c) {
      c.addEventListener('click', function (e) {
        e.preventDefault();
        var v = c.getAttribute('data-value');
        if (history.replaceState) history.replaceState(null, '', v === 'all' ? location.pathname : '#' + v);
        select(v, true);
      });
    });
    window.addEventListener('hashchange', function () { select(location.hash.slice(1) || 'all', true); });

    /* Sections folding open/closed move the headings, so follow them without gliding. */
    if (window.ResizeObserver) {
      var first = true;
      new ResizeObserver(function () { if (first) { first = false; return; } place(false); }).observe(nav);
    }
    select(location.hash.slice(1) || 'all', false);
  });
})();

/* Sections below the fold fade up as they scroll into view. Anything already on
   screen at load is left alone (no flash), and nothing moves for reduced motion. */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.block, .project-card, .rail > li').forEach(function (el) {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('reveal');
    io.observe(el);
  });
})();


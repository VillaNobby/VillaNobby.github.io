/* Villa Nobby: header and menu on every page, then the homepage */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var lock = function (on) { document.documentElement.style.overflow = on ? 'hidden' : ''; };

  /* Menu */
  var top = $('#top'), burger = $('#burger'), panel = $('#menu');
  var menu = function (on) { if (on) scrollTo({ top: Math.max(scrollY, 0), behavior: 'auto' }); top.classList.toggle('open', on); panel.classList.toggle('on', on); burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Close menu' : 'Menu'); lock(on); };
  burger.addEventListener('click', function () { menu(!panel.classList.contains('on')); });
  [top, panel].forEach(function (e) { e.addEventListener('click', function (ev) { if (ev.target.closest('a')) menu(false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('on')) { menu(false); burger.focus(); } });

  /* Arriving at one section from another page: stay on it while prices, reviews and photos fill in above, until the guest scrolls */
  (function () {
    var aim = /^#[\w-]+$/.test(location.hash) && location.hash !== '#dates' && document.getElementById(location.hash.slice(1)); if (!aim || !window.ResizeObserver) return;
    var hold = new ResizeObserver(function () { if (aim.offsetHeight) aim.scrollIntoView({ behavior: 'instant', block: 'start' }); }), end = function () { hold.disconnect(); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { removeEventListener(n, end); }); };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { addEventListener(n, end, { passive: true }); }); hold.observe(document.body); setTimeout(end, 4000);
  })();

  /* A row of cards to swipe or step through */
  var slider = function (ul) {
    var ctl = $('.ctl', ul.closest('section')), out = $('output', ctl);
    var step = function () { var a = ul.children; return a.length > 1 ? a[1].offsetLeft - a[0].offsetLeft : ul.clientWidth; };
    var tell = function () { var n = ul.children.length, i = Math.round(ul.scrollLeft / step()), seen = Math.max(1, Math.round(ul.clientWidth / step())); out.textContent = (seen > 1 ? Math.min(n, i + seen) : i + 1) + ' / ' + n; };
    $$('.ar', ctl).forEach(function (b) { b.onclick = function () {
      var by = +b.getAttribute('data-by'), end = ul.scrollWidth - ul.clientWidth, to = ul.scrollLeft + by * step();
      if (by > 0 && ul.scrollLeft > end - 5) to = 0; if (by < 0 && ul.scrollLeft < 5) to = end;
      ul.scrollTo({ left: to, behavior: still ? 'auto' : 'smooth' });
    }; });
    ul.addEventListener('scroll', tell, { passive: true }); addEventListener('resize', tell); tell(); return tell;
  };

  /* The caption on a tall card shows one line that ends in "more"; a tap opens all of it on the card, and a second tap closes it */
  var captions = function (cards) {
    var words = function (c) { c.box = $('.cap', c.li); c.p = $('p', c.box); c.t2 = $('span', c.p); c.all = c.t2.textContent; c.more = $('.more', c.p); };
    var trim = function (c) {
      if (c.full || !c.p.offsetWidth) return;
      var line = parseFloat(getComputedStyle(c.p).lineHeight) * 1.5, tall = function () { var r = (c.more.hidden ? c.t2 : c.more).getClientRects(); return r[r.length - 1].bottom - c.p.getBoundingClientRect().top > line; };
      c.t2.textContent = c.all; c.more.hidden = true; c.box.classList.remove('cut'); if (!tall()) return;
      c.more.hidden = false; var w = c.all.split(' '), lo = 1, hi = w.length;
      while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); c.t2.textContent = w.slice(0, mid).join(' ').replace(/[,.…]+$/, '') + '…'; if (tall()) hi = mid - 1; else lo = mid; }
      c.t2.textContent = w.slice(0, lo).join(' ').replace(/[,.…]+$/, '') + '…'; c.box.classList.add('cut');
    };
    var open = function (c, yes) { if (!!c.full === yes) return; c.full = yes; c.li.classList.toggle('full', yes); c.more.textContent = yes ? 'less' : 'more'; c.more.setAttribute('aria-expanded', yes); if (yes) { c.t2.textContent = c.all; c.p.scrollTop = 0; } else trim(c); };
    cards.forEach(function (c) {
      words(c); trim(c);
      c.more.addEventListener('click', function (e) { e.stopPropagation(); var yes = !c.full; cards.forEach(function (x) { open(x, x === c && yes); }); });
      c.box.addEventListener('click', function () { open(c, false); });
      c.li.addEventListener('keydown', function (e) { if (e.key === 'Escape' && c.full) { open(c, false); c.more.focus({ preventScroll: true }); } });
    });
    var again = function () { cards.forEach(trim); }; addEventListener('resize', again); if (document.fonts) document.fonts.ready.then(again);
    return open;
  };

  /* Local Love on Explore: the same cards, with photos. A caption left open closes once its card is swiped away */
  var love = $('#lovePosts');
  if (love) {
    slider(love); var said = $$('li', love).map(function (li) { return { li: li }; }), say = captions(said), shut = 0;
    love.addEventListener('scroll', function () { clearTimeout(shut); shut = setTimeout(function () { var r = love.getBoundingClientRect(); said.forEach(function (c) { var b = c.li.getBoundingClientRect(); if (Math.min(b.right, r.right) - Math.max(b.left, r.left) < b.width / 2) say(c, false); }); }, 120); }, { passive: true });
  }

  if (!$('.hero')) return;

  /* Opening photos change slowly, and can be paused; the location photo widens as you reach it */
  var slides = $$('.hero picture'), now = 0, count = $('#count'), run = !still;
  var turn = function () { slides[now].classList.remove('on'); now = (now + 1) % slides.length; slides[now].classList.add('on'); $('span', count).textContent = (now + 1) + ' / ' + slides.length; rest(); };
  /* Only the first photo loads with the page. Each of the others is fetched one turn ahead, so the page opens fast on a phone */
  var rest = function () { var s = slides[(now + 1) % slides.length], e = $('[data-srcset]', s), g = $('[data-src]', s); if (e) { e.srcset = e.dataset.srcset; delete e.dataset.srcset; } if (g) { g.src = g.dataset.src; delete g.dataset.src; } };
  document.readyState === 'complete' ? rest() : addEventListener('load', rest);
  var ready = function () { return $('img', slides[(now + 1) % slides.length]).naturalWidth; };
  setInterval(function () { if (run && !document.hidden && ready()) turn(); }, 6500);
  var mark = function () { count.classList.toggle('off', !run); count.setAttribute('aria-label', run ? 'Pause the changing photos' : 'Play the changing photos'); }; mark();
  count.addEventListener('click', function () { run = !run; mark(); if (run && ready()) turn(); });
  var grow = $('#grow'), size = function () { grow.style.setProperty('--k', still ? 1 : Math.max(0, Math.min(1, 1.15 - grow.getBoundingClientRect().top / innerHeight * 1.3)).toFixed(3)); };
  addEventListener('scroll', size, { passive: true }); addEventListener('resize', size); size();

  slider($('#places'));

  /* Instagram posts: every card in view moves by itself, silently, and loops. A phone that refuses the video gets the same clip as a moving picture,
     which needs no permission to play. Nothing loads until its card is in view; guests can pause any card */
  var posts = $('#posts'); slider(posts);
  (function () {
    var auto = !still && !(navigator.connection && navigator.connection.saveData), clips = !window.vnMoving;
    var cards = $$('li', posts).map(function (li) { return { li: li, v: $('video', li), pp: $('.pp', li), on: false }; });
    var mark = function (c) { c.pp.classList.toggle('on', c.on); c.li.classList.toggle('wait', !auto && !c.on); c.pp.setAttribute('aria-label', c.pp.getAttribute('aria-label').replace(/^[A-Z][a-z]+/, c.on ? 'Pause' : 'Play')); };
    var picture = function (c) {
      if (!c.on || c.mv) return; c.bad = true; clearTimeout(c.t); c.v.pause(); c.v.classList.remove('on');
      var i = c.mv = new Image(); i.className = 'mv'; i.alt = ''; i.onload = function () { requestAnimationFrame(function () { i.classList.add('on'); }); };
      i.src = c.v.dataset.moving; c.li.querySelector('a').insertBefore(i, c.v);
    };
    var play = function (c) {
      if (c.on) return; c.on = true; mark(c);
      if (!clips || c.bad) return picture(c);
      if (!c.v.src) c.v.src = c.v.dataset.src;
      var p = c.v.play(); if (p) p.catch(function () { picture(c); });
      c.t = setTimeout(function () { if (c.v.currentTime < .1) picture(c); }, 2500);
    };
    var stop = function (c) { if (!c.on) return; c.on = false; clearTimeout(c.t); mark(c); c.v.pause(); if (c.mv) { c.mv.parentNode.removeChild(c.mv); c.mv = null; } };
    var open = captions(cards);
    cards.forEach(function (c) {
      c.v.muted = true; mark(c);
      c.v.addEventListener('timeupdate', function () { if (c.on && !c.mv && c.v.currentTime > 0) c.v.classList.add('on'); });
      c.pp.addEventListener('click', function () { c.held = c.on; if (c.on) stop(c); else play(c); });
    });
    if (!('IntersectionObserver' in window)) { if (auto) cards.forEach(play); return; }
    var eye = new IntersectionObserver(function (l) { l.forEach(function (e) { var c = cards.filter(function (c) { return c.li === e.target; })[0]; if (e.intersectionRatio < .5) { stop(c); open(c, false); } else if (auto && !c.held) play(c); }); }, { threshold: [0, .5] });
    cards.forEach(function (c) { eye.observe(c.li); });
  })();
  /* end */

  /* Nearby places: three tabs on a phone, all three lists on a computer */
  var near = $('.near'), groups = $$('.near > div'), tabs = document.createElement('div'); tabs.className = 'tabs'; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Nearby');
  var pickTab = function (i) { groups.forEach(function (g, n) { g.classList.toggle('on', n === i); tabs.children[n].setAttribute('aria-selected', n === i); }); };
  groups.forEach(function (g, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = $('h3', g).textContent; b.addEventListener('click', function () { pickTab(i); }); tabs.appendChild(b); });
  near.parentNode.insertBefore(tabs, near); near.classList.add('js'); pickTab(0);

  /* Photos open full screen */
  var view = $('#view'), shots = $$('.ph img'), at = 0;
  var show = function (i) { at = (i + shots.length) % shots.length; var im = $('img', view); im.src = shots[at].src; im.alt = shots[at].alt; $('p', view).textContent = shots[at].alt; $('output', view).textContent = (at + 1) + ' / ' + shots.length; if (!view.open) view.showModal(); };
  shots.forEach(function (im, i) { im.closest('.ph').addEventListener('click', function () { show(i); }); });
  $$('button', view).forEach(function (b) { b.addEventListener('click', function () { var d = +b.getAttribute('data-d'); if (d) show(at + d); else view.close(); }); });
  view.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

  /* Reviews from reviews.json: the twelve newest */
  var quotes = $('#quotes');
  fetch('reviews.json?v=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
    var list = (d.reviews || []).slice(0, 12); if (!list.length) return;
    if (d.rating) { $$('.score').forEach(function (e) { e.textContent = d.rating.toFixed(1); }); $$('.scoreText').forEach(function (e) { e.textContent = 'from ' + d.totalReviews + ' reviews on Airbnb'; }); $('.scoreShort').textContent = 'from ' + d.totalReviews + ' reviews'; }
    var read = $('#read'), cut = function () { $$('li', quotes).forEach(function (li) { var p = $('p', li); li.classList.toggle('cut', p.scrollHeight > p.clientHeight + 3); }); };
    quotes.replaceChildren.apply(quotes, list.map(function (r) {
      var li = document.createElement('li'), add = function (t, x) { var e = document.createElement(t); e.textContent = x; li.appendChild(e); return e; };
      add('h3', r.name); add('small', r.date + (r.translated ? ', translated by Airbnb' : '')); add('p', r.text.replace(/\s+/g, ' ').trim());
      var b = add('button', 'Read more'); b.type = 'button'; b.setAttribute('aria-label', 'Read the full review from ' + r.name);
      b.addEventListener('click', function () {
        $('h3', read).textContent = r.name; $('small', read).textContent = $('small', li).textContent;
        var box = $('section', read); box.replaceChildren.apply(box, r.text.split(/\n+/).map(function (t) { var p = document.createElement('p'); p.textContent = t; return p; }));
        read.showModal(); box.scrollTop = 0; lock(true);
      });
      return li;
    }));
    read.addEventListener('close', function () { lock(false); });
    read.addEventListener('click', function (e) { if (e.target === read || e.target.closest('.x')) read.close(); });
    slider(quotes); cut(); addEventListener('resize', cut); if (document.fonts) document.fonts.ready.then(cut);
  }).catch(function () { slider(quotes); });

  /* Dates. blocked-dates.json comes from Airbnb: a booking {start, end} takes every night from start up to, not
     including, end. minimum-nights.json is copied from Airbnb by hand: the arrival date sets the minimum.
     rates.json holds Airbnb's nightly prices and discounts; a stay with any unpriced night shows no total. */
  var MONTHS = 'January February March April May June July August September October November December'.split(' '), DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
  var utc = function (y) { return new Date(y + 'T00:00:00Z'); }, ymd = function (d) { return d.toISOString().slice(0, 10); };
  var plus = function (y, n) { var d = utc(y); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
  var say = function (y) { var d = utc(y); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()].slice(0, 3); };
  var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane' }).format(new Date());
  var stay = $('#stay'), months = $('#months'), note = $('#stayNote'), keep = $('#keep'), from = '', to = '';
  var rates = null, taken = {}, rules = { 'default': 2, maximum: 15, dates: [] }, last = '';
  var least = function (y) { var r = rules.dates.filter(function (d) { return y >= d.from && y <= d.to; })[0]; return r ? r.nights : rules['default']; };
  var free = function (y) { return y > today && y <= last && !taken[y]; };
  var fits = function (y) { for (var i = 0, n = least(y); i < n; i++) if (!free(plus(y, i))) return false; return true; };
  var longest = function (y) { var n = 0; while (n < rules.maximum && free(plus(y, n))) n++; return plus(y, n); };
  var nights = function (a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }, many = function (n) { return n + (n === 1 ? ' night' : ' nights'); };

  var price = function (y) { var r = rates && rates.nights.filter(function (d) { return y >= d.from && y <= d.to; })[0]; return r ? r.price : 0; };
  var money = function (x) { return '$' + x.toLocaleString('en-AU', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var quote = function (a, b) {
    for (var full = 0, y = a; y < b; y = plus(y, 1)) { if (!price(y)) return null; full += price(y); }
    var d = rates.discounts, n = nights(a, b), off = Math.max(d.stay.reduce(function (p, s) { return n >= s.nights ? s.percent : p; }, 0), nights(today, a) <= d.lastMinute.days ? d.lastMinute.percent : 0);
    return { full: full, off: off, total: Math.round(full * (100 - off)) / 100 };
  };

  var draw = function () {
    var open = from && !to, lo = open && plus(from, least(from)), hi = open && longest(from);
    $$('button', months).forEach(function (b) {
      var y = b.dataset.y, end = open && y >= lo && y <= hi, ok = end || y === from || (fits(y) && !(open && y > from && y < lo));
      b.disabled = !ok; b.classList.toggle('leave', !ok && !open && (free(y) || !!taken[y] && free(plus(y, -1))));
      b.classList.toggle('a', y === from); b.classList.toggle('b', y === to); b.classList.toggle('between', !!(to && y > from && y < to));
      b.setAttribute('aria-label', say(y) + (ok && !end && price(y) ? ', ' + money(price(y)) + ' a night' : '') + (y === from ? ', check in' : y === to ? ', check out' : ok ? (end ? ', check out here' : '') : ', unavailable'));
    });
    $$('.showIn').forEach(function (e) { e.textContent = from ? say(from) : 'Add date'; }); $$('.showOut').forEach(function (e) { e.textContent = to ? say(to) : 'Add date'; });
    var p = $$('.pick p'); p[0].classList.toggle('now', !from); p[1].classList.toggle('now', !!open);
    note.textContent = to ? many(nights(from, to)) + ', ' + say(from) + ' to ' + say(to) : from ? 'Minimum stay from ' + say(from) + ': ' + many(least(from)) : 'Choose the day you arrive';
    keep.disabled = !to;
    var q = to && quote(from, to), est = $('#estimate'), b = document.createElement('strong');
    if (q) { b.textContent = 'Estimated total ' + money(q.total) + (q.off ? ', with ' + q.off + '% off ' + money(q.full) : ''); note.append(document.createElement('br'), b); }
    est.hidden = !to; est.textContent = !to ? '' : many(nights(from, to)) + '. ' + (q ? 'Estimated total ' + money(q.total) + ' for the suite, ' + (q.off ? 'with ' + q.off + '% off and ' : 'with ') + 'no cleaning fee. ' : '') + 'Valentino confirms the ' + (q ? 'final ' : '') + 'price before you pay.';
    $('#nightsIn').value = to ? nights(from, to) : ''; $('#totalIn').value = q ? money(q.total) + ' AUD, website estimate' : '';
  };
  /* The discount, said before any dates are picked. The words come from rates.json, so they go when the prices do */
  var offer = function () {
    if (!rates) return; var s = rates.discounts.stay[0], l = rates.discounts.lastMinute, w = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][s.nights] || s.nights;
    var stays = s.percent + '% off', all = stays + ' when you stay ' + w + ' nights or more, or ' + (s.percent === l.percent ? '' : l.percent + '% off when you ') + 'arrive within ' + l.days + ' days.';
    $('.strip a').textContent = stays + ' ' + w + ' nights or more';
    $$('.offer').forEach(function (e) { e.textContent = all; e.hidden = false; });
  };
  var build = function () {
    var first = plus(today, 1), y = first, end = last; while (y < last && !fits(y)) y = plus(y, 1); if (fits(y)) first = y;
    while (end > first && !free(end)) end = plus(end, -1); end = plus(end, 1);
    var html = '', m = first.slice(0, 7);
    while (m <= end.slice(0, 7)) {
      var d = utc(m + '-01'), pad = (d.getUTCDay() + 6) % 7;
      html += '<h3>' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + '</h3><div class="days">' + 'MTWTFSS'.split('').map(function (x) { return '<i aria-hidden="true">' + x + '</i>'; }).join('');
      for (var k = m + '-01', i = 0; k.slice(0, 7) === m; k = plus(k, 1), i++) html += '<button type="button" data-y="' + k + '"' + (i ? '' : ' style="grid-column:' + (pad + 1) + '"') + '>' + (i + 1) + (free(k) && price(k) ? '<small>' + money(price(k)) + '</small>' : '') + '</button>';
      html += '</div>'; m = k.slice(0, 7);
    }
    months.innerHTML = '<p>Crossed out dates are taken. A diagonal line is for checking out only.' + (rates ? ' Prices are per night in Australian dollars, before any discount.' : '') + '</p>' + html + "<p>Later dates aren't open yet.</p>"; draw();
  };
  months.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return; var y = b.dataset.y;
    if (y === from && !to) from = ''; else if (from && !to && y > from && y <= longest(from)) to = y; else { from = y; to = ''; }
    draw();
  });
  var json = function (f) { return fetch(f + '?v=' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return {}; }); };
  Promise.all([json('blocked-dates.json'), json('minimum-nights.json'), json('rates.json')]).then(function (all) {
    var list = all[0].blocked || [], t = utc(today), year = function (n) { return ymd(new Date(Date.UTC(t.getUTCFullYear() + 1, t.getUTCMonth(), t.getUTCDate() - n))); };
    if (all[1].dates) rules = all[1];
    if (all[2].nights && all[2].discounts && nights(all[2].updated, today) <= 31) rates = all[2]; /* old prices are worse than none */
    /* Airbnb opens dates one year ahead and its feed stops there, so later nights stay closed */
    last = year(1);
    list.forEach(function (b) { for (var y = b.start; y < b.end; y = plus(y, 1)) taken[y] = 1; if (b.end > year(15) && b.end <= last) last = plus(b.end, -1); });
    offer(); build(); if (location.hash === '#dates') pickDates();
  });
  function pickDates() { menu(false); if (!stay.open) stay.showModal(); lock(true); }
  $$('[data-stay]').forEach(function (b) { b.addEventListener('click', pickDates); });
  stay.addEventListener('close', function () { lock(false); });
  stay.addEventListener('click', function (e) { if (e.target === stay || e.target.closest('.x')) stay.close(); });
  var g1 = $('#guests'), g2 = $('#gu2'), guests = function (v) { g1.value = g2.value = v; $('.showGuests').textContent = v; };
  [g1, g2].forEach(function (g) { g.addEventListener('change', function () { guests(g.value); }); });
  keep.addEventListener('click', function () { $('#checkin').value = from; $('#checkout').value = to; stay.close(); $('#bookingForm').scrollIntoView({ block: 'start' }); });

  /* Booking request */
  var form = $('#bookingForm');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!from || !to) { stay.showModal(); lock(true); return; }
    $('#checkin').value = from; $('#checkout').value = to; $('#replyto').value = $('#guestEmail').value;
    var btn = $('#submitBtn'); btn.disabled = true; btn.textContent = 'Sending';
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function () {
        if (typeof gtag === 'function') gtag('event', 'generate_lead', { form_id: 'bookingForm' });
        form.hidden = true; $('#sentStay').textContent = many(nights(from, to)) + ', ' + say(from) + ' to ' + say(to) + ', for ' + g1.value + '.'; var s = $('#sent'); s.hidden = false; s.focus();
      })
      .catch(function () { form.submit(); /* never lose a request: fall back to a plain post */ })
      .finally(function () { btn.disabled = false; btn.textContent = 'Send booking request'; });
  });
})();

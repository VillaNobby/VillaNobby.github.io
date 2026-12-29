/* Villa Nobby: counts what guests tap and which sections they reach, for Google Analytics.
   It never sends anything a guest types: no names, emails, phone numbers or messages.
   Each event carries content_type (which part of the page) and content_id (which venue, video or button);
   Google Analytics shows both without any setup. */
(function () {
  var send = function (name, part, what, more) {
    if (typeof gtag !== 'function') return;
    var d = more || {}; if (part) d.content_type = part; if (what) d.content_id = String(what).trim().slice(0, 90);
    gtag('event', name, d);
  };
  var $ = function (s, r) { return (r || document).querySelector(s); }, text = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim() : ''; };
  var PARTS = { home: 'opening photos', welcome: 'welcome', gallery: 'suite photos', amenities: 'in the suite', booking: 'booking form', location: 'location', eat: 'eat and drink', reviews: 'reviews', instagram: 'life at villa nobby', rules: 'house essentials', 'explore-top': 'explore top', suburbs: 'suburbs', dining: 'dining guide', 'local-love': 'local love', 'whats-on': "what's on", markets: 'markets', privacy: 'privacy' };
  /* An open suburb gives its name to every tap inside it, a place card opened from it included */
  var suburb = function () { var s = $('#sub[open]'); return s ? 'suburb: ' + text($('h2', s)) : ''; };
  var part = function (e) {
    if (e.closest('.top')) return 'header'; if (e.closest('.menu')) return 'menu'; if (e.closest('.strip')) return 'top strip'; if (e.closest('.check')) return 'dates bar';
    if (e.closest('#card')) return suburb() || 'place card'; if (e.closest('.leaflet-popup')) return 'map pin'; if (e.closest('#sub')) return suburb() || 'suburb page'; if (e.closest('.foot')) return 'footer'; if (e.closest('#stay')) return 'calendar';
    var s = e.closest('section[id]'); return s && PARTS[s.id] || 'page';
  };
  /* The venue or event a link belongs to */
  var venue = function (a) { var b = a.closest('li, #card, .leaflet-popup, #local-love, #sub'); return b ? text($('h3, h2', b)) : ''; };

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('a, button, .leaflet-marker-icon'); if (!t) return;
    var p = part(t), h = t.getAttribute('href') || '';
    if (t.classList.contains('leaflet-marker-icon')) { if (t.title) send('map_pin', 'map', t.title); return; }
    if (t.tagName === 'A') {
      if (/^mailto:/.test(h)) return send('email_click', p);
      if (/hostawards/.test(h)) return send('award_click', p);
      if (/airbnb\./.test(h)) return send('airbnb_click', p);
      if (/instagram\.com\/villanobby\/reel\//.test(h)) return send('reel_open', p, text($('strong', t.closest('li'))));
      if (/instagram\.com\/villanobby/.test(h)) return send('instagram_click', p);
      if (/instagram\.com/.test(h)) return send('venue_instagram', p, venue(t) || h.split('/')[3]);
      if (/google\.[a-z.]+\/maps/.test(h)) return send('directions_click', p, venue(t));
      if (/openstreetmap|\/\/unsplash\.com/.test(h)) return; /* map and photo credits */
      if (/^https?:/.test(h) && t.host !== location.host) return send(/reserve|book/i.test(text(t)) ? 'reserve_click' : 'details_click', p, venue(t) || t.host);
      if (/#(booking|dates)$/.test(h)) return send('book_click', p);
      if (t.hasAttribute('data-cat')) return send('explore_filter', p, text(t));
      return;
    }
    if (t.hasAttribute('data-stay')) return send('check_dates', p);
    if (t.id === 'keep') return chosen();
    if (t.classList.contains('ph')) return send('photo_open', p, text($('span', t.closest('li'))));
    if (t.closest('#quotes')) return send('review_open', p); /* never whose review */
    if (t.closest('.nextup')) return send('suburb_open', 'next suburb', text($('strong', t))); /* its suburb has already given way to the next */
    if (t.closest('.subs li')) return send('suburb_open', p, text($('strong', t)));
    if (t.closest('.cats')) return send('explore_filter', p, text(t));
    if (t.id === 'walk' || t.id === 'only') { if (t.getAttribute('aria-pressed') === 'true') send('explore_filter', p, text(t)); return; }
    if (t.id === 'more') return send('explore_filter', p, 'Show all');
    if (t.classList.contains('flip')) { if (t.getAttribute('aria-pressed') === 'true') send('map_open', p); return; }
    if (t.classList.contains('into')) return send('venue_open', 'map pin', venue(t));
    if (t.classList.contains('see')) { var li = t.closest('li'); return send(li.classList.contains('ev') ? 'event_open' : 'venue_open', p, text($('h3', li))); }
  });

  /* "more" on a card keeps its tap to itself, so listen on the way in */
  ['#posts', '#lovePosts'].forEach(function (id) { var row = $(id); if (row) row.addEventListener('click', function (e) { var t = e.target.closest('.more'); if (t && t.getAttribute('aria-expanded') !== 'true') send('caption_more', part(t), text($('strong', t.closest('li')))); }, true); });

  /* Dates picked: how many nights, which month, how far ahead. Not who */
  function chosen() {
    var a = $('#checkin').value, b = $('#checkout').value; if (!a || !b) return; var day = 864e5;
    send('dates_chosen', 'calendar', a.slice(0, 7), { nights: Math.round((new Date(b) - new Date(a)) / day), days_ahead: Math.max(0, Math.round((new Date(a) - Date.now()) / day)) });
  }
  var form = $('#bookingForm'), begun = 0;
  if (form) form.addEventListener('focusin', function (e) { if (!begun && /INPUT|TEXTAREA/.test(e.target.tagName)) { begun = 1; send('booking_started', 'booking form'); } });

  /* Guest list: their script calls this when someone has joined */
  addEventListener('load', function () {
    var f = window.ml_webform_success_38781269; if (typeof f !== 'function') return;
    window.ml_webform_success_38781269 = function () { send('guest_list_joined', 'footer'); return f.apply(this, arguments); };
  });

  /* Each section counts once, when half a screen of it, or half of the section, has been in view for a second */
  if ('IntersectionObserver' in window) {
    var wait = {}, eye = new IntersectionObserver(function (l) { l.forEach(function (x) {
      var id = x.target.id; clearTimeout(wait[id]); if (x.intersectionRatio < .5 && x.intersectionRect.height < innerHeight * .5) return;
      wait[id] = setTimeout(function () { eye.unobserve(x.target); send('section_view', PARTS[id], PARTS[id]); }, 1000);
    }); }, { threshold: [0, .1, .2, .3, .4, .5, .75] });
    Array.prototype.forEach.call(document.querySelectorAll('main section[id]'), function (s) { if (PARTS[s.id]) eye.observe(s); });
  }
})();

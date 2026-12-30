/* Villa Nobby: the Explore page. Every place is one list item in the page; the filters, the map and the place card all read from it. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var dining = $('#dining'), picks = $('#picks'), others = $('#others'), more = $('#more'), places = $$('#picks > li, #others > li');
  var cats = $$('#cats button'), walk = $('#walk'), only = $('#only'), flips = $$('.flip', dining), float = $('.float', dining), bar = $('#bar');
  var cat = 'breakfast', food = cat, all = false, mapOn = false, showing = [];
  var on = function (b) { return b.getAttribute('aria-pressed') === 'true'; };
  var set = function (b, v) { b.setAttribute('aria-pressed', !!v); };

  /* The list: what is chosen, Host Picks first, then the nearest */
  function sift() {
    var cols = getComputedStyle(picks).gridTemplateColumns.split(' ').length || 2, room = { tile: cols * 3, line: cols > 2 ? 6 : 4 }, seen = { tile: 0, line: 0 }, hid = 0;
    showing = places.filter(function (p) {
      return (' ' + p.getAttribute('data-in') + ' ').indexOf(' ' + cat + ' ') > -1 && (!on(walk) || p.getAttribute('data-way') === 'walk') && (!on(only) || p.hasAttribute('data-pick'));
    });
    places.forEach(function (p) {
      var yes = showing.indexOf(p) > -1, k = p.classList.contains('tile') ? 'tile' : 'line', late = yes && !all && ++seen[k] > room[k]; if (late) hid++;
      p.hidden = !yes || late; p.classList.remove('wide');
    });
    if (hid && hid < 3) { hid = 0; showing.forEach(function (p) { p.hidden = false; }); }
    var t = $$('li:not([hidden])', picks); if (cols === 2 && t.length % 2 || t.length === 1) t[t.length - 1].classList.add('wide');
    picks.hidden = !t.length; others.hidden = !$$('li:not([hidden])', others).length;
    more.hidden = !hid; more.textContent = 'Show all ' + showing.length + ' places';
    say(); pins();
  }
  function say() {
    var n = showing.length, w = showing.filter(function (p) { return p.getAttribute('data-way') === 'walk'; }).length, tr = showing.filter(function (p) { return p.getAttribute('data-way') === 'tram'; }).length, at = showing.filter(function (p) { return p.hasAttribute('data-at'); }).length, hp = showing.some(function (p) { return p.hasAttribute('data-pick'); });
    $('#found').textContent = !n ? 'Nothing here within a walk. Try it without Walking distance.' :
      n + (n === 1 ? ' place' : ' places') + (on(walk) ? ' within a walk' : (w ? ', ' + w + ' within a walk' : '') + (tr ? ', ' + (tr === n ? 'all' : tr) + ' by tram' : '')) + (hp && !on(only) ? '. Host Picks first, then the nearest' : '');
    $('#pinned').textContent = at === n ? '' : at + ' of ' + n + (n === 1 ? ' place has' : ' places have') + ' a pin. The list has them all. ';
  }
  function choose(c) {
    cat = c; if (c !== 'see') food = c; all = false;
    if (c === 'see' && on(only)) set(only, false); only.hidden = c === 'see';
    cats.forEach(function (b) { set(b, b.getAttribute('data-cat') === c); });
    $('#goTitle').textContent = c === 'see' ? 'See and do' : 'Eat and drink'; sift(); spy();
  }
  cats.forEach(function (b) { b.addEventListener('click', function () { choose(b.getAttribute('data-cat')); }); });
  [walk, only].forEach(function (b) { b.addEventListener('click', function () { set(b, !on(b)); all = false; sift(); }); });
  more.addEventListener('click', function () { var first = $$('li[hidden]', picks.hidden ? others : picks).filter(function (p) { return showing.indexOf(p) > -1; })[0]; all = true; sift(); if (first) $('.see', first).focus({ preventScroll: true }); });
  $$('a[data-cat]').forEach(function (a) { a.addEventListener('click', function () { choose(a.getAttribute('data-cat') === 'see' ? 'see' : food); }); });

  /* List or map. A computer shows both side by side */
  var wide = matchMedia('(min-width:1060px)');
  function flip(v) {
    mapOn = v; dining.classList.toggle('mapon', v);
    flips.forEach(function (b) { set(b, v); b.textContent = v ? 'List' : 'Map'; }); say();
    if (m) { m.invalidateSize(); pins(); }
  }
  flips.forEach(function (b) { b.addEventListener('click', function () { var far = b === float; flip(!mapOn); if (far) $('.tune', dining).scrollIntoView({ block: 'start', behavior: 'auto' }); }); });
  wide.addEventListener('change', function () { flip(false); });
  var size = 0; addEventListener('resize', function () { if (innerWidth !== size) { size = innerWidth; sift(); } });

  /* The bar of sections, and the Map button, once their first places are out of view */
  function spy() {
    var line = bar.offsetHeight + $('#top').offsetHeight + 60, a = $('#suburbs').getBoundingClientRect(), d = dining.getBoundingClientRect(), t = $('.tune', dining).getBoundingClientRect();
    var away = a.height > 0 && a.bottom <= line - 58; bar.classList.toggle('on', away); bar.inert = !away;
    float.hidden = wide.matches || !m || !(t.bottom < line - 60 && d.bottom > innerHeight * .75);
    var now = d.bottom > line ? (cat === 'see' ? 1 : 0) : $('#markets').getBoundingClientRect().top < line ? 3 : $('#whats-on').getBoundingClientRect().top < line ? 2 : -1;
    $$('a', bar).forEach(function (l, i) { if (i === now) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
  }
  addEventListener('scroll', spy, { passive: true }); addEventListener('resize', spy);

  /* The small page a place or an event opens: its pictures to swipe, what it is, what to try and every link.
     The words and pictures are in site/places.json, by name. Without that file the entry's own picture, note and links still show */
  var card = $('#card'), from, info;
  var title = function (li) { return $('h3', li).textContent; }, plain = function (s) { return s.replace(/\u2019/g, "'"); };
  function facts() {
    return info || (info = fetch('site/places.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { info = null; return {}; }));
  }
  if (!(navigator.connection && navigator.connection.saveData)) addEventListener('load', function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(facts); });
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function link(txt, href, label) { var a = el('a', '', txt); a.href = href; a.target = '_blank'; a.rel = 'noopener'; if (label) a.setAttribute('aria-label', label); return a; }
  function shots(box, pics) {
    var row = el('ul'), ctl = el('div', 'ctl');
    pics.forEach(function (p, i) { var l = el('li'), im = el('img'); im.alt = p[1]; if (i > 1) im.loading = 'lazy'; im.decoding = 'async'; im.src = p[0]; l.appendChild(im); if (p[2]) l.appendChild(el('p', 'm', p[2])); row.appendChild(l); });
    ctl.innerHTML = '<button type="button" class="ar" data-by="-1" aria-label="Previous picture"></button><output></output><button type="button" class="ar r" data-by="1" aria-label="Next picture"></button>';
    box.textContent = ''; box.className = 'pic shots'; box.appendChild(row); box.appendChild(ctl); rail(row, ctl);
  }
  function open(li, by) {
    var box = $('#cardIn'), pic = $('.see img, .see .ico', li), say = el('div', 'tell'), name = title(li), ev = li.classList.contains('ev'), add = function (n, c) { if (n) { n = n.cloneNode(true); if (c) n.className = c; say.appendChild(n); } return n; };
    var f = el('div', 'pic' + ($('.see img', li) ? '' : ' none')); pic = f.appendChild(pic.cloneNode(true)); if (pic.dataset && pic.dataset.big) pic.src = pic.dataset.big; pic.removeAttribute('loading');
    box.textContent = ''; box.appendChild(f); box.appendChild(say); card.classList.toggle('bare', !$('.see img', li));
    add($('.hp', li)); add($('h3', li)).id = 'cardName'; if (!ev) $$('.m:not(.cr,.note)', li).forEach(function (n) { add(n); }); else { var c = $('.m', li).textContent.split(', ').pop(); }
    $$('.note', li).forEach(function (n) { add(n, n.classList.contains('m') ? 'm' : ''); });
    if (c) say.appendChild(el('p', 'm', c));
    var to = add($('.to', li)); $$('a', to).forEach(function (a, i) { a.className = i ? '' : 'btn'; });
    if (li.hasAttribute('data-at') && m) { var b = el('button', 'text', 'Show on the map'); b.type = 'button'; b.onclick = function () { from = null; card.close(); locate(leave(li)); }; to.appendChild(b); }
    var cr = add($('.cr', li)); from = by || $('.see', li); card.showModal(); box.scrollTop = say.scrollTop = 0; document.documentElement.style.overflow = 'hidden';
    facts().then(function (d) {
      var e = d[ev ? 'events' : 'places'], x = e && e[plain(name)]; if (!x || !card.open || !say.isConnected) return;
      var put = function (n) { say.insertBefore(n, to); };
      if (x.soon && new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' }) <= x.until) say.insertBefore(el('p', 'soon', x.soon), $('.m', say).nextSibling);
      put(el('p', '', x.about));
      var dl = el('dl'); [['Try', x.try], ['Good to know', x.know], ['Where', x.at]].forEach(function (k) { if (k[1]) { dl.appendChild(el('dt', '', k[0])); dl.appendChild(el('dd', '', k[1])); } }); if (dl.firstChild) put(dl);
      if (x.site) to.insertBefore(link('Website', x.site, name + ', website'), $$('a', to).filter(function (a) { return /instagram/.test(a.href); })[0] || $('button', to));
      if (x.by) { if (cr) cr.remove(); cr = el('p', 'cr m', x.pics.length > 1 ? 'Photos: ' : 'Photo: '); x.by.forEach(function (w, i) { if (i) cr.appendChild(document.createTextNode(', ')); cr.appendChild(link(w[0], w[1])); }); say.appendChild(cr); }
      say.appendChild(el('p', 'm', 'Checked ' + d.checked + '. ' + (ev ? 'Plans change, so look at Details before you go.' : 'Details change, so look again before you go.')));
      if (x.pics && x.pics.length) { card.classList.remove('bare'); shots(f, x.pics); }
    });
  }
  document.addEventListener('click', function (e) {
    var li = e.target.closest && e.target.closest('.tile, .line'); if (!li || e.target.closest('a')) return;
    if (e.target.closest('button.see, h3')) if ($('button.see', li)) open(li);
  });
  card.addEventListener('click', function (e) { if (e.target === card || e.target.closest('.x')) card.close(); });
  card.addEventListener('close', function () { document.documentElement.style.overflow = sub.open ? 'hidden' : ''; if (from) from.focus({ preventScroll: true }); });

  /* What's On, from events.json. The weekly update edits only that file */
  function when(d) {
    var a = d.split(' · ')[0], m = a.match(/(\d{1,2}) ([A-Z][a-z]+)/), w = a.match(/Every (\w{3})/);
    return m ? [/Until/.test(a) ? 'Until' : / from /.test(a) ? 'From' : a.slice(0, 3), m[1], m[2].slice(0, 3)] : ['Every', w ? w[1] : '', ''];
  }
  var tidy = function (t) { return t.replace(/(\d)(k?m)\b/g, '$1 $2').replace(/(\d) (min|km|m) (drive|walk|tram|away)/g, '$1&nbsp;$2&nbsp;$3'); };
  function place(l) { var a = (l || '').split(' · '), s = a[0].split(', '); return tidy([s.slice(0, /\d$/.test(s[0]) ? 2 : 1).join(', '), a[1]].filter(Boolean).join(', ')); }
  function item(x) {
    var d = when(x.date), t = x.date.match(/\d{1,2}(?::\d\d)? ?[ap]m(?: and \w+)?/), n = x.name.replace(/"/g, ''), u = function (s) { return (s || '').replace(/&(?!amp;)/g, '&amp;'); };
    return '<li class="tile ev"><button type="button" class="see" aria-label="More about ' + n + '"><img src="' + u(x.img) + '" data-f="' + u(x.fallback) + '" alt="" width="600" height="360" loading="lazy"><span class="day"><small>' + d[0] + '</small><b>' + d[1] + '</b><small>' + d[2] + '</small></span></button><div><h3>' + x.name + '</h3><p class="m">' +
      (t ? '<b>' + t[0] + '</b> ' : '') + [place(x.location), x.cost].filter(Boolean).join(', ') + '</p><p class="note">' + x.desc + '</p><p class="note m">' + x.date.replace(/ · /g, ', ') + '. ' + tidy((x.location || '').replace(/ · /g, ', ')) +
      '</p><p class="to"><a class="dir" href="' + x.href + '" target="_blank" rel="noopener" aria-label="Details of ' + n + '">Details</a></p></div></li>';
  }
  document.addEventListener('error', function (e) { var i = e.target; if (i.dataset && i.dataset.f) { var f = i.dataset.f; delete i.dataset.f; i.src = f; } }, true);
  /* A row to swipe, or to step through with its arrows. Gives back what to call when its cards change */
  function rail(row, ctl) {
    var step = function () { var a = row.children; return a.length > 1 ? a[1].offsetLeft - a[0].offsetLeft : row.clientWidth || 1; };
    var tell = function () { var n = row.children.length, i = Math.round(row.scrollLeft / step()), s = Math.max(1, Math.round(row.clientWidth / step())); $('output', ctl).textContent = Math.min(n, i + s) + ' / ' + n; ctl.hidden = n <= s; };
    $$('.ar', ctl).forEach(function (b) { b.onclick = function () {
      var by = +b.getAttribute('data-by'), end = row.scrollWidth - row.clientWidth, to = row.scrollLeft + by * step();
      if (by > 0 && row.scrollLeft > end - 5) to = 0; if (by < 0 && row.scrollLeft < 5) to = end;
      row.scrollTo({ left: to, behavior: still ? 'auto' : 'smooth' });
    }; });
    row.addEventListener('scroll', tell, { passive: true }); tell(); return tell;
  }
  var row = $('#artsMount'), ctl = $('#whats-on .ctl'), tell = rail(row, ctl); addEventListener('resize', tell);
  fetch('events.json?v=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    if (!d.events || !d.events.length || !d.topPicks || !d.topPicks.length) return;
    var by = {}, top = {}; d.events.forEach(function (e) { by[e.name] = e; }); d.topPicks.forEach(function (p) { top[p.name] = 1; });
    var span = (d.topPicksTitle || '').match(/\((.*)\)/), rest = d.events.filter(function (e) { return !top[e.name]; });
    $('#woPeriod').innerHTML = d.period; $('#woWeek').textContent = 'This week' + (span ? ', ' + span[1] : '');
    $('#topPicksMount').innerHTML = d.topPicks.map(function (p) { return item(by[p.name] || p); }).join('');
    row.innerHTML = rest.map(item).join(''); row.hidden = ctl.parentNode.hidden = !rest.length; tell();
    $('#woUpdated').firstChild.data = 'Updated ' + d.updated + ', from ';
  }).catch(function () { /* the events already in the page stay */ });

  /* Suburbs: a card opens that suburb's own page, made from the same places, markets and events as the rest of this page */
  var sub = $('#sub'), subIn = $('#subIn'), subCards = $$('#subCards > li'), pushed = false, last;
  var WHERE = [['miami', /Miami/], ['nobby-beach', /Nobby|Mermaid/], ['burleigh-heads', /Burleigh/], ['broadbeach-surfers', /Broadbeach|Surfers Paradise|HOTA/], ['currumbin', /Currumbin/]];
  var CATS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['drinks', 'Drinks'], ['dessert', 'Dessert'], ['special', 'Special occasion']];
  /* Every place there once, nearest first. A place under two headings keeps both */
  function there(id, eat) {
    var by = {}, list = [];
    places.concat(eat ? [] : $$('#markets .line')).forEach(function (li, i) {
      var c = li.getAttribute('data-in') || 'see'; if (li.getAttribute('data-sub') !== id || (c === 'see') === !!eat) return;
      var n = title(li); if (by[n]) { by[n].cats += ' ' + c; return; } list.push(by[n] = { li: li, cats: c, min: +li.getAttribute('data-min') || 99, i: i });
    });
    return list.sort(function (a, b) { return a.min - b.min || a.i - b.i; });
  }
  function on_now(id) {
    var seen = {}; return $$('#whats-on .ev').filter(function (li) {
      var w = $('.note.m', li), d = $('.day', li), n = title(li); if (!w || seen[n] || /^Every/.test(d ? d.textContent : '')) return false; seen[n] = 1;
      var at = WHERE.filter(function (r) { return r[1].test(w.textContent.split('. ').slice(1).join('. ') || w.textContent); })[0]; return at && at[0] === id;
    });
  }
  function copy(li) { var c = li.cloneNode(true); c.real = li; c.hidden = false; c.classList.remove('wide'); $$('[id]', c).forEach(function (e) { e.removeAttribute('id'); }); return c; }
  function part(name, note) {
    var s = document.createElement('section'); s.innerHTML = '<div class="hd"><div><h3 class="part">' + name + '</h3>' + (note ? '<p class="m">' + note + '</p>' : '') + '</div><div class="ctl"><button type="button" class="ar" data-by="-1" aria-label="Back"></button><output></output><button type="button" class="ar r" data-by="1" aria-label="More"></button></div></div>'; subIn.appendChild(s); return s;
  }
  /* Pictures in a row to swipe, then the rest as short lines */
  function fill(s, lis) {
    $$('.tiles, .lines, .more', s).forEach(function (e) { e.remove(); }); var ctl = $('.ctl', s); ctl.hidden = true;
    var pics = lis.filter(function (l) { return l.classList.contains('tile'); }), rest = lis.filter(function (l) { return !l.classList.contains('tile'); });
    if (pics.length) { var u = document.createElement('ul'); u.className = pics.length > 1 ? 'tiles cards' : 'tiles'; pics.forEach(function (l) { u.appendChild(copy(l)); }); s.appendChild(u); if (pics.length > 1) u.tell = rail(u, ctl); else u.firstChild.classList.add('wide'); }
    if (rest.length) {
      var r = document.createElement('ul'), max = rest.length > 7 ? 6 : 7; r.className = 'lines'; rest.forEach(function (l, i) { l = copy(l); l.hidden = i >= max; r.appendChild(l); }); s.appendChild(r);
      if (rest.length > max) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn more'; b.textContent = 'Show ' + (rest.length - max) + ' more'; b.onclick = function () { $$('li', r).forEach(function (l) { l.hidden = false; }); b.remove(); var f = $('.see, a', r.children[max]); if (f) f.focus({ preventScroll: true }); }; s.appendChild(b); }
    }
  }
  function build(id) {
    var card = subCards.filter(function (l) { return l.getAttribute('data-name') === id; })[0]; if (!card) return false; last = card;
    var see = there(id), eat = there(id, true), now = on_now(id), name = $('strong', card).textContent, get = function (x) { return x.li; };
    subIn.textContent = ''; var top = document.createElement('div'); top.className = 'subtop'; top.innerHTML = '<div class="photo"><h2 id="subName"></h2></div><div class="words"></div>'; subIn.appendChild(top);
    var im = $('img', card).cloneNode(); im.removeAttribute('loading'); $('.photo', top).prepend(im); $('h2', top).textContent = name; $$('div p', card).forEach(function (p) { $('.words', top).appendChild(p.cloneNode(true)); });
    if (see.length) fill(part('See and do', see.length > 1 ? 'Nearest first' : ''), see.map(get));
    if (now.length) fill(part('On now', ''), now);
    if (eat.length) {
      var s = part('Eat and drink', eat.length + (eat.length === 1 ? ' place' : ' places') + ', nearest first'), have = CATS.filter(function (c) { return eat.some(function (x) { return x.cats.indexOf(c[0]) > -1; }); });
      if (eat.length > 6 && have.length > 1) {
        var g = document.createElement('div'); g.className = 'cats'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'What are you after?');
        [['', 'All']].concat(have).forEach(function (c, i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = c[1]; set(b, !i); b.onclick = function () { $$('button', g).forEach(function (o) { set(o, o === b); }); fill(s, eat.filter(function (x) { return !c[0] || x.cats.split(' ').indexOf(c[0]) > -1; }).map(get)); }; g.appendChild(b); });
        s.appendChild(g);
      }
      fill(s, eat.map(get));
    }
    var nx = subCards[(subCards.indexOf(card) + 1) % subCards.length], f = document.createElement('button'); f.type = 'button'; f.className = 'nextup'; f.innerHTML = '<span>Next suburb</span><strong></strong>'; $('strong', f).textContent = $('strong', nx).textContent; f.prepend($('img', nx).cloneNode()); $('img', f).alt = '';
    f.onclick = function () { var to = nx.getAttribute('data-name'); build(to); url('replaceState', to); $('.back', sub).focus({ preventScroll: true }); }; subIn.appendChild(f);
    subIn.scrollTop = 0; $$('.cards', subIn).forEach(function (u) { if (u.tell) u.tell(); }); return true;
  }
  function url(how, id) { try { history[how]({ suburb: id }, '', id ? '#suburb-' + id : location.pathname + location.search); return true; } catch (e) { return false; } }
  function visit(id, push) {
    if (!build(id)) return; if (!sub.open) sub.showModal(); document.documentElement.style.overflow = 'hidden'; subIn.scrollTop = 0; $$('.cards', subIn).forEach(function (u) { if (u.tell) u.tell(); });
    if (push) pushed = url('pushState', id);
  }
  /* Out of the suburb page to a place's pin: the list above has to be showing that place first */
  function leave(li) {
    if (!li.real) return li; li = li.real; pushed = false; last = null; url('replaceState', ''); sub.close(); document.documentElement.style.overflow = '';
    if (showing.indexOf(li) < 0) { set(walk, false); set(only, false); choose((li.getAttribute('data-in') || 'see').split(' ')[0]); } all = true; sift(); return li;
  }
  subCards.forEach(function (l) {
    var id = l.getAttribute('data-name'), seen = {}, n = there(id).concat(there(id, true)).filter(function (x) { var t = title(x.li); return !seen[t] && (seen[t] = 1); }).length; $('small i', l).textContent = n + (n === 1 ? ' place, ' : ' places, ');
    $('button', l).addEventListener('click', function () { visit(id, true); });
  });
  addEventListener('resize', rail($('#subCards'), $('#suburbs .ctl')));
  addEventListener('resize', function () { if (sub.open) $$('.cards', subIn).forEach(function (u) { if (u.tell) u.tell(); }); });
  $$('.back, .x', sub).forEach(function (b) { b.addEventListener('click', function () { sub.close(); }); });
  sub.addEventListener('click', function (e) { if (e.target === sub) sub.close(); });
  sub.addEventListener('close', function () {
    document.documentElement.style.overflow = ''; if (pushed) { pushed = false; history.back(); } else if (/^#suburb-/.test(location.hash)) url('replaceState', '');
    if (last) $('button', last).focus({ preventScroll: true });
  });
  /* The phone's own Back button closes the suburb, and a link to one opens it: explore.html#suburb-burleigh-heads */
  addEventListener('popstate', function () { if (sub.open) { pushed = false; if (card.open) { from = null; card.close(); } sub.close(); } else came(true); });
  function came(back) { var h = location.hash.match(/^#suburb-([\w-]+)$/); if (h) { visit(h[1]); if (back) pushed = true; } }

  /* The map: the same places as the list, with what is chosen above */
  var m, layer, marks, villa = [-28.07406, 153.44278];
  function map() {
    if (typeof L === 'undefined') { dining.classList.add('nomap'); return; }
    m = L.map('guideMap', { scrollWheelZoom: false, zoomControl: false, zoomSnap: .25 }); L.control.zoom({ position: 'topright' }).addTo(m);
    m.attributionControl.setPrefix(false); m.setMinZoom(11.5); m.setMaxZoom(17); draw();
    L.circle(villa, { radius: 800, color: '#77551a', weight: 1, fillColor: '#c49a52', fillOpacity: .1, interactive: false }).addTo(m);
    L.marker(villa, { zIndexOffset: 1000, title: 'Villa Nobby', icon: L.divIcon({ className: 'here', html: '<img src="site/logo-small.png" width="26" height="26" alt="Villa Nobby">', iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(m)
      .bindPopup('<h3>Villa Nobby</h3><p>Roughly here. You get the exact address when you book.</p><p class="to"><a href="index.html#booking">Book your stay</a></p>');
    layer = L.layerGroup().addTo(m); m.setView(villa, 14); m.on('moveend', names);
  }
  function pins() {
    if (!m) return; layer.clearLayers(); marks = []; var pts = [villa];
    showing.forEach(function (li) {
      var at = li.getAttribute('data-at'); if (!at) return; at = at.split(',').map(Number); if (li.getAttribute('data-km') < 5 || /see/.test(li.getAttribute('data-in'))) pts.push(at); /* a meal further away keeps its pin, but the map opens close to the villa */
      var gold = !!$('.see .hp', li), name = $('h3', li).textContent, love = name === 'Belloni Gelato';
      var k = L.marker(at, { title: name, alt: name + (gold ? ', ' + $('.hp', li).textContent : ''), zIndexOffset: love ? 3000 : gold ? 2000 : 0, icon: L.divIcon({ className: gold ? 'gold' : 'dot', html: '<i></i>', iconSize: [28, 28], iconAnchor: [14, 14] }) }); k.on('add', function () { var e = k.getElement(), s = document.createElement('span'); s.className = 'nm'; s.textContent = name; e.appendChild(s); });
      var pop = document.createElement('div'), im = $('.see img', li); if (im) { var c = im.cloneNode(); c.className = 'pp'; c.removeAttribute('loading'); if (c.dataset.big) c.src = c.dataset.big; pop.appendChild(c); }
      [$('h3', li), $('.m', li), $('.to', li)].forEach(function (n) { n = n.cloneNode(true); $$('.ig', n).forEach(function (a) { a.remove(); }); pop.appendChild(n); });
      var rd = el('button', 'text into', 'Read more'); rd.type = 'button'; rd.setAttribute('aria-label', 'Read more about ' + name); rd.onclick = function () { open(li, rd); }; pop.lastChild.appendChild(rd);
      k.bindPopup(pop, { minWidth: 200, maxWidth: 200 }); layer.addLayer(k); marks.push([li, k]);
    });
    if (on(walk)) pts.push([-28.0813, 153.4347], [-28.0668, 153.4509]);
    if (!m.getSize().x) return;
    m.fitBounds(pts, { padding: [40, 40], maxZoom: 15, animate: false }); names();
  }
  /* Our own drawing of the coast, in the villa's colours. site/map.json holds the shapes, traced from OpenStreetMap */
  function draw() {
    var art = function () { fetch('site/map.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      var P = function (s) { return new Path2D(s); }, x0 = d.at[0], y0 = d.at[1], w = d.at[2], h = d.at[3], sea = P('M2800 -9000H40000V' + (h + 9000) + 'H' + (w - 4) + 'V3000H2800Z');
      var made = {}, cut = function (l) { return l.map(function (s) { return [s, P(s[4])]; }); }, park = cut(d.park), beach = cut(d.beach), water = cut(d.water), lines = [[P(d.road), 4.6], [P(d.main), 6], [P(d.coast), 7, '#dfc188']], street = cut(d.street);
      var G = L.GridLayer.extend({ createTile: function (c) {
        var id = c.z + '/' + c.x + '/' + c.y; if (made[id] && !made[id].parentNode) return made[id];
        var ids = Object.keys(made); if (ids.length > 60) delete made[ids[0]];
        var t = made[id] = document.createElement('canvas'), n = 256, r = Math.min(3, Math.max(2, devicePixelRatio || 1)), k = Math.pow(2, c.z - 15), g = t.getContext('2d'), X = c.x * n / k - x0, Y = c.y * n / k - y0, e = n / k;
        t.width = t.height = n * r; g.scale(k * r, k * r); g.translate(-X, -Y); g.lineCap = g.lineJoin = 'round';
        var by = function (l, f) { l.forEach(function (s) { var b = s[0]; if (b[0] < X + e + 9 && b[2] > X - 9 && b[1] < Y + e + 9 && b[3] > Y - 9) f(s[1]); }); }, fill = function (l, f) { g.fillStyle = f; by(l, function (p) { g.fill(p, 'evenodd'); }); }, line = function (p, wide, f) { g.lineWidth = wide / k; g.strokeStyle = f || '#fff'; g.stroke(p); }, grow = Math.pow(k, .7);
        g.fillStyle = '#f5eddf'; g.fillRect(X, Y, e, e); fill(park, '#dfe3cb'); fill(beach, '#eedcb1'); fill(water, '#c9d9d5'); g.fill(sea);
        if (c.z > 12) by(street, function (p) { line(p, (c.z < 14 ? 1.6 : 2.6) * grow); });
        lines.forEach(function (l) { line(l[0], l[1] * grow, l[2]); });
        return t;
      } });
      new G({ minZoom: 11, maxZoom: 17, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
      var all = L.latLngBounds([-28.184, 153.35], [-27.952, 153.6]); m.setMaxBounds(all); var far = function () { if (m.getSize().x) m.setMinZoom(Math.max(11, m.getBoundsZoom(all, true))); }; m.on('resize', far); far();
    }).catch(function () { /* the pins and the ring still show */ }); };
    m.getSize().x ? art() : m.once('resize', art); /* on a phone, only once the map is opened */
    AREAS.forEach(function (a) { L.marker([a[1], a[2]], { interactive: false, keyboard: false, zIndexOffset: -5000, icon: L.divIcon({ className: 'area' + (a[4] ? ' ' + a[4] : ''), html: '<span data-z="' + a[3] + '">' + a[0] + '</span>', iconSize: [0, 0] }) }).addTo(m); });
    m.on('zoomend', names);
  }
  /* Suburbs, beaches and roads: name, where, from which zoom, kind */
  var AREAS = [['Miami', -28.0695, 153.4375, 13], ['Nobby Beach', -28.0628, 153.4387, 14], ['Mermaid Beach', -28.0452, 153.4345, 12], ['Broadbeach', -28.0285, 153.4315, 11], ['Surfers Paradise', -28.0025, 153.4265, 11], ['Burleigh Heads', -28.0945, 153.4495, 11], ['Burleigh Waters', -28.0855, 153.4345, 13], ['Palm Beach', -28.114, 153.4635, 12], ['Currumbin', -28.137, 153.476, 11], ['Varsity Lakes', -28.081, 153.4115, 12], ['Robina', -28.07, 153.386, 12], ['Pacific Ocean', -28.062, 153.4535, 13.5, 'sea'], ['Pacific Ocean', -28.0685, 153.476, 11, 'sea'], ['North Burleigh Beach', -28.0776, 153.4515, 15, 'sea'], ['Burleigh Beach', -28.0862, 153.4568, 15, 'sea'], ['Burleigh Head National Park', -28.0935, 153.4583, 15, 'green'], ['Tallebudgera Creek', -28.1008, 153.4545, 15, 'sea'], ['Christine Avenue', -28.0793, 153.4395, 15, 'road'], ['Gold Coast Highway', -28.0822, 153.4487, 15, 'road']];
  /* Names show only where there is room for them: pins first, then as many names as fit */
  function names() {
    if (!m || !marks) return; var z = m.getZoom(), box = [], hit = function (r) { return box.some(function (b) { return r.left < b.right + 3 && r.right > b.left - 3 && r.top < b.bottom + 1 && r.bottom > b.top - 1; }); };
    var at = $('#guideMap').getBoundingClientRect(); if (!at.width) return;
    $$('.here, .gold i, .dot i, .leaflet-control-zoom, .leaflet-control-attribution', $('#guideMap')).forEach(function (e) { box.push(e.getBoundingClientRect()); });
    marks.map(function (x) { return x[1]; }).sort(function (a, b) { return b.options.zIndexOffset - a.options.zIndexOffset; }).forEach(function (k) {
      var e = k.getElement(), s = e && $('.nm', e); if (!s) return; s.className = 'nm';
      var ok = ['', 'l', 't', 'b'].some(function (side) { s.className = 'nm on ' + side; var r = s.getBoundingClientRect(); if (r.left > at.left + 2 && r.right < at.right - 2 && r.top > at.top && r.bottom < at.bottom && !hit(r)) { box.push(r); return true; } });
      if (!ok) s.className = 'nm';
    });
    $$('.area span', $('#guideMap')).forEach(function (s) { s.className = +s.getAttribute('data-z') <= z ? 'on' : ''; if (s.className) { var r = s.getBoundingClientRect(); if (hit(r) || r.left < at.left + 4 || r.right > at.right - 4 || r.top < at.top || r.bottom > at.bottom) s.className = ''; else box.push(r); } });
  }
  function find(li) { return (marks || []).filter(function (x) { return x[0] === li; })[0]; }
  function locate(li) {
    if (showing.indexOf(li) < 0) return; if (!wide.matches) flip(true);
    var k = find(li); if (!k) return; $(wide.matches ? '#map' : '.tune').scrollIntoView({ block: wide.matches ? 'nearest' : 'start' });
    m.setView(k[1].getLatLng(), Math.max(m.getZoom(), 15), { animate: false }); k[1].openPopup();
  }
  ['mouseover', 'mouseout'].forEach(function (t) { $('#lists').addEventListener(t, function (e) { var li = e.target.closest('li'), k = li && find(li), el = k && k[1].getElement(); if (el) { el.classList.toggle('hot', t === 'mouseover'); el.style.zIndex = t === 'mouseover' ? 9000 : ''; } }); });
  dining.classList.add('js'); map(); choose(cat);
  if (m && window.ResizeObserver) new ResizeObserver(function () { var w = $('#guideMap').offsetWidth, was = m.getSize().x; if (w && was !== w) { m.invalidateSize({ pan: false }); Math.abs(w - was) < 24 ? names() : pins(); /* a scrollbar coming or going must not close an open pin */ } }).observe($('#guideMap'));
  if (location.hash === '#map' && !wide.matches) flip(true);
  came();
})();

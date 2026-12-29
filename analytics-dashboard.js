#!/usr/bin/env node
'use strict';
/* Writes analytics-dashboard.html from Google Analytics: the last 28 days against the 28 before.
   node analytics-dashboard.js                    real figures (needs the service account key)
   node analytics-dashboard.js --example out.html made up figures, marked as an example, to check the layout
   The clicks come from site/track.js. They are counts only: never a name, an email or a message. */

const fs = require('fs');
const path = require('path');

const PROPERTY_ID = '528294646';
const KEY_FILE = path.join(__dirname, 'villa-nobby-analytics-a4de0661bd06.json');
const OUTPUT_FILE = path.join(__dirname, 'analytics-dashboard.html');
const NOW = { startDate: '28daysAgo', endDate: 'yesterday', name: 'now' };
const BEFORE = { startDate: '56daysAgo', endDate: '29daysAgo', name: 'before' };

/* What each recorded tap is called in the report */
const TAPS = {
  check_dates: 'Check dates', book_click: 'Book your stay', airbnb_click: 'Airbnb', reel_open: 'Life at Villa Nobby videos', instagram_click: 'Instagram page',
  caption_more: 'More, on a video', photo_open: 'Suite photos', review_open: 'Guest reviews', award_click: 'Host Awards', directions_click: 'Directions',
  reserve_click: 'Reserve a table', details_click: 'Event details', venue_instagram: 'A venue on Instagram', venue_open: 'A place in the guide', event_open: 'An event',
  suburb_open: 'A suburb card', explore_filter: 'Guide filters', map_open: 'Map opened', map_pin: 'Map pins', email_click: 'Email', guest_list_joined: 'Guest list sign ups',
};
const STEPS = [['Visited', null], ['Tapped Check dates', 'check_dates'], ['Chose dates', 'dates_chosen'], ['Started the form', 'booking_started'], ['Sent a request', 'generate_lead']];
const ITEMS = [
  ['Places guests opened', ['venue_open', 'map_pin'], 'Taps on a place in the guide or on the map'], ['Directions', ['directions_click'], 'Where guests asked for the way'], ['Tables', ['reserve_click'], 'Taps on Reserve a table'],
  ['Life at Villa Nobby', ['reel_open', 'caption_more'], 'Opened, or More tapped'], ['Suite photos', ['photo_open'], 'Photos opened large'], ['Events', ['event_open', 'details_click'], 'Opened, or details read'],
];

async function runReport() {
  if (!fs.existsSync(KEY_FILE)) throw new Error(`Service account key not found: ${KEY_FILE}`);
  const { BetaAnalyticsDataClient } = require('@google-analytics/data');
  return collect(new BetaAnalyticsDataClient({ keyFilename: KEY_FILE }));
}

async function collect(client) {
  const names = (l) => l.map((name) => ({ name }));
  const ask = async (dimensions, metrics, more = {}) => {
    const [r] = await client.runReport({ property: `properties/${PROPERTY_ID}`, dateRanges: [NOW], dimensions: names(dimensions), metrics: names(metrics), limit: 1000, ...more });
    return (r.rows || []).map((x) => ({ d: (x.dimensionValues || []).map((v) => v.value), m: (x.metricValues || []).map((v) => Number(v.value)) }));
  };
  const only = (list) => ({ dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: list } } } });
  const events = [...Object.keys(TAPS), 'dates_chosen', 'booking_started', 'generate_lead'];
  const both = { dateRanges: [NOW, BEFORE] };
  const inside = { dimensionFilter: { filter: { fieldName: 'contentType', stringFilter: { matchType: 'BEGINS_WITH', value: 'suburb: ' } } } };
  const [totals, days, eventDays, channels, devices, pages, cities, taps, items, sections, pageTaps, suburbTaps] = await Promise.all([
    ask([], ['sessions', 'activeUsers', 'screenPageViews', 'averageSessionDuration', 'bounceRate'], both),
    ask(['date'], ['sessions', 'activeUsers', 'screenPageViews']),
    ask(['date', 'eventName'], ['eventCount'], only(['check_dates', 'generate_lead'])),
    ask(['sessionDefaultChannelGrouping'], ['sessions']),
    ask(['deviceCategory'], ['sessions']),
    ask(['pagePath'], ['screenPageViews']),
    ask(['city'], ['activeUsers']),
    ask(['eventName'], ['eventCount', 'totalUsers'], { ...both, ...only(events) }),
    ask(['eventName', 'contentId'], ['eventCount'], only([...new Set(ITEMS.flatMap((i) => i[1])), 'dates_chosen', 'suburb_open'])),
    ask(['contentId', 'pagePath'], ['totalUsers'], only(['section_view'])),
    ask(['eventName', 'pagePath'], ['eventCount'], only(Object.keys(TAPS))),
    ask(['contentType', 'eventName', 'contentId'], ['eventCount'], inside),
  ]);
  return { totals, days, eventDays, channels, devices, pages, cities, taps, items, sections, pageTaps, suburbTaps };
}

/* ---------- the page ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-AU');
const mins = (s) => `${Math.floor(Math.round(s) / 60)} min ${Math.round(s) % 60} s`;
const clean = (s) => (s && s !== '(not set)' ? s : '');
const PAGES = { '/': 'Homepage', '/index.html': 'Homepage', '/explore.html': 'Explore', '/privacy.html': 'Privacy' };
const CHANNELS = { Direct: 'Typed or saved link', 'Organic Search': 'Google and other search', 'Organic Social': 'Instagram and other social', Referral: 'A link on another site', Unassigned: 'Unknown', 'AI Assistant': 'An AI assistant', 'Paid Search': 'Search ads', 'Paid Social': 'Social ads' };

function sum(rows, key) {
  const out = new Map();
  rows.forEach((r) => { const k = key(r); if (k) out.set(k, (out.get(k) || 0) + r.m[0]); });
  return [...out].sort((a, b) => b[1] - a[1]);
}

function bars(list, { max = 8, share = false, of } = {}) {
  if (!list.length) return '<p class="none">Nothing recorded yet.</p>';
  const top = of || Math.max(...list.map((x) => x[1])), all = list.reduce((s, x) => s + x[1], 0), rest = list.slice(max).reduce((s, x) => s + x[1], 0);
  return `<ol class="bars">${list.slice(0, max).map(([n, v]) => `<li title="${esc(n)}: ${fmt(v)}"><span>${esc(n)}</span><b>${fmt(v)}${share ? `<i>${Math.round((v / all) * 100)}%</i>` : ''}</b><em style="width:${Math.min(100, (v / top) * 100).toFixed(1)}%"></em></li>`).join('')}</ol>${rest ? `<p class="more">and ${fmt(rest)} more on ${list.length - max} other${list.length - max > 1 ? 's' : ''}</p>` : ''}`;
}

function spark(series) {
  const w = 160, h = 34, top = Math.max(1, ...series), line = series.map((v, i) => `${((i / Math.max(1, series.length - 1)) * w).toFixed(1)},${(h - 3 - (v / top) * (h - 8)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${line} ${w},${h}"/><polyline points="${line}"/></svg>`;
}

function change(now, before) {
  if (!before) return '<small>No earlier figure yet</small>';
  const p = Math.round(((now - before) / before) * 100);
  return `<small>${p ? `${p > 0 ? '▲ Up' : '▼ Down'} ${Math.abs(p)}% on` : 'Same as'} the 28 days before</small>`;
}

/* Taps on one page, the suburbs opened, and what was tapped inside each suburb */
const pageTaps = (data, page) => sum(data.pageTaps.filter((r) => PAGES[r.d[1]] === page), (r) => TAPS[r.d[0]]);
const suburbs = (data) => sum(data.items.filter((r) => r.d[0] === 'suburb_open'), (r) => clean(r.d[1]));
const INSIDE = { directions_click: 'directions', venue_instagram: 'Instagram', details_click: 'details', reserve_click: 'table' };
const inSuburbs = (data) => sum(data.suburbTaps.filter((r) => r.d[1] !== 'suburb_open'), (r) => { const n = clean(r.d[2]), what = INSIDE[r.d[1]] || (r.d[1] === 'explore_filter' && 'filter'); return n && `${n}${what ? `, ${what}` : ''} (${r.d[0].slice(8)})`; });

function read(data) {
  const range = (rows, name) => rows.filter((r) => r.d[r.d.length - 1] === name), empty = { m: [0, 0, 0, 0, 0] };
  const t = (range(data.totals, 'now')[0] || empty).m, b = (range(data.totals, 'before')[0] || empty).m;
  const ev = (name, which, i) => (range(data.taps, which).find((r) => r.d[0] === name) || empty).m[i];
  const dates = [...Array(28).keys()].map((i) => new Date(Date.now() + 36e6 - (28 - i) * 864e5).toISOString().slice(0, 10).replace(/-/g, '')); /* Brisbane days, ending yesterday */
  const daily = (i) => dates.map((d) => (data.days.find((r) => r.d[0] === d) || empty).m[i]);
  const dailyEvent = (n) => dates.map((d) => (data.eventDays.find((r) => r.d[0] === d && r.d[1] === n) || empty).m[0]);
  return { t, b, ev, daily, dailyEvent };
}

function generateHtml(data, generated, example) {
  const { t, b, ev, daily, dailyEvent } = read(data);
  const cards = [
    ['Visits', t[0], b[0], daily(0)], ['People', t[1], b[1], daily(1)], ['Pages viewed', t[2], b[2], daily(2)],
    ['Check dates taps', ev('check_dates', 'now', 0), ev('check_dates', 'before', 0), dailyEvent('check_dates')], ['Booking requests', ev('generate_lead', 'now', 0), ev('generate_lead', 'before', 0), dailyEvent('generate_lead')],
  ].map(([n, v, was, s]) => `<div class="kpi"><h3>${n}</h3><strong>${fmt(v)}</strong>${change(v, was)}${spark(s)}</div>`).join('');
  const steps = STEPS.map(([n, e]) => [n, e ? ev(e, 'now', 1) : t[1]]);
  const items = ITEMS.map(([n, from, hint]) => `<section><h2>${n}</h2><p class="hint">${hint}</p>${bars(sum(data.items.filter((r) => from.includes(r.d[0])), (r) => clean(r.d[1])), { max: 6 })}</section>`).join('');
  const month = (k) => { const m = /^(\d{4})-(\d\d)$/.exec(k); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''; };
  const parts = (explore) => bars(sum(data.sections.filter((r) => /explore/.test(r.d[1]) === explore), (r) => { const s = clean(r.d[0]); return s && s[0].toUpperCase() + s.slice(1); }), { max: 12 });
  return `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>Villa Nobby website report</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font:15px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;background:#0d1a1e;color:#e8f2f1;-webkit-text-size-adjust:100%}
.page{display:grid;gap:18px;max-width:1360px;margin:0 auto;padding:18px}
.side,section,.kpi{background:#14272c;border:1px solid #20393f;border-radius:10px;padding:18px}
h1{font-size:22px;line-height:1.2;font-weight:600}h2{font-size:15px;font-weight:600}h3{font-size:13px;font-weight:500;color:#a5bcbd}
.hint,.more,.none,small,.side p{font-size:13px;color:#a5bcbd}.side p{margin-top:8px}.side h2{margin:22px 0 2px}.side .hint{margin:0}
.side .example{background:#f0c96b;color:#2a2005;font-weight:600;padding:8px 10px;border-radius:6px}
.kpis{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.kpi{padding:14px 16px}.kpi strong{display:block;font-size:30px;line-height:1.25;font-weight:600}.kpi small{display:block;min-height:2.9em}
.spark{display:block;width:100%;height:34px;margin-top:6px}.spark polygon{fill:#2bb3a3;opacity:.16}.spark polyline{fill:none;stroke:#2bb3a3;stroke-width:2;vector-effect:non-scaling-stroke}
.main{display:grid;gap:18px;min-width:0}.two{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
.two.four{grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr))}.bars{list-style:none;margin-top:10px}.bars li{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;padding:5px 0 11px}
.bars span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wrap .bars span{white-space:normal}.bars b{font-weight:600;font-variant-numeric:tabular-nums}.bars i{display:inline-block;min-width:3em;text-align:right;font-style:normal;font-weight:400;color:#a5bcbd}
.bars em{position:absolute;left:0;bottom:4px;height:4px;border-radius:0 4px 4px 0;background:#2bb3a3}
.none{margin-top:10px}.more{margin-top:4px}
@media(min-width:1000px){.page{grid-template-columns:290px minmax(0,1fr)}.side{align-self:start;position:sticky;top:18px}}
</style>
</head>
<body>
<div class="page">
<div class="side">
<h1>Villa Nobby website</h1>
${example ? '<p class="example">Example figures, made up to show the layout</p>' : ''}
<p>The last 28 days. Updated ${esc(generated)}.</p>
<h2>Path to a booking</h2>
<p class="hint">People who got to each step</p>
${bars(steps, { of: Math.max(1, t[1]) })}
<h2>Time on the site</h2>
<p>${mins(t[3])} on an average visit. ${Math.round((1 - t[4]) * 100)} in 100 visits went beyond a quick look.</p>
<p>These are counts only. The report never shows who a visitor is.</p>
</div>
<div class="main">
<div class="kpis">${cards}</div>
<div class="two">
<section><h2>Taps on the homepage</h2><p class="hint">Number of taps</p>${bars(pageTaps(data, 'Homepage'), { max: 12 })}</section>
<section><h2>Taps on Explore</h2><p class="hint">Number of taps</p>${bars(pageTaps(data, 'Explore'), { max: 12 })}</section>
</div>
<div class="two">
<section><h2>Suburbs guests opened</h2><p class="hint">Taps on a suburb card</p>${bars(suburbs(data), { max: 5 })}</section>
<section class="wrap"><h2>Taps inside the suburbs</h2><p class="hint">Places, events and directions, with the suburb</p>${bars(inSuburbs(data), { max: 8 })}</section>
<section><h2>Months guests looked at</h2><p class="hint">Check in month, each time dates were chosen</p>${bars(sum(data.items.filter((r) => r.d[0] === 'dates_chosen'), (r) => month(r.d[1])), { max: 12 })}</section>
</div>
<div class="two">
<section><h2>How far they read: homepage</h2><p class="hint">People who reached each part</p>${parts(false)}</section>
<section><h2>How far they read: Explore</h2><p class="hint">People who reached each part</p>${parts(true)}</section>
</div>
<div class="two">${items}</div>
<div class="two four">
<section><h2>How they found you</h2><p class="hint">Visits</p>${bars(sum(data.channels, (r) => CHANNELS[r.d[0]] || r.d[0]), { share: true })}</section>
<section><h2>Where they are</h2><p class="hint">People, by nearest city, a rough guess from Google</p>${bars(sum(data.cities, (r) => clean(r.d[0]) || 'Unknown'))}</section>
<section><h2>Phone or computer</h2><p class="hint">Visits</p>${bars(sum(data.devices, (r) => ({ mobile: 'Phone', desktop: 'Computer', tablet: 'Tablet' }[r.d[0]] || r.d[0])), { share: true })}</section>
<section><h2>Pages</h2><p class="hint">Times viewed</p>${bars(sum(data.pages, (r) => PAGES[r.d[0]] || r.d[0]))}</section>
</div>
</div>
</div>
</body>
</html>
`;
}

function print(data) {
  const { t, ev } = read(data), list = (h, l) => { if (l.length) { console.log(`\n=== ${h} ===`); l.forEach(([n, v]) => console.log(`  ${String(n).padEnd(32)} ${fmt(v)}`)); } };
  list('Key figures, last 28 days', [['Visits', t[0]], ['People', t[1]], ['Pages viewed', t[2]], ['Booking requests', ev('generate_lead', 'now', 0)]]);
  console.log(`  ${'Average visit'.padEnd(32)} ${mins(t[3])}\n  ${'Bounce rate'.padEnd(32)} ${(t[4] * 100).toFixed(1)}%`);
  list('Path to a booking, people', STEPS.map(([n, e]) => [n, e ? ev(e, 'now', 1) : t[1]]));
  list('Taps', Object.keys(TAPS).map((k) => [TAPS[k], ev(k, 'now', 0)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]));
  list('Taps on the homepage', pageTaps(data, 'Homepage')); list('Taps on Explore', pageTaps(data, 'Explore')); list('Suburbs guests opened', suburbs(data)); list('Taps inside the suburbs', inSuburbs(data).slice(0, 10));
  list('Sources, visits', sum(data.channels, (r) => r.d[0])); list('Devices, visits', sum(data.devices, (r) => r.d[0])); list('Pages, views', sum(data.pages, (r) => r.d[0]).slice(0, 5));
}

if (require.main === module) (async () => {
  try {
    const example = process.argv[2] === '--example';
    const data = example ? await collect(require('./scripts/example-analytics.js')) : await runReport();
    const generated = new Date().toLocaleString('en-AU', { timeZone: 'Australia/Brisbane', dateStyle: 'long', timeStyle: 'short' });
    const out = example ? process.argv[3] || 'example-report.html' : OUTPUT_FILE;
    fs.writeFileSync(out, generateHtml(data, generated, example), 'utf8');
    console.log(`Report written to ${out}`); print(data);
  } catch (err) { console.error('Error making the website report:', err.message); process.exit(1); }
})();

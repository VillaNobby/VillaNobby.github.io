'use strict';
/* Made up figures that answer like Google Analytics does, for checking the report's layout. Used by: node analytics-dashboard.js --example */
const TAPS = { check_dates: [41, 24], dates_chosen: [23, 14], booking_started: [9, 8], generate_lead: [4, 4], airbnb_click: [17, 13], reel_open: [22, 14], directions_click: [31, 16], venue_open: [58, 21], photo_open: [36, 19], explore_filter: [27, 15], instagram_click: [11, 9], reserve_click: [6, 5], map_pin: [14, 7], caption_more: [12, 8], email_click: [3, 3], review_open: [15, 9], award_click: [8, 7], event_open: [13, 9], details_click: [5, 4], book_click: [10, 8], guest_list_joined: [2, 2], suburb_open: [25, 15] };
const ITEMS = [['venue_open', 'eat and drink', 'Belloni Gelato', 14], ['venue_open', 'eat and drink', "Ace's Coffee", 11], ['venue_open', 'eat and drink', 'Rick Shores', 9], ['venue_open', 'eat and drink', 'Paddock Bakery', 8], ['map_pin', 'map', 'Paddock Bakery', 5], ['venue_open', 'eat and drink', 'Bar Monte', 6], ['venue_open', 'eat and drink', 'Lars', 5], ['venue_open', 'eat and drink', 'Shoto', 5],
  ['directions_click', 'eat and drink', 'Belloni Gelato', 9], ['directions_click', 'eat and drink', "Ace's Coffee", 8], ['directions_click', 'eat and drink', 'Paddock Bakery', 6], ['directions_click', 'markets', 'Burleigh Heads Beachside Markets', 4], ['directions_click', 'eat and drink', 'Bar Monte', 4],
  ['reserve_click', 'eat and drink', 'Rick Shores', 3], ['reserve_click', 'eat and drink', 'Norte', 2], ['reserve_click', 'eat and drink', 'Restaurant Labart', 1],
  ['reel_open', 'life at villa nobby', 'What your stay could look like', 9], ['reel_open', 'life at villa nobby', 'An escape made for two', 6], ['reel_open', 'life at villa nobby', 'Freedom feels different here', 5], ['caption_more', 'life at villa nobby', 'What your stay could look like', 7], ['caption_more', 'life at villa nobby', 'A quiet midweek escape', 5],
  ['photo_open', 'suite photos', 'Outdoor shower', 11], ['photo_open', 'suite photos', 'Bathroom', 8], ['photo_open', 'suite photos', 'Bedroom', 7], ['photo_open', 'suite photos', 'Courtyard', 6], ['photo_open', 'suite photos', 'Evenings', 4],
  ['event_open', 'events', 'Brickman Wonders of the World', 5], ['event_open', 'events', 'HOLA Marketta Latin Festival', 4], ['details_click', 'events', 'Magic Millions Polo & Showjumping', 3], ['event_open', 'events', 'Fridays on the Lawn', 2],
  ['dates_chosen', 'calendar', '2027-01', 9], ['dates_chosen', 'calendar', '2027-02', 8], ['dates_chosen', 'calendar', '2027-03', 4], ['dates_chosen', 'calendar', '2027-05', 2],
  ['suburb_open', 'suburbs', 'Burleigh Heads', 10], ['suburb_open', 'suburbs', 'Miami', 6], ['suburb_open', 'next suburb', 'Currumbin', 4], ['suburb_open', 'suburbs', 'Nobby Beach', 3], ['suburb_open', 'suburbs', 'Broadbeach and Surfers', 2]];
/* Taps made inside a suburb. They are part of the figures above, not extra */
const INSIDE = [['venue_open', 'suburb: Burleigh Heads', 'Rick Shores', 4], ['directions_click', 'suburb: Burleigh Heads', 'John Laws Park', 3], ['venue_open', 'suburb: Currumbin', 'Astra Lumina', 3], ['details_click', 'suburb: Currumbin', 'Astra Lumina', 2], ['event_open', 'suburb: Broadbeach and Surfers', 'Brickman Wonders of the World', 2], ['explore_filter', 'suburb: Miami', 'Dinner', 2]];
/* The share of each tap that comes from Explore; the rest is the homepage */
const ON_EXPLORE = { directions_click: 0.9, venue_open: 0.85, explore_filter: 1, map_pin: 1, map_open: 1, caption_more: 0.4, event_open: 1, details_click: 1, reserve_click: 1, suburb_open: 1, venue_instagram: 1, check_dates: 0.2 };
const HOME = [['opening photos', 63], ['welcome', 52], ['suite photos', 47], ['in the suite', 39], ['location', 33], ['eat and drink', 29], ['reviews', 27], ['life at villa nobby', 24], ['house essentials', 19], ['booking form', 18]];
const GUIDE = [['explore top', 26], ['suburbs', 24], ['dining guide', 21], ['local love', 17], ["what's on", 13], ['markets', 9]];
const row = (d, m) => ({ dimensionValues: d.map((value) => ({ value: String(value) })), metricValues: m.map((value) => ({ value: String(value) })) });
const day = (i) => new Date(Date.now() + 36e6 - (28 - i) * 864e5).toISOString().slice(0, 10).replace(/-/g, ''), wave = (i, n) => Math.max(0, Math.round(n * (1 + 0.55 * Math.sin(i * 0.9) + 0.3 * Math.sin(i * 2.3))));

exports.runReport = async ({ dimensions, dimensionFilter }) => {
  const k = dimensions.map((d) => d.name).join(), want = dimensionFilter && dimensionFilter.filter.inListFilter && dimensionFilter.filter.inListFilter.values, days = [...Array(28).keys()];
  const rows = {
    '': () => [row(['now'], [96, 63, 171, 124, 0.52]), row(['before'], [78, 45, 104, 97, 0.641])],
    date: () => days.map((i) => row([day(i)], [wave(i, 3.4), wave(i, 2.3), wave(i, 6.1)])),
    'date,eventName': () => days.flatMap((i) => [row([day(i), 'check_dates'], [wave(i + 1, 1.5)]), ...(i % 7 === 3 ? [row([day(i), 'generate_lead'], [1])] : [])]),
    sessionDefaultChannelGrouping: () => [['Direct', 41], ['Organic Search', 30], ['Organic Social', 16], ['Referral', 6], ['AI Assistant', 3]].map((x) => row([x[0]], [x[1]])),
    deviceCategory: () => [['mobile', 58], ['desktop', 35], ['tablet', 3]].map((x) => row([x[0]], [x[1]])),
    pagePath: () => [['/', 104], ['/explore.html', 55], ['/index.html', 10], ['/privacy.html', 2]].map((x) => row([x[0]], [x[1]])),
    city: () => [['Brisbane', 19], ['Gold Coast', 14], ['Sydney', 12], ['Melbourne', 9], ['(not set)', 5], ['Auckland', 4]].map((x) => row([x[0]], [x[1]])),
    eventName: () => Object.entries(TAPS).flatMap(([n, v]) => [row([n, 'now'], v), ...(n === 'generate_lead' ? [row([n, 'before'], [3, 3])] : [])]),
    'eventName,contentId': () => ITEMS.map((x) => row([x[0], x[2]], [x[3]])),
    'eventName,pagePath': () => Object.entries(TAPS).flatMap(([n, [v]]) => { const e = Math.round(v * (ON_EXPLORE[n] || 0)); return [[n, '/', v - e], [n, '/explore.html', e]].filter((x) => x[2]).map((x) => row([x[0], x[1]], [x[2]])); }),
    'contentType,eventName,contentId': () => INSIDE.map((x) => row([x[1], x[0], x[2]], [x[3]])),
    'contentId,pagePath': () => [...HOME.map((x) => row([x[0], '/'], [x[1]])), ...GUIDE.map((x) => row([x[0], '/explore.html'], [x[1]]))],
  }[k]();
  const i = k.split(',').indexOf('eventName');
  return [{ rows: want && i >= 0 ? rows.filter((r) => want.includes(r.dimensionValues[i].value)) : rows }];
};

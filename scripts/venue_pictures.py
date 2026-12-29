#!/usr/bin/env python3
"""Puts each venue's picture on the homepage and in the Explore guide, from scripts/venue-pictures.json.

A venue with "venue_said_yes": true shows its own photo, social/<file>. Every other venue shows a free picture of
that kind of food, loaded from Unsplash, with a line saying that it is illustrative.
When a venue agrees: add its photo to social/, change false to true, run  python3 scripts/venue_pictures.py
Never add a venue's photo to this public folder before the venue has agreed.
"""
import html, json, os, re
V = json.load(open('scripts/venue-pictures.json', encoding='utf-8'))
E = lambda s: html.escape(s, quote=True)


def name(li): return html.unescape(re.search(r'<h3>(.*?)</h3>', li, re.S)[1]).replace('\u2019', "'").replace('\xa0', ' ')


def img(v):
    if v['venue_said_yes']:
        assert os.path.exists('social/' + v['real']['file']), 'add social/' + v['real']['file']
        return f'<img src="social/{v["real"]["file"]}" alt="{E(v["real"]["alt"])}" width="740" height="800" loading="lazy">'
    f = v['free']; at = lambda w, h: E(f'https://images.unsplash.com/photo-{f["id"]}?w={w}&h={h}&fit=crop{"&" + f["crop"] if f["crop"] else ""}&q=75&auto=format')
    return f'<img src="{at(740, 800)}" srcset="{at(480, 519)} 480w, {at(740, 800)} 740w" sizes="(max-width:760px) 50vw, 300px" alt="{E(f["alt"])}" width="740" height="800" loading="lazy">'


def credit(v): return 'Photo: ' + E(v['real']['credit']) if v['venue_said_yes'] else 'Illustrative picture, not taken at the venue. By ' + E(v['free']['by']) + ', Unsplash'


def explore(m):
    li, v = m[0], V.get(name(m[0]))
    if not v: return li
    li = re.sub(r'<img [^>]*>|<svg class="ico".*?</svg>', lambda _: img(v), li, count=1, flags=re.S).replace('class="see none"', 'class="see"', 1)
    li = re.sub(r'<p class="cr m"[^>]*>.*?</p>', '', li, flags=re.S)
    return li.replace('<p class="to">', f'<p class="cr m">{credit(v)}</p><p class="to">', 1)


def home(m):
    v = V.get(name(m[0])); return re.sub(r'<div class="none">.*?</div>|<img [^>]*>', lambda _: img(v), m[0], count=1, flags=re.S) if v else m[0]


x = open('explore.html', encoding='utf-8').read()
x = re.sub(r'<li class="tile" data-in.*?</li>', explore, x, flags=re.S)
open('explore.html', 'w', encoding='utf-8').write(x)
i = open('index.html', encoding='utf-8').read(); a = i.index('id="places"'); b = i.index('</ul>', a)
part = re.sub(r'<li>.*?</li>', home, i[a:b], flags=re.S); i = i[:a] + part + i[b:]
names = [name(l) for l in re.findall(r'<li>.*?</li>', part, re.S)]
own = ['@bellonigelato'] + [V[n]['real']['credit'] for n in names if n in V and V[n]['venue_said_yes']]
line = ('Photos: ' if len(own) > 1 else 'Photo: ') + ', '.join(map(E, own)) + ('. The other pictures are illustrative, from Unsplash' if any(n in V and not V[n]['venue_said_yes'] for n in names) else '')
i, n = re.subn(r'(<p class="m">)Photos?: [^<]*(</p></div>\n</section>)', lambda m: m[1] + line + m[2], i, count=1); assert n == 1
open('index.html', 'w', encoding='utf-8').write(i)
yes = sum(v['venue_said_yes'] for v in V.values()); print(yes, 'venues with their own photo,', len(V) - yes, 'with an illustrative picture')

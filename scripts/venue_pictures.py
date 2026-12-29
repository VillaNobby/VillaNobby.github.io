#!/usr/bin/env python3
"""Puts each venue's own Instagram photo on the homepage and in the Explore guide, from scripts/venue-pictures.json.

Each venue has: file (in social/), account (its Instagram), alt (what the photo shows), post (where the photo came from)
and use (who said it may be used, and when). To change a photo: replace the file, update the entry, then run
python3 scripts/venue_pictures.py  from the top folder. Only add a photo that the venue lets Villa Nobby use.
"""
import html, json, os, re
V = json.load(open('scripts/venue-pictures.json', encoding='utf-8'))
E = lambda s: html.escape(s, quote=True)


def name(li): return html.unescape(re.search(r'<h3>(.*?)</h3>', li, re.S)[1]).replace('\u2019', "'").replace('\xa0', ' ')


def img(v):
    assert os.path.exists('social/' + v['file']) and v['use'], v
    return f'<img src="social/{v["file"]}" alt="{E(v["alt"])}" width="740" height="800" loading="lazy">'


def link(acc): return f'<a href="https://www.instagram.com/{acc}/" target="_blank" rel="noopener">@{acc}</a>'


def explore(m):
    li, v = m[0], V.get(name(m[0]))
    if not v: return li
    li = re.sub(r'<img [^>]*>|<svg class="ico".*?</svg>', lambda _: img(v), li, count=1, flags=re.S).replace('class="see none"', 'class="see"', 1)
    li = re.sub(r'<p class="cr m"[^>]*>.*?</p>', '', li, flags=re.S)
    return li.replace('<p class="to">', f'<p class="cr m">Photo: {link(v["account"])}</p><p class="to">', 1)


def home(m):
    v = V.get(name(m[0])); return re.sub(r'<div class="none">.*?</div>|<img [^>]*>', lambda _: img(v), m[0], count=1, flags=re.S) if v else m[0]


x = open('explore.html', encoding='utf-8').read()
x = re.sub(r'<li class="tile" data-sub.*?</li>', explore, x, flags=re.S)
open('explore.html', 'w', encoding='utf-8').write(x)
i = open('index.html', encoding='utf-8').read(); a = i.index('id="places"'); b = i.index('</ul>', a)
part = re.sub(r'<li>.*?</li>', home, i[a:b], flags=re.S); i = i[:a] + part + i[b:]
names = [name(l) for l in re.findall(r'<li>.*?</li>', part, re.S)]
line = 'Photos: ' + ', '.join(map(link, ['bellonigelato'] + [V[n]['account'] for n in names if n in V]))
i, n = re.subn(r'(<p class="m">)Photos?: .*?(</p></div>\n</section>)', lambda m: m[1] + line + m[2], i, count=1); assert n == 1
open('index.html', 'w', encoding='utf-8').write(i)
print(x.count('class="cr m">Photo: <a'), 'credits in the guide,', len(V), 'venues;', names)

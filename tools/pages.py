"""Writes the site's HTML pages, sitemap.xml and robots.txt. Called by build.py.

Every page is a real HTML file with its own address, title and description, so
search engines and AI assistants can read it without running any script.
The words live in tools/templates/. Placeholders look like {{this}}.
"""
import json, os, re, shutil
from html import escape
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = os.path.join(ROOT, 'tools', 'templates')

def fill(template, /, **values):
    text = open(os.path.join(TPL, template + '.html'), encoding='utf-8').read()
    return re.sub(r'\{\{(\w+)\}\}', lambda m: str(values[m[1]]), text)

def plural(k, word):
    return f'{k} {word}{"" if k == 1 else "s"}'

def nav(current):
    links = [('Photography', '/photography'), ('Product', '/product'), ('Contact', '/product#contact')]
    items = ''.join(
        f'<a href="{href}"{" aria-current=" + chr(34) + "page" + chr(34) if label == current else ""}>{label}</a>'
        for label, href in links)
    return f'        <header class="topbar"><a href="/" class="brand">Suthan Theiven</a><nav aria-label="Main">{items}</nav></header>'

def write_pages(cfg, photos):
    site, base = cfg['site'], cfg['site']['url'].rstrip('/')
    name = site['name']
    types = {t['id']: t for t in cfg['types']}
    regions = {r['id']: r['label'] for r in cfg['regions']}
    trips = [dict(c, photos=[p['n'] for p in c['photos'] if p['n'] in photos]) for c in cfg['collections']]
    trips = [t for t in trips if t['photos']]
    listed = []   # every page's path, for the sitemap

    full = lambda n: '/' + quote(photos[n]['full'])
    sm, md = (lambda n: f'/images/sm/{n}.webp'), (lambda n: f'/images/md/{n}.webp')
    cap = lambda n: escape(photos[n]['caption'] or f'Photograph by {name}')
    # Width of each preview: they are sized by the long edge, so portraits are narrower
    def widths(n):
        w, h = photos[n]['w'], photos[n]['h']
        return round(480 * w / max(w, h)), w

    def srcset(n, big=False):
        a, b = widths(n)
        return f'{sm(n)} {a}w, {md(n)} {b}w' + (f', {full(n)} {b * 2}w' if big else '')

    def hero(n, sizes='100vw'):
        return (f'<img class="cover" src="{md(n)}" srcset="{srcset(n, True)}" sizes="{sizes}" '
                f'alt="{cap(n)}" fetchpriority="high">')

    person = {
        '@type': 'Person', '@id': base + '/#person', 'name': name, 'url': base + '/',
        'image': base + '/images/suthan-theiven.jpg', 'jobTitle': 'Staff Product Lead',
        'description': 'Software product leader, strategist and travel photographer.',
        'alumniOf': [{'@type': 'CollegeOrUniversity', 'name': 'Rotman School of Management, University of Toronto'},
                     {'@type': 'CollegeOrUniversity', 'name': 'University of Waterloo'}],
        'knowsAbout': ['Software product management', 'AI product management', 'Corporate strategy',
                       'Technology strategy', 'Management consulting', 'PM interview preparation', 'Product management coaching', 'Travel photography'],
        'sameAs': site['profiles'],
    }

    def page(path, title, description, body, body_class, graph, og_image='/images/og.jpg', head=''):
        url = base + path
        data = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('<', '\\u003c')
        html = fill('base', title=escape(title), description=escape(description), name=escape(name), url=url,
                    og_type='profile' if path == '/product' else 'website', og_image=base + og_image,
                    jsonld=data, head=head, body=body, body_class=body_class)
        folder = os.path.join(ROOT, *path.strip('/').split('/')) if path != '/' else ROOT
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(html)
        listed.append(path)

    # Start clean, so a renamed or removed trip doesn't leave its old page behind
    shutil.rmtree(os.path.join(ROOT, 'photography'), ignore_errors=True)

    count = len(photos)
    common = dict(photo_count=count, countries=site['countries'])

    # ---------- Home ----------
    # Old links looked like /#/c/angkor and /#/type/landscape. Send them to the new pages.
    old_links = '''    <script>
        (function () {
            var m = location.hash.match(/^#\\/(c|type)\\/([\\w-]+)/);
            if (m) location.replace('/photography/' + (m[1] === 'type' ? 'type/' : '') + m[2]);
            else if (location.hash === '#types' || location.hash === '#about') location.replace('/photography' + (location.hash === '#types' ? '#by-type' : '#about'));
            else if (location.hash === '#contact') location.replace('/product#contact');
        })();
    </script>'''
    page('/', f'{name}: product, strategy and photography',
         f'The home of {name}, Staff Product Lead at a big tech company and travel photographer. See product work, PM coaching, or {count} photographs.',
         fill('home', hero_img=hero(site['hero'], '(max-width: 800px) 100vw, 50vw'), **common), 'dark',
         [{'@type': 'WebSite', '@id': base + '/#website', 'url': base + '/', 'name': name, 'publisher': {'@id': base + '/#person'}}, person],
         head=old_links)

    # ---------- Photography ----------
    def trip_card(t):
        c = t['cover']
        return (f'                <a class="card" href="/photography/{t["id"]}" data-region="{t["region"]}">'
                f'<img src="{sm(c)}" srcset="{srcset(c)}" sizes="(max-width: 600px) 100vw, 400px" alt="{cap(c)}" '
                f'style="background:{photos[c]["color"]}" loading="lazy" decoding="async">'
                f'<div class="card-row"><h2>{escape(t["title"])}</h2><span>{plural(len(t["photos"]), "photo")}</span></div>'
                f'<p>{escape(t["subtitle"])}, {escape(t["years"])}</p></a>')

    by_type = {i: [n for t in trips for n in t['photos'] if photos[n]['type'] == i] for i in types}
    shown_types = [t for i, t in types.items() if by_type[i]]
    type_cover = lambda t: t['cover'] if t.get('cover') in photos else by_type[t['id']][0]

    def type_card(t):
        c = type_cover(t)
        return (f'                <a class="type-card" href="/photography/type/{t["id"]}">'
                f'<img src="{md(c)}" srcset="{srcset(c)}" sizes="(max-width: 900px) 100vw, 640px" alt="{cap(c)}" '
                f'style="background:{photos[c]["color"]}" loading="lazy" decoding="async"><div class="shade"></div>'
                f'<div class="type-row"><h2>{escape(t["label"])}</h2><span>{plural(len(by_type[t["id"]]), "photo")}</span></div></a>')

    chip = lambda i, label, on, k=None: (
        f'<button type="button" class="chip" data-filter="{i}" aria-pressed="{str(on).lower()}">{escape(label)}'
        + (f' <span>{k}</span>' if k is not None else '') + '</button>')
    page('/photography', f'{name}: travel and landscape photography',
         f'{count} photographs by {name} from {site["countries"]} countries, from the temples of Angkor to the canyons of Utah. Browse by place or by type.',
         fill('photography', nav=nav('Photography'), hero_img=hero(site['hero']),
              region_chips=chip('all', 'All', True) + ''.join(chip(r, l, False) for r, l in regions.items() if any(t['region'] == r for t in trips)),
              trip_cards='\n'.join(map(trip_card, trips)), type_cards='\n'.join(map(type_card, shown_types)), **common),
         'dark', [{'@type': 'CollectionPage', 'url': base + '/photography', 'name': f'Photography by {name}',
                   'author': {'@id': base + '/#person'},
                   'hasPart': [{'@type': 'ImageGallery', 'name': t['title'], 'url': f'{base}/photography/{t["id"]}'} for t in trips]}, person])

    # ---------- Albums: one page per trip and one per type ----------
    def album(path, heading, title, description, sub, cover, numbers, filters, key, nxt):
        tiles = '\n'.join(
            f'            <a class="tile" href="{full(n)}" data-md="{md(n)}" data-key="{photos[n][key]}" style="background:{photos[n]["color"]}">'
            f'<img src="{sm(n)}" srcset="{srcset(n)}" sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 440px" '
            f'width="{photos[n]["w"]}" height="{photos[n]["h"]}" alt="{cap(n)}" loading="{"eager" if i < 6 else "lazy"}" decoding="async"></a>'
            for i, n in enumerate(numbers))
        chips = '' if len(filters) < 2 else chip('all', 'All', True, len(numbers)) + ''.join(chip(i, l, False, k) for i, l, k in filters)
        gallery = {'@type': 'ImageGallery', 'url': base + path, 'name': f'{heading}, photographs by {name}',
                   'author': {'@id': base + '/#person'},
                   'image': [{'@type': 'ImageObject', 'contentUrl': base + full(n), 'thumbnailUrl': base + sm(n),
                              'caption': photos[n]['caption'], 'creator': {'@id': base + '/#person'}} for n in numbers]}
        page(path, title, description,
             fill('album', nav=nav('Photography'), hero_img=hero(cover), heading=escape(heading), sub=escape(sub), filters=chips,
                  tiles=tiles, next_label=nxt[0], next_title=escape(nxt[1]), next_href=nxt[2]),
             'dark', [gallery, person], og_image=full(cover))

    for i, t in enumerate(trips):
        n = trips[(i + 1) % len(trips)]
        counts = [(k, v['label'], sum(photos[x]['type'] == k for x in t['photos'])) for k, v in types.items()]
        k = plural(len(t['photos']), 'photo')
        album(f'/photography/{t["id"]}', t['title'], f'{t["title"]} photography by {name}',
              f'{k} of {t["title"]} by {name}: {t["subtitle"]}, {t["years"]}.',
              f'{t["subtitle"]}, {t["years"]}. {k}.', t['cover'], t['photos'], [c for c in counts if c[2]], 'type',
              ('Next collection', n['title'], f'/photography/{n["id"]}'))

    for i, t in enumerate(shown_types):
        n, nums = shown_types[(i + 1) % len(shown_types)], by_type[t['id']]
        counts = [(c['id'], c['title'], sum(photos[x]['collection'] == c['id'] for x in nums)) for c in trips]
        counts = [c for c in counts if c[2]]
        sub = f'{plural(len(nums), "photo")} across {plural(len(counts), "collection")}'
        album(f'/photography/type/{t["id"]}', t['label'], f'{t["label"]}: photography by {name}',
              f'{t["label"]} photographed by {name}. {sub}.', sub + '.', type_cover(t), nums, counts, 'collection',
              ('Next type', n['label'], f'/photography/type/{n["id"]}'))

    # ---------- Product ----------
    page('/product', f'{name}: AI product leader and strategist',
         f'{name} works in software product management, corporate strategy and technology strategy, and helps product managers with interviews, craft coaching and mentorship.',
         fill('product', nav=nav('Product'), email=escape(site['email']),
              band_img=f'<img class="cover" src="{md(site["band"])}" srcset="{srcset(site["band"], True)}" sizes="100vw" alt="{cap(site["band"])}" loading="lazy">'),
         'light', [{'@type': 'ProfilePage', 'url': base + '/product', 'name': f'{name}: AI product leader and strategist',
                    'mainEntity': {'@id': base + '/#person'}}, person])

    # ---------- For search engines ----------
    rows = ''.join(f'  <url><loc>{base}{escape(p)}</loc>'  '</url>\n' for p in listed)
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n')
    with open(os.path.join(ROOT, 'robots.txt'), 'w') as f:
        f.write(f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {base}/sitemap.xml\n')
    return len(listed)

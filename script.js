// Portfolio: loads photos.json once, then shows either the home page
// (collections grouped by region) or a gallery (one collection or one type).
// Grids use small WebP previews; the full-size photo only loads in the lightbox.
//
// Routes:  #/                 home
//          #/c/<collection>   one trip, e.g. #/c/angkor
//          #/type/<type>      every photo of one type, e.g. #/type/landscape

(() => {
    const $ = (id) => document.getElementById(id);
    const sm = (n) => `images/sm/${n}.webp`;
    const md = (n) => `images/md/${n}.webp`;
    const srcset = (n) => `${sm(n)} 480w, ${md(n)} 1200w`;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    let data = null;
    let current = [];   // photo numbers in the gallery now on screen, in order
    let lbIndex = -1;

    // ---------- Data ----------
    fetch('photos.json', { cache: 'no-cache' })  // always check for a newer list
        .then((r) => r.json())
        .then((json) => {
            data = json;
            data.byId = Object.fromEntries(data.collections.map((c) => [c.id, c]));
            renderHome();
            route();
        })
        .catch((err) => {
            console.error('Could not load photos.json', err);
            $('regions').innerHTML = '<p class="region">Photos could not be loaded. Please refresh the page.</p>';
        });

    const photo = (n) => data.photos[n];
    const plural = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;

    // ---------- Home ----------
    function renderHome() {
        const all = Object.values(data.photos);
        const countries = data.site.countries || 10; // set "countries" in tools/collections.json
        $('hero-sub').textContent = `${all.length} photographs from ${countries} countries.`;

        $('types').innerHTML = '<span class="chips-label">Browse by type</span>' + data.types.map((t) => {
            const k = all.filter((p) => p.type === t.id).length;
            return `<a class="chip" href="#/type/${t.id}">${esc(t.label)} <span class="n">${k}</span></a>`;
        }).join('');

        $('regions').innerHTML = data.regions.map((r) => {
            const cols = data.collections.filter((c) => c.region === r.id);
            if (!cols.length) return '';
            const total = cols.reduce((s, c) => s + c.photos.length, 0);
            return `
            <section class="region">
                <div class="region-head">
                    <h2>${esc(r.label)}</h2>
                    <span>${plural(cols.length, 'collection')} · ${plural(total, 'photo')}</span>
                </div>
                <div class="cards">
                    ${cols.map((c) => `
                    <a class="card" href="#/c/${c.id}">
                        <div class="card-img" style="background:${photo(c.cover).color}">
                            <img src="${sm(c.cover)}" srcset="${srcset(c.cover)}"
                                 sizes="(max-width: 600px) 100vw, 400px"
                                 alt="${esc(c.title)}" loading="lazy" decoding="async">
                        </div>
                        <div class="card-row">
                            <span class="card-title">${esc(c.title)}</span>
                            <span class="card-count">${plural(c.photos.length, 'photo')}</span>
                        </div>
                        <div class="card-sub">${esc(c.subtitle)} · ${esc(c.years)}</div>
                    </a>`).join('')}
                </div>
            </section>`;
        }).join('');
    }

    // ---------- Gallery ----------
    function showGallery({ title, sub, cover, back, photos, filters, next }) {
        const img = $('g-cover');
        img.src = md(cover);
        img.srcset = `${md(cover)} 1200w, ${photo(cover).full.replace(/ /g, '%20')} 2400w`;
        img.sizes = '100vw';
        img.alt = photo(cover).caption || title;
        $('g-title').textContent = title;
        $('g-sub').textContent = sub;
        $('g-back').textContent = back.label;
        $('g-back').href = back.href;

        // Filter chips (types within a trip, or trips within a type)
        let active = 'all';
        const chips = $('g-filters');
        const draw = () => {
            const list = active === 'all' ? photos : photos.filter((n) => filters.match(n, active));
            drawGrid(list);
            chips.innerHTML = filters.options.length < 2 ? '' :
                [{ id: 'all', label: 'All', k: photos.length }, ...filters.options].map((o) =>
                    `<button class="chip${o.id === active ? ' active' : ''}" data-f="${o.id}" type="button">
                        ${esc(o.label)} <span class="n">${o.k}</span></button>`).join('');
        };
        chips.onclick = (e) => {
            const b = e.target.closest('[data-f]');
            if (b) { active = b.dataset.f; draw(); }
        };
        draw();

        const nl = $('g-next');
        nl.href = next.href;
        nl.innerHTML = `<small>${esc(next.label)}</small><strong>${esc(next.title)} →</strong>`;
    }

    function drawGrid(list) {
        current = list;
        $('g-grid').innerHTML = list.map((n, i) => {
            const p = photo(n);
            return `<button class="tile" type="button" data-i="${i}" style="background:${p.color}"
                        aria-label="Open ${esc(p.caption || 'photo')}">
                        <img src="${sm(n)}" srcset="${srcset(n)}"
                             sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 440px"
                             width="${p.w}" height="${p.h}" alt="${esc(p.caption)}"
                             loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">
                    </button>`;
        }).join('');
        $('g-grid').querySelectorAll('img').forEach((img) => {
            if (img.complete) img.classList.add('loaded');
            else img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
        });
    }

    $('g-grid').addEventListener('click', (e) => {
        const t = e.target.closest('.tile');
        if (t) openLightbox(+t.dataset.i);
    });

    function collectionView(c) {
        const idx = data.collections.indexOf(c);
        const nextC = data.collections[(idx + 1) % data.collections.length];
        const region = data.regions.find((r) => r.id === c.region);
        const typeCounts = data.types
            .map((t) => ({ id: t.id, label: t.label, k: c.photos.filter((n) => photo(n).type === t.id).length }))
            .filter((t) => t.k > 0);
        showGallery({
            title: c.title,
            sub: `${c.subtitle} · ${c.years} · ${plural(c.photos.length, 'photo')}`,
            cover: c.cover,
            back: { label: `← ${region ? region.label : 'All collections'}`, href: '#/' },
            photos: c.photos,
            filters: { options: typeCounts, match: (n, f) => photo(n).type === f },
            next: { label: 'Next collection', title: nextC.title, href: `#/c/${nextC.id}` },
        });
        document.title = `${c.title} | Suthan Theiven Photography`;
    }

    function typeView(t) {
        const photos = data.collections.flatMap((c) => c.photos).filter((n) => photo(n).type === t.id);
        const tIdx = data.types.indexOf(t);
        const nextT = data.types[(tIdx + 1) % data.types.length];
        const options = data.collections
            .map((c) => ({ id: c.id, label: c.title, k: photos.filter((n) => photo(n).collection === c.id).length }))
            .filter((o) => o.k > 0);
        showGallery({
            title: t.label,
            sub: `${plural(photos.length, 'photo')} across ${plural(options.length, 'collection')}`,
            cover: photos[0],
            back: { label: '← All collections', href: '#/' },
            photos,
            filters: { options, match: (n, f) => photo(n).collection === f },
            next: { label: 'Next type', title: nextT.label, href: `#/type/${nextT.id}` },
        });
        document.title = `${t.label} | Suthan Theiven Photography`;
    }

    // ---------- Router ----------
    function route() {
        if (!data) return;
        closeLightbox();
        const h = location.hash;
        const m = h.match(/^#\/(c|type)\/([\w-]+)/);
        let found = null;
        if (m && m[1] === 'c') found = data.byId[m[2]] && (() => collectionView(data.byId[m[2]]));
        if (m && m[1] === 'type') {
            const t = data.types.find((x) => x.id === m[2]);
            found = t && (() => typeView(t));
        }
        $('view-home').hidden = !!found;
        $('view-gallery').hidden = !found;
        if (found) {
            found();
            window.scrollTo(0, 0);
        } else {
            document.title = 'Suthan Theiven | Photography';
            const target = h.length > 1 && !h.startsWith('#/') && document.getElementById(h.slice(1));
            if (target) target.scrollIntoView();
            else if (h === '#/' || h === '') window.scrollTo(0, 0);
        }
    }
    window.addEventListener('hashchange', route);

    // ---------- Lightbox ----------
    const lb = $('lightbox');
    const lbImg = $('lb-img');
    let lastFocus = null;

    function setLightbox(i) {
        const n = current.length;
        lbIndex = (i + n) % n;
        const p = photo(current[lbIndex]);
        // Show the medium preview straight away (likely cached), then swap in the
        // full-size original on big screens once it has downloaded.
        lbImg.removeAttribute('srcset');
        lbImg.src = md(p.n);
        lbImg.alt = p.caption;
        if (window.innerWidth * (window.devicePixelRatio || 1) > 1400) {
            const full = new Image();
            const want = lbIndex;
            full.onload = () => { if (lbIndex === want) lbImg.src = full.src; };
            full.src = p.full.replace(/ /g, '%20');
        }
        $('lb-cap').textContent = p.caption;
        $('lb-count').textContent = `${lbIndex + 1} of ${n}`;
        // Warm up the neighbours so next/previous feel instant
        [lbIndex + 1, lbIndex - 1].forEach((j) => { new Image().src = md(current[(j + n) % n]); });
    }

    function openLightbox(i) {
        lastFocus = document.activeElement;
        lb.hidden = false;
        document.body.style.overflow = 'hidden';
        setLightbox(i);
        $('lb-close').focus();
    }

    function closeLightbox() {
        if (lb.hidden) return;
        lb.hidden = true;
        document.body.style.overflow = '';
        lbIndex = -1;
        if (lastFocus) lastFocus.focus();
    }

    $('lb-close').addEventListener('click', closeLightbox);
    $('lb-prev').addEventListener('click', () => setLightbox(lbIndex - 1));
    $('lb-next').addEventListener('click', () => setLightbox(lbIndex + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
    document.addEventListener('keydown', (e) => {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') setLightbox(lbIndex - 1);
        if (e.key === 'ArrowRight') setLightbox(lbIndex + 1);
    });

    // Swipe left/right on phones
    let touchX = null;
    lb.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) setLightbox(lbIndex + (dx < 0 ? 1 : -1));
        touchX = null;
    });

    // ---------- Top bar turns solid after the hero ----------
    const bar = $('topbar');
    const onScroll = () => bar.classList.toggle('solid', window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
})();

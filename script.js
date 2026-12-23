// Small behaviours on top of finished HTML pages. Each part runs only on pages
// that have it, and every page can be read without this file.

(() => {
    const $ = (id) => document.getElementById(id);

    // ---------- Photography page: by place / by type ----------
    const tabs = $('tabs');
    if (tabs) {
        const show = (view) => {
            $('by-place').hidden = view !== 'place';
            $('by-type').hidden = view !== 'type';
            tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
        };
        const fromHash = () => show(location.hash === '#by-type' ? 'type' : 'place');
        tabs.hidden = false;
        tabs.addEventListener('click', (e) => {
            const b = e.target.closest('[data-view]');
            if (!b) return;
            history.replaceState(null, '', b.dataset.view === 'type' ? '#by-type' : location.pathname);
            show(b.dataset.view);
        });
        window.addEventListener('hashchange', fromHash);
        fromHash();
    }

    // ---------- Filter chips ----------
    function setUpChips(box, apply) {
        if (!box || !box.children.length) return;
        box.hidden = false;
        box.addEventListener('click', (e) => {
            const b = e.target.closest('[data-filter]');
            if (!b) return;
            box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === b));
            apply(b.dataset.filter);
        });
    }
    setUpChips($('regions'), (f) => {
        document.querySelectorAll('.card').forEach((c) => { c.hidden = f !== 'all' && c.dataset.region !== f; });
    });
    setUpChips($('filters'), (f) => {
        document.querySelectorAll('.tile').forEach((t) => { t.hidden = f !== 'all' && t.dataset.key !== f; });
    });

    // ---------- Lightbox ----------
    const lb = $('lightbox');
    if (lb) {
        const lbImg = $('lb-img');
        let current = [];   // the photos on screen now, in order
        let index = -1;
        let lastFocus = null;

        const set = (i) => {
            const n = current.length;
            index = (i + n) % n;
            const tile = current[index];
            const caption = tile.querySelector('img').alt;
            // Show the medium preview straight away (likely cached), then swap in the
            // full-size original on big screens once it has downloaded.
            lbImg.src = tile.dataset.md;
            lbImg.alt = caption;
            if (window.innerWidth * (window.devicePixelRatio || 1) > 1400) {
                const full = new Image();
                full.onload = () => { if (current[index] === tile) lbImg.src = full.src; };
                full.src = tile.href;
            }
            $('lb-cap').textContent = caption;
            $('lb-count').textContent = `${index + 1} of ${n}`;
            // Warm up the neighbours so next/previous feel instant
            [index + 1, index - 1].forEach((j) => { new Image().src = current[(j + n) % n].dataset.md; });
        };
        const close = () => {
            lb.hidden = true;
            document.body.style.overflow = '';
            index = -1;
            if (lastFocus) lastFocus.focus();
        };

        $('grid').addEventListener('click', (e) => {
            const tile = e.target.closest('.tile');
            if (!tile || e.metaKey || e.ctrlKey || e.shiftKey) return;   // let people open a photo in a new tab
            e.preventDefault();
            current = [...document.querySelectorAll('.tile:not([hidden])')];
            lastFocus = tile;
            lb.hidden = false;
            document.body.style.overflow = 'hidden';
            set(current.indexOf(tile));
            $('lb-close').focus();
        });
        $('lb-close').addEventListener('click', close);
        $('lb-prev').addEventListener('click', () => set(index - 1));
        $('lb-next').addEventListener('click', () => set(index + 1));
        lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
        document.addEventListener('keydown', (e) => {
            if (lb.hidden) return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowLeft') set(index - 1);
            if (e.key === 'ArrowRight') set(index + 1);
            if (e.key === 'Tab') {   // keep keyboard focus inside the viewer
                const btns = [...lb.querySelectorAll('button')];
                const at = btns.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
                e.preventDefault();
                btns[(at + btns.length) % btns.length].focus();
            }
        });

        // Swipe left/right on phones
        let touchX = null;
        lb.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
        lb.addEventListener('touchend', (e) => {
            if (touchX === null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) set(index + (dx < 0 ? 1 : -1));
            touchX = null;
        });
    }

    // ---------- Contact form ----------
    const form = $('contact-form');
    if (form) {
        const status = $('form-status');
        const button = form.querySelector('button[type=submit]');
        const ask = () => { $('ask').textContent = form.querySelector('[name=topic]:checked').dataset.ask; };

        // Links like /product?topic=photography#contact pick the topic for you
        const wanted = new URLSearchParams(location.search).get('topic');
        form.querySelectorAll('[name=topic]').forEach((r) => {
            if (r.dataset.key === wanted) r.checked = true;
            r.addEventListener('change', ask);
        });
        ask();
        document.querySelectorAll('[data-topic]').forEach((a) => a.addEventListener('click', () => {
            form.querySelector(`[data-key=${a.dataset.topic}]`).checked = true;
            ask();
        }));

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(form));
            button.disabled = true;
            status.textContent = 'Sending…';
            let result = 0;
            try {
                const r = await fetch(form.action, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data),
                });
                result = r.status;
            } catch { /* offline or blocked: handled below */ }
            button.disabled = false;

            if (result === 200) {
                form.reset();
                ask();
                status.textContent = 'Thanks, your message is in my inbox. I’ll reply by email.';
                return;
            }
            if (result === 400) {
                status.textContent = 'Please check your name, email address and message, then send again.';
                return;
            }
            // The email service isn't available: hand the message to the visitor's
            // own email app, and keep what they wrote on the page.
            const mail = `mailto:${form.dataset.email}?subject=${encodeURIComponent(`${data.topic}: message from ${data.name}`)}&body=${encodeURIComponent(data.message)}`;
            status.textContent = 'This hasn’t been sent yet. Please send it from your email app: ';
            const link = document.createElement('a');
            link.href = mail;
            link.textContent = `write to ${form.dataset.email}`;
            status.append(link);
            location.href = mail;
        });
    }
})();

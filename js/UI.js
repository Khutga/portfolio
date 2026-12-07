import gsap from 'gsap';

// The page is one scrolling document: hero, then the content column. This
// renders the sections, keeps the section menu in sync with the scroll
// position, and runs the screenshot lightbox.
export class UI {
    constructor(sections) {
        this.wrapper = document.querySelector('.content-wrapper');
        this.navLinks = Array.from(document.querySelectorAll('.site-nav-links a'));
        this.render(sections);
        this.watchSections();
        this.initLightbox();
        this.initRails();

        // Hide images that fail to load instead of showing a broken icon.
        document.addEventListener('error', (e) => {
            const t = e.target;
            if (t && t.tagName === 'IMG' && t.classList.contains('tool-icon')) t.style.display = 'none';
        }, true);
    }

    render(sections) {
        if (!this.wrapper) return;
        this.wrapper.innerHTML = '';
        for (const { id, content } of sections) {
            const section = document.createElement('section');
            section.id = id;
            section.className = 'onepage-section';
            section.setAttribute('aria-label', content.header);
            section.innerHTML = content.body;
            this.wrapper.appendChild(section);
        }
        // The browser tried to jump to #projects etc. before the sections
        // existed; do it now that they do.
        const target = location.hash && document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
    }

    // Marks the menu link of the section that fills the middle of the screen.
    watchSections() {
        if (!('IntersectionObserver' in window)) return;
        const setCurrent = (id) => {
            for (const a of this.navLinks) {
                if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'true');
                else a.removeAttribute('aria-current');
            }
        };
        const io = new IntersectionObserver((entries) => {
            for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
        }, { rootMargin: '-45% 0px -50% 0px' });
        this.wrapper.querySelectorAll('.onepage-section').forEach((s) => io.observe(s));
    }

    // Arrow buttons next to the Projects heading scroll the row one card at a
    // time, and grey out at either end.
    initRails() {
        for (const rail of document.querySelectorAll('.project-rail')) {
            const section = rail.closest('.onepage-section');
            const buttons = section ? Array.from(section.querySelectorAll('.rail-btn')) : [];
            if (!buttons.length) continue;
            const step = () => {
                const card = rail.querySelector('.project-card');
                const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
                return card ? card.getBoundingClientRect().width + gap : rail.clientWidth * 0.8;
            };
            const update = () => {
                const max = rail.scrollWidth - rail.clientWidth - 2;
                for (const b of buttons) b.disabled = b.dataset.dir === '-1' ? rail.scrollLeft <= 2 : rail.scrollLeft >= max;
            };
            for (const b of buttons) {
                b.addEventListener('click', () => {
                    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    rail.scrollBy({ left: Number(b.dataset.dir) * step(), behavior: smooth ? 'smooth' : 'auto' });
                });
            }
            rail.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
            window.addEventListener('resize', update);
            update();
        }
    }

    initLightbox() {
        const lightbox = document.getElementById('image-lightbox');
        if (!lightbox || !this.wrapper) return;

        const img = lightbox.querySelector('img');
        const prevBtn = lightbox.querySelector('.lightbox-prev');
        const nextBtn = lightbox.querySelector('.lightbox-next');
        const counter = lightbox.querySelector('.lightbox-counter');
        let images = [];
        let index = 0;
        let returnFocus = null;

        const show = (i) => {
            index = (i + images.length) % images.length;
            img.src = images[index].src;
            img.alt = images[index].alt;
            const many = images.length > 1;
            counter.textContent = many ? `${index + 1} / ${images.length}` : '';
            prevBtn.hidden = nextBtn.hidden = !many;
        };

        const open = (target) => {
            const group = target.closest('.project-media');
            // data-full: the large version (covers are shown at 1200 px in the page).
            const srcOf = (el) => el.dataset.full || el.currentSrc || el.src;
            images = Array.from((group || target.parentElement).querySelectorAll('.project-img'))
                .map((el) => ({ src: srcOf(el), alt: el.alt }));
            returnFocus = target;
            show(Math.max(0, images.findIndex((im) => im.alt === target.alt && im.src === srcOf(target))));
            document.documentElement.classList.add('lightbox-open');
            gsap.set(lightbox, { display: 'flex', opacity: 0 });
            gsap.to(lightbox, { opacity: 1, duration: 0.25 });
            gsap.fromTo(img, { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'power3.out' });
            lightbox.focus({ preventScroll: true });
        };

        const close = () => {
            if (lightbox.style.display !== 'flex') return;
            gsap.to(lightbox, {
                opacity: 0,
                duration: 0.2,
                onComplete: () => {
                    lightbox.style.display = 'none';
                    img.removeAttribute('src');
                    document.documentElement.classList.remove('lightbox-open');
                    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
                }
            });
        };

        this.wrapper.addEventListener('click', (e) => {
            if (e.target.classList.contains('project-img')) open(e.target);
        });
        this.wrapper.addEventListener('keydown', (e) => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('project-img')) {
                e.preventDefault();
                open(e.target);
            }
        });

        lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
        prevBtn.addEventListener('click', () => show(index - 1));
        nextBtn.addEventListener('click', () => show(index + 1));
        document.addEventListener('keydown', (e) => {
            if (lightbox.style.display !== 'flex') return;
            if (e.key === 'ArrowLeft') show(index - 1);
            if (e.key === 'ArrowRight') show(index + 1);
            if (e.key === 'Escape') close();
        });
    }
}

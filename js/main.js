import * as THREE from 'three';
import gsap from 'gsap';
import { SceneManager } from './SceneManager.js';
import { Background } from './Background.js';
import { Diamond } from './Diamond.js';
import { UI } from './UI.js';
import { About } from './About.js';
import { Skills } from './Skills.js';
import { Projects } from './Projects.js';
import { Contact } from './Contact.js';

// reCAPTCHA v3 site key (public by design; the secret lives in config.php).
const RECAPTCHA_SITE_KEY = '6LdYPVosAAAAABR9SpfZdem6jkRJwESVBEgft29w';

const SECTIONS = [
    { id: 'about', content: About },
    { id: 'skills', content: Skills },
    { id: 'projects', content: Projects },
    { id: 'contact', content: Contact },
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const smoothstep = (t) => t * t * (3 - 2 * t);

// The 3D layer: a fixed canvas behind the page. The stone sits in the middle
// of the opening screen; scrolling glides it into the column left of the
// content (on desktop). It can be spun by dragging and glints when tapped.
class Scene3D {
    constructor() {
        this.sm = new SceneManager();
        this.background = new Background(this.sm.scene);
        this.diamond = new Diamond(this.sm.scene);
        this.canvas = this.sm.renderer.domElement;
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.clock = new THREE.Clock();
        this.lastScrollY = window.scrollY;
        this.drag = null;
        this.reduced = reducedMotion.matches;
        reducedMotion.addEventListener?.('change', (e) => { this.reduced = e.matches; });
        // Phones / weak devices: this scene is decorative, 30 fps looks the
        // same and uses about half the GPU time and battery.
        this.minFrameMs = this.sm.isLite ? 1000 / 30 : 0;
        this.lastFrame = 0;

        this.bindEvents();
        this.animate();
    }

    bindEvents() {
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            // Scrolling gives the stone a little turn, in the scroll direction.
            if (!this.reduced) this.diamond.nudge((y - this.lastScrollY) * 0.00025);
            this.lastScrollY = y;
        }, { passive: true });

        window.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            const x = e.clientX / window.innerWidth - 0.5;
            const y = e.clientY / window.innerHeight - 0.5;
            this.background.updateMousePosition(x, y);
            this.diamond.tilt.x = 0.3 + y * 0.4;
            this.diamond.tilt.z = x * 0.4;
            if (!this.drag) this.canvas.style.cursor = this.overStone(e) ? 'grab' : '';
        });

        // Drag the stone to spin it. Only presses that start on the stone
        // count, and the canvas allows vertical panning, so on phones a swipe
        // up still scrolls the page.
        this.canvas.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || !this.overStone(e)) return;
            this.drag = { x: e.clientX, t: performance.now(), moved: 0 };
            try { this.canvas.setPointerCapture(e.pointerId); } catch { /* keep dragging without capture */ }
            this.canvas.style.cursor = 'grabbing';
        });
        this.canvas.addEventListener('pointermove', (e) => {
            if (!this.drag) return;
            const now = performance.now();
            const dx = e.clientX - this.drag.x;
            this.diamond.drag(dx, (now - this.drag.t) / 1000);
            this.drag.moved += Math.abs(dx);
            this.drag.x = e.clientX;
            this.drag.t = now;
        });
        const end = (e) => {
            if (!this.drag) return;
            if (e.type === 'pointerup' && this.drag.moved < 6) this.diamond.pulse();
            this.drag = null;
            this.canvas.style.cursor = '';
        };
        this.canvas.addEventListener('pointerup', end);
        this.canvas.addEventListener('pointercancel', end);
    }

    overStone(e) {
        if (this.progress() > 0.5) return false;
        this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.sm.camera);
        return this.diamond.hitTest(this.raycaster);
    }

    // 0 on the opening screen, 1 once the content has taken over.
    progress() {
        return Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.85)));
    }

    // Everything compiled and drawn once, so the first visible frames don't stutter.
    async ready() {
        const { renderer, scene, camera } = this.sm;
        try {
            if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
        } catch (e) { console.warn(e); }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }

    // The one orchestrated moment: the stone grows in with a spin.
    intro() {
        if (this.reduced) return;
        gsap.fromTo(this.diamond, { introScale: 0.001 }, { introScale: 1, duration: 1.8, delay: 0.45, ease: 'expo.out' });
        gsap.delayedCall(0.45, () => { this.diamond.rotationSpeed = 0.22; });
    }

    animate = () => {
        requestAnimationFrame(this.animate);
        const now = performance.now();
        if (this.minFrameMs && now - this.lastFrame < this.minFrameMs - 1) return;
        this.lastFrame = now;
        const dt = Math.min(this.clock.getDelta(), 0.05);

        const mobile = this.sm.isMobile;
        // On phones the content column is opaque and full-width: once it covers
        // the screen there is nothing to draw.
        if (mobile && window.scrollY > window.innerHeight * 1.05) return;

        const p = smoothstep(this.progress());
        if (mobile) {
            this.diamond.layout.x = 0;
            this.diamond.layout.scale = 1;
        } else {
            this.diamond.layout.x = this.sm.worldXAt(-0.8) * p;
            this.diamond.layout.scale = 1 - 0.38 * p;
        }

        if (!this.reduced) this.background.update(dt);
        this.diamond.update(dt, !this.reduced);
        this.sm.render();
    };
}

let recaptchaPromise = null;

// reCAPTCHA is only fetched once someone heads for the form, so most
// visitors never download Google's script.
function loadRecaptcha() {
    if (recaptchaPromise) return recaptchaPromise;
    recaptchaPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.id = 'recaptcha-script';
        script.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
        script.async = true;
        script.onload = () => window.grecaptcha.ready(() => resolve(window.grecaptcha));
        script.onerror = () => {
            recaptchaPromise = null;
            reject(new Error('recaptcha'));
        };
        document.head.appendChild(script);
    });
    return recaptchaPromise;
}

// Bound once, at render time, so the form works however the visitor got
// to it (crystal face, menu, deep link or just scrolling down).
function bindContactForm() {
    const form = document.getElementById('contactForm');
    if (!form) return;

    const btn = form.querySelector('#sendBtn');
    const status = form.querySelector('#formStatus');
    const fields = {
        name: form.querySelector('#formName'),
        email: form.querySelector('#formEmail'),
        message: form.querySelector('#formMessage'),
    };
    const gotcha = form.querySelector('input[name="_gotcha"]');

    const setStatus = (kind, text) => {
        status.textContent = text;
        status.dataset.kind = kind;
    };

    // Start fetching reCAPTCHA as soon as the visitor touches the form.
    form.addEventListener('focusin', () => { loadRecaptcha().catch(() => {}); }, { once: true });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (gotcha && gotcha.value !== '') return;

        const data = {
            name: fields.name.value.trim(),
            email: fields.email.value.trim(),
            message: fields.message.value.trim(),
        };
        for (const el of Object.values(fields)) el.removeAttribute('aria-invalid');
        const missing = Object.keys(data).filter((k) => !data[k]);
        if (missing.length) {
            missing.forEach((k) => fields[k].setAttribute('aria-invalid', 'true'));
            fields[missing[0]].focus();
            setStatus('error', 'Fill in your name, email and message.');
            return;
        }
        if (!fields.email.checkValidity()) {
            fields.email.setAttribute('aria-invalid', 'true');
            fields.email.focus();
            setStatus('error', 'Enter a valid email address, like name@example.com.');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Sending…';
        setStatus('', '');

        try {
            let grecaptcha;
            try {
                grecaptcha = await loadRecaptcha();
            } catch {
                throw new Error('The spam check could not load. Check your connection, or email me directly.');
            }
            const token = await grecaptcha.execute(RECAPTCHA_SITE_KEY, { action: 'submit' });

            let result;
            try {
                const response = await fetch('./contact.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...data, recaptcha_token: token }),
                });
                result = await response.json();
            } catch {
                throw new Error("Couldn't reach the server. Check your connection and try again, or email me directly.");
            }

            if (!result || !result.success) {
                throw new Error((result && result.message) || 'The message could not be sent. Try again, or email me directly.');
            }
            setStatus('success', "Message sent. I'll reply to the email address you entered.");
            form.reset();
        } catch (err) {
            setStatus('error', err.message);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Send message';
        }
    });
}

// three.js needs WebGL 2. Without it (old devices, GPU blocklists, some
// privacy setups) the page simply runs without the 3D layer.
function hasWebGL2() {
    try {
        return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'));
    } catch (e) {
        return false;
    }
}

function revealPage(scene) {
    const preloader = document.getElementById('preloader');
    if (preloader) {
        gsap.to(preloader, {
            opacity: 0, duration: 0.9, delay: 0.3, ease: 'power2.inOut',
            onComplete: () => preloader.remove()
        });
    }
    if (scene) scene.intro();
    setTimeout(() => document.body.classList.add('is-ready'), scene && !scene.reduced ? 700 : 0);
}

async function start() {
    document.body.classList.add('has-intro');
    new UI(SECTIONS);
    bindContactForm();

    // The compact section menu appears once the opening screen is scrolled past.
    // The opening text fades as the stone glides across it.
    const root = document.documentElement;
    const onScroll = () => {
        const y = window.scrollY;
        const h = window.innerHeight;
        document.body.classList.toggle('is-scrolled', y > h * 0.6);
        root.style.setProperty('--hero-fade', Math.max(0, 1 - y / (h * 0.45)).toFixed(3));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    let scene = null;
    if (hasWebGL2()) {
        try {
            scene = new Scene3D();
            await Promise.race([scene.ready(), new Promise((r) => setTimeout(r, 6000))]);
        } catch (e) {
            console.error(e);
            document.querySelector('canvas.scene')?.remove();
            scene = null;
        }
    }
    if (!scene) document.body.classList.add('no-webgl');
    revealPage(scene);
}

window.addEventListener('dragstart', (e) => {
    if (e.target.tagName === 'IMG') e.preventDefault();
});

start();

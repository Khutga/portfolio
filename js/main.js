import * as THREE from 'three';
import gsap from 'gsap';
import { SceneManager } from './SceneManager.js';
import { Background } from './Background.js';
import { Crystal, CRYSTAL_HEIGHT } from './Crystal.js';
import { AppWall } from './AppWall.js';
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

const WALL_Z = -3;  // the wall of app screens sits behind the crystal

// The 3D layer of the opening screen: a tilted wall of real app screens and a
// quartz crystal floating in front of it as a lens. The crystal follows the
// mouse (or drifts by itself on touch); screens near it light up and are bent
// through the glass. Clicking a screen jumps to that project.
class Scene3D {
    constructor() {
        this.sm = new SceneManager();
        const { scene } = this.sm;
        this.background = new Background(scene);
        this.wall = new AppWall(scene);
        this.crystal = new Crystal(scene, { lite: this.sm.isLite });
        this.canvas = this.sm.renderer.domElement;
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.crystalNdc = new THREE.Vector3();
        this.clock = new THREE.Clock();
        this.time = 0;
        this.lastScrollY = window.scrollY;
        // Where the crystal is heading (in -1..1 of the free area) and whether
        // a mouse is steering it; touch screens get a slow drift instead.
        this.aim = { x: 0.35, y: 0, steered: false, lastMove: 0 };
        this.pos = new THREE.Vector3(0.5, -0.2, 0);
        this.reduced = reducedMotion.matches;
        reducedMotion.addEventListener?.('change', (e) => { this.reduced = e.matches; });
        this.minFrameMs = this.sm.isLite ? 1000 / 30 : 0;
        this.lastFrame = 0;

        // Small label that follows the pointer over a screen: which app it is.
        this.tip = document.createElement('div');
        this.tip.className = 'wall-tip';
        this.tip.setAttribute('aria-hidden', 'true');
        document.body.appendChild(this.tip);

        this.layout();
        window.addEventListener('resize', () => requestAnimationFrame(() => this.layout()));
        this.bindEvents();
        this.animate();
    }

    // Fit the wall and the crystal to the screen's shape.
    layout() {
        const portrait = window.innerWidth / window.innerHeight < 0.9;
        const at0 = this.sm.halfSizeAt(0);
        this.portrait = portrait;
        this.wall.group.position.set(0, portrait ? 0.4 : 0.15, WALL_Z);
        this.wall.group.scale.setScalar(portrait ? 0.62 : 1);
        this.crystal.size = (at0.h * 2 * (portrait ? 0.38 : 0.58)) / CRYSTAL_HEIGHT;
        this.roam = { x: at0.w * (portrait ? 0.45 : 0.62), y: at0.h * (portrait ? 0.3 : 0.24) };
    }

    bindEvents() {
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            if (!this.reduced) this.crystal.nudge((y - this.lastScrollY) * 0.004);
            this.lastScrollY = y;
            this.hideTip();
        }, { passive: true });

        window.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            this.aim.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.aim.y = -((e.clientY / window.innerHeight) * 2 - 1);
            this.aim.steered = true;
            this.aim.lastMove = this.time;
            this.background.updateMousePosition(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);

            const target = e.target === this.canvas ? this.targetAt(e) : null;
            this.wall.hovered = target && target.card ? target.card : null;
            this.canvas.style.cursor = target ? 'pointer' : '';
            if (target && target.card) this.showTip(e, target.card.userData.title);
            else this.hideTip();
        });

        // Click the crystal: a spin and a glint. Click a screen: go to that project.
        this.canvas.addEventListener('click', (e) => {
            const target = this.targetAt(e);
            if (!target) return;
            if (target.crystal) this.crystal.pulse();
            else document.getElementById(`project-${target.card.userData.project}`)
                ?.scrollIntoView({ behavior: this.reduced ? 'auto' : 'smooth', block: 'start', inline: 'start' });
        });
    }

    // What is under the pointer: the crystal first (it is in front), then a screen.
    targetAt(e) {
        if (!this.ready || window.scrollY > window.innerHeight * 0.5) return null;
        this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.sm.camera);
        if (this.crystal.hitTest(this.raycaster)) return { crystal: true };
        const card = this.wall.hitTest(this.raycaster);
        return card ? { card } : null;
    }

    showTip(e, text) {
        if (this.tip.textContent !== text) this.tip.textContent = text;
        this.tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`;
        this.tip.classList.add('is-visible');
    }

    hideTip() {
        this.tip.classList.remove('is-visible');
    }

    async load() {
        await Promise.race([this.wall.load(), new Promise((r) => setTimeout(r, 5000))]);
        const { renderer, scene, camera } = this.sm;
        try {
            if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
        } catch (e) { console.warn(e); }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        this.ready = true;
    }

    // The one orchestrated moment: the screens come up column by column and
    // the crystal grows into place in front of them.
    intro() {
        if (this.reduced) {
            this.wall.intro = 1;
            return;
        }
        gsap.to(this.wall, { intro: 1, duration: 2.2, delay: 0.25, ease: 'power2.out' });
        gsap.fromTo(this.crystal, { intro: 0.55 }, { intro: 1, duration: 2, delay: 0.4, ease: 'expo.out' });
        this.crystal.extraSpin = 2.5;
    }

    animate = () => {
        requestAnimationFrame(this.animate);
        const now = performance.now();
        if (this.minFrameMs && now - this.lastFrame < this.minFrameMs - 1) return;
        this.lastFrame = now;
        const dt = Math.min(this.clock.getDelta(), 0.05);
        this.time += dt;

        // The scene only lives on the opening screen; once it's scrolled away
        // there is nothing to draw.
        if (window.scrollY > window.innerHeight * 1.02) return;

        const animate = !this.reduced;
        if (animate) {
            // Without a mouse (or after 4 s idle) the crystal drifts on its own,
            // a slow figure-of-eight across the wall.
            let ax = this.aim.x, ay = this.aim.y;
            if (!this.aim.steered || this.time - this.aim.lastMove > 4) {
                ax = Math.sin(this.time * 0.23) * 0.85;
                ay = Math.sin(this.time * 0.37) * 0.6;
            }
            const k = 1 - Math.exp(-dt * 2.2);
            this.pos.x += (ax * this.roam.x - this.pos.x) * k;
            this.pos.y += (ay * this.roam.y + Math.sin(this.time * 1.3) * 0.04 - this.pos.y) * k;
            this.background.update(dt);
        }
        this.crystal.group.position.copy(this.pos);
        this.crystal.update(dt, animate);
        this.crystalNdc.copy(this.pos).project(this.sm.camera);
        this.wall.update(dt, this.sm.camera, this.crystalNdc, animate);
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
            await Promise.race([scene.load(), new Promise((r) => setTimeout(r, 7000))]);
        } catch (e) {
            console.error(e);
            document.querySelector('canvas.scene')?.remove();
            scene = null;
        }
    }
    document.body.classList.add(scene ? 'has-webgl' : 'no-webgl');
    revealPage(scene);
}

window.addEventListener('dragstart', (e) => {
    if (e.target.tagName === 'IMG') e.preventDefault();
});

start();

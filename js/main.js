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
        // a mouse or finger is steering it; otherwise it drifts on its own,
        // nudged by tilting the phone.
        this.aim = { x: 0.35, y: 0, steered: false, lastMove: 0 };
        this.tilt = { x: 0, y: 0, base: null };
        this.pos = new THREE.Vector3(0.5, -0.2, 0);
        this.reduced = reducedMotion.matches;
        reducedMotion.addEventListener?.('change', (e) => { this.reduced = e.matches; });
        this.minFrameMs = this.sm.isLite ? 1000 / 30 : 0;
        this.lastFrame = 0;
        this.perf = { frames: 0, time: 0, steps: 0 };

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
        const portrait = this.sm.camera.aspect < 0.9;
        const at0 = this.sm.halfSizeAt(0);
        this.portrait = portrait;
        this.wall.group.position.set(0, portrait ? 0.4 : 0.15, WALL_Z);
        this.wall.group.scale.setScalar(portrait ? 0.62 : 1);
        this.crystal.size = (at0.h * 2 * (portrait ? 0.38 : 0.58)) / CRYSTAL_HEIGHT;
        this.roam = { x: at0.w * (portrait ? 0.62 : 0.62), y: at0.h * (portrait ? 0.32 : 0.24) };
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

        // Touch: the crystal follows the finger while it is on the scene
        // (vertical swipes still scroll the page; the canvas allows pan-y).
        const touchAim = (e) => {
            if (e.pointerType === 'mouse') return;
            this.aim.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.aim.y = -((e.clientY / window.innerHeight) * 2 - 1);
            this.aim.steered = true;
            this.aim.lastMove = this.time;
        };
        this.canvas.addEventListener('pointerdown', touchAim);
        this.canvas.addEventListener('pointermove', touchAim);

        // Tilting the phone nudges the crystal and the stars. Measured from how
        // the phone was held at first, slowly re-centring, so any grip works.
        // (Android sends this freely; iOS would need a permission prompt.)
        window.addEventListener('deviceorientation', (e) => {
            if (e.beta == null || e.gamma == null) return;
            const t = this.tilt;
            if (!t.base) t.base = { b: e.beta, g: e.gamma };
            t.base.b += (e.beta - t.base.b) * 0.01;
            t.base.g += (e.gamma - t.base.g) * 0.01;
            const clamp = (v) => Math.max(-1, Math.min(1, v));
            t.x = clamp((e.gamma - t.base.g) / 20);
            t.y = clamp(-(e.beta - t.base.b) / 20);
            this.background.updateMousePosition(t.x * 0.4, -t.y * 0.4);
        });

        // Click the crystal: a spin and a glint. Click a screen: go to that project.
        // On phones a tap on a screen does nothing (too easy to hit by accident
        // while scrolling); only a mouse click opens the project.
        let lastPointer = 'mouse';
        this.canvas.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType; });
        this.canvas.addEventListener('click', (e) => {
            const target = this.targetAt(e);
            if (!target) return;
            if (target.card && lastPointer !== 'mouse') return;
            if (target.crystal) this.crystal.pulse();
            else document.getElementById(`project-${target.card.userData.project}`)
                ?.scrollIntoView({ behavior: this.reduced ? 'auto' : 'smooth', block: 'start', inline: 'start' });
        });
    }

    // What is under the pointer: the crystal first (it is in front), then a screen.
    targetAt(e) {
        if (!this.ready || window.scrollY > window.innerHeight * 0.5) return null;
        const { w, h } = this.sm.viewSize();
        this.pointer.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);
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

    // If the device can't keep up (under ~22 fps), draw fewer pixels: up to
    // two steps down in resolution, so motion stays smooth on slower phones.
    adaptQuality(dt) {
        const p = this.perf;
        if (!this.ready || p.steps >= 2) return;
        p.frames++;
        p.time += dt;
        if (p.time < 2) return;
        if (p.frames / p.time < 22) {
            const r = this.sm.renderer;
            p.steps++;
            r.setPixelRatio(Math.max(0.75, r.getPixelRatio() * 0.75));
            r.transmissionResolutionScale = Math.max(0.35, r.transmissionResolutionScale * 0.7);
            const { w, h } = this.sm.viewSize();
            r.setSize(w, h, false);
        }
        p.frames = 0;
        p.time = 0;
    }

    animate = () => {
        requestAnimationFrame(this.animate);
        const now = performance.now();
        if (this.minFrameMs && now - this.lastFrame < this.minFrameMs - 1) return;
        this.lastFrame = now;
        const dt = Math.min(this.clock.getDelta(), 0.05);
        // "Reduce motion" (also switched on by battery savers and "Remove
        // animations" on many phones) slows the scene rather than freezing it.
        const mdt = this.reduced ? dt * 0.6 : dt;
        this.time += mdt;

        // The scene only lives on the opening screen; once it's scrolled away
        // there is nothing to draw.
        if (window.scrollY > window.innerHeight * 1.02) return;

        // Without a mouse or finger (or after 4 s idle) the crystal drifts on
        // its own, a figure-of-eight across the wall (livelier on phones),
        // plus whatever the phone's tilt adds.
        let ax = this.aim.x, ay = this.aim.y;
        if (!this.aim.steered || this.time - this.aim.lastMove > 4) {
            const sp = this.portrait ? 1.7 : 1;
            const clamp = (v) => Math.max(-1, Math.min(1, v));
            ax = clamp(Math.sin(this.time * 0.23 * sp) * 0.85 + this.tilt.x * 0.7);
            ay = clamp(Math.sin(this.time * 0.37 * sp) * 0.6 + this.tilt.y * 0.7);
        }
        const k = 1 - Math.exp(-dt * 2.2);
        this.pos.x += (ax * this.roam.x - this.pos.x) * k;
        this.pos.y += (ay * this.roam.y + Math.sin(this.time * 1.3) * 0.04 - this.pos.y) * k;
        this.background.update(mdt);

        this.crystal.group.position.copy(this.pos);
        this.crystal.update(mdt, true);
        this.crystalNdc.copy(this.pos).project(this.sm.camera);
        this.wall.update(mdt, this.sm.camera, this.crystalNdc, true);
        this.adaptQuality(dt);
        this.sm.render();
    };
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

    // The compact section menu appears once the opening screen is scrolled past.
    // The opening text fades as the stone glides across it.
    // Only toggles the class when it changes and sets the fade on the hero
    // alone, so scrolling doesn't restyle the whole page each frame.
    const hero = document.querySelector('.hero');
    let scrolled = null;
    const onScroll = () => {
        const y = window.scrollY;
        const h = window.innerHeight;
        if (scrolled !== y > h * 0.6) document.body.classList.toggle('is-scrolled', (scrolled = y > h * 0.6));
        if (y > h) return;
        hero?.style.setProperty('--hero-fade', Math.max(0, 1 - y / (h * 0.45)).toFixed(3));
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

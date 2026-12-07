import * as THREE from 'three';
import gsap from 'gsap';
import { SceneManager } from './SceneManager.js';
import { Background } from './Background.js';
import { Diamond } from './Diamond.js';
import { UI } from './UI.js';
import { Effects } from './Effects.js';
import { Skills } from './Skills.js';
import { Contact } from './Contact.js';
import { Projects } from './Projects.js';
import { About } from './About.js';

const SECTIONS = {
    'Face_About': About,
    'Face_Experience': Skills,
    'Face_Projects': Projects,
    'Face_Contact': Contact
};

// reCAPTCHA v3 site key (public by design; the secret lives in config.php).
const RECAPTCHA_SITE_KEY = '6LdYPVosAAAAABR9SpfZdem6jkRJwESVBEgft29w';

class DiamondPortfolio {
    constructor() {
        this.sceneManager = new SceneManager();
        this.background = new Background(this.sceneManager.scene);
        this.diamond = new Diamond(this.sceneManager.scene);
        this.ui = new UI();
        // The intro hides the landing text until the scene is ready (see CSS).
        document.body.classList.add('has-intro');

        this.isSplitView = false;
        this.isLoaded = false;
        this.hoveredObject = null;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.clock = new THREE.Clock();
        this.tiltTarget = { x: 0.3, z: 0 };
        this._downPos = null;
        this._downTime = 0;

        this.init();

        window.addEventListener('dragstart', (e) => {
            if (e.target.tagName === 'IMG') {
                e.preventDefault();
                return false;
            }
        });
    }

    init() {
        this.ui.setCloseCallback(() => this.resetView());
        this.ui.setMenuCallback((faceId) => this.handleMenuNavigation(faceId));
        this._suppressHash = false;
        this._pendingHash = (window.location.hash || '').replace('#', '').toLowerCase();
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('hashchange', () => this.handleHashChange());
        window.addEventListener('keydown', (e) => this.onKeyDown(e));
        const canvas = this.sceneManager.renderer.domElement;
        // Only left-button / single-touch taps on the canvas count as clicks.
        // Dragging to orbit (left-drag) must NOT trigger a diamond click and
        // must NOT start a text selection (blue "Touch here" highlight).
        canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        this.contentMap = SECTIONS;

        this.ui.onScrollPower = (power) => {
            const targetSpeed = Math.min(0.15, power * 0.05);

            gsap.to(this.diamond, {
                rotationSpeed: targetSpeed,
                duration: 0.2,
                overwrite: true,
                onComplete: () => {
                    gsap.to(this.diamond, {
                        rotationSpeed: 0.01,
                        duration: 0.2,
                        ease: "power2.out",
                        overwrite: true
                    });
                }
            });
        };
        this.ui.renderOnePageContent(this.contentMap);
        this.ui.initLightbox();
        bindContactForm();

        // Phone / weak-device frame budget: this scene is decorative, 30 fps looks
        // the same and uses roughly half the GPU time and battery.
        this._minFrameMs = this.sceneManager.isLite ? 1000 / 30 : 0;
        this._lastFrame = 0;

        // Honour the OS "reduce motion" setting: keep the decorative scene still.
        this._reducedMotion = this.prefersReducedMotion();
        const motionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
        if (motionQuery && motionQuery.addEventListener) {
            motionQuery.addEventListener('change', (e) => { this._reducedMotion = e.matches; });
        }

        this.animate();
        this.startLoading();
    }

    // Nothing is downloaded for the scene any more (the stone is generated in
    // code), so "loading" is: label font ready, shaders compiled, first frame.
    async startLoading() {
        const bar = document.querySelector('.loader-bar');
        if (bar) bar.style.transform = 'scaleX(0.35)';
        const safety = setTimeout(() => this.finishLoading(), 8000);
        try {
            await this.diamond.ready;
            if (bar) bar.style.transform = 'scaleX(0.7)';
            const { renderer, scene, camera } = this.sceneManager;
            if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        } catch (e) {
            console.warn(e);
        }
        clearTimeout(safety);
        if (bar) bar.style.transform = 'scaleX(1)';
        this.finishLoading();
    }

    finishLoading() {
        if (this.isLoaded) return;
        const preloader = document.getElementById('preloader');
        if (this.diamond && this.diamond.warmUp) {
            try { this.diamond.warmUp(); } catch (e) { console.warn(e); }
        }

        if (Effects.warmUp) {
            try { Effects.warmUp(this.sceneManager.scene); } catch (e) { console.warn(e); }
        }

        if (this.diamond && this.raycaster) {
            try {
                this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.sceneManager.camera);
                this.raycaster.intersectObjects(this.diamond.getChildren());
            } catch (e) { console.warn(e); }
        }

        const pending = (this._pendingHash || (window.location.hash || '').replace('#', '').toLowerCase());
        this._pendingHash = '';
        const deepLinkFace = pending ? this.hashToFace(pending) : '';
        this.playIntro(!deepLinkFace && !this._reducedMotion);

        // Allow clicks only after everything is ready, and stop the
        // fading preloader from eating / blocking pointer events.
        this.isLoaded = true;
        if (preloader) preloader.style.pointerEvents = 'none';

        gsap.to(preloader, {
            opacity: 0,
            duration: 1,
            delay: 0.5,
            ease: "power2.inOut",
            onComplete: () => {
                preloader.style.display = 'none';
            }
        });

        // Deep link: seyidzade.sbs/#projects etc. opens right after load.
        if (deepLinkFace) setTimeout(() => this.triggerSection(deepLinkFace), 900);
    }

    // The one orchestrated moment: as the loader fades, the stone grows in
    // with a spin and the landing text follows (CSS staggers it on .is-ready).
    playIntro(animate) {
        const delay = 0.45;
        setTimeout(() => document.body.classList.add('is-ready'), animate ? 700 : 0);
        if (!animate) {
            this.diamond.rotationSpeed = 0.002;
            return;
        }
        const scale = this.diamond.diamondGroup.scale;
        gsap.fromTo(scale, { x: 0.001, y: 0.001, z: 0.001 },
            { x: this.diamond.baseScale, y: this.diamond.baseScale, z: this.diamond.baseScale, duration: 1.8, delay, ease: 'expo.out' });
        gsap.fromTo(this.diamond, { rotationSpeed: 0.22 },
            { rotationSpeed: 0.002, duration: 2.6, delay, ease: 'power3.out', overwrite: true });
    }

    faceToHash(faceName) {
        const map = { 'Face_About': 'about', 'Face_Experience': 'skills', 'Face_Projects': 'projects', 'Face_Contact': 'contact' };
        return map[faceName] || '';
    }

    hashToFace(hash) {
        const map = { 'about': 'Face_About', 'skills': 'Face_Experience', 'experience': 'Face_Experience', 'projects': 'Face_Projects', 'contact': 'Face_Contact' };
        return map[(hash || '').toLowerCase()] || '';
    }

    setHash(faceName) {
        const h = this.faceToHash(faceName);
        if (!h) return;
        if ((window.location.hash || '').replace('#', '') === h) return;
        this._suppressHash = true;
        window.location.hash = h;
        setTimeout(() => { this._suppressHash = false; }, 50);
    }

    handleHashChange() {
        if (this._suppressHash) return;
        const hash = (window.location.hash || '').replace('#', '').toLowerCase();
        if (!hash) {
            if (this.isSplitView) this.resetView(true);
            return;
        }
        const face = this.hashToFace(hash);
        if (!face) return;
        if (!this.isLoaded) {
            this._pendingHash = hash;
            return;
        }
        if (this.isSplitView) {
            this.ui.scrollToSection(face);
            this.ui.highlightItem(face);
        } else {
            this.triggerSection(face);
        }
    }

    onKeyDown(event) {
        if (event.key === 'Escape') {
            // Lightbox has its own Escape handler in UI.js — let it close first.
            const lightbox = document.getElementById('image-lightbox');
            if (lightbox && lightbox.style.display === 'flex') return;
            if (this.isSplitView) this.resetView();
        }
    }

    handleMenuNavigation(faceName) {
        if (this.isSplitView) {
            this.setHash(faceName);
            this.ui.scrollToSection(faceName);
            this.ui.highlightItem(faceName);
            setTimeout(() => this.ui.initLightbox(), 500);

            gsap.to(this.diamond, {
                rotationSpeed: 0.15,
                duration: 0.5,
                overwrite: true,
                onComplete: () => {
                    gsap.to(this.diamond, {
                        rotationSpeed: 0.01,
                        duration: 1,
                        overwrite: true
                    });
                }
            });

        } else {
            this.triggerSection(faceName);
        }
    }

    triggerSection(faceName) {
        this.diamond.alignFaceToCamera(faceName, (targetMesh) => {
            if (!targetMesh) return;
            const hitPoint = new THREE.Vector3();
            targetMesh.getWorldPosition(hitPoint);

            this.handleDiamondClick(targetMesh, hitPoint);
        });
    }

    clearHover() {
        document.body.style.cursor = 'default';
        if (this.hoveredObject) {
            Effects.hoverEffect(this.hoveredObject, false);
            this.hoveredObject = null;
        }
    }

    onMouseMove(event) {
        const target = event.target;
        if (target && target.closest && (target.closest('#side-panel') || target.closest('.nav-menu'))) {
            this.clearHover();
            return;
        }
        if (this.isSplitView) {
            this.clearHover();
            return;
        }

        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.sceneManager.camera);

        const hovered = this.isLoaded ? this.sectionAt(this.raycaster) : null;

        if (hovered) {
            document.body.style.cursor = 'pointer';

            if (this.hoveredObject !== hovered.object) {
                if (this.hoveredObject) Effects.hoverEffect(this.hoveredObject, false);

                this.hoveredObject = hovered.object;
                Effects.hoverEffect(this.hoveredObject, true);
            }
        } else {
            this.clearHover();
        }

        const x = (event.clientX / window.innerWidth) - 0.5;
        const y = (event.clientY / window.innerHeight) - 0.5;

        this.background.updateMousePosition(x, y);

        // Tilt via lerp in animate() instead of a new gsap tween per mousemove
        this.tiltTarget.x = 0.3 + (y * 0.4);
        this.tiltTarget.z = x * 0.4;
    }

    pick(clientX, clientY) {
        const rect = this.sceneManager.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.sceneManager.camera);
        const target = this.sectionAt(this.raycaster);
        if (target) {
            this.handleDiamondClick(target.object, target.point);
            return true;
        }
        return false;
    }

    // Front-most surface under the ray. A section facet opens its section; any
    // other part of the stone opens the section facet nearest to that point.
    sectionAt(raycaster) {
        const hit = raycaster.intersectObjects(this.diamond.getChildren(), false)[0];
        if (!hit) return null;
        if (this.contentMap[hit.object.name]) return { object: hit.object, point: hit.point };
        const nearest = this.diamond.nearestSection(hit.point);
        return nearest ? { object: nearest, point: hit.point } : null;
    }

    onPointerDown(event) {
        // Left button / touch only. Ignore right & middle buttons entirely.
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        this._downPos = { x: event.clientX, y: event.clientY };
        this._downTime = performance.now();
        // Kill any blue text-selection highlight the moment user presses.
        if (window.getSelection) {
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0 && !sel.isCollapsed) sel.removeAllRanges();
        }
    }

    onPointerUp(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (!this._downPos) return;
        if (!this.isLoaded || this.isSplitView) {
            this._downPos = null;
            return;
        }
        const dx = event.clientX - this._downPos.x;
        const dy = event.clientY - this._downPos.y;
        const dist = Math.hypot(dx, dy);
        const dt = performance.now() - this._downTime;
        this._downPos = null;
        // If user dragged (orbiting the cosmos), it's NOT a click.
        if (dist > 6 || dt > 500) return;
        this.pick(event.clientX, event.clientY);
    }


    handleDiamondClick(object, hitPoint) {
        const name = object.name;
        if (!this.contentMap[name]) return;
        if (this.sceneManager.controls) {
            this.sceneManager.controls.enabled = false;
        }
        this.setHash(name);
        const hintElement = document.getElementById('interaction-hint');
        if (hintElement) {
            hintElement.style.opacity = '0';
            setTimeout(() => { hintElement.style.display = 'none'; }, 500);
        }

        this.isSplitView = true;
        document.body.classList.add('is-reading');

        if (this.hoveredObject) {
            Effects.hoverEffect(this.hoveredObject, false);
            this.hoveredObject = null;
        }

        if (window.innerWidth > 768) {
            this.ui.openMenu();
        }

        this.ui.highlightItem(name);

        Effects.enterSplitView(
            this.diamond,
            this.background.laserLight,
            hitPoint,
            this.ui,
            name,
            this.background.sunMesh.position,
            this.sceneManager.scene,
            this.sceneManager.camera,
            this.sceneManager.controls
        );

        setTimeout(() => {
            this.ui.initLightbox();
        }, 1200);

    }

    resetView(skipHash = false) {
        if (!this.isSplitView) return;
        if (this.sceneManager.controls) {
            this.sceneManager.controls.enabled = true;
        }
        this.isSplitView = false;
        document.body.classList.remove('is-reading');

        if (!skipHash && window.location.hash) {
            try {
                history.pushState(null, '', window.location.pathname + window.location.search);
            } catch (e) {
                this._suppressHash = true;
                window.location.hash = '';
                setTimeout(() => { this._suppressHash = false; }, 50);
            }
        }

        this.ui.clearHighlights();

        // Restore hint on close.
        const hintElement = document.getElementById('interaction-hint');
        if (hintElement) {
            hintElement.style.display = 'flex';
            requestAnimationFrame(() => { hintElement.style.opacity = '1'; });
        }

        Effects.leaveSplitView(
            this.diamond,
            this.ui,
            this.sceneManager.controls,
            this.sceneManager.camera,
            this.isMobileView() ? 4.5 : 2.5
        );
    }

    isMobileView() {
        return window.innerWidth < 768;
    }

    prefersReducedMotion() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    animate = () => {
        this._raf = requestAnimationFrame(this.animate);

        const now = performance.now();
        if (this._minFrameMs && now - this._lastFrame < this._minFrameMs - 1) return;
        this._lastFrame = now;

        const deltaTime = Math.min(this.clock.getDelta(), 0.05);

        // On phones the panel is full-screen, so the canvas is invisible: skip the
        // render entirely while reading instead of drawing behind the panel.
        if (this.isSplitView && this.isMobileView()) return;

        if (!this._reducedMotion) {
            // Frame-rate independent smoothing (this is 0.08/frame at 60 fps).
            const smooth = 1 - Math.exp(-deltaTime * 5.2);
            const rot = this.diamond.diamondGroup.rotation;
            rot.x += (this.tiltTarget.x - rot.x) * smooth;
            rot.z += (this.tiltTarget.z - rot.z) * smooth;

            if (this.diamond) this.diamond.rotate(deltaTime);
            if (this.background) {
                // Jet keeps flying even with the menu open (stars stay calm while reading).
                if (!this.isSplitView) this.background.update(deltaTime);
                else this.background.updateAmbient(deltaTime);
            }
        }
        this.sceneManager.controls.update();
        this.diamond.updateLabels(this.sceneManager.camera);
        this.sceneManager.render();
    }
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
// privacy setups) show the content as an ordinary page instead of nothing.
function hasWebGL2() {
    try {
        return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'));
    } catch (e) {
        return false;
    }
}

function startStaticPage() {
    document.body.classList.add('no-webgl', 'is-reading', 'is-ready');
    const preloader = document.getElementById('preloader');
    if (preloader) preloader.remove();
    const ui = new UI();
    ui.setMenuCallback((id) => { ui.scrollToSection(id); ui.highlightItem(id); });
    ui.renderOnePageContent(SECTIONS);
    ui.openPanel();
    ui.initLightbox();
    bindContactForm();
    const face = { about: 'Face_About', skills: 'Face_Experience', projects: 'Face_Projects', contact: 'Face_Contact' }[
        (location.hash || '').slice(1).toLowerCase()];
    if (face) setTimeout(() => ui.scrollToSection(face), 50);
}

if (hasWebGL2()) {
    try {
        new DiamondPortfolio();
    } catch (e) {
        console.error(e);
        document.querySelector('canvas')?.remove();
        startStaticPage();
    }
} else {
    startStaticPage();
}


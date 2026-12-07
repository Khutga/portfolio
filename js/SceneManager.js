import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isLiteMode } from './device.js';

// Fixed, full-screen WebGL canvas behind the page. The camera never moves;
// the crystal itself turns and travels as the page scrolls.
export class SceneManager {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.isLite = isLiteMode();

        const isMobile = window.innerWidth < 768;
        this.renderer = new THREE.WebGLRenderer({
            antialias: !this.isLite && !isMobile,
            alpha: false,
            powerPreference: this.isLite ? 'low-power' : 'high-performance',
            stencil: false
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isLite ? 1.25 : 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x05060a, 1);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.6;
        this.renderer.domElement.className = 'scene';
        this.renderer.domElement.setAttribute('aria-hidden', 'true');
        document.body.prepend(this.renderer.domElement);

        this.camera.position.z = isMobile ? 4.5 : 2.5;

        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment()).texture;
        pmremGenerator.dispose();

        this._lastW = window.innerWidth;
        this._lastH = window.innerHeight;

        // Mobile browsers fire resize on every address-bar show/hide; coalesce
        // them into one rAF so we never rebuild the drawing buffer mid-scroll.
        let resizeRaf = 0;
        window.addEventListener('resize', () => {
            if (resizeRaf) return;
            resizeRaf = requestAnimationFrame(() => {
                resizeRaf = 0;
                this.onWindowResize();
            });
        });
    }

    get isMobile() {
        return this._lastW < 768;
    }

    onWindowResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w === this._lastW && h === this._lastH) return;
        this._lastW = w;
        this._lastH = h;

        this.camera.aspect = w / h;
        this.camera.position.z = w < 768 ? 4.5 : 2.5;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }

    // World-space x at depth `z` that sits at screen-space x `ndcX` (-1..1).
    worldXAt(ndcX, z = 0) {
        const depth = this.camera.position.z - z;
        const halfWidth = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * depth * this.camera.aspect;
        return ndcX * halfWidth;
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}

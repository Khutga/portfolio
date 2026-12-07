import * as THREE from 'three';

// An original ship, cut like the crystal: a hexagonal hull that tapers to a
// blade nose, a raised spine, two engine pods and a fin, in dark metal with
// fine mint edges. It orbits the stone on a tilted path, passing in front of
// and behind the glass, and its engine trail draws the ring around it.

const LENGTH = 9;            // model units, nose at +z
const SIZE = 0.045;          // model units -> world units at the stone's resting size
const ORBIT_RADIUS = 0.92;   // in units of the stone's resting size (girdle = 1)
const ORBIT_SECONDS = 16;    // one lap
const TRAIL_POINTS = 90;
const TRAIL_ARC = Math.PI * 1.3; // how much of the orbit the glowing trail covers

const hullMaterial = () => new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    metalness: 0.85,
    roughness: 0.42,
    envMapIntensity: 0.9,
    flatShading: true
});

const edgeMaterial = () => new THREE.LineBasicMaterial({
    color: 0x7ff5e1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
});

function piece(geometry, material, edges, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), edges);
    mesh.add(lines);
    return mesh;
}

function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(230,255,250,1)');
    g.addColorStop(0.25, 'rgba(127,245,225,0.85)');
    g.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
}

export class Ship {
    constructor(scene, { trails = true } = {}) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.model = new THREE.Group();
        this.group.add(this.model);
        this.engines = [];
        this.trails = [];
        this.angle = Math.random() * Math.PI * 2;
        this.flicker = 0;

        this.build();
        // Tilted orbit plane, so the ship dips behind the stone and rises in front.
        this.orbitTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.26, 0, -0.14));
        this._pos = new THREE.Vector3();
        this._next = new THREE.Vector3();
        this._emit = new THREE.Vector3();
        this._center = new THREE.Vector3();

        if (trails) this.createTrails();
        scene.add(this.group);
    }

    orbitPoint(angle, center, size, out) {
        const r = ORBIT_RADIUS * size;
        out.set(Math.cos(angle) * r, 0, -Math.sin(angle) * r).applyQuaternion(this.orbitTilt);
        return out.add(center);
    }

    build() {
        const hull = hullMaterial();
        const edges = edgeMaterial();
        const hex = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 6, 1);

        // Main hull: hexagonal, flattened, tapering to a blade at the nose.
        // Cylinders stand on Y; rotate them to lie along Z (top -> +z).
        const along = [Math.PI / 2, 0, 0];
        this.model.add(piece(hex(0.04, 1.0, LENGTH * 0.62), hull, edges, [0, 0, LENGTH * 0.12], [1.45, 1, 0.42], along));
        this.model.add(piece(hex(1.0, 0.86, LENGTH * 0.26), hull, edges, [0, 0, -LENGTH * 0.32], [1.45, 1, 0.42], along));
        // Command spine along the top of the hull.
        this.model.add(piece(new THREE.OctahedronGeometry(1, 0), hull, edges, [0, 0.42, -LENGTH * 0.2], [0.32, 0.36, 2.1]));
        // Dorsal fin.
        this.model.add(piece(new THREE.OctahedronGeometry(1, 0), hull, edges, [0, 0.78, -LENGTH * 0.33], [0.06, 0.55, 0.8]));
        // Engine pods on short struts.
        for (const side of [-1, 1]) {
            this.model.add(piece(new THREE.OctahedronGeometry(1, 0), hull, edges, [side * 1.75, -0.1, -LENGTH * 0.27], [0.26, 0.26, 1.7]));
            this.model.add(piece(new THREE.BoxGeometry(1, 1, 1), hull, edges, [side * 1.2, -0.06, -LENGTH * 0.27], [0.9, 0.06, 0.7]));
        }

        // Engine glows at the stern: main drive plus the two pods.
        const tex = glowTexture();
        const sternZ = -LENGTH * 0.45;
        const engineSpots = [
            [0, 0, sternZ - 0.1, 2.4],
            [-1.75, -0.1, -LENGTH * 0.27 - 1.75, 1.3],
            [1.75, -0.1, -LENGTH * 0.27 - 1.75, 1.3]
        ];
        for (const [x, y, z, s] of engineSpots) {
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9
            }));
            sprite.position.set(x, y, z);
            sprite.scale.set(s, s, 1);
            this.model.add(sprite);
            this.engines.push(sprite);
        }
    }

    createTrails() {
        for (const engine of this.engines.slice(0, 1)) {
            const positions = new Float32Array(TRAIL_POINTS * 3);
            const colors = new Float32Array(TRAIL_POINTS * 3);
            for (let i = 0; i < TRAIL_POINTS; i++) {
                const b = (i / (TRAIL_POINTS - 1)) ** 2; // tail dark -> head bright
                colors[i * 3] = 0.5 * b;
                colors[i * 3 + 1] = 0.96 * b;
                colors[i * 3 + 2] = 0.88 * b;
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({
                vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false
            }));
            line.frustumCulled = false;
            this.scene.add(line);
            this.trails.push({ engine, line, positions });
        }
    }

    // `center` and `size` follow the stone: it moves and shrinks as the page scrolls.
    update(dt, center, size) {
        this.angle += (dt / ORBIT_SECONDS) * Math.PI * 2;
        this.orbitPoint(this.angle, center, size, this._pos);
        this.orbitPoint(this.angle + 0.05, center, size, this._next);
        this.group.position.copy(this._pos);
        this.group.lookAt(this._next);
        this.model.scale.setScalar(SIZE * size);
        // Bank into the turn, towards the stone.
        this.model.rotation.z = -0.35;

        this.flicker += dt * 18;
        const f = 0.78 + Math.sin(this.flicker) * 0.12;
        for (const e of this.engines) e.material.opacity = f;

        // The trail is drawn along the orbit itself (not from past positions),
        // so it stays a smooth arc at any frame rate and while the page scrolls.
        const lag = 0.32 / ORBIT_RADIUS; // start just behind the engines
        for (const t of this.trails) {
            const p = t.positions;
            for (let i = 0; i < TRAIL_POINTS; i++) {
                const k = 1 - i / (TRAIL_POINTS - 1); // 1 at the tail, 0 at the head
                this.orbitPoint(this.angle - lag - k * TRAIL_ARC, center, size, this._emit).toArray(p, i * 3);
            }
            t.line.geometry.attributes.position.needsUpdate = true;
        }
    }
}

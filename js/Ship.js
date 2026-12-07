import * as THREE from 'three';

// An original capital ship, cut like the crystal: a long hexagonal hull that
// tapers to a blade nose, a raised command spine, two engine pods on struts
// and a dorsal fin, all flat-shaded dark metal with fine mint edges. It makes
// a slow pass across the sky behind the stone, leaving faint engine trails.

const LENGTH = 9;           // model units, nose at +z
const SCALE = 1.7;          // world size multiplier
const PASS_SECONDS = 95;    // one crossing
const TRAIL_POINTS = 80;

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
    constructor(scene, { trails = true, compact = false } = {}) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.model = new THREE.Group();
        this.group.add(this.model);
        this.engines = [];
        this.trails = [];
        this.progress = 0.18 + Math.random() * 0.3;
        this.flicker = 0;

        this.build();
        // Phones see a narrow slice of the sky: fly smaller and higher there.
        this.model.scale.setScalar(compact ? SCALE * 0.7 : SCALE);
        const lift = compact ? 12 : 0;

        // Straight pass, high and far behind the crystal, ends well off-screen
        // so the wrap-around jump is never seen.
        this.path = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-130, 13 + lift, -46),
            new THREE.Vector3(-40, 11 + lift, -42),
            new THREE.Vector3(40, 9.5 + lift, -42),
            new THREE.Vector3(130, 8 + lift, -46)
        ]);
        this._pos = new THREE.Vector3();
        this._tan = new THREE.Vector3();
        this._look = new THREE.Vector3();
        this._emit = new THREE.Vector3();

        if (trails) this.createTrails();
        this.update(0);
        scene.add(this.group);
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
        for (const engine of this.engines) {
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
                vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false
            }));
            line.frustumCulled = false;
            this.scene.add(line);
            this.trails.push({ engine, line, positions, seeded: false });
        }
    }

    update(dt) {
        this.progress += dt / PASS_SECONDS;
        if (this.progress > 1) {
            this.progress -= 1;
            for (const t of this.trails) t.seeded = false; // no streak across the sky on wrap
        }
        const pos = this.path.getPointAt(this.progress, this._pos);
        const tan = this.path.getTangentAt(this.progress, this._tan).normalize();
        this.group.position.copy(pos);
        this.group.lookAt(this._look.copy(pos).add(tan));
        // A slight, slow roll so the facets catch the light as it passes.
        this.model.rotation.z = Math.sin(this.progress * Math.PI * 2) * 0.12;

        this.flicker += dt * 18;
        const f = 0.78 + Math.sin(this.flicker) * 0.12;
        for (const e of this.engines) e.material.opacity = f;

        if (!this.trails.length) return;
        this.group.updateMatrixWorld();
        for (const t of this.trails) {
            this._emit.setFromMatrixPosition(t.engine.matrixWorld);
            const p = t.positions;
            if (!t.seeded) {
                for (let i = 0; i < TRAIL_POINTS; i++) this._emit.toArray(p, i * 3);
                t.seeded = true;
            } else {
                p.copyWithin(0, 3);
                this._emit.toArray(p, (TRAIL_POINTS - 1) * 3);
            }
            t.line.geometry.attributes.position.needsUpdate = true;
        }
    }
}

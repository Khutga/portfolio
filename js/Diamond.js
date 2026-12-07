import * as THREE from 'three';
import gsap from 'gsap';
import { isLiteMode } from './device.js';

// --- The cut -----------------------------------------------------------------
// An octagonal brilliant-style gem, generated here instead of loaded from a
// file: girdle ring, a crown of 8 facets up to a flat table, and a two-tier
// pavilion down to the culet.
const R = 1.0;            // girdle radius
const GIRDLE = 0.035;     // half-height of the girdle band
const TABLE_R = 0.56;     // table radius
const TABLE_Y = 0.44;     // table height
const PAV_R = 0.5;        // pavilion mid-ring radius
const PAV_Y = -0.62;      // pavilion mid-ring height
const CULET_Y = -1.32;    // bottom point

const deg = THREE.MathUtils.degToRad;

function ring(radius, y, offsetDeg) {
    const pts = [];
    for (let k = 0; k < 8; k++) {
        const a = deg(45 * k - 22.5 + offsetDeg);
        pts.push(new THREE.Vector3(radius * Math.sin(a), y, radius * Math.cos(a)));
    }
    return pts;
}

// Returns the stone as a flat list of triangle vertices.
function cutGem() {
    const inside = new THREE.Vector3(0, -0.3, 0);
    const gTop = ring(R, GIRDLE, 0);
    const gBot = ring(R, -GIRDLE, 0);
    const table = ring(TABLE_R, TABLE_Y, 0);
    const mid = ring(PAV_R, PAV_Y, 22.5);
    const tableCenter = new THREE.Vector3(0, TABLE_Y, 0);
    const culet = new THREE.Vector3(0, CULET_Y, 0);

    const body = [];
    const e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();

    // Push a triangle wound so its normal points away from the gem's centre.
    const tri = (out, a, b, d) => {
        n.crossVectors(e.subVectors(b, a), f.subVectors(d, a));
        c.copy(a).add(b).add(d).divideScalar(3).sub(inside);
        if (n.dot(c) < 0) out.push(a, d, b); else out.push(a, b, d);
    };
    const quad = (out, a, b, d, g) => { tri(out, a, b, d); tri(out, a, d, g); };

    for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) % 8;
        quad(body, gTop[k], gTop[k1], table[k1], table[k]);         // crown

        tri(body, tableCenter, table[k], table[k1]);              // table
        quad(body, gBot[k], gBot[k1], gTop[k1], gTop[k]);         // girdle band
        tri(body, gBot[k], gBot[k1], mid[k]);                     // upper pavilion
        tri(body, mid[k], gBot[k1], mid[k1]);
        tri(body, mid[k], mid[k1], culet);                        // lower pavilion
    }
    return body;
}

function geometryFrom(points) {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    g.computeVertexNormals(); // non-indexed, so normals come out flat per facet
    g.computeBoundingSphere();
    return g;
}

export class Diamond {
    constructor(scene) {
        this.scene = scene;
        this.diamondGroup = new THREE.Group();
        this.isLite = isLiteMode();
        // Phones view the stone from further back, so it is drawn a bit larger.
        this.baseScale = window.innerWidth < 768 ? 0.64 : 0.5;
        this.idleSpeed = 0.002;      // radians per 60 fps frame
        this.rotationSpeed = this.idleSpeed;
        this.layout = { x: 0, scale: 1 }; // set from scroll position
        this.introScale = 1;          // animated by the intro
        this.tilt = { x: 0.3, z: 0 };

        this.scene.add(this.diamondGroup);
        this.buildGem();
        this.createEnergyRing();
    }

    buildGem() {
        // `transmission` makes three.js render the whole scene into an extra
        // render target every frame, the most expensive thing here on phone
        // GPUs, so lite mode swaps the glass for clearcoat + env-map reflections.
        this.material = new THREE.MeshPhysicalMaterial(this.isLite ? {
            color: 0x8fd9cf,
            metalness: 0.4,
            roughness: 0.1,
            ior: 1.8,
            clearcoat: 1,
            clearcoatRoughness: 0,
            envMapIntensity: 1.3,
            emissive: 0x7ff5e1,
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide
        } : {
            color: 0xffffff,
            metalness: 0,
            roughness: 0,
            transmission: 1,
            thickness: 1.4,
            ior: 2.1,
            // Splits light into colour fringes along the facet edges: the "fire"
            // of a cut stone.
            dispersion: 0.9,
            attenuationColor: 0x7ff5e1,
            attenuationDistance: 1.6,
            specularIntensity: 1,
            clearcoat: 1,
            clearcoatRoughness: 0,
            envMapIntensity: 2.2,
            emissive: 0x7ff5e1,
            emissiveIntensity: 0,
            transparent: true,
            side: THREE.DoubleSide
        });

        const geometry = geometryFrom(cutGem());
        this.mesh = new THREE.Mesh(geometry, this.material);
        const model = new THREE.Group();
        model.add(this.mesh);

        // Fine mint lines along every facet edge: reads as a precise cut even
        // where the glass itself is dark.
        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geometry, 1),
            new THREE.LineBasicMaterial({ color: 0x7ff5e1, transparent: true, opacity: this.isLite ? 0.5 : 0.22, depthWrite: false })
        );
        edges.raycast = () => { };
        model.add(edges);

        // Centre the stone vertically so it turns about its middle.
        model.position.y = -(TABLE_Y + CULET_Y) / 2;
        this.diamondGroup.add(model);
        this.diamondGroup.rotation.x = this.tilt.x;
    }

    hitTest(raycaster) {
        return raycaster.intersectObject(this.mesh, false).length > 0;
    }

    // Direct manipulation while dragging: turn by the pointer's movement and
    // remember the speed, so letting go leaves it spinning (then easing back).
    drag(dxPixels, dtSeconds) {
        const delta = dxPixels * 0.008;
        this.diamondGroup.rotation.y += delta;
        if (dtSeconds > 0) this.rotationSpeed = THREE.MathUtils.clamp(delta / (dtSeconds * 60), -0.35, 0.35);
    }

    // A tap or click: a quick spin and a mint glint through the glass.
    pulse() {
        this.rotationSpeed = (this.rotationSpeed >= 0 ? 1 : -1) * 0.18;
        gsap.fromTo(this.material, { emissiveIntensity: 0.5 },
            { emissiveIntensity: 0, duration: 1.2, ease: 'power2.out', overwrite: true });
    }

    nudge(amount) {
        this.rotationSpeed = THREE.MathUtils.clamp(this.rotationSpeed + amount, -0.25, 0.25);
    }

    createEnergyRing() {
        const particleCount = this.isLite ? 80 : 200;
        const radius = 0.8;
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            const angle = (i / particleCount) * Math.PI * 2;
            positions[i * 3] = Math.cos(angle) * radius + (Math.random() - 0.5) * 0.05;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 0.05;
            positions[i * 3 + 2] = Math.sin(angle) * radius + (Math.random() - 0.5) * 0.05;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'white');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(16, 16, 16, 0, Math.PI * 2);
        ctx.fill();

        this.energyRing = new THREE.Points(geometry, new THREE.PointsMaterial({
            color: 0x7ff5e1,
            size: 0.03,
            map: new THREE.CanvasTexture(canvas),
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        this.energyRing.rotation.y = Math.PI / 1.8;
        this.scene.add(this.energyRing);
    }

    update(dt, animate = true) {
        const now = performance.now();
        // Per-frame amounts are tuned for 60 fps; scale by elapsed time so phones
        // (30 fps cap) do not spin and float at half speed.
        const step = Math.min(dt * 60, 3);
        const g = this.diamondGroup;

        if (animate) {
            g.rotation.y += this.rotationSpeed * step;
            // Any extra spin (drag, tap, scroll) eases back to the idle turn.
            this.rotationSpeed += (this.idleSpeed - this.rotationSpeed) * (1 - Math.exp(-dt * 1.4));
            const smooth = 1 - Math.exp(-dt * 5.2);
            g.rotation.x += (this.tilt.x - g.rotation.x) * smooth;
            g.rotation.z += (this.tilt.z - g.rotation.z) * smooth;
        }

        g.position.x = this.layout.x;
        g.position.y = animate ? Math.sin(now * 0.0015) * 0.08 : 0;
        g.scale.setScalar(this.baseScale * this.layout.scale * this.introScale);

        const ring = this.energyRing;
        ring.position.copy(g.position);
        ring.scale.setScalar(this.layout.scale * this.introScale);
        if (animate) {
            ring.rotation.y += 0.005 * step;
            ring.rotation.z = Math.sin(now * 0.001) * 0.10;
            ring.material.opacity = 0.15 + ((Math.sin(now * 0.002) * 0.5) + 0.5) * 0.3;
        }
    }
}

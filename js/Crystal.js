import * as THREE from 'three';
import gsap from 'gsap';

// A clear quartz point (a double-terminated hexagonal crystal, slightly
// irregular like a natural one) used as a lens: it floats in front of the
// name and bends and splits it into colour wherever it passes.

// Seeded so the "natural" irregularity is the same on every visit.
function rng(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
}

function quartz() {
    const rand = rng(7);
    const R = 0.55, H = 0.9, TOP = 0.78, BOTTOM = 0.5;
    const top = [], bot = [];
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const r = R * (0.92 + rand() * 0.16);
        top.push(new THREE.Vector3(Math.cos(a) * r, H + (rand() - 0.5) * 0.12, Math.sin(a) * r));
        bot.push(new THREE.Vector3(Math.cos(a) * r * 0.97, -H + (rand() - 0.5) * 0.12, Math.sin(a) * r * 0.97));
    }
    const apex = new THREE.Vector3(0.07, H + TOP, -0.04);
    const foot = new THREE.Vector3(-0.05, -H - BOTTOM, 0.03);

    const pts = [];
    const inside = new THREE.Vector3();
    const e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
    const tri = (a, b, d) => {
        n.crossVectors(e.subVectors(b, a), f.subVectors(d, a));
        c.copy(a).add(b).add(d).divideScalar(3).sub(inside);
        if (n.dot(c) < 0) pts.push(a, d, b); else pts.push(a, b, d);
    };
    for (let k = 0; k < 6; k++) {
        const k1 = (k + 1) % 6;
        tri(bot[k], bot[k1], top[k1]);          // prism sides
        tri(bot[k], top[k1], top[k]);
        tri(top[k], top[k1], apex);             // upper point
        tri(bot[k1], bot[k], foot);             // lower point
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.computeVertexNormals(); // non-indexed: flat facets
    return g;
}

export const CRYSTAL_HEIGHT = 3.2; // model units, apex to foot (approx.)

export class Crystal {
    constructor(scene, { lite = false } = {}) {
        this.group = new THREE.Group();   // position + lean
        this.spinner = new THREE.Group(); // turns about the crystal's own axis
        this.group.add(this.spinner);
        this.group.rotation.z = -0.38;
        this.group.rotation.x = 0.12;
        this.spin = 0.18;                 // radians per second
        this.extraSpin = 0;
        this.intro = 1;
        this.size = 1;

        const geometry = quartz();
        this.material = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            metalness: 0,
            roughness: 0,
            transmission: 1,
            thickness: lite ? 1.0 : 1.3,
            ior: 1.75,
            // Splits what is seen through it into colour fringes.
            dispersion: lite ? 0.6 : 1.4,
            attenuationColor: 0xbff8ee,
            attenuationDistance: 3,
            specularIntensity: 1,
            clearcoat: 1,
            clearcoatRoughness: 0,
            envMapIntensity: 1.6,
            emissive: 0x7ff5e1,
            emissiveIntensity: 0,
            side: THREE.DoubleSide
        });
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.spinner.add(this.mesh);

        // Fine edges give the facets definition against the dark sky.
        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geometry, 1),
            new THREE.LineBasicMaterial({ color: 0xd9fff8, transparent: true, opacity: 0.16, depthWrite: false })
        );
        edges.raycast = () => { };
        this.spinner.add(edges);

        scene.add(this.group);
    }

    hitTest(raycaster) {
        return raycaster.intersectObject(this.mesh, false).length > 0;
    }

    pulse() {
        this.extraSpin = 3.2;
        gsap.fromTo(this.material, { emissiveIntensity: 0.35 },
            { emissiveIntensity: 0, duration: 1.1, ease: 'power2.out', overwrite: true });
    }

    nudge(amount) {
        this.extraSpin = THREE.MathUtils.clamp(this.extraSpin + amount, -4, 4);
    }

    update(dt, animate) {
        if (animate) {
            this.spinner.rotation.y += (this.spin + this.extraSpin) * dt;
            this.extraSpin *= Math.exp(-dt * 1.6);
        }
        this.group.scale.setScalar(this.size * this.intro);
    }
}

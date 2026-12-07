import * as THREE from 'three';
import gsap from 'gsap';
import { isLiteMode } from './device.js';

const LABEL_FONT = "600 64px 'Chakra Petch'";

// --- The cut -----------------------------------------------------------------
// An octagonal brilliant-style gem, generated here instead of loaded from a
// file: girdle ring, a crown of 8 facets up to a flat table, and a two-tier
// pavilion down to the culet. Angles are measured around Y with 0 = facing the
// camera (+z), so a facet whose centre sits at angle `a` faces the viewer when
// the gem is rotated by -a.
const R = 1.0;            // girdle radius
const GIRDLE = 0.035;     // half-height of the girdle band
const TABLE_R = 0.56;     // table radius
const TABLE_Y = 0.44;     // table height
const PAV_R = 0.5;        // pavilion mid-ring radius
const PAV_Y = -0.62;      // pavilion mid-ring height
const CULET_Y = -1.32;    // bottom point

// Every second crown facet is a section. Facet k is centred at 45°·k.
export const SECTION_FACETS = [
    { k: 0, name: 'Face_About', label: 'About' },
    { k: 2, name: 'Face_Experience', label: 'Skills' },
    { k: 4, name: 'Face_Projects', label: 'Projects' },
    { k: 6, name: 'Face_Contact', label: 'Contact' },
];

const deg = THREE.MathUtils.degToRad;

function ring(radius, y, offsetDeg) {
    const pts = [];
    for (let k = 0; k < 8; k++) {
        const a = deg(45 * k - 22.5 + offsetDeg);
        pts.push(new THREE.Vector3(radius * Math.sin(a), y, radius * Math.cos(a)));
    }
    return pts;
}

// Returns { body: Vector3[] (triangles), facets: Map<k, Vector3[]> }.
function cutGem() {
    const inside = new THREE.Vector3(0, -0.3, 0);
    const gTop = ring(R, GIRDLE, 0);
    const gBot = ring(R, -GIRDLE, 0);
    const table = ring(TABLE_R, TABLE_Y, 0);
    const mid = ring(PAV_R, PAV_Y, 22.5);
    const tableCenter = new THREE.Vector3(0, TABLE_Y, 0);
    const culet = new THREE.Vector3(0, CULET_Y, 0);

    const body = [];
    const facets = new Map();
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
        const isSection = SECTION_FACETS.some((s) => s.k === k);
        const crown = isSection ? [] : body;
        quad(crown, gTop[k], gTop[k1], table[k1], table[k]);
        if (isSection) facets.set(k, crown);

        tri(body, tableCenter, table[k], table[k1]);              // table
        quad(body, gBot[k], gBot[k1], gTop[k1], gTop[k]);         // girdle band
        tri(body, gBot[k], gBot[k1], mid[k]);                     // upper pavilion
        tri(body, mid[k], gBot[k1], mid[k1]);
        tri(body, mid[k], mid[k1], culet);                        // lower pavilion
    }
    return { body, facets };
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
        this.rotationSpeed = 0.002;
        this.energyRing = null;
        this.cachedMeshes = [];   // everything raycastable (sections + body)
        this.sectionMeshes = [];
        this.labels = [];
        // 0..1, tweened by toggleLabels(); multiplied by each label's facing factor.
        // Its own object: the rotationSpeed tweens on `this` use overwrite:true,
        // which would otherwise kill a label fade mid-way.
        this.labelState = { alpha: 1 };
        this.isLite = isLiteMode();
        // Phones view the stone from further back, so it is drawn a bit larger.
        this.baseScale = window.innerWidth < 768 ? 0.64 : 0.5;
        this._tmpA = new THREE.Vector3();
        this._tmpB = new THREE.Vector3();
        this._tmpC = new THREE.Vector3();
        this._tmpD = new THREE.Vector3();

        this.scene.add(this.diamondGroup);
        this.buildGem();
        this.createEnergyRing();

        // Resolves once the face labels are drawn (they need the webfont).
        const fontReady = (document.fonts && document.fonts.load)
            ? Promise.race([
                document.fonts.load(LABEL_FONT).catch(() => {}),
                new Promise((r) => setTimeout(r, 2500)),
            ])
            : Promise.resolve();
        this.ready = fontReady.then(() => {
            for (const mesh of this.sectionMeshes) this.addLabelToFace(mesh);
        });
    }

    makeMaterial() {
        // `transmission` makes three.js render the whole scene into an extra
        // render target every frame, the most expensive thing here on phone
        // GPUs, so lite mode swaps the glass for clearcoat + env-map reflections.
        const material = new THREE.MeshPhysicalMaterial(this.isLite ? {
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
        // Resting look, so the hover fade-out restores it (Effects.js reads these).
        material.userData.baseEmissive = 0;
        return material;
    }

    buildGem() {
        const { body, facets } = cutGem();
        const model = new THREE.Group();

        const bodyMesh = new THREE.Mesh(geometryFrom(body), this.makeMaterial());
        bodyMesh.name = 'Gem_Body';
        model.add(bodyMesh);
        this.cachedMeshes.push(bodyMesh);

        for (const s of SECTION_FACETS) {
            const pts = facets.get(s.k);
            // Each section facet gets its own material so hover can light it alone.
            const mesh = new THREE.Mesh(geometryFrom(pts), this.makeMaterial());
            mesh.name = s.name;
            const center = new THREE.Vector3();
            pts.forEach((p) => center.add(p));
            center.divideScalar(pts.length);
            mesh.userData.center = center;
            mesh.userData.normal = new THREE.Vector3()
                .fromBufferAttribute(mesh.geometry.attributes.normal, 0).normalize();
            mesh.userData.angle = deg(45 * s.k);
            mesh.userData.label = s.label;
            model.add(mesh);
            this.cachedMeshes.push(mesh);
            this.sectionMeshes.push(mesh);
        }

        // Fine mint lines along every facet edge: reads as a precise cut even
        // where the glass itself is dark.
        const all = geometryFrom([...body, ...[...facets.values()].flat()]);
        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(all, 1),
            new THREE.LineBasicMaterial({ color: 0x7ff5e1, transparent: true, opacity: this.isLite ? 0.5 : 0.22, depthWrite: false })
        );
        edges.raycast = () => { };
        all.dispose();
        model.add(edges);

        // Centre the stone vertically so it turns about its middle.
        this.centerOffset = (TABLE_Y + CULET_Y) / 2;
        model.position.y = -this.centerOffset;

        this.diamondGroup.add(model);
        this.diamondGroup.scale.setScalar(this.baseScale);
        this.diamondGroup.rotation.x = 0.3;
    }

    // Clicking or hovering the body of the stone targets the section facet
    // nearest to that point (by angle around the vertical axis).
    nearestSection(worldPoint) {
        const local = this.diamondGroup.worldToLocal(this._tmpD.copy(worldPoint));
        const a = Math.atan2(local.x, local.z);
        let best = null, bestDiff = Infinity;
        for (const mesh of this.sectionMeshes) {
            let d = Math.abs(a - mesh.userData.angle) % (Math.PI * 2);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d < bestDiff) { bestDiff = d; best = mesh; }
        }
        return best;
    }

    warmUp() {
        this.diamondGroup.traverse(child => {
            if (child.isMesh && child.material && 'transmission' in child.material) {
                const orgTrans = child.material.transmission;
                const orgColor = child.material.color.getHex();

                child.material.transmission = 0.0;
                child.material.color.setHex(0x000000);
                child.material.needsUpdate = true;

                setTimeout(() => {
                    child.material.transmission = orgTrans;
                    child.material.color.setHex(orgColor);
                    child.material.needsUpdate = true;
                }, 50);
            }
        });
    }

    addLabelToFace(mesh) {
        const labelText = mesh.userData.label;
        if (!labelText) return;

        // Half-size atlas on phones: four 1024x512 label textures cost ~16 MB VRAM.
        const s = this.isLite ? 0.5 : 1;
        const canvas = document.createElement('canvas');
        canvas.width = 1024 * s;
        canvas.height = 512 * s;
        const ctx = canvas.getContext('2d');
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        ctx.font = `600 ${76 * s}px 'Chakra Petch', 'Segoe UI', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${2 * s}px`;

        // Dark halo keeps the label readable over the bright glass.
        ctx.shadowColor = 'rgba(2, 4, 10, 0.95)';
        ctx.shadowBlur = 18 * s;
        ctx.fillStyle = 'rgba(2, 4, 10, 0.6)';
        ctx.fillText(labelText, cx, cy);

        // Soft mint glow, then a crisp off-white face.
        ctx.shadowColor = 'rgba(127, 245, 225, 0.55)';
        ctx.shadowBlur = 22 * s;
        ctx.fillStyle = '#e8ecf2';
        ctx.fillText(labelText, cx, cy);
        ctx.shadowBlur = 0;
        ctx.fillText(labelText, cx, cy);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.anisotropy = this.isLite ? 4 : 16;

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
            toneMapped: false
        }));
        // Phones view the stone from further back (camera z 4.5), so labels need more size.
        const labelScale = window.innerWidth < 768 ? 1.45 : 1;
        sprite.scale.set(2.2 * labelScale, 1.1 * labelScale, 1);
        sprite.raycast = () => { };
        sprite.renderOrder = 10;
        sprite.position.copy(mesh.userData.center).addScaledVector(mesh.userData.normal, 0.62);
        sprite.userData.normal = mesh.userData.normal;

        mesh.add(sprite);
        this.labels.push(sprite);
    }

    // Labels draw on top of everything (depthTest off), so facets turned away
    // from the camera would show their labels through the stone. Fade each one
    // by how directly its facet faces the camera.
    updateLabels(camera) {
        if (!this.labels.length) return;
        const center = this.diamondGroup.getWorldPosition(this._tmpA);
        const toCamera = this._tmpB.copy(camera.position).sub(center).normalize();
        const n = this._tmpC;
        for (const sprite of this.labels) {
            n.copy(sprite.userData.normal).transformDirection(sprite.parent.matrixWorld);
            const facing = THREE.MathUtils.smoothstep(n.dot(toCamera), 0.05, 0.45);
            sprite.material.opacity = facing * this.labelState.alpha;
        }
    }

    toggleLabels(visible) {
        gsap.to(this.labelState, {
            alpha: visible ? 1 : 0,
            duration: 0.3,
            ease: "power2.inOut",
            overwrite: 'auto'
        });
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

        const material = new THREE.PointsMaterial({
            color: 0x7ff5e1,
            size: 0.03,
            map: new THREE.CanvasTexture(canvas),
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.energyRing = new THREE.Points(geometry, material);
        this.energyRing.rotation.y = Math.PI / 1.8;
        this.scene.add(this.energyRing);
    }

    getChildren() {
        return this.cachedMeshes;
    }

    alignFaceToCamera(faceName, onComplete) {
        const targetMesh = this.sectionMeshes.find((m) => m.name === faceName);
        if (!targetMesh) {
            if (onComplete) onComplete(null);
            return;
        }

        this.rotationSpeed = 0;

        const targetRotationY = -targetMesh.userData.angle;
        const currentRot = this.diamondGroup.rotation.y;
        let diff = (targetRotationY - currentRot) % (Math.PI * 2);
        if (diff > Math.PI) diff -= Math.PI * 2;
        if (diff < -Math.PI) diff += Math.PI * 2;

        gsap.to(this.diamondGroup.rotation, {
            y: currentRot + diff,
            duration: 0.8,
            ease: "back.out(1.2)",
            overwrite: true,
            onComplete: () => {
                if (onComplete) onComplete(targetMesh);
            }
        });
    }

    resetRotationBehavior() {
        gsap.to(this, {
            rotationSpeed: 0.3,
            duration: 0.5,
            ease: "power2.in",
            overwrite: true,
            onComplete: () => {
                gsap.to(this, {
                    rotationSpeed: 0.002,
                    duration: 1.5,
                    ease: "power1.out",
                    overwrite: true
                });
            }
        });
    }

    rotate(dt = 1 / 60) {
        const now = performance.now();
        // Per-frame amounts are tuned for 60 fps; scale by elapsed time so phones
        // (30 fps cap) do not spin and float at half speed.
        const step = Math.min(dt * 60, 3);
        this.diamondGroup.rotation.y += this.rotationSpeed * step;

        this.diamondGroup.position.y = Math.sin(now * 0.0015) * 0.08;

        if (this.energyRing) {
            this.energyRing.rotation.y += 0.005 * step;
            this.energyRing.position.copy(this.diamondGroup.position);
            this.energyRing.rotation.z = Math.sin(now * 0.001) * 0.10;

            if (this.energyRing.material.opacity > 0.01) {
                const breathing = (Math.sin(now * 0.002) * 0.5) + 0.5;
                this.energyRing.material.opacity = 0.15 + (breathing * 0.3);
            }
        }
    }
}

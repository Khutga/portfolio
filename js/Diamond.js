import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { isLiteMode } from './device.js';

const LABEL_FONT = "600 64px 'Chakra Petch'";

export class Diamond {
    constructor(scene, loadingManager) {
        this.scene = scene;
        this.diamondGroup = new THREE.Group();
        this.loader = new GLTFLoader(loadingManager);
        this.rotationSpeed = 0.002;
        this.energyRing = null;
        this.cachedMeshes = [];
        this.labels = [];
        // 0..1, tweened by toggleLabels(); multiplied by each label's facing factor.
        // Its own object: the rotationSpeed tweens on `this` use overwrite:true,
        // which would otherwise kill a label fade mid-way.
        this.labelState = { alpha: 1 };
        this.isLite = isLiteMode();
        this._tmpA = new THREE.Vector3();
        this._tmpB = new THREE.Vector3();
        this.init();
    }

    init() {
        this.scene.add(this.diamondGroup);
        this.diamondGroup.position.y = 0;
        this.loadModel();
        this.createEnergyRing();
    }

    loadModel() {
        const fontReady = (document.fonts && document.fonts.load)
            ? Promise.race([
                document.fonts.load(LABEL_FONT).catch(() => {}),
                new Promise((r) => setTimeout(r, 2500)),
            ])
            : Promise.resolve();
        this.loader.load('./assets/diamond.glb', (gltf) => {
            const model = gltf.scene;

            const lite = this.isLite;
            model.traverse((child) => {
                if (!child.isMesh) return;
                // `transmission` makes three.js render the WHOLE scene into an
                // extra render target every frame. That single feature is the most
                // expensive thing here on phone GPUs, so lite mode swaps the glass
                // for a clearcoat + env-map crystal that needs no extra pass.
                child.material = new THREE.MeshPhysicalMaterial(lite ? {
                    color: 0xd8fff6,
                    metalness: 0.15,
                    roughness: 0.06,
                    transmission: 0,
                    thickness: 0,
                    ior: 1.6,
                    attenuationColor: 0x7afbf4,
                    attenuationDistance: 0.8,
                    clearcoat: 0.8,
                    clearcoatRoughness: 0,
                    envMapIntensity: 1.4,
                    transparent: true,
                    opacity: 0.94,
                    side: THREE.DoubleSide
                } : {
                    color: 0xe0fff0,
                    metalness: 0,
                    roughness: 0.02,
                    transmission: 1.0,
                    thickness: 2.5,
                    ior: 2.417,
                    emissive: 0x000000,
                    emissiveIntensity: 0,
                    attenuationColor: 0x7afbf4,
                    attenuationDistance: 0.5,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0,
                    envMapIntensity: 2.0,
                    transparent: true,
                    side: THREE.DoubleSide
                });

                // Resting look, so the hover fade-out restores it (Effects.js reads these).
                child.material.userData.baseTransmission = child.material.transmission;
                child.material.userData.baseRoughness = child.material.roughness;
                child.material.userData.baseOpacity = child.material.opacity;

                this.cachedMeshes.push(child);
            });

            const box = new THREE.Box3().setFromObject(model);
            const center = new THREE.Vector3();
            box.getCenter(center);
            model.position.sub(center);

            this.diamondGroup.add(model);
            this.diamondGroup.scale.set(0.5, 0.5, 0.5);
            this.diamondGroup.rotation.x = 0.3;

            fontReady.then(() => {
                for (const mesh of this.cachedMeshes) this.addLabelToFace(mesh);
            });
        });
    }

    warmUp() {
        this.diamondGroup.traverse(child => {
            if (child.isMesh && child.material) {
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
        const nameMap = {
            'Face_Projects': 'Projects',
            'Face_Experience': 'Skills',
            'Face_About': 'About',
            'Face_Contact': 'Contact'
        };

        const labelText = nameMap[mesh.name];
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

        const spriteMaterial = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
            toneMapped: false
        });

        const sprite = new THREE.Sprite(spriteMaterial);
        // Phones view the crystal from further back (camera z 4.5), so labels need more size.
        const labelScale = window.innerWidth < 768 ? 1.45 : 1;
        sprite.scale.set(2.2 * labelScale, 1.1 * labelScale, 1);
        sprite.raycast = () => { };
        sprite.renderOrder = 10;

        mesh.geometry.computeBoundingSphere();
        const center = mesh.geometry.boundingSphere.center;
        const normal = center.clone().normalize();

        sprite.position.copy(center).add(normal.multiplyScalar(0.25));

        mesh.add(sprite);
        this.labels.push(sprite);
    }

    // Labels are drawn on top of everything (depthTest off), so faces turned
    // away from the camera would show their labels through the crystal and
    // pile up into one unreadable cluster. Fade each one by how directly its
    // face points at the camera.
    updateLabels(camera) {
        if (!this.labels.length) return;
        const center = this.diamondGroup.getWorldPosition(this._tmpA);
        const toCamera = this._tmpB.copy(camera.position).sub(center).normalize();
        const out = this._tmpC || (this._tmpC = new THREE.Vector3());
        for (const sprite of this.labels) {
            sprite.getWorldPosition(out).sub(center).normalize();
            const facing = THREE.MathUtils.smoothstep(out.dot(toCamera), 0.15, 0.6);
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
            color: 0x00ffcc,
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
        let targetMesh = null;
        for (const child of this.cachedMeshes) {
            if (child.name === faceName) {
                targetMesh = child;
                break;
            }
        }

        if (!targetMesh) {
            if (onComplete) onComplete(null);
            return;
        }

        this.rotationSpeed = 0;

        const localPos = targetMesh.position.clone();
        const angle = Math.atan2(localPos.x, localPos.z);
        const targetRotationY = -angle;

        const currentRot = this.diamondGroup.rotation.y % (Math.PI * 2);
        let diff = targetRotationY - currentRot;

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

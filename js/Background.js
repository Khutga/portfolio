import * as THREE from 'three';
import { isLiteMode } from './device.js';

const SHARD_COUNT = 22;      // desktop
const SHARD_COUNT_LITE = 9; // phones / weak devices

export class Background {
    constructor(scene) {
        this.scene = scene;
        this.backgroundSphere = null;
        this.stars = null;
        this.dustClouds = null;
        this.twinkleStars = null;
        this.starTime = 0;
        this.mouseX = 0;
        this.mouseY = 0;
        this.isMobile = window.innerWidth < 768;
        this.isLite = isLiteMode();

        this.shards = null;
        this.shardData = [];
        this.shardTime = 0;
        this._m = new THREE.Matrix4();
        this._q = new THREE.Quaternion();
        this._e = new THREE.Euler();
        this._p = new THREE.Vector3();
        this._s = new THREE.Vector3();

        this.init();
    }

    init() {
        this.createNebula();
        this.createColoredStars();
        this.createDustClouds();
        this.createTwinklingStars();
        this.createLights();
        this.createShards();
    }

    // Small glass shards drifting through the scene, cut like the main stone.
    // One InstancedMesh = one draw call for all of them.
    createShards() {
        const count = this.isLite ? SHARD_COUNT_LITE : SHARD_COUNT;
        const geo = new THREE.OctahedronGeometry(1, 0);
        geo.scale(0.55, 1, 0.55);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x8fe8dc,
            metalness: 0.55,
            roughness: 0.08,
            envMapIntensity: 1.1,
            flatShading: true,
            transparent: true,
            opacity: 0.42,
            depthWrite: false
        });
        this.shards = new THREE.InstancedMesh(geo, mat, count);
        this.shards.frustumCulled = false;
        this.shards.raycast = () => { };

        for (let i = 0; i < count; i++) {
            // A shell around the stone, kept out of the middle of the view so
            // nothing drifts in front of the crystal or the text.
            let x, y, z, spread;
            do {
                z = -9 - Math.random() * 18;
                spread = -z * 0.85; // roughly the visible half-width at that depth
                x = (Math.random() - 0.5) * 2.4 * spread;
                y = (Math.random() - 0.5) * 1.3 * spread;
            } while (Math.abs(x) < spread * 0.38 && Math.abs(y) < spread * 0.42);
            this.shardData.push({
                base: new THREE.Vector3(x, y, z),
                size: 0.2 + Math.random() * 0.45,
                rot: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
                spin: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4),
                bob: Math.random() * Math.PI * 2,
                drift: 0.15 + Math.random() * 0.35
            });
        }
        this.updateAmbient(0);
        this.scene.add(this.shards);
    }

    createNebula() {
        // Phones get a smaller skybox: 6000 canvas dots + a 48x32 sphere cost real
        // startup time for detail nobody can resolve at phone resolution.
        const texScale = this.isLite ? 0.5 : 1;
        const sphereGeo = new THREE.SphereGeometry(800, this.isLite ? 24 : 48, this.isLite ? 16 : 32);
        sphereGeo.scale(-1, 1, 1);

        const canvas = document.createElement('canvas');
        canvas.width = 1024 * texScale;
        canvas.height = 512 * texScale;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createRadialGradient(
            canvas.width / 2, canvas.height / 2, 0,
            canvas.width / 2, canvas.height / 2, canvas.width
        );

        gradient.addColorStop(0.0, "#02040a");
        gradient.addColorStop(0.4, "#050b18");
        gradient.addColorStop(0.8, "#0a0510");
        gradient.addColorStop(1.0, "#000000");

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const dotCount = this.isLite ? 1500 : 6000;
        for (let i = 0; i < dotCount; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const alpha = Math.random() * 0.15;
            ctx.fillStyle = `rgba(180, 200, 255, ${alpha})`;
            ctx.fillRect(x, y, 0.8, 0.8);
        }

        const bgTexture = new THREE.CanvasTexture(canvas);
        this.backgroundSphere = new THREE.Mesh(
            sphereGeo,
            new THREE.MeshBasicMaterial({ map: bgTexture, side: THREE.BackSide })
        );
        this.scene.add(this.backgroundSphere);
    }

    createColoredStars() {
        const count = (this.isMobile || this.isLite) ? 1200 : 6000;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        const palette = [
            [1, 1, 1],
            [0.53, 0.8, 1],
            [1, 0.8, 0.67],
            [0.8, 0.6, 1]
        ];

        for (let i = 0; i < count; i++) {
            const r = 300 + Math.random() * 500;
            const theta = 2 * Math.PI * Math.random();
            const phi = Math.acos(2 * Math.random() - 1);

            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = r * Math.cos(phi);

            const c = palette[(Math.random() * palette.length) | 0];
            colors[i * 3] = c[0];
            colors[i * 3 + 1] = c[1];
            colors[i * 3 + 2] = c[2];
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.PointsMaterial({
            size: 1.2,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
            depthWrite: false
        });

        this.stars = new THREE.Points(geo, mat);
        this.scene.add(this.stars);
    }

    createDustClouds() {
        const particleCount = (this.isMobile || this.isLite) ? 150 : 800;
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount * 3; i += 3) {
            const r = 150 + Math.random() * 300;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos((Math.random() * 2) - 1);

            positions[i] = r * Math.sin(phi) * Math.cos(theta);
            positions[i + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i + 2] = r * Math.cos(phi);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);
        const pointTexture = new THREE.CanvasTexture(canvas);

        const mat = new THREE.PointsMaterial({
            size: 4,
            map: pointTexture,
            color: 0x4466aa,
            transparent: true,
            opacity: 0.2,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true
        });

        this.dustClouds = new THREE.Points(geo, mat);
        this.scene.add(this.dustClouds);
    }

    createTwinklingStars() {
        const count = (this.isMobile || this.isLite) ? 50 : 200;
        const positions = new Float32Array(count * 3);
        const twinkleData = new Float32Array(count * 2);

        for (let i = 0; i < count; i++) {
            const r = 350 + Math.random() * 100;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos((Math.random() * 2) - 1);

            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = r * Math.cos(phi);

            twinkleData[i * 2] = Math.random() * Math.PI * 2;
            twinkleData[i * 2 + 1] = 0.5 + Math.random();
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('twinkleData', new THREE.BufferAttribute(twinkleData, 2));

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 },
                baseSize: { value: 10.0 }
            },
            vertexShader: `
                uniform float time;
                uniform float baseSize;
                attribute vec2 twinkleData;
                varying float vAlpha;
                void main() {
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                    float twinkle = sin(time * twinkleData.y + twinkleData.x);
                    vAlpha = 0.4 + 0.6 * twinkle;
                    gl_PointSize = baseSize * (300.0 / -mvPosition.z);
                }
            `,
            fragmentShader: `
                varying float vAlpha;
                void main() {
                    vec2 coord = gl_PointCoord - vec2(0.5);
                    float dist = length(coord);
                    if(dist > 0.5) discard;
                    float glow = pow(1.0 - dist * 2.0, 2.0);
                    gl_FragColor = vec4(0.95, 0.98, 1.0, vAlpha * glow);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.twinkleStars = new THREE.Points(geo, mat);
        this.scene.add(this.twinkleStars);
    }

    createLights() {
        const ambientLight = new THREE.AmbientLight(0x050510, 0.4);
        this.scene.add(ambientLight);

        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const context = canvas.getContext('2d');

        const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.15, 'rgba(200, 240, 255, 1)');
        gradient.addColorStop(0.4, 'rgba(0, 100, 255, 0.4)');
        gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

        context.fillStyle = gradient;
        context.fillRect(0, 0, 128, 128);

        const sunTexture = new THREE.CanvasTexture(canvas);

        const sunMaterial = new THREE.SpriteMaterial({
            map: sunTexture,
            color: 0xffffff,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false
        });

        this.sunMesh = new THREE.Sprite(sunMaterial);
        this.sunMesh.scale.set(18, 18, 1);
        this.sunMesh.position.set(0, 15, -12);
        this.scene.add(this.sunMesh);

        const dirLight = new THREE.DirectionalLight(0xffffff, 4.5);
        dirLight.position.copy(this.sunMesh.position);
        this.scene.add(dirLight);

        this.laserLight = new THREE.SpotLight(0x00ffff, 0, 200, 0.2, 1, 0.5);
        this.laserLight.position.copy(this.sunMesh.position);
        this.scene.add(this.laserLight);
    }

    updateMousePosition(x, y) {
        this.mouseX = x;
        this.mouseY = y;
    }

    update(deltaTime) {
        this.starTime += deltaTime;

        if (this.backgroundSphere) {
            this.backgroundSphere.rotation.y += 0.00015;
            this.backgroundSphere.rotation.z += 0.00005;
        }

        if (this.stars) {
            this.stars.rotation.y += 0.0003;
            this.stars.rotation.x += 0.0001;

            const targetX = Math.sin(this.starTime * 0.2) * 2.0 + this.mouseX * 12.0;
            const targetY = Math.cos(this.starTime * 0.15) * 1.5 - this.mouseY * 12.0;

            this.stars.position.x += (targetX - this.stars.position.x) * 0.05;
            this.stars.position.y += (targetY - this.stars.position.y) * 0.05;
        }

        if (this.dustClouds) {
            this.dustClouds.rotation.y += 0.0002;
            this.dustClouds.rotation.z -= 0.0001;

            const targetX = Math.cos(this.starTime * 0.1) * 3.0 + this.mouseX * 4.0;
            this.dustClouds.position.x += (targetX - this.dustClouds.position.x) * 0.05;
        }

        if (this.twinkleStars) {
            this.twinkleStars.material.uniforms.time.value = this.starTime;
            this.twinkleStars.rotation.y += 0.0005;
            this.twinkleStars.rotation.z -= 0.0002;

            const targetX = this.mouseX * 8.0;
            const targetY = -this.mouseY * 8.0;

            this.twinkleStars.position.x += (targetX - this.twinkleStars.position.x) * 0.05;
            this.twinkleStars.position.y += (targetY - this.twinkleStars.position.y) * 0.05;
        }

        this.updateAmbient(deltaTime);
    }

    // Keeps running while the panel is open, so the scene beside it stays alive.
    updateAmbient(deltaTime) {
        if (!this.shards) return;
        this.shardTime += deltaTime;
        const t = this.shardTime;
        for (let i = 0; i < this.shardData.length; i++) {
            const d = this.shardData[i];
            this._p.set(
                d.base.x + Math.sin(t * 0.05 * d.drift + d.bob) * 1.2 + this.mouseX * 2.5,
                d.base.y + Math.sin(t * 0.3 * d.drift + d.bob) * 0.4 - this.mouseY * 2.5,
                d.base.z
            );
            this._e.set(d.rot.x + t * d.spin.x, d.rot.y + t * d.spin.y, d.rot.z + t * d.spin.z);
            this._q.setFromEuler(this._e);
            this._s.setScalar(d.size);
            this._m.compose(this._p, this._q, this._s);
            this.shards.setMatrixAt(i, this._m);
        }
        this.shards.instanceMatrix.needsUpdate = true;
    }
}

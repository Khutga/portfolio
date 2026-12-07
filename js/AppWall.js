import * as THREE from 'three';

// A tilted wall of real app screens behind the crystal. Columns drift slowly
// in alternate directions; the screens rest dim and light up near the crystal,
// which bends them as it passes. Each card links to its project.
//
// Plain app screens cut from the store images by tools/screens.py (3:5,
// 270x450). [file, project id, title]; mixed so neighbours differ.
export const WALL_IMAGES = [
    ['guitar-1', 'guitar-companion', 'Guitar Companion'],
    ['macro-1', 'macro-dashboard', 'Macro Dashboard'],
    ['ramadan-1', 'ramadan-and-prayer-times', 'Ramadan & Prayer Times'],
    ['taxymaxy-2', 'taxymaxy', 'Taxymaxy'],
    ['cfd-1', 'cfd-insurance', 'CFD Insurance'],
    ['streaming-2', 'streaming-app', 'Streaming app'],
    ['guitar-2', 'guitar-companion', 'Guitar Companion'],
    ['macro-2', 'macro-dashboard', 'Macro Dashboard'],
    ['ramadan-2', 'ramadan-and-prayer-times', 'Ramadan & Prayer Times'],
    ['taxymaxy-3', 'taxymaxy', 'Taxymaxy'],
    ['cfd-3', 'cfd-insurance', 'CFD Insurance'],
    ['macro-3', 'macro-dashboard', 'Macro Dashboard'],
    ['guitar-3', 'guitar-companion', 'Guitar Companion'],
    ['ramadan-3', 'ramadan-and-prayer-times', 'Ramadan & Prayer Times'],
    ['streaming-3', 'streaming-app', 'Streaming app'],
    ['macro-4', 'macro-dashboard', 'Macro Dashboard'],
    ['taxymaxy-1', 'taxymaxy', 'Taxymaxy'],
    ['guitar-4', 'guitar-companion', 'Guitar Companion'],
    ['macro-5', 'macro-dashboard', 'Macro Dashboard'],
    ['cfd-2', 'cfd-insurance', 'CFD Insurance'],
    ['macro-6', 'macro-dashboard', 'Macro Dashboard'],
    ['guitar-5', 'guitar-companion', 'Guitar Companion'],
    ['streaming-1', 'streaming-app', 'Streaming app'],
    ['macro-7', 'macro-dashboard', 'Macro Dashboard'],
    ['macro-8', 'macro-dashboard', 'Macro Dashboard'],
];

const CARD_W = 0.9;
const CARD_H = 1.5;   // 3:5, like the screens
const GAP = 0.22;
const COLUMNS = 13;
const ROWS = 7;
const DRIFT = 0.07;      // world units per second
const REST = 0.3;        // brightness away from the crystal
const LIT_RADIUS = 0.75; // in screen-height units

const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
};

// A rounded rectangle whose UVs span 0..1, so a whole image maps onto it.
function cardGeometry(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ShapeGeometry(s, 6);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return g;
}

export class AppWall {
    constructor(scene) {
        this.group = new THREE.Group();
        // Tilted back and turned on a diagonal, so the wall reads as a surface
        // receding in space rather than a flat grid, and its edges never show.
        this.group.rotation.set(-0.28, 0.12, -0.2);
        this.cards = [];
        this.columns = [];
        this.intro = 0;     // 0..1, animated by the opening sequence
        this.hovered = null;
        this._p = new THREE.Vector3();

        const geometry = cardGeometry(CARD_W, CARD_H, 0.1);
        const pitch = CARD_H + GAP;
        this.loop = ROWS * pitch;
        for (let c = 0; c < COLUMNS; c++) {
            const column = {
                x: (c - (COLUMNS - 1) / 2) * (CARD_W + GAP),
                offset: (c * 0.37 * pitch) % this.loop,
                speed: (c % 2 ? 1 : -1) * DRIFT * (0.85 + ((c * 7) % 5) * 0.08),
                order: c / (COLUMNS - 1),
                cards: []
            };
            for (let r = 0; r < ROWS; r++) {
                const [file, project, title] = WALL_IMAGES[(c * 3 + r * 5) % WALL_IMAGES.length];
                const material = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
                const mesh = new THREE.Mesh(geometry, material);
                mesh.userData = { file, project, title, base: r * pitch, glow: 0 };
                column.cards.push(mesh);
                this.cards.push(mesh);
                this.group.add(mesh);
            }
            this.columns.push(column);
        }
        scene.add(this.group);
    }

    // Loads each image once and shares the texture between the cards using it.
    load() {
        const loader = new THREE.TextureLoader();
        const byFile = new Map();
        for (const mesh of this.cards) {
            const file = mesh.userData.file;
            if (!byFile.has(file)) {
                byFile.set(file, loader.loadAsync(`./assets/wall/${file}.webp`).then((tex) => {
                    tex.colorSpace = THREE.SRGBColorSpace;
                    tex.anisotropy = 4;
                    return tex;
                }).catch(() => null));
            }
            byFile.get(file).then((tex) => {
                if (tex) {
                    mesh.material.map = tex;
                    mesh.material.needsUpdate = true;
                }
            });
        }
        return Promise.all(byFile.values());
    }

    hitTest(raycaster) {
        const hit = raycaster.intersectObjects(this.cards, false)[0];
        return hit ? hit.object : null;
    }

    // crystalNdc: the crystal's position on screen (-1..1); cards near it light up.
    update(dt, camera, crystalNdc, animate) {
        const k = 1 - Math.exp(-dt * 6);
        for (const column of this.columns) {
            if (animate) column.offset = (column.offset + column.speed * dt + this.loop) % this.loop;
            // Columns come up left to right during the intro.
            const reveal = smooth(column.order * 0.55, column.order * 0.55 + 0.45, this.intro);
            for (const mesh of column.cards) {
                let y = (mesh.userData.base + column.offset) % this.loop;
                y -= this.loop / 2;
                mesh.position.set(column.x, y, 0);

                mesh.updateWorldMatrix(true, false);
                this._p.setFromMatrixPosition(mesh.matrixWorld).project(camera);
                const dx = (this._p.x - crystalNdc.x) * camera.aspect;
                const dy = this._p.y - crystalNdc.y;
                const near = 1 - smooth(LIT_RADIUS * 0.2, LIT_RADIUS, Math.hypot(dx, dy));
                const target = mesh === this.hovered ? 1 : REST + (1 - REST) * near;
                mesh.userData.glow += (target - mesh.userData.glow) * k;
                mesh.material.color.setScalar(mesh.userData.glow * reveal);
            }
        }
    }
}

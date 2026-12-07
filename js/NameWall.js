import * as THREE from 'three';

const FONT_FAMILY = "'Chakra Petch', 'Segoe UI', sans-serif";

// The name, set huge inside the 3D scene so the crystal can refract it.
// Opaque with alpha-to-coverage (not "transparent"): three.js only shows
// opaque objects through transmissive glass.
export class NameWall {
    constructor(scene, { text = 'Ali Seyidzade', antialias = true } = {}) {
        this.text = text;
        this.antialias = antialias;
        this.material = new THREE.MeshBasicMaterial({
            color: 0x050608, // brightened to white by the intro
            alphaTest: 0.5,
            alphaToCoverage: antialias,
            toneMapped: false,
            side: THREE.FrontSide
        });
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
        this.mesh.raycast = () => { };
        this.mesh.visible = false; // until the text is drawn
        this.opacity = 1;
        this.layoutKey = '';
        scene.add(this.mesh);
    }

    // Draws the name on one line (landscape) or two (portrait).
    draw(lines) {
        const key = lines.join('|');
        if (key === this.layoutKey) return;
        this.layoutKey = key;

        const W = 2048;
        const ctx0 = document.createElement('canvas').getContext('2d');
        // Size the type so the longest line fills the canvas width.
        ctx0.font = `600 200px ${FONT_FAMILY}`;
        const widest = Math.max(...lines.map((l) => ctx0.measureText(l).width));
        const size = Math.floor(200 * (W * 0.98) / widest);
        const lineH = size * 0.9;
        const H = Math.ceil(lineH * lines.length + size * 0.25);

        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.font = `600 ${size}px ${FONT_FAMILY}`;
        ctx.fillStyle = '#e8ecf2';
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        lines.forEach((line, i) => {
            ctx.fillText(line, W * 0.01, lineH * (i + 1) - size * 0.08);
        });

        if (this.material.map) this.material.map.dispose();
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        this.material.map = texture;
        this.material.needsUpdate = true;
        this.aspect = H / W;
        this.mesh.visible = true;
    }

    // width: world units the name should span; placed at (x, y, z) by its left edge.
    place(width, left, centerY, z) {
        this.mesh.scale.set(width, width * this.aspect, 1);
        this.mesh.position.set(left + width / 2, centerY, z);
    }
}

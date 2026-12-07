const tools = [
    ['flutter.svg', 'Flutter'],
    ['dart.png', 'Dart'],
    ['react.png', 'React'],
    ['threejs.png', 'Three.js'],
    ['node.svg', 'Node.js'],
    ['python.svg', 'Python'],
    ['sql.png', 'SQL'],
    ['firebase.svg', 'Firebase'],
    ['ios.svg', 'iOS'],
    ['android.png', 'Android'],
    ['figma.svg', 'Figma'],
    ['adobe.png', 'Adobe'],
];

export const About = {
    header: 'About',
    body: `
        <h2 class="section-title">About</h2>

        <div class="about-intro">
            <img src="./assets/profile.webp" alt="Portrait of Ali Seyidzade" class="about-photo" width="990" height="1320" draggable="false" loading="lazy" decoding="async">
            <div class="about-copy">
                <p class="lede">I'm Ali Seyidzade, a full-stack developer based in Baku. I build mobile apps with Flutter and Dart, along with the backends and admin panels that run them.</p>
                <p>I learn fast and like owning a product end to end: an interface that feels obvious to use on top of services that stay quick when real people depend on them.</p>
                <p>Alongside development, I study economics at Uludağ University.</p>
            </div>
        </div>

        <h3 class="sub-title">Tools I use most</h3>
        <ul class="tool-grid">
            ${tools.map(([file, name]) => `
            <li class="tool">
                <img src="./assets/logos/${file}" alt="" class="tool-icon" width="32" height="32" draggable="false" loading="lazy" decoding="async">
                <span>${name}</span>
            </li>`).join('')}
        </ul>
    `
};

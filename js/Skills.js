// Everything I work with, grouped. Tools show their logo (assets/logos/);
// practices are plain chips.
const STACK = [
    ['Mobile', [
        ['flutter.svg', 'Flutter'], ['dart.png', 'Dart'], ['react.png', 'React Native'],
        ['ios.svg', 'iOS'], ['android.png', 'Android'],
        [null, 'Platform channels'], [null, 'Performance profiling'], [null, 'Real-time services'],
    ]],
    ['Frontend', [
        ['react.png', 'React'], ['vue.svg', 'Vue.js'], ['threejs.png', 'Three.js'],
        ['figma.svg', 'Figma'], ['adobe-xd.svg', 'Adobe XD'], [null, 'Design systems'],
    ]],
    ['Backend', [
        ['php.svg', 'PHP'], ['laravel.svg', 'Laravel'], ['node.svg', 'Node.js'], ['express.svg', 'Express'],
        ['python.svg', 'Python'], ['django.svg', 'Django'], ['fastapi.svg', 'FastAPI'],
        [null, 'API design'], [null, 'Authentication'],
    ]],
    ['AI and automation', [
        ['claude.svg', 'Claude'], ['openrouter.svg', 'OpenRouter'], ['openai.svg', 'Whisper'],
        [null, 'OCR'], [null, 'Document automation'], ['chrome.svg', 'Chrome extensions'],
        ['whatsapp.svg', 'WhatsApp automation'], ['twilio.svg', 'Twilio'], ['telegram.svg', 'Telegram automation'],
    ]],
    ['Data and cloud', [
        ['postgresql.svg', 'PostgreSQL'], ['mysql.svg', 'MySQL'], ['firebase.svg', 'Firebase'],
        ['github-actions.svg', 'CI/CD'], [null, 'Query optimization'],
    ]],
];

export const Skills = {
    header: 'Skills',
    body: `
        <h2 class="section-title">Skills</h2>
        <p class="lede">Mobile apps from first screen to backend, and AI automation for real business work.</p>

        <div class="stack">
            ${STACK.map(([group, items]) => `
            <div class="stack-row">
                <h3 class="stack-label">${group}</h3>
                <ul class="chips">${items.map(([logo, name]) => `
                    <li class="chip${logo ? '' : ' is-plain'}">${logo ? `<img src="./assets/logos/${logo}" alt="" width="20" height="20" loading="lazy" decoding="async">` : ''}${name}</li>`).join('')}
                </ul>
            </div>`).join('')}
        </div>

        <div class="skill-columns">
            <div>
                <h3 class="sub-title">Education</h3>
                <ol class="timeline">
                    <li>
                        <span class="timeline-date">2024 – 2027</span>
                        <span class="timeline-what">Master's in Economics</span>
                        <span class="timeline-where">Uludağ University, in progress</span>
                    </li>
                    <li>
                        <span class="timeline-date">2019 – 2024</span>
                        <span class="timeline-what">Bachelor's in Economics</span>
                        <span class="timeline-where">Uludağ University</span>
                    </li>
                </ol>
            </div>
            <div>
                <h3 class="sub-title">Languages</h3>
                <dl class="language-list">
                    <div><dt>Azerbaijani</dt><dd>Native</dd></div>
                    <div><dt>Turkish</dt><dd>Native</dd></div>
                    <div><dt>English</dt><dd>C1, advanced</dd></div>
                    <div><dt>Russian</dt><dd>A1, beginner</dd></div>
                </dl>
            </div>
        </div>
    `
};

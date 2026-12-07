// To add a project, add an entry here. `screens` are names under
// assets/screens/ (made by tools/screens.py: plain phone screens, 3:5, no
// marketing art). `links` is optional: [{ label: 'Google Play', href: 'https://…' }]
const projects = [
    {
        title: 'CFD Insurance',
        kind: 'Insurance platform with customer and admin apps',
        text: 'Customers manage their policies, report claims and follow each claim until it is settled. Staff work from an admin panel for accounts and reporting.',
        tags: ['Secure sign-in', 'Admin panel', 'Reporting', 'Real-time updates', 'Notifications'],
        screens: [
            ['cfd-1', 'Home screen with policy shortcuts'],
            ['cfd-2', 'Campaign details'],
            ['cfd-3', 'My policies'],
        ],
    },
    {
        title: 'Taxymaxy',
        kind: 'Ride hailing: driver, customer and admin apps',
        text: 'Three connected apps with live location tracking and route planning through map services, plus in-app chat and payments.',
        tags: ['Map services', 'Route planning', 'Secure chat', 'Payments', 'Geolocation'],
        screens: [
            ['taxymaxy-1', 'Choosing a destination'],
            ['taxymaxy-2', 'Route on the map with vehicle types'],
            ['taxymaxy-3', 'Trip history'],
        ],
    },
    {
        title: 'Streaming app',
        kind: 'Video streaming with subscriptions',
        text: 'Video playback with quality controls and caching for uninterrupted viewing, together with subscription management and in-app purchases.',
        tags: ['Video player SDK', 'Subscriptions', 'In-app purchases', 'Buffering', 'Caching'],
        screens: [
            ['streaming-1', 'Sign in'],
            ['streaming-2', 'Discover feed'],
            ['streaming-3', 'Messages'],
        ],
    },
    {
        title: 'Ramadan & Prayer Times',
        kind: 'Prayer times, Qibla and Quran app',
        text: 'Location-based prayer times with six calculation methods (Diyanet, ISNA, MWL, Egypt, Umm al-Qura, Jafari), a Qibla finder, the full Quran with Turkish translation and audio, daily verses, prayer guides, a sahur alarm and personal notes.',
        tags: ['Qibla finder', 'Quran with audio', 'Calculation methods', 'Sahur alarm', 'Notifications'],
        screens: [
            ['ramadan-1', 'Countdown to sahur and iftar'],
            ['ramadan-2', 'Verse of the day'],
            ['ramadan-3', 'Prayer times with notifications'],
        ],
    },
    {
        title: 'UniTools',
        kind: 'Toolkit for university students',
        text: 'More than 20 tools in one app: OCR and barcode scanning, images to searchable PDF, an AI math solver, GPA calculator, exam tracker, Pomodoro timer, audio recorder, quick notes and ready-made email templates. Available in six languages.',
        tags: ['OCR', 'AI math solver', 'GPA calculator', 'PDF tools', '6 languages'],
        screens: [],
    },
    {
        title: 'Guitar Companion',
        kind: 'Guitar learning app',
        text: 'A scale explorer, chord library, chord progressions, metronome and tuner. Covers 18 scales and 82 chords, with a left-handed mode.',
        tags: ['Fretboard visualizer', 'Chord library', 'Metronome', 'Tuner'],
        screens: [
            ['guitar-1', 'Scale explorer'],
            ['guitar-2', 'Chord library'],
            ['guitar-3', 'Chord progressions'],
            ['guitar-4', 'Metronome'],
            ['guitar-5', 'Settings'],
        ],
    },
    {
        title: 'Macro Dashboard',
        kind: 'Macroeconomic data analysis',
        text: 'Pulls data from central bank APIs into a Python FastAPI backend and presents it in a Flutter app with econometric charting tools.',
        tags: ['FastAPI', 'Python', 'Central bank APIs', 'Econometric charts', 'Flutter'],
        screens: [
            ['macro-1', 'Country comparison'],
            ['macro-2', 'Econometric analysis'],
            ['macro-3', 'Compare and analyse series'],
            ['macro-4', 'Country comparison chart'],
            ['macro-5', 'Environmental indicators'],
            ['macro-6', 'Economics glossary'],
            ['macro-7', 'Interest rate chart'],
            ['macro-8', 'Sustainability summary'],
        ],
    },
];

// "Ramadan & Prayer Times" -> "ramadan-and-prayer-times" (the app wall links here).
const slug = (title) => title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const media = (p) => {
    if (!p.screens.length) return '';
    const imgs = p.screens.map(([name, alt]) =>
        `<img src="assets/screens/${name}.webp" alt="${p.title}: ${alt}" class="project-img" width="216" height="360" tabindex="0" role="button" aria-label="Enlarge: ${alt}" draggable="false" loading="lazy" decoding="async">`
    ).join('');
    return `<div class="project-gallery project-media" tabindex="0" aria-label="${p.title} screens, scroll sideways">${imgs}</div>`;
};

export const Projects = {
    header: 'Projects',
    body: `
        <h2 class="section-title">Projects</h2>
        <p class="lede">Apps I've designed and built, from the first screen to the server behind it. Select a screen to enlarge it.</p>

        <div class="project-list">
            ${projects.map((p) => `
            <article class="project" id="project-${slug(p.title)}">
                <div class="project-text">
                    <h3 class="project-title">${p.title}</h3>
                    <p class="project-kind">${p.kind}</p>
                    <p>${p.text}</p>
                    <ul class="tags">${p.tags.map((t) => `<li>${t}</li>`).join('')}</ul>
                    ${p.links && p.links.length ? `<p class="project-links">${p.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')}</p>` : ''}
                </div>
                ${media(p)}
            </article>`).join('')}
        </div>
    `
};

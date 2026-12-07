// To add a project, add an entry here and give it a cover: add it to
// tools/covers/cover.js (screens come from tools/screens.py), then run
// `python tools/covers/build.py <id>`. The id is the slug of the title.
// `links`: [{ label: 'Google Play', href: 'https://…' }, …]
const PLAY = 'https://play.google.com/store/apps/details?id=';

const projects = [
    {
        title: 'Ramazan Modu',
        kind: 'Prayer times, iftar and sahur app',
        text: 'Finds your location and shows Diyanet-compliant prayer times, counts down to sahur and iftar to the second, sends an adhan reminder for each prayer, and brings the Quran and daily verses.',
        tags: ['Prayer times', 'Iftar & sahur countdown', 'Adhan alerts', 'Quran', 'Daily verses'],
        links: [
            { label: 'Google Play', href: `${PLAY}com.codefellas.ramazan` },
            { label: 'App Store', href: 'https://apps.apple.com/us/app/ramazan-modu/id6761406852' },
        ],
    },
    {
        title: 'GuitarScales',
        kind: 'Toolkit for guitarists',
        text: 'Everything a guitarist practises with, in one app: a scale library on the fretboard (major, minor, pentatonic, blues and more), a chord dictionary, chord progressions, a metronome and a tuner.',
        tags: ['Scale library', 'Chord dictionary', 'Progressions', 'Metronome', 'Tuner'],
        links: [
            { label: 'Google Play', href: `${PLAY}com.codefellas.gitar` },
            { label: 'App Store', href: 'https://apps.apple.com/us/app/guitarscales/id6761441081' },
        ],
    },
    {
        title: 'Student MultiTool',
        kind: 'All-in-one app for students',
        text: 'A grade calculator, exam and homework tracker with reminders, colour-coded notes, QR and barcode scanning with automatic APA citations, OCR to searchable PDF and an AI math solver, in one app.',
        tags: ['Grade calculator', 'Exam tracker', 'OCR', 'Barcode & ISBN', 'AI math solver'],
        links: [
            { label: 'Google Play', href: `${PLAY}com.codefellas.studentmultitool` },
        ],
    },
    {
        title: 'CFD Insurance',
        kind: 'Insurance platform with customer and admin apps',
        text: 'Customers manage their policies, report claims and follow each claim until it is settled. Staff work from an admin panel for accounts and reporting.',
        tags: ['Secure sign-in', 'Admin panel', 'Reporting', 'Real-time updates', 'Notifications'],
    },
    {
        title: 'Taxymaxy',
        kind: 'Ride hailing: driver, customer and admin apps',
        text: 'Three connected apps with live location tracking and route planning through map services, plus in-app chat and payments.',
        tags: ['Map services', 'Route planning', 'Secure chat', 'Payments', 'Geolocation'],
    },
    {
        title: 'Macro Dashboard',
        kind: 'Macroeconomic data analysis',
        text: 'Pulls data from central bank APIs into a Python FastAPI backend and presents it in a Flutter app with econometric charting tools.',
        tags: ['FastAPI', 'Python', 'Central bank APIs', 'Econometric charts', 'Flutter'],
    },
    {
        title: 'Streaming app',
        kind: 'Video streaming with subscriptions',
        text: 'Video playback with quality controls and caching for uninterrupted viewing, together with subscription management and in-app purchases.',
        tags: ['Video player SDK', 'Subscriptions', 'In-app purchases', 'Caching'],
    },
];

// "Student MultiTool" -> "student-multitool" (cover files and the app wall's
// links use it). The cover already shows the name and icon, so the card's
// heading is for screen readers and search engines only.
const slug = (title) => title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const card = (p) => {
    const id = slug(p.title);
    const links = p.links && p.links.length
        ? `<p class="project-links">${p.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')}</p>`
        : '';
    return `
            <article class="project-card" id="project-${id}">
                <div class="project-media">
                    <img class="project-img project-cover"
                        src="assets/covers/${id}-1200.webp"
                        srcset="assets/covers/${id}-1200.webp 1200w, assets/covers/${id}.webp 2400w"
                        sizes="(max-width: 768px) 86vw, 560px"
                        data-full="assets/covers/${id}.webp"
                        width="1200" height="750" alt="${p.title}: app screens"
                        tabindex="0" role="button" aria-label="Enlarge the ${p.title} cover"
                        draggable="false" loading="lazy" decoding="async">
                </div>
                <div class="project-body">
                    <h3 class="project-title visually-hidden">${p.title}</h3>
                    <p class="project-kind">${p.kind}</p>
                    <p class="project-text">${p.text}</p>
                    <ul class="tags">${p.tags.map((t) => `<li>${t}</li>`).join('')}</ul>
                    ${links}
                </div>
            </article>`;
};

export const Projects = {
    header: 'Projects',
    body: `
        <div class="rail-head">
            <h2 class="section-title">Projects</h2>
            <div class="rail-controls">
                <button type="button" class="rail-btn" data-dir="-1" aria-label="Previous projects">&#8249;</button>
                <button type="button" class="rail-btn" data-dir="1" aria-label="Next projects">&#8250;</button>
            </div>
        </div>
        <p class="lede">Apps I've designed and built, from the first screen to the server behind it. The first three are live in the stores.</p>

        <div class="project-rail" tabindex="0" aria-label="Projects, scroll sideways">
            ${projects.map(card).join('')}
        </div>
    `
};

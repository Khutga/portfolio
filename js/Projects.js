// To add a project, add an entry here. `images` are paths under assets/;
// `shape` is 'wide' for landscape screenshots and 'tall' for phone screens.
// `links` is optional: [{ label: 'Google Play', href: 'https://…' }, …]
const projects = [
    {
        title: 'CFD Insurance',
        kind: 'Insurance platform with customer and admin apps',
        text: 'Customers manage their policies, report claims and follow each claim until it is settled. Staff work from an admin panel for accounts and reporting.',
        tags: ['Secure sign-in', 'Admin panel', 'Reporting', 'Real-time updates', 'Notifications'],
        images: ['cfd.webp'],
        shape: 'wide',
    },
    {
        title: 'Taxymaxy',
        kind: 'Ride hailing: driver, customer and admin apps',
        text: 'Three connected apps with live location tracking and route planning through map services, plus in-app chat and payments.',
        tags: ['Map services', 'Route planning', 'Secure chat', 'Payments', 'Geolocation'],
        images: ['taksi.webp'],
        shape: 'wide',
    },
    {
        title: 'Streaming app',
        kind: 'Video streaming with subscriptions',
        text: 'Video playback with quality controls and caching for uninterrupted viewing, together with subscription management and in-app purchases.',
        tags: ['Video player SDK', 'Subscriptions', 'In-app purchases', 'Buffering', 'Caching'],
        images: ['live.webp'],
        shape: 'wide',
    },
    {
        title: 'Ramadan & Prayer Times',
        kind: 'Prayer times, Qibla and Quran app',
        text: 'Location-based prayer times with six calculation methods (Diyanet, ISNA, MWL, Egypt, Umm al-Qura, Jafari), a Qibla finder, the full Quran with Turkish translation and audio, daily verses, prayer guides, a sahur alarm and personal notes.',
        tags: ['Qibla finder', 'Quran with audio', 'Calculation methods', 'Sahur alarm', 'Notifications'],
        images: ['ramadan.webp', 'ramadan2.webp', 'ramadan3.webp', 'ramadan4.webp'],
        alts: ['Ramadan app overview', 'Prayer times screen', 'Quran screen', 'Qibla screen'],
        shape: 'tall',
    },
    {
        title: 'UniTools',
        kind: 'Toolkit for university students',
        text: 'More than 20 tools in one app: OCR and barcode scanning, images to searchable PDF, an AI math solver, GPA calculator, exam tracker, Pomodoro timer, audio recorder, quick notes and ready-made email templates. Available in six languages.',
        tags: ['OCR', 'AI math solver', 'GPA calculator', 'PDF tools', '6 languages'],
        images: ['unitools.webp', 'unitools2.webp', 'unitools3.webp', 'unitools4.webp'],
        alts: ['UniTools home', 'UniTools calculator', 'UniTools converter', 'UniTools files'],
        shape: 'tall',
    },
    {
        title: 'Guitar Companion',
        kind: 'Guitar learning app',
        text: 'A scale explorer, chord library, chord progressions, metronome and tuner. Covers 18 scales and 82 chords, with a left-handed mode.',
        tags: ['Fretboard visualizer', 'Chord library', 'Metronome', 'Tuner'],
        images: ['guitar1.webp', 'guitar2.webp', 'guitar3.webp', 'guitar4.webp', 'guitar5.webp'],
        alts: ['Scale explorer', 'Chord library', 'Chord progressions', 'Metronome', 'Settings'],
        shape: 'tall',
    },
    {
        title: 'Macro Dashboard',
        kind: 'Macroeconomic data analysis',
        text: 'Pulls data from central bank APIs into a Python FastAPI backend and presents it in a Flutter app with econometric charting tools.',
        tags: ['FastAPI', 'Python', 'Central bank APIs', 'Econometric charts', 'Flutter'],
        images: ['macro1.webp', 'macro2.webp', 'macro3.webp', 'macro4.webp', 'macro5.webp', 'macro6.webp', 'macro7.webp', 'macro8.webp', 'macro9.webp'],
        shape: 'tall',
    },
];

// "Ramadan & Prayer Times" -> "ramadan-and-prayer-times" (the app wall links here).
const slug = (title) => title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const media = (p) => {
    const imgs = p.images.map((file, i) => {
        const alt = (p.alts && p.alts[i]) || (p.images.length > 1 ? `${p.title}, screen ${i + 1}` : p.title);
        return `<img src="assets/${file}" alt="${alt}" class="project-img" tabindex="0" role="button" aria-label="Enlarge: ${alt}" draggable="false" loading="lazy" decoding="async">`;
    }).join('');
    return p.images.length > 1
        ? `<div class="project-gallery project-media is-${p.shape}" tabindex="0" aria-label="${p.title} screenshots, scroll sideways">${imgs}</div>`
        : `<div class="project-image-wrapper project-media is-${p.shape}">${imgs}</div>`;
};

export const Projects = {
    header: 'Projects',
    body: `
        <h2 class="section-title">Projects</h2>
        <p class="lede">Apps I've designed and built, from the first screen to the server behind it. Select a screenshot to enlarge it.</p>

        <div class="project-list">
            ${projects.map((p) => `
            <article class="project" id="project-${slug(p.title)}">
                ${media(p)}
                <div class="project-text">
                    <h3 class="project-title">${p.title}</h3>
                    <p class="project-kind">${p.kind}</p>
                    <p>${p.text}</p>
                    <ul class="tags">${p.tags.map((t) => `<li>${t}</li>`).join('')}</ul>
                    ${p.links && p.links.length ? `<p class="project-links">${p.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')}</p>` : ''}
                </div>
            </article>`).join('')}
        </div>
    `
};

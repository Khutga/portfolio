// Cover content per project. Screens are names in source-images/screens/
// (made by tools/screens.py), in the order [left, centre, right]. `glow` is
// the app's own colour. Project ids match js/Projects.js.
const COVERS = {
    'cfd-insurance': {
        title: 'CFD Insurance',
        line: 'Policies, claims and campaigns, for customers and staff.',
        glow: '#2f80d8',
        phones: ['cfd-3', 'cfd-1', 'cfd-2'],
    },
    'taxymaxy': {
        title: 'Taxymaxy',
        line: 'Ride hailing with live tracking, for riders, drivers and admins.',
        glow: '#ff6a1a',
        phones: ['taxymaxy-1', 'taxymaxy-2', 'taxymaxy-3'],
    },
    'streaming-app': {
        title: 'Streaming app',
        line: 'Video streaming with subscriptions and chat.',
        glow: '#a23bd6',
        phones: ['streaming-1', 'streaming-2', 'streaming-3'],
    },
    'ramazan-modu': {
        title: 'Ramazan Modu',
        line: 'Prayer times for your location, with iftar and sahur countdowns.',
        glow: '#e0a640',
        icon: 'ramazan-modu-icon.png',
        phones: ['rm-2', 'rm-1', 'rm-3'],
    },
    'guitarscales': {
        title: 'GuitarScales',
        line: 'Scales, chords, a tuner and a metronome for every guitarist.',
        glow: '#e2552f',
        icon: 'guitarscales-icon.png',
        phones: ['gs-2', 'gs-1', 'gs-4'],
    },
    'student-multitool': {
        title: 'Student MultiTool',
        line: 'Grades, exams, scanning, notes and an AI math solver in one app.',
        glow: '#8b5cf6',
        icon: 'student-multitool-icon.png',
        tools: [
            ['Grades', 'M2 9l10-5 10 5-10 5-10-5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5'],
            ['Exams', 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M9 15l2 2 4-4'],
            ['Quick notes', 'M5 4h14v12l-4 4H5zM15 20v-4h4M8 9h8M8 13h5'],
            ['QR & barcode', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2'],
            ['OCR to PDF', 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 10h8M8 14h5'],
            ['Math solver', 'M3 13h3l3 7 5-16h7M15 11l4 4M19 11l-4 4'],
            ['Calculator', 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01'],
            ['Converter', 'M4 8h13l-3-3M20 16H7l3 3'],
            ['Pomodoro', 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6'],
        ],
    },
    'macro-dashboard': {
        title: 'Macro Dashboard',
        line: 'Central bank data, charted and compared across countries.',
        glow: '#2fd1b5',
        phones: ['macro-4', 'macro-home', 'macro-3'],
    },
};

const id = new URLSearchParams(location.search).get('p') || 'ramazan-modu';
const c = COVERS[id];
const root = document.getElementById('cover');
root.style.setProperty('--glow', c.glow);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let art = '';
if (c.phones) {
    const [left, centre, right] = c.phones;
    const phone = (name, pos) => `<div class="phone ${pos}"><img src="../../source-images/screens/${name}.webp" alt=""></div>`;
    art = phone(left, 'left') + phone(centre, 'centre') + phone(right, 'right');
} else {
    art = `<div class="tools">${c.tools.map(([label, d]) =>
        `<div class="tool"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${esc(label)}</div>`).join('')}</div>`;
}
const icon = c.icon ? `<img class="icon" src="../../source-images/store/${c.icon}" alt="">` : '';
root.innerHTML = `<div class="copy">${icon}<h1 class="title">${esc(c.title)}</h1><p class="line">${esc(c.line)}</p></div>${art}`;

// Once the screens are in: any phone that would end above the bottom edge is
// moved down until it runs past it (short screens, like Ramadan's, whose
// sources are cut off at the bottom).
const CUT = 750 + 24;
Promise.all([
    document.fonts.ready,
    ...Array.from(root.querySelectorAll('img')).map((img) => img.decode().catch(() => {})),
]).then(() => {
    for (const phone of root.querySelectorAll('.phone')) {
        const top = phone.offsetTop;
        const bottom = top + phone.offsetHeight;
        if (bottom < CUT) phone.style.top = `${top + (CUT - bottom)}px`;
    }
    document.body.dataset.ready = '1';
});

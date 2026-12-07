// One definition of a "lite" device (phones, data-saver, truly weak hardware),
// shared by the renderer, the background and the crystal so they always agree.
export function isLiteMode() {
    try {
        if (window.innerWidth < 768) return true;
        // Touch-first devices (phones, tablets) get the lighter scene even if
        // the page is wider than the screen for some reason.
        if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) return true;
        const conn = navigator.connection || navigator.webkitConnection;
        if (conn && conn.saveData) return true;
        // Truly weak devices only (e.g. 2GB RAM / 2 cores).
        // An i3 + MX130 + 12GB must get the full scene.
        if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
        if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
    } catch (e) { /* ignore */ }
    return false;
}

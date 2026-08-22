const KEY = 'screenshot-count';

export function nextShotNumber(): number {
    const current = parseInt(localStorage.getItem(KEY) || '0', 10) || 0;
    const next = current + 1;
    localStorage.setItem(KEY, String(next));
    return next;
}

// Theme: system (follow the OS), light or dark. The choice lives in localStorage under
// STORAGE_KEY; <html data-theme="light|dark"> pins a theme, no attribute follows the OS.
// theme-boot.js applies the stored choice before first paint; this module owns the toggle.
// Pure at import time: nothing here touches document, window or localStorage until called.

export const THEMES = ['system', 'light', 'dark'];
export const STORAGE_KEY = 'vein-theme';

const LABELS = { system: 'System', light: 'Light', dark: 'Dark' };
const THEME_COLOR = { light: '#F5F1ED', dark: '#100E11' };

/** The theme after `t` in the cycle system → light → dark → system; unknown → system. */
export function nextTheme(t) {
  const i = THEMES.indexOf(t);
  return i < 0 ? 'system' : THEMES[(i + 1) % THEMES.length];
}

/** The stored theme, or 'system' when nothing valid is stored or storage is unavailable. */
export function readTheme() {
  try {
    const t = globalThis.localStorage?.getItem(STORAGE_KEY);
    return THEMES.includes(t) ? t : 'system';
  } catch {
    return 'system';
  }
}

function storeTheme(t) {
  try {
    if (t === 'system') globalThis.localStorage?.removeItem(STORAGE_KEY);
    else globalThis.localStorage?.setItem(STORAGE_KEY, t);
  } catch {
    // Storage blocked (private mode, policy): the choice lasts for this page only.
  }
}

/** Applies `t` to <html> and to the theme-color metas. */
export function applyTheme(t, doc = globalThis.document) {
  const html = doc.documentElement;
  if (t === 'light' || t === 'dark') html.dataset.theme = t;
  else delete html.dataset.theme;
  for (const meta of doc.querySelectorAll('meta[name="theme-color"][media]')) {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light';
    meta.content = THEME_COLOR[t] ?? THEME_COLOR[scheme];
  }
}

/**
 * Wires the theme button: its label states the current mode, a click moves to the next one,
 * the choice persists, and a change in another tab is followed here.
 * Expects a child `[data-theme-label]` for the visible label (falls back to the button text).
 */
export function initThemeToggle(button) {
  if (!button || button.dataset.themeReady) return;
  button.dataset.themeReady = 'true';
  const doc = button.ownerDocument;
  const label = button.querySelector('[data-theme-label]') ?? button;
  const show = (t) => {
    label.textContent = LABELS[t];
    button.dataset.mode = t;
    button.setAttribute('aria-label', `Theme: ${LABELS[t]}. Change theme`);
    button.title = `Theme: ${LABELS[t]} (click to change)`;
  };
  let current = readTheme();
  applyTheme(current, doc);
  show(current);
  button.addEventListener('click', () => {
    current = nextTheme(current);
    storeTheme(current);
    applyTheme(current, doc);
    show(current);
  });
  doc.defaultView?.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    current = readTheme();
    applyTheme(current, doc);
    show(current);
  });
}

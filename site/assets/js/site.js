// The one entry script on every page. Shared behaviour first, then page modules loaded only
// when their root element is on the page (ruling R3). A module that fails to load or start
// logs one console.warn and leaves its static fallback in place.
import { initThemeToggle } from './theme.js';
import { initTabs, initCopy, initReveal } from './ui.js';
import { highlightAll } from './highlight.js';

// selector → module → export name. Each export is init<Name>(root: HTMLElement): void.
const LAZY = [
  { selector: '[data-circulation]', module: './circulation.js', name: 'initCirculation' },
  { selector: '[data-terminal]', module: './terminal.js', name: 'initTerminal' },
  { selector: '[data-demos]', module: './demos.js', name: 'initDemos' },
  { selector: '[data-roadmap]', module: './roadmap.js', name: 'initRoadmap' },
  { selector: '[data-docs]', module: './docs.js', name: 'initDocs' },
];

function safely(what, fn) {
  try {
    fn();
  } catch (e) {
    console.warn(`vein site: ${what} did not start`, e);
  }
}

async function loadLazy(entry, roots) {
  let mod;
  try {
    mod = await import(new URL(entry.module, import.meta.url).href);
  } catch (e) {
    console.warn(`vein site: ${entry.module} did not load`, e);
    return;
  }
  const init = mod[entry.name];
  if (typeof init !== 'function') {
    console.warn(`vein site: ${entry.module} has no ${entry.name}`);
    return;
  }
  for (const root of roots) {
    try {
      init(root);
    } catch (e) {
      console.warn(`vein site: ${entry.name} failed`, e);
      return;
    }
  }
}

const toggle = document.getElementById('theme-toggle');
if (toggle) safely('theme toggle', () => initThemeToggle(toggle));
safely('tabs', () => initTabs(document.body));
safely('copy buttons', () => initCopy(document.body));
safely('highlighter', () => highlightAll(document));
safely('reveals', () => initReveal(document.body));

for (const entry of LAZY) {
  const roots = [...document.querySelectorAll(entry.selector)];
  if (roots.length) loadLazy(entry, roots);
}

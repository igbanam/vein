// Docs pages: sidebar, "On this page", previous/next, and the search palette (ruling R3).
// site.js calls initDocs(root) for the element carrying data-docs (the <body> of every docs page).
// Page contract: <body data-doc="<slug>"> (the docs index uses data-doc="index"); <main> holds
// one h1, a .preview callout, then h2/h3 with ids. Empty slots that this module fills:
// <nav id="docs-sidebar">, <nav id="docs-toc">, <nav id="docs-pager">. Missing slots are skipped.
import { DOCS, flatPages, neighbours, hrefFor } from '../data/docs-nav.js';
import { search, navEntry, mergeIndex } from './search.js';

const INDEX_KEY = 'vein-docs-index-v2';
let started = false;

// ---------- Small DOM helper ----------

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function svgIcon(path) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', path);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.4');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}

const CHEVRON = 'M4.5 6.25 8 9.75l3.5-3.5';

// A disclosure for narrow screens: the button toggles data-open on `nav`; CSS shows the panel
// always on wide screens and only when open on narrow ones.
function disclosure(nav, panel, label, current) {
  const id = `${nav.id}-panel`;
  panel.id = id;
  const button = h('button', { class: 'docs-disclosure', type: 'button', 'aria-expanded': 'false', 'aria-controls': id },
    h('span', { class: 'docs-disclosure__label', text: label }),
    current ? h('span', { class: 'docs-disclosure__current', text: current }) : null,
    svgIcon(CHEVRON));
  const set = (open) => {
    button.setAttribute('aria-expanded', String(open));
    nav.toggleAttribute('data-open', open);
  };
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.hasAttribute('data-open') && getComputedStyle(button).display !== 'none') {
      set(false);
      button.focus();
    }
  });
  return button;
}

// ---------- Sidebar ----------

function buildSidebar(nav, slug, fromIndex) {
  const panel = h('div', { class: 'docs-sidebar__panel' });
  let currentTitle = '';
  for (const group of DOCS) {
    const headingId = `docs-group-${group.group.toLowerCase()}`;
    const list = h('ul', { 'aria-labelledby': headingId });
    for (const page of group.pages) {
      const here = page.slug === slug;
      if (here) currentTitle = page.title;
      list.append(h('li', {}, h('a', {
        class: 'docs-sidebar__link',
        href: hrefFor(page.slug, fromIndex),
        'aria-current': here ? 'page' : null,
        text: page.title,
      })));
    }
    panel.append(h('p', { class: 'docs-sidebar__group', id: headingId, text: group.group }), list);
  }
  nav.replaceChildren(disclosure(nav, panel, 'Docs menu', currentTitle), panel);
  // Bring the current page into view inside the sidebar's own scroll area (not the page).
  const current = panel.querySelector('[aria-current="page"]');
  if (current && nav.scrollHeight > nav.clientHeight) {
    const top = current.offsetTop - nav.clientHeight / 3;
    if (top > 0) nav.scrollTop = top;
  }
}

// ---------- On this page ----------

function buildToc(nav, main) {
  const headings = [...main.querySelectorAll('h2[id], h3[id]')].filter((el) => !el.closest('nav, dialog'));
  if (headings.length < 2) {
    nav.hidden = true;
    return;
  }
  const list = h('ul');
  const links = new Map();
  for (const el of headings) {
    const a = h('a', { class: 'docs-toc__link', href: `#${el.id}`, text: el.textContent.trim() });
    links.set(el, a);
    list.append(h('li', { class: el.tagName === 'H3' ? 'docs-toc__sub' : null }, a));
  }
  const panel = h('div', { class: 'docs-toc__panel' }, h('p', { class: 'docs-toc__title', 'aria-hidden': 'true', text: 'On this page' }), list);
  nav.replaceChildren(disclosure(nav, panel, 'On this page'), panel);

  // Highlight the heading in view without layout reads on scroll. An IntersectionObserver's root
  // runs from just under the sticky header to far below the page, so a heading is fully inside it
  // until it scrolls up past the header line; any jump across that line fires a callback. The
  // current heading is the last one that has passed the line (the first while none has). A second
  // observer on a sentinel after the footer makes the last heading current at the page bottom.
  const headerLine = Math.round(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 76) + 8;
  const last = headings[headings.length - 1];
  const passed = new Set();
  let active = null;
  let atBottom = false;
  const setActive = (el) => {
    if (el === active) return;
    if (active) links.get(active).removeAttribute('aria-current');
    active = el;
    links.get(active).setAttribute('aria-current', 'location');
  };
  const choose = () => {
    if (atBottom) return setActive(last);
    let pick = headings[0];
    for (const el of headings) if (passed.has(el)) pick = el;
    setActive(pick);
  };
  setActive(headings[0]);
  const line = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.intersectionRatio < 1) passed.add(e.target);
      else passed.delete(e.target);
    }
    choose();
  }, { rootMargin: `-${headerLine}px 0px 100000px 0px`, threshold: [0, 1] });
  headings.forEach((el) => line.observe(el));
  const end = h('div', { class: 'docs-end', 'aria-hidden': 'true' });
  document.body.append(end);
  new IntersectionObserver(([e]) => {
    atBottom = e.isIntersecting;
    choose();
  }).observe(end);
}

// ---------- Previous and next ----------

function buildPager(nav, slug, fromIndex) {
  const { prev, next } = neighbours(slug);
  if (!prev && !next) {
    nav.hidden = true;
    return;
  }
  const link = (page, dir) => h('a', { class: `docs-pager__link docs-pager__link--${dir}`, href: hrefFor(page.slug, fromIndex), rel: dir },
    h('span', { class: 'docs-pager__dir', text: dir === 'prev' ? 'Previous' : 'Next' }),
    h('span', { class: 'docs-pager__title', text: page.title }));
  nav.replaceChildren(prev ? link(prev, 'prev') : h('span'), next ? link(next, 'next') : h('span'));
}

// ---------- Search index ----------

function clip(s, n = 240) {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

// Reads one fetched docs page into entries: one for the page, one per h2/h3 with an id.
function readPage(page, html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const main = doc.querySelector('main');
  if (!main) return [];
  main.querySelectorAll('nav, .preview, .docs-crumbs, script, style').forEach((el) => el.remove());
  const h1 = main.querySelector('h1');
  const paras = [...main.querySelectorAll('p')].slice(0, 2).map((p) => p.textContent).join(' ');
  const entries = [{
    slug: page.slug, hash: '', group: page.group,
    title: h1 ? h1.textContent.trim() : page.title,
    text: clip(`${page.summary} ${paras}`, 600),
    blurb: page.summary,
  }];
  for (const el of main.querySelectorAll('h2[id], h3[id]')) {
    let text = '';
    for (let n = el.nextElementSibling; n && !/^H[1-3]$/.test(n.tagName) && text.length < 400; n = n.nextElementSibling) {
      if (n.matches('p, ul, ol')) text += ` ${n.textContent}`;
    }
    entries.push({
      slug: page.slug, hash: el.id, group: page.group, page: page.title,
      title: '', heading: el.textContent.trim(), text: clip(text, 400), blurb: clip(text, 120),
    });
  }
  return entries;
}

function navEntries() {
  return flatPages().map(navEntry);
}

function loadCachedIndex() {
  try {
    const raw = sessionStorage.getItem(INDEX_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

// Fetches every docs page; a page that fails keeps its nav entry (mergeIndex). The result is
// cached for the session only when at least one page loaded, so a fully failed crawl is retried
// on the next page and never replaces nav-only search.
async function crawl(fromIndex) {
  const pages = flatPages();
  const crawled = await Promise.all(pages.map(async (page) => {
    try {
      const res = await fetch(new URL(hrefFor(page.slug, fromIndex), location.href));
      if (!res.ok) return null;
      return readPage(page, await res.text());
    } catch {
      return null;
    }
  }));
  const entries = mergeIndex(pages, crawled);
  if (crawled.some((got) => got && got.length)) {
    try { sessionStorage.setItem(INDEX_KEY, JSON.stringify(entries)); } catch { /* storage full or off */ }
  }
  return entries;
}

// ---------- Search palette ----------

function isEditable(el) {
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function isMac() {
  const p = navigator.userAgentData?.platform || navigator.platform || '';
  return /mac|iphone|ipad|ipod/i.test(p);
}

function buildPalette(slug, fromIndex) {
  let entries = loadCachedIndex();
  let indexing = null;
  let results = [];
  let active = -1;
  let returnTo = null;
  let restoreFocus = true;

  const input = h('input', {
    class: 'search-palette__input', type: 'search', role: 'combobox', 'aria-autocomplete': 'list',
    'aria-expanded': 'false', 'aria-controls': 'search-results', 'aria-label': 'Search the docs',
    placeholder: 'Search the docs', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go',
  });
  const closeButton = h('button', { class: 'search-palette__close', type: 'button', 'aria-label': 'Close search' }, h('kbd', { text: 'Esc' }));
  const list = h('ul', { class: 'search-palette__results', id: 'search-results', role: 'listbox', 'aria-label': 'Results' });
  const status = h('p', { class: 'search-palette__status', role: 'status', 'aria-live': 'polite' });
  const dialog = h('dialog', { class: 'search-palette', 'aria-label': 'Search the docs' },
    h('div', { class: 'search-palette__box' },
      h('div', { class: 'search-palette__field' }, svgIcon('M7 12.25a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5zM14.25 14.25l-3.5-3.5'), input, closeButton),
      status,
      list,
      h('p', { class: 'search-palette__hints', 'aria-hidden': 'true' },
        h('span', {}, h('kbd', { text: '↑' }), h('kbd', { text: '↓' }), ' to move'),
        h('span', {}, h('kbd', { text: 'Enter' }), ' to open'),
        h('span', {}, h('kbd', { text: 'Esc' }), ' to close'))));
  document.body.append(dialog);

  const hrefOf = (e) => new URL(`${hrefFor(e.slug, fromIndex)}${e.hash ? `#${e.hash}` : ''}`, location.href);

  const setActive = (i) => {
    const items = list.children;
    if (active >= 0 && items[active]) items[active].setAttribute('aria-selected', 'false');
    active = i;
    if (active >= 0 && items[active]) {
      items[active].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const render = () => {
    const q = input.value;
    results = search(q, entries || navEntries(), 8);
    list.replaceChildren(...results.map((e, i) => {
      const url = hrefOf(e);
      return h('li', { role: 'option', id: `search-result-${i}`, 'aria-selected': 'false', class: 'search-palette__item' },
        h('a', { href: url.href, tabindex: '-1' },
          h('span', { class: 'search-palette__trail', text: e.heading ? `${e.group} › ${e.page}` : e.group }),
          h('span', { class: 'search-palette__name', text: e.heading || e.title }),
          e.blurb ? h('span', { class: 'search-palette__blurb', text: e.blurb }) : null));
    }));
    input.setAttribute('aria-expanded', String(results.length > 0));
    active = -1;
    setActive(results.length ? 0 : -1);
    if (!q.trim()) status.textContent = indexing ? 'Indexing the docs…' : 'Type to search page titles, headings and text.';
    else if (!results.length) status.textContent = `No results for “${q.trim()}”.`;
    else status.textContent = `${results.length} result${results.length === 1 ? '' : 's'}.`;
  };

  const ensureIndex = () => {
    if (entries || indexing) return;
    indexing = crawl(fromIndex).then((built) => {
      entries = built;
      indexing = null;
      if (dialog.open) render();
    });
  };

  const go = (a) => {
    const url = new URL(a.href);
    if (url.pathname === location.pathname && url.hash) {
      restoreFocus = false;
      dialog.close();
      const raw = url.hash.slice(1);
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // A malformed escape: look the id up as written.
      }
      const target = document.getElementById(id);
      history.pushState(null, '', url.hash);
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.scrollIntoView();
        target.focus({ preventScroll: true });
      }
      return;
    }
    restoreFocus = false;
    location.assign(url.href);
  };

  const open = () => {
    if (dialog.open) return;
    returnTo = document.activeElement;
    restoreFocus = true;
    dialog.showModal();
    input.focus();
    input.select();
    ensureIndex();
    render();
  };
  const close = () => { if (dialog.open) dialog.close(); };

  dialog.addEventListener('close', () => {
    if (restoreFocus && returnTo && typeof returnTo.focus === 'function' && returnTo.isConnected) returnTo.focus();
    returnTo = null;
  });
  // A click on the backdrop lands on the dialog itself.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  closeButton.addEventListener('click', close);
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const n = results.length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((active + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((active - 1 + n) % n); }
    else if (e.key === 'Escape') {
      // A search input clears itself on the first Escape; the palette closes at once instead.
      e.preventDefault();
      close();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const a = list.children[active]?.querySelector('a');
      if (a) go(a);
    }
  });
  list.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(a);
  });
  list.addEventListener('mousemove', (e) => {
    const li = e.target.closest('li[role="option"]');
    if (li) setActive([...list.children].indexOf(li));
  });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const k = e.key.toLowerCase();
    if (k === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      if (dialog.open) close(); else open();
    } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !dialog.open && !isEditable(e.target)) {
      e.preventDefault();
      open();
    }
  });

  const key = isMac() ? '⌘K' : 'Ctrl K';
  for (const el of document.querySelectorAll('[data-search-key]')) el.textContent = key;
  for (const button of document.querySelectorAll('[data-search-open]')) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-keyshortcuts', isMac() ? 'Meta+K /' : 'Control+K /');
    button.addEventListener('click', open);
  }
  return { open, close };
}

// ---------- Entry ----------

export function initDocs(root) {
  if (started) return;
  started = true;
  const slug = document.body.dataset.doc || 'index';
  const fromIndex = slug === 'index';
  const main = root.querySelector('main') || document.querySelector('main');
  const sidebar = root.querySelector('#docs-sidebar');
  const toc = root.querySelector('#docs-toc');
  const pager = root.querySelector('#docs-pager');
  if (sidebar) buildSidebar(sidebar, slug, fromIndex);
  if (toc && main) buildToc(toc, main);
  if (pager) buildPager(pager, slug, fromIndex);
  buildPalette(slug, fromIndex);
  document.documentElement.classList.add('docs-ready');
}

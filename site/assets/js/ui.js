// Shared widgets: ARIA tabs, copy buttons on code blocks, scroll reveals.
// Every init function takes a root and is safe to call twice on the same root.

/**
 * ARIA tabs. Markup (panels are not `hidden` in HTML, so every panel reads without JavaScript):
 *   <div role="tablist" aria-label="…">
 *     <button role="tab" id="tab-a" aria-controls="panel-a" aria-selected="true" data-tab="a">A</button>
 *     …
 *   </div>
 *   <div role="tabpanel" id="panel-a" aria-labelledby="tab-a">…</div>
 * Roving tabindex; Left/Right (Up/Down when aria-orientation="vertical"), Home and End move and
 * select. Selecting dispatches a bubbling `tabchange` CustomEvent on the tablist with
 * detail.id = the tab's data-tab (or its id).
 */
export function initTabs(root) {
  const lists = [...(root.matches?.('[role="tablist"]') ? [root] : []), ...root.querySelectorAll('[role="tablist"]')];
  for (const list of lists) {
    if (list.dataset.tabsReady) continue;
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    if (!tabs.length) continue;
    list.dataset.tabsReady = 'true';
    const doc = list.ownerDocument;
    const panelOf = (tab) => doc.getElementById(tab.getAttribute('aria-controls') ?? '');
    const vertical = list.getAttribute('aria-orientation') === 'vertical';

    const select = (tab, { focus = false, announce = true } = {}) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = panelOf(t);
        if (panel) panel.hidden = !on;
      }
      if (focus) tab.focus();
      if (announce) {
        list.dispatchEvent(new CustomEvent('tabchange', { bubbles: true, detail: { id: tab.dataset.tab ?? tab.id } }));
      }
    };

    for (const tab of tabs) {
      const panel = panelOf(tab);
      if (panel && !panel.hasAttribute('tabindex')) panel.tabIndex = 0;
    }
    const initial = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
    select(initial, { announce: false });

    list.addEventListener('click', (e) => {
      const tab = e.target.closest?.('[role="tab"]');
      if (tab && tabs.includes(tab)) select(tab, { focus: true });
    });
    list.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(doc.activeElement);
      if (i < 0) return;
      const prev = vertical ? 'ArrowUp' : 'ArrowLeft';
      const next = vertical ? 'ArrowDown' : 'ArrowRight';
      let j = null;
      if (e.key === prev) j = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === next) j = (i + 1) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      if (j === null) return;
      e.preventDefault();
      select(tabs[j], { focus: true });
    });
  }
}

const COPY_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

/**
 * Adds a copy button to each `pre[data-copy]` under root. The button copies the attribute's
 * text when it is non-empty, else the code's text, and announces the result in an aria-live
 * region. The pre is wrapped in `.code-block` unless its parent already is one.
 */
export function initCopy(root) {
  for (const pre of root.querySelectorAll('pre[data-copy]')) {
    if (pre.dataset.copyReady) continue;
    pre.dataset.copyReady = 'true';
    const doc = pre.ownerDocument;
    let box = pre.parentElement;
    if (!box?.classList.contains('code-block')) {
      box = doc.createElement('div');
      box.className = 'code-block';
      pre.replaceWith(box);
      box.append(pre);
    }
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'copy-button';
    button.innerHTML = `${COPY_ICON}<span>Copy</span>`;
    button.setAttribute('aria-label', 'Copy code');
    const live = doc.createElement('span');
    live.className = 'visually-hidden';
    live.setAttribute('aria-live', 'polite');
    box.append(button, live);
    const text = button.querySelector('span');
    let timer = 0;
    button.addEventListener('click', async () => {
      const value = pre.dataset.copy || pre.textContent.replace(/\n$/, '');
      let ok = false;
      try {
        await doc.defaultView.navigator.clipboard.writeText(value);
        ok = true;
      } catch {
        ok = false;
      }
      const word = ok ? 'Copied' : 'Copy failed';
      text.textContent = word;
      live.textContent = word;
      button.dataset.state = ok ? 'done' : 'failed';
      clearTimeout(timer);
      timer = setTimeout(() => {
        text.textContent = 'Copy';
        live.textContent = '';
        delete button.dataset.state;
      }, 1800);
    });
  }
}

/**
 * Scroll reveals for `[data-reveal]`. Where scroll-driven animation is supported, CSS does the
 * work and this does nothing. Otherwise it marks <html class="reveal-ready"> (the only state in
 * which CSS hides unrevealed elements) and adds `.is-in` as each element enters the viewport.
 */
export function initReveal(root) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  const items = [...root.querySelectorAll('[data-reveal]:not(.is-in)')];
  if (!items.length || !win) return;
  if (win.CSS?.supports?.('animation-timeline: view()')) return;
  const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in win)) {
    for (const el of items) el.classList.add('is-in');
    return;
  }
  doc.documentElement.classList.add('reveal-ready');
  const io = new win.IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  for (const el of items) io.observe(el);
}

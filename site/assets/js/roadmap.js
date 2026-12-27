// The roadmap: the wave timeline and the filterable Rails parity map, rendered from
// ../data/progress.js. initRoadmap(root) fills whichever parts exist inside root:
//   [data-roadmap-waves]  → the wave timeline
//   [data-roadmap-parity] → the parity map (status chips with counts, search, grouped table)
// Used on the landing page and on the docs status page.
import { STATUSES, STATUS_LABELS, WAVES, PARITY } from '../data/progress.js';
import { filterRows, countBy, groupByArea } from './parity.js';

const BUILT_HINT = 'Merged into release and in a tagged version';
let uid = 0;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

// Text with `code` spans (the data uses backticks, as the design documents do).
function withCode(text) {
  return String(text).split('`').map((part, i) => (i % 2 ? el('code', { text: part }) : part));
}

function badge(status) {
  return el('span', {
    class: 'status-badge',
    'data-status': status,
    title: status === 'built' ? BUILT_HINT : null,
  }, el('span', { class: 'status-badge__node', 'aria-hidden': 'true' }), STATUS_LABELS[status] ?? status);
}

function searchIcon() {
  const icon = el('span', { class: 'parity-search__icon', 'aria-hidden': 'true' });
  icon.innerHTML = '<svg viewBox="0 0 16 16" focusable="false"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.4 10.4 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  return icon;
}

function formatDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// ---------- Wave timeline ----------

export function renderWaves(host) {
  const list = el('ol', { class: 'waves', 'aria-label': 'Delivery waves' },
    WAVES.map((w) => el('li', { class: 'wave', 'data-status': w.status },
      el('span', { class: 'wave__node', 'aria-hidden': 'true' }),
      el('p', { class: 'wave__id' }, `Wave ${w.id}`),
      el('h3', { class: 'wave__title' }, w.title),
      el('p', { class: 'wave__summary' }, withCode(w.summary)),
      el('p', { class: 'wave__meta' },
        w.date
          ? [el('span', { text: 'Done ' }), el('time', { datetime: w.date, text: formatDate(w.date) })]
          : STATUS_LABELS[w.status] + (w.status === 'building' ? ' now' : '')))));
  host.replaceChildren(list);
}

// ---------- Parity map ----------

export function renderParity(host) {
  const id = `parity-${++uid}`;
  const state = { status: null, query: '' };

  const chips = new Map();
  const chip = (status, label) => {
    const b = el('button', {
      type: 'button',
      class: 'parity-chip',
      'data-status': status ?? 'all',
      'aria-pressed': status === null ? 'true' : 'false',
      title: status === 'built' ? BUILT_HINT : null,
    },
    el('span', { class: 'status-badge__node', 'aria-hidden': 'true' }),
    el('span', { class: 'parity-chip__label', text: label }),
    el('span', { class: 'parity-chip__count', text: '0' }));
    b.addEventListener('click', () => {
      state.status = state.status === status ? null : status;
      update();
    });
    chips.set(status, b);
    return b;
  };

  const search = el('input', {
    id: `${id}-q`,
    class: 'parity-search__input',
    type: 'search',
    placeholder: 'Search: jobs, smtp, vein.record',
    autocomplete: 'off',
    spellcheck: 'false',
    'aria-controls': `${id}-table`,
  });
  search.addEventListener('input', () => { state.query = search.value; update(); });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ''; state.query = ''; update(); }
  });

  const live = el('p', { class: 'parity-summary', 'aria-live': 'polite', id: `${id}-summary` });
  const body = el('div', { class: 'parity-body' });

  const tools = el('div', { class: 'parity-tools' },
    el('div', { class: 'parity-chips', role: 'group', 'aria-label': 'Filter by status' },
      chip(null, 'All'), STATUSES.map((s) => chip(s, STATUS_LABELS[s]))),
    el('div', { class: 'parity-search' },
      el('label', { class: 'visually-hidden', for: `${id}-q`, text: 'Search the parity map' }),
      searchIcon(),
      search));

  const legend = el('p', { class: 'parity-legend' },
    el('strong', { text: 'Built' }), ' means merged into ', el('code', { text: 'release' }),
    ' and in a tagged version. ', el('strong', { text: 'Later' }), ' marks an extension point left for a later decision; ',
    el('strong', { text: 'Not planned' }), ' is a deliberate non-goal.');

  host.replaceChildren(tools, legend, live, body);

  function update() {
    const byQuery = filterRows(PARITY, { query: state.query });
    const counts = countBy(byQuery);
    for (const [status, b] of chips) {
      const n = status === null ? byQuery.length : counts[status];
      b.setAttribute('aria-pressed', String(state.status === status));
      b.querySelector('.parity-chip__count').textContent = String(n);
      b.classList.toggle('is-empty', n === 0);
    }

    const rows = filterRows(byQuery, { status: state.status });
    const q = state.query.trim();
    const scope = [state.status && STATUS_LABELS[state.status].toLowerCase(), q && `matching “${q}”`].filter(Boolean).join(', ');
    live.textContent = rows.length === PARITY.length
      ? `${PARITY.length} Rails features`
      : `${rows.length} of ${PARITY.length} Rails features${scope ? ` (${scope})` : ''}`;

    if (rows.length === 0) {
      const reset = el('button', { type: 'button', class: 'button button--ghost', text: 'Show every feature' });
      reset.addEventListener('click', () => {
        state.status = null; state.query = ''; search.value = ''; update(); search.focus();
      });
      body.replaceChildren(el('div', { class: 'parity-empty' },
        el('p', { text: 'No Rails feature matches this filter.' }), reset));
      return;
    }

    const table = el('table', { class: 'parity-table', id: `${id}-table` },
      el('caption', { class: 'visually-hidden', text: 'Rails 8.1 features, their Vein form, delivery wave and status, grouped by Rails area' }),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: 'Rails feature' }),
        el('th', { scope: 'col', text: 'Vein form' }),
        el('th', { scope: 'col', text: 'Wave' }),
        el('th', { scope: 'col', text: 'Status' }))),
      groupByArea(rows).map((g) => el('tbody', { class: 'parity-group' },
        el('tr', { class: 'parity-area' },
          el('th', { scope: 'rowgroup', colspan: '4' },
            el('span', { class: 'parity-area__name', text: g.area }),
            el('span', { class: 'parity-area__count', text: `${g.rows.length}` }))),
        g.rows.map((r) => el('tr', { class: 'parity-row', 'data-status': r.status },
          el('th', { scope: 'row', class: 'parity-row__feature' },
            r.feature, r.note ? el('span', { class: 'parity-row__note', text: r.note }) : null),
          el('td', { class: 'parity-row__vein' }, el('code', { text: r.vein })),
          el('td', { class: /^\d/.test(r.wave) ? 'parity-row__wave' : 'parity-row__wave is-none' },
            /^\d/.test(r.wave) ? el('span', { class: 'parity-row__label', 'aria-hidden': 'true', text: 'Wave ' }) : null,
            r.wave),
          el('td', { class: 'parity-row__status' }, badge(r.status)))))));
    body.replaceChildren(table);
  }

  update();
}

export function initRoadmap(root) {
  if (!root || root.dataset.roadmapReady) return;
  root.dataset.roadmapReady = 'true';
  const waves = root.querySelector('[data-roadmap-waves]');
  if (waves) renderWaves(waves);
  const parity = root.querySelector('[data-roadmap-parity]');
  if (parity) renderParity(parity);
}

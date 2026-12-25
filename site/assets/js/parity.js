// Pure filters for the Rails parity map. No DOM; Node's test runner imports this.
import { STATUSES } from '../data/progress.js';

/** Rows whose status equals `status` (null/undefined/'' = any) and whose area, feature or
 *  vein contains `query` (case-insensitive; blank = any). Order is kept. */
export function filterRows(rows, { status = null, query = '' } = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  return rows.filter((r) =>
    (!status || r.status === status) &&
    (!q || [r.area, r.feature, r.vein].some((s) => String(s ?? '').toLowerCase().includes(q))));
}

/** Count of rows per status, every status present (zero if none), in STATUSES order. */
export function countBy(rows) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const r of rows) if (r.status in counts) counts[r.status] += 1;
  return counts;
}

/** Consecutive rows grouped by area: [{ area, rows }], in first-seen order, empty areas absent. */
export function groupByArea(rows) {
  const groups = [];
  const index = new Map();
  for (const r of rows) {
    let g = index.get(r.area);
    if (!g) { g = { area: r.area, rows: [] }; index.set(r.area, g); groups.push(g); }
    g.rows.push(r);
  }
  return groups;
}

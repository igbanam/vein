// The circulation's model: the stages of `Site.Web.handle` (design section 7) and the route
// each sample request takes through them. Pure: no DOM, no window.

/** @type {{id: string, label: string, short: string, arm: 'in'|'core'|'out', code: string}[]} */
export const STAGES = [
  { id: 'host', label: 'Host check', short: 'HOST', arm: 'in', code: 'vein.web.before_routing(mut req, config)' },
  { id: 'static', label: 'Static files', short: 'STATIC', arm: 'in', code: 'http.serve_file(...)' },
  { id: 'override', label: 'Method override', short: 'OVERRIDE', arm: 'in', code: '_method=patch → PATCH' },
  { id: 'visit', label: 'Visit · session · CSRF', short: 'VISIT', arm: 'in', code: 'let visit = vein.web.Visit.open_within(req, config, body_limit(req, config))' },
  { id: 'router', label: 'Router', short: 'ROUTER', arm: 'core', code: 'http.dispatch(router, mut req)' },
  { id: 'controller', label: 'Controller', short: 'CONTROLLER', arm: 'core', code: 'fn show(id: i64) -> http.Response' },
  { id: 'model', label: 'Model', short: 'MODEL', arm: 'core', code: 'let post = Post.require(id)?' },
  { id: 'view', label: 'View', short: 'VIEW', arm: 'core', code: 'vein.web.html(200, views.layouts.application(_page, "Post", views.posts.show(_page, post, _body_text)))' },
  { id: 'finish', label: 'Finish · cookies · headers', short: 'FINISH', arm: 'out', code: 'vein.web.finish(move visit, move reply, config)' },
  { id: 'log', label: 'Request log', short: 'LOG', arm: 'out', code: '// one record, target vein.web.request' },
];

/** @type {{id: string, method: string, path: string, status: number, note: string}[]} */
export const REQUESTS = [
  { id: 'show', method: 'GET', path: '/posts/42', status: 200, note: 'A page: every stage runs.' },
  { id: 'asset', method: 'GET', path: '/assets/app-3f9c1e.css', status: 200, note: 'Answered before routing.' },
  { id: 'csrf', method: 'POST', path: '/posts', status: 422, note: 'No CSRF token: the visit refuses it.' },
  { id: 'missing', method: 'GET', path: '/posts/999', status: 404, note: 'Post.require fails NotFound.' },
  { id: 'up', method: 'GET', path: '/up', status: 200, note: 'The health check: no model, no view.' },
];

export const STATUS_TEXT = { 200: 'OK', 404: 'Not Found', 422: 'Unprocessable Content' };

const ORDER = STAGES.map((s) => s.id);
const IN = ['host', 'static', 'override', 'visit'];
const OUT = ['finish', 'log'];

// Per request: the stages it passes, where it is answered early (if anywhere), whether it crosses
// the V by a shunt, and the route the router matched (not shown: since v0.6.0 the request log
// has no route field).
const ROUTES = {
  show: { stages: ORDER, stop: null, shunt: false, route: '/posts/{id}' },
  asset: { stages: ['host', 'static', ...OUT], stop: 'static', shunt: true, route: null },
  csrf: { stages: [...IN, ...OUT], stop: 'visit', shunt: true, route: null },
  missing: { stages: [...IN, 'router', 'controller', 'model', ...OUT], stop: 'model', shunt: false, route: '/posts/{id}' },
  up: { stages: [...IN, 'router', 'controller', ...OUT], stop: null, shunt: false, route: '/up' },
};

function requestFor(id) {
  const req = REQUESTS.find((r) => r.id === id);
  if (!req || !Object.hasOwn(ROUTES, id)) throw new RangeError(`no such request: ${String(id)}`);
  return req;
}

/**
 * The route a request takes through the stages.
 * @param {string} id
 * @returns {{stages: string[], stop: string|null, shunt: boolean, status: number, log: string}}
 */
export function routeFor(id) {
  const req = requestFor(id);
  const r = ROUTES[id];
  // The record a v0.6.0 app writes, trimmed: the real one also carries `duration_ms`,
  // `request_id` and `params`. The site shows no durations.
  const fields = [`method=${req.method}`, `path=${req.path}`, `status=${req.status}`];
  return {
    stages: [...r.stages],
    stop: r.stop,
    shunt: r.shunt,
    status: req.status,
    log: `vein.web.request: request ${fields.join(' ')}`,
  };
}

// A reply made before routing has no visit: it finishes through finish_early, which adds the
// security headers and the request id and writes one log record (design 9.8).
const FINISH_EARLY = { label: 'Finish early · headers · request id', code: 'vein.web.finish_early(req, reply, config)' };

/**
 * What a stage's tooltip shows while a given request is on display.
 * @param {string} stageId
 * @param {string} requestId
 * @returns {{label: string, code: string}}
 */
export function tipFor(stageId, requestId) {
  const s = STAGES.find((x) => x.id === stageId);
  if (!s) throw new RangeError(`no such stage: ${String(stageId)}`);
  if (stageId === 'finish' && Object.hasOwn(ROUTES, requestId) && ROUTES[requestId].stop === 'static') {
    return { ...FINISH_EARLY };
  }
  return { label: s.label, code: s.code };
}

/**
 * The one-line status a reader hears: "GET /posts/999 → 404 Not Found at Model".
 * @param {string} id
 */
export function describe(id) {
  const req = requestFor(id);
  const { stop } = ROUTES[id];
  const head = `${req.method} ${req.path} → ${req.status} ${STATUS_TEXT[req.status]}`;
  if (!stop) return head;
  return `${head} at ${STAGES.find((s) => s.id === stop).label}`;
}

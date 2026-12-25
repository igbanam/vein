// The pure logic behind the feature demos. No DOM, no globals: Node's test runner imports it.
// Each function simulates one behaviour the design describes; none of it is Vein's real code.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Entity-escapes `& < > " '`. */
export function escapeText(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// Design 9.4: attributes whose value is a URL, and positions that run or load code.
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);
const CODE_PAIRS = new Set([
  'script src', 'script href', 'base href', 'object data', 'embed src', 'iframe src',
  'frame src', 'link href', 'meta content', 'animate to', 'animate from', 'animate values',
  'animate by', 'set to', 'animatetransform values', 'animatetransform from',
  'animatetransform to', 'animatetransform by', 'animatemotion values',
]);
const RAW_TAGS = new Set(['script', 'style']);
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto']);

const isLetter = (c) => /[A-Za-z]/.test(c);
const isSpace = (c) => /\s/.test(c);

/**
 * Walks the literal text before the first hole with the small state machine of design 9.4 and
 * says where the hole sits. Returns the final state, the open tag and attribute, and what the
 * attribute value holds so far.
 */
function scan(prefix) {
  let state = 'text';
  let tag = '';
  let attr = '';
  let value = '';
  let raw = '';
  for (let i = 0; i < prefix.length; i++) {
    const c = prefix[i];
    switch (state) {
      case 'text':
        if (c === '<') state = 'tag-open';
        break;
      case 'tag-open':
        if (isLetter(c)) { state = 'tag-name'; tag = c.toLowerCase(); }
        else if (c === '/') { state = 'end-tag'; }
        else if (c === '!' || c === '?') { state = 'bogus'; }
        else { state = 'text'; i -= 1; }
        break;
      case 'end-tag':
      case 'bogus':
        if (c === '>') state = 'text';
        break;
      case 'tag-name':
        if (isSpace(c)) state = 'in-tag';
        else if (c === '>') state = enterContent(tag);
        else if (c === '/') state = 'in-tag';
        else tag += c.toLowerCase();
        break;
      case 'in-tag':
        if (c === '>') state = enterContent(tag);
        else if (isSpace(c) || c === '/') { /* stay */ }
        else { state = 'attr-name'; attr = c.toLowerCase(); }
        break;
      case 'attr-name':
        if (c === '=') { state = 'before-value'; }
        else if (isSpace(c)) state = 'after-attr';
        else if (c === '>') state = enterContent(tag);
        else attr += c.toLowerCase();
        break;
      case 'after-attr':
        if (c === '=') state = 'before-value';
        else if (c === '>') state = enterContent(tag);
        else if (!isSpace(c)) { state = 'attr-name'; attr = c.toLowerCase(); }
        break;
      case 'before-value':
        value = '';
        if (c === '"') state = 'value-dq';
        else if (c === "'") state = 'value-sq';
        else if (c === '>') state = enterContent(tag);
        else if (!isSpace(c)) { state = 'value-uq'; value = c; }
        break;
      case 'value-dq':
        if (c === '"') state = 'in-tag'; else value += c;
        break;
      case 'value-sq':
        if (c === "'") state = 'in-tag'; else value += c;
        break;
      case 'value-uq':
        if (isSpace(c)) state = 'in-tag';
        else if (c === '>') state = enterContent(tag);
        else value += c;
        break;
      case 'raw':
        if (c === '<' && prefix.slice(i + 1, i + 2 + raw.length).toLowerCase() === `/${raw}`) {
          state = 'end-tag';
          i += raw.length + 1;
          raw = '';
        }
        break;
      default:
        break;
    }
  }
  return { state, tag, attr, value };

  function enterContent(t) {
    if (RAW_TAGS.has(t)) { raw = t; return 'raw'; }
    return 'text';
  }
}

function classify({ state, tag, attr }) {
  if (state === 'text') return { context: 'text' };
  if (state === 'value-dq') {
    if (attr.startsWith('on')) return { context: 'refused', reason: `a hole in an ${attr} attribute is refused` };
    if (attr === 'srcdoc') return { context: 'refused', reason: 'a hole in a srcdoc attribute is refused' };
    if (CODE_PAIRS.has(`${tag} ${attr}`)) return { context: 'refused', reason: `a hole in ${tag} ${attr} is refused` };
    if (URL_ATTRS.has(attr)) return { context: 'url' };
    return { context: 'attr' };
  }
  const where = {
    raw: `a hole inside <${tag}> is refused`,
    'value-sq': 'a hole in a single-quoted attribute is refused',
    'value-uq': 'a hole in an unquoted attribute is refused',
    'before-value': 'a hole in an unquoted attribute is refused',
    'tag-open': 'a hole in a tag name is refused',
    'tag-name': 'a hole in a tag name is refused',
    'in-tag': 'a hole in an attribute name is refused',
    'attr-name': 'a hole in an attribute name is refused',
    'after-attr': 'a hole in an attribute name is refused',
  }[state] ?? 'a hole here is refused';
  return { context: 'refused', reason: where };
}

function findHole(template) {
  const start = template.indexOf('${');
  if (start < 0) return null;
  const close = template.indexOf('}', start + 2);
  const end = close < 0 ? template.length : close + 1;
  return { start, end };
}

/** Where the first `${…}` of `template` sits: 'text' | 'attr' | 'url' | 'refused'. */
export function holeContext(template) {
  const hole = findHole(template);
  const prefix = hole ? template.slice(0, hole.start) : template;
  return classify(scan(prefix)).context;
}

/** The scheme a URL value decides, after the characters browsers skip; '' when relative. */
export function urlScheme(value) {
  // Browsers drop ASCII whitespace and control characters inside a scheme ("java\tscript:").
  const squeezed = String(value).replace(/[\u0000-\u0020\u007f]/g, '');
  const m = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(squeezed);
  return m ? m[1].toLowerCase() : '';
}

/**
 * Fills the first hole of `template` with `value` as the designed builder would:
 * text and attribute holes are escaped; a URL hole whose value decides a scheme other than
 * http, https or mailto is dropped; a refused position writes nothing.
 * @returns {{html: string, refused: boolean, reason?: string, dropped?: true}}
 */
export function renderHole(template, value) {
  const hole = findHole(template);
  if (!hole) return { html: template, refused: false };
  const before = template.slice(0, hole.start);
  const after = template.slice(hole.end);
  const found = scan(before);
  const { context, reason } = classify(found);
  if (context === 'refused') return { html: before + after, refused: true, reason };
  if (context === 'url') {
    const scheme = urlScheme(found.value + value);
    if (scheme && !SAFE_SCHEMES.has(scheme)) {
      return {
        html: before + after,
        refused: false,
        dropped: true,
        reason: `the scheme ${scheme}: is not http, https or mailto, so the value was dropped`,
      };
    }
  }
  return { html: before + escapeText(value) + after, refused: false };
}

function decodePart(s) {
  const spaced = s.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(spaced);
  } catch {
    return spaced;
  }
}

/**
 * Decodes a URL-encoded form body the way a struct deriving `vein.web.Params` reads it: only
 * `key[field]` for a declared field is read; every other key is listed as ignored.
 * @returns {{values: object, ignored: string[]}}
 */
export function decodeParams(body, key, fields) {
  const declared = new Set(fields);
  const values = {};
  const ignored = [];
  for (const pair of String(body).split('&').slice(0, 200)) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const name = decodePart(eq < 0 ? pair : pair.slice(0, eq));
    const value = decodePart(eq < 0 ? '' : pair.slice(eq + 1));
    if (!name) continue;
    const m = /^([^[\]]+)\[([^[\]]*)\]$/.exec(name);
    // `fields` comes from the page, never from the body, so `values` only gains declared names.
    if (m && m[1] === key && declared.has(m[2])) {
      values[m[2]] = value;
    } else if (!ignored.includes(name)) {
      ignored.push(name);
    }
  }
  return { values, ignored };
}

/** Statements a page of `rows` posts runs: one per author when loaded each, two with preload. */
export function queryCount(mode, rows) {
  return mode === 'preload' ? 2 : rows + 1;
}

/** Whether `count` statements fit a per-request budget, and what the page would say. */
export function budgetResult(count, budget) {
  if (count <= budget) return { ok: true, message: `${count} queries, within the budget of ${budget}` };
  return { ok: false, message: `query budget exceeded: statement ${budget + 1} is over the budget of ${budget}` };
}

/**
 * One `publish` in one transaction: on commit the post row and its job row both appear;
 * on roll back neither does. Never mutates `state`.
 */
export function publish(state, commit) {
  const posts = [...state.posts];
  const jobs = [...state.jobs];
  if (commit) {
    const id = posts.length + 1;
    posts.push(`Post ${id}`);
    jobs.push(`{"job": "announce", "args": {"post_id": ${id}}}`);
  }
  return { posts, jobs };
}

/** A write under a claim succeeds only with the current fencing token. */
export function fencedWrite(currentToken, writerToken) {
  return currentToken === writerToken ? 'accepted' : 'refused';
}

/**
 * Checks a route path the way `@http.get(path: …)` would be read, and lists its parameters.
 * @returns {{ok: true, params: string[]} | {ok: false, params: string[], error: string}}
 */
export function routeInfo(p) {
  const fail = (error) => ({ ok: false, params: [], error });
  if (!p.startsWith('/')) return fail('a route path starts with /');
  if (/[^A-Za-z0-9_\-./{}]/.test(p)) return fail('a route path holds letters, digits, - _ . / and {parameters}');
  const params = [];
  const re = /\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(p))) {
    if (!/^[a-z_][a-z0-9_]*$/.test(m[1])) return fail(`{${m[1]}} is not a parameter name`);
    if (params.includes(m[1])) return fail(`{${m[1]}} appears twice`);
    params.push(m[1]);
  }
  if (/[{}]/.test(p.replace(re, ''))) return fail('a { has no matching }');
  return { ok: true, params };
}

/** The URL a reverse-URL function answers: `mount` + `path` with each {parameter} filled. */
export function routeUrl(mount, p, values) {
  const filled = p.replace(/\{([a-z_][a-z0-9_]*)\}/g, (_, n) => encodeURIComponent(String(values[n] ?? '')));
  const joined = mount.replace(/\/$/, '') + (filled === '/' ? '' : filled);
  return joined || '/';
}

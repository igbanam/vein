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

/** The longest title `examples/blog` takes, in bytes (`MOST_TITLE_BYTES` in app/models/post.blood). */
export const MOST_TITLE_BYTES = 10000;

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

// ---------- Live updates: a broadcast, an event stream, a catch-up ----------

/** Two readers of the posts index, both connected, and an empty message table. */
export function liveStart() {
  return {
    messages: [],
    readers: {
      a: { online: true, last: 0, posts: [] },
      b: { online: true, last: 0, posts: [] },
    },
  };
}

const copyReaders = (readers) => Object.fromEntries(
  Object.entries(readers).map(([k, r]) => [k, { ...r, posts: [...r.posts] }]),
);

/**
 * One `Post.create` in one transaction. On commit the post's broadcast is a row of the message
 * table with the next id, and every connected reader gets it, prepended to its list. On roll
 * back there is no row, so no reader hears anything. Never mutates `state`.
 * @returns {{state: object, message: {id: number, title: string}|null, delivered: string[]}}
 */
export function livePublish(state, commit) {
  const readers = copyReaders(state.readers);
  if (!commit) return { state: { messages: [...state.messages], readers }, message: null, delivered: [] };
  const id = state.messages.length + 1;
  const message = { id, title: `Post ${id}` };
  const delivered = [];
  for (const [name, r] of Object.entries(readers)) {
    if (!r.online) continue;
    r.posts.unshift(message.title);
    r.last = id;
    delivered.push(name);
  }
  return { state: { messages: [...state.messages, message], readers }, message, delivered };
}

/**
 * Drops or restores one reader's connection. A reader that reconnects sends the last id it saw
 * (`Last-Event-ID`) and is sent every later message, oldest first, before it rejoins the stream.
 * @returns {{state: object, online: boolean, lastEventId: number, caughtUp: number[]}}
 */
export function liveToggle(state, name) {
  const readers = copyReaders(state.readers);
  const r = readers[name];
  if (!r) throw new RangeError(`no such reader: ${String(name)}`);
  if (r.online) {
    r.online = false;
    return { state: { messages: [...state.messages], readers }, online: false, lastEventId: r.last, caughtUp: [] };
  }
  const lastEventId = r.last;
  const missed = state.messages.filter((m) => m.id > lastEventId);
  for (const m of missed) {
    r.posts.unshift(m.title);
    r.last = m.id;
  }
  r.online = true;
  return { state: { messages: [...state.messages], readers }, online: true, lastEventId, caughtUp: missed.map((m) => m.id) };
}

// ---------- Direct uploads (pkg/vein/storage/uploads.blood, vein_upload.js) ----------

/** The most bytes a direct upload stores: 100 MiB. A larger file is never read. */
export const UPLOAD_MAX_BYTES = 104857600;

/**
 * The steps of one direct upload, as the script and the server take them. `file` is
 * `{name, type, size, checksum}`; `corrupt` flips the bytes after the target was signed.
 * Each step: `{who, text, result, ok}`; `events` are the DOM events the script dispatches.
 * @returns {{steps: object[], events: string[], stored: boolean, status: number, attached: boolean}}
 */
export function uploadPlan(file, { corrupt = false } = {}) {
  const steps = [];
  const events = ['vein:upload:start'];
  if (file.size > UPLOAD_MAX_BYTES) {
    steps.push({ who: 'script', text: 'check the size', result: 'over 100 MiB: never read', ok: false });
    events.push('vein:upload:error');
    return { steps, events, stored: false, status: 413, attached: false };
  }
  steps.push({ who: 'script', text: 'SHA-256 of the bytes', result: file.checksum, ok: true });
  steps.push({ who: 'app', text: 'POST /vein/files/direct_uploads', result: '200: a target and a signed id', ok: true });
  events.push('vein:upload:progress');
  if (corrupt) {
    steps.push({ who: 'storage', text: 'PUT /vein/files/disk/<token>', result: '422: the SHA-256 is not the token\u2019s', ok: false });
    events.push('vein:upload:error');
    return { steps, events, stored: false, status: 422, attached: false };
  }
  steps.push({ who: 'storage', text: 'PUT /vein/files/disk/<token>', result: '204: stored', ok: true });
  events.push('vein:upload:end');
  steps.push({ who: 'app', text: 'the form submits post[cover]=<signed id>', result: 'attached to the post', ok: true });
  return { steps, events, stored: true, status: 204, attached: true };
}

/** A size in bytes as text: "2.4 MiB", "180 MiB", "640 KiB". */
export function sizeText(bytes) {
  if (bytes >= 1048576) {
    const mib = bytes / 1048576;
    return `${mib >= 10 ? Math.round(mib) : Math.round(mib * 10) / 10} MiB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}

// ---------- Channels (examples/blog/app/channels/comments.blood) ----------

/** The longest comment the example's channel passes on, in bytes. */
export const MOST_COMMENT_BYTES = 500;

const byteLength = (s) => new TextEncoder().encode(String(s)).length;

/**
 * `CommentsChannel.subscribed`: a page without an identity is rejected; one that names no post
 * is rejected; otherwise it is confirmed on the stream the server builds from the checked id.
 * @param {string|null} identity  who the page's verified token says, or null
 * @param {{post?: unknown}} params
 */
export function channelSubscribe(identity, params) {
  if (identity == null) return { op: 'reject', reason: 'sign in first' };
  const post = params?.post;
  if (!Number.isInteger(post) || post <= 0) return { op: 'reject', reason: 'no post' };
  return { op: 'confirm', stream: `comments:${post}` };
}

/**
 * `CommentsChannel.received`: a comment from a signed-in page goes to the stream its
 * subscription was confirmed with. Anything the message says about a post is never read.
 * @param {string|null} identity
 * @param {string|null} stream  the confirmed stream (the server's record)
 * @param {{text?: unknown}} data
 * @returns {{stream: string, data: {by: string, text: string}}[]}
 */
export function channelMessage(identity, stream, data) {
  if (identity == null || stream == null) return [];
  if (!stream.startsWith('comments:')) return [];
  const text = data?.text;
  if (typeof text !== 'string' || text === '' || byteLength(text) > MOST_COMMENT_BYTES) return [];
  return [{ stream, data: { by: `user ${identity}`, text } }];
}

// ---------- Sign-in (a generated app's sessions.blood and authentication.blood) ----------

export const SIGN_IN_LIMIT = 10;
export const SIGN_IN_WINDOW_SECONDS = 180;
export const SIGN_IN_FAILED = 'Try another email address or password.';

/**
 * One `POST /session`. `attempts` is how many this client already made in the window; `users`
 * maps a stored address (trimmed, lower-cased) to its password. The rate limit is counted first.
 * An unknown address and a wrong password do the same work and get the same answer.
 * @returns {{status: number, location?: string, flash?: string, retryAfter?: number,
 *   lookup: 'found'|'none'|'skipped', work: 'verify'|'hash-and-drop'|'none', signedIn: boolean}}
 */
export function signIn(email, password, attempts, users) {
  if (attempts + 1 > SIGN_IN_LIMIT) {
    return { status: 429, retryAfter: SIGN_IN_WINDOW_SECONDS, lookup: 'skipped', work: 'none', signedIn: false };
  }
  const address = String(email).trim().toLowerCase();
  const known = Object.hasOwn(users, address);
  if (known && users[address] === password) {
    return { status: 303, location: '/', lookup: 'found', work: 'verify', signedIn: true };
  }
  return {
    status: 303,
    location: '/session/new',
    flash: SIGN_IN_FAILED,
    lookup: known ? 'found' : 'none',
    work: known ? 'verify' : 'hash-and-drop',
    signedIn: false,
  };
}

// ---------- The editor's round trip (vein.richtext: from_editor, write, to_editor) ----------

/** The most files one body keeps, and the most embed elements it may hold (contracts 29). */
export const EMBED_FILES_MAX = 64;
export const EMBED_ELEMENTS_MAX = 256;

const ATTACHMENT = /<action-text-attachment\b([^>]*)>([\s\S]*?)<\/action-text-attachment>/g;
const EMBED = /<vein-embed ref="([^"]*)"><\/vein-embed>/g;

/** The attributes of one start tag's text, `name="value"` pairs only. */
function attrsOf(text) {
  const out = {};
  for (const m of String(text).matchAll(/([a-z][a-z0-9-]*)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

/**
 * `vein.richtext.from_editor`: every `<action-text-attachment>` with a non-empty `sgid` becomes
 * `<vein-embed ref="sgid"></vein-embed>` (its other attributes and what it holds dropped, a
 * caption included); one without an `sgid` is removed with everything inside it.
 */
export function fromEditor(markup) {
  return String(markup).replace(ATTACHMENT, (_, attrs) => {
    const sgid = attrsOf(attrs).sgid ?? '';
    return sgid === '' ? '' : `<vein-embed ref="${sgid}"></vein-embed>`;
  });
}

/**
 * What `write` stores for the editor's markup, for the record `owner`. `files` maps a reference
 * to its file ({name, type, size, attachedTo}); a reference not in it does not verify. After
 * `fromEditor`, the policy drops `class`, `style` and every `<script>`; an embed is kept only when
 * its reference verifies, its file exists and is attached to nothing or to this same body.
 * @returns {{body: string, kept: string[], dropped: {ref: string, why: string}[]}}
 */
export function storeFromEditor(markup, files, owner) {
  const kept = [];
  const dropped = [];
  const cleaned = fromEditor(markup)
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/\s(?:class|style)="[^"]*"/g, '');
  const body = cleaned.replace(EMBED, (whole, ref) => {
    const file = Object.hasOwn(files, ref) ? files[ref] : null;
    if (!file) { dropped.push({ ref, why: 'does not verify' }); return ''; }
    if (file.gone) { dropped.push({ ref, why: 'its file is gone' }); return ''; }
    if (file.attachedTo != null && file.attachedTo !== owner) { dropped.push({ ref, why: `attached to ${file.attachedTo}` }); return ''; }
    if (!kept.includes(ref)) {
      if (kept.length >= EMBED_FILES_MAX) { dropped.push({ ref, why: 'over 64 files' }); return ''; }
      kept.push(ref);
    }
    return whole;
  });
  return { body, kept, dropped };
}

/**
 * `vein.richtext.to_editor`: the stored body as the edit form opens it, each embed whose file
 * still exists written as Lexxy's attachment with exactly the five attributes it needs; an embed
 * whose file is gone is left out. `path(ref)` is the file's signed path.
 */
export function toEditor(body, files, path) {
  return String(body).replace(EMBED, (_, ref) => {
    const file = Object.hasOwn(files, ref) ? files[ref] : null;
    if (!file || file.gone) return '';
    return `<action-text-attachment sgid="${ref}" url="${path(ref)}" content-type="${file.type}" filename="${file.name}" filesize="${file.size}"></action-text-attachment>`;
  });
}

/** The URL a reverse-URL function answers: `mount` + `path` with each {parameter} filled. */
export function routeUrl(mount, p, values) {
  const filled = p.replace(/\{([a-z_][a-z0-9_]*)\}/g, (_, n) => encodeURIComponent(String(values[n] ?? '')));
  const joined = mount.replace(/\/$/, '') + (filled === '/' ? '' : filled);
  return joined || '/';
}

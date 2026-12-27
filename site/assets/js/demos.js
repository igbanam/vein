// The feature demos on the landing page. initDemos(root) finds each [data-demo] stage inside
// root, wires it, then shows its controls in place of the no-JavaScript line. Nothing a visitor
// types is ever parsed as HTML: every output is built with textContent or setAttribute.
import { tokenize } from './highlight.js';
import { initTabs } from './ui.js';
import {
  renderHole, decodeParams, queryCount, budgetResult, publish, fencedWrite, routeInfo, routeUrl,
} from './demos-model.js';

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const wait = (ms) => new Promise((done) => setTimeout(done, reducedMotion() ? 0 : ms));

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

/** Tokens of one source as spans (class tok-*), or plain text for `tx`. */
function tokenNodes(src) {
  return tokenize(src).map(({ t, v }) => (t === 'tx' ? document.createTextNode(v) : el('span', { class: `tok-${t}`, text: v })));
}

/**
 * Paints Blood source into `code`, one block span per line (`.line`, 1-based `data-line`).
 * `marks` maps a line number to a class name such as 'is-live' or 'is-error'.
 */
function paintLines(code, src, marks = {}) {
  const lines = [[]];
  for (const { t, v } of tokenize(src)) {
    const parts = v.split('\n');
    parts.forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push(t === 'tx' ? document.createTextNode(part) : el('span', { class: `tok-${t}`, text: part }));
    });
  }
  code.replaceChildren(...lines.map((nodes, i) => el('span', {
    class: ['line', marks[i + 1]].filter(Boolean).join(' '),
    'data-line': i + 1,
  }, nodes.length ? nodes : ' ')));
  code.dataset.highlighted = 'true';
  code.classList.add('is-lined');
}

/** Paints a `.html.vein` template: literal HTML muted, `<%= %>` tags with Blood inside. */
function paintTemplate(code, src, marks = {}) {
  const lineNodes = src.split('\n').map((line) => {
    const nodes = [];
    const re = /(<%[=@#]?)([\s\S]*?)(%>)/g;
    let at = 0;
    let m;
    const literal = (text) => {
      const lit = /(<\/?)([A-Za-z0-9]+)|([A-Za-z-]+)(=)|("[^"]*"?)|([<>/="]+)/g;
      let i = 0;
      let k;
      while ((k = lit.exec(text))) {
        if (k.index > i) nodes.push(document.createTextNode(text.slice(i, k.index)));
        if (k[1]) nodes.push(el('span', { class: 'tok-pu', text: k[1] }), el('span', { class: 'tok-kw', text: k[2] }));
        else if (k[3]) nodes.push(el('span', { class: 'tok-at', text: k[3] }), el('span', { class: 'tok-pu', text: k[4] }));
        else if (k[5]) nodes.push(el('span', { class: 'tok-st', text: k[5] }));
        else nodes.push(el('span', { class: 'tok-pu', text: k[6] }));
        i = lit.lastIndex;
      }
      if (i < text.length) nodes.push(document.createTextNode(text.slice(i)));
    };
    while ((m = re.exec(line))) {
      // A quote that opened before a tag closes after it: colour the halves as strings.
      literal(line.slice(at, m.index));
      nodes.push(el('span', { class: 'tpl-tag' }, el('span', { class: 'tpl-delim', text: m[1] }), ...tokenNodes(m[2]), el('span', { class: 'tpl-delim', text: m[3] })));
      at = re.lastIndex;
    }
    literal(line.slice(at));
    return nodes;
  });
  code.replaceChildren(...lineNodes.map((nodes, i) => el('span', {
    class: ['line', marks[i + 1]].filter(Boolean).join(' '),
    'data-line': i + 1,
  }, nodes.length ? nodes : ' ')));
  code.classList.add('is-lined');
}

/** Sets a status line only when its text changes, so live regions do not repeat themselves. */
function say(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ---------- 1. Escaping by type ----------

const POSITIONS = {
  text: { line: '  <h1><%= post.title %></h1>', model: '<h1>${t}</h1>' },
  title: { line: '  <h1 title="<%= post.title %>">Post</h1>', model: '<h1 title="${t}">Post</h1>' },
  href: { line: '  <a href="<%= post.title %>">Read</a>', model: '<a href="${t}">Read</a>' },
  onclick: { line: '  <button onclick="<%= post.title %>">Like</button>', model: '<button onclick="${t}">Like</button>' },
};
const TEMPLATE_PATH = 'app/views/posts/show.html.vein';

function escaping(stage, article) {
  const input = stage.querySelector('[data-input]');
  const radios = [...stage.querySelectorAll('input[type="radio"]')];
  const outHtml = stage.querySelector('[data-out-html]');
  const renderBox = stage.querySelector('[data-out-render-box]');
  const render = stage.querySelector('[data-out-render]');
  const error = stage.querySelector('[data-out-error]');
  const errorText = stage.querySelector('[data-out-error-text]');
  const status = stage.querySelector('[data-status]');
  const code = article.querySelector('[data-template]');
  const lines = code.textContent.split('\n');
  // The hole moves on the line that shows the post's title.
  const at = Math.max(0, lines.findIndex((l) => l.includes('post.title')));

  const update = ({ quiet = false } = {}) => {
    // The first paint is silent: a live region speaks only after the visitor acts.
    const tell = (t) => { if (!quiet) say(status, t); };
    const pos = radios.find((r) => r.checked)?.value ?? 'text';
    const { line, model } = POSITIONS[pos];
    const value = input.value;
    const r = renderHole(model, value);
    const src = [...lines.slice(0, at), line, ...lines.slice(at + 1)].join('\n');
    paintTemplate(code, src, { [at + 1]: r.refused ? 'is-error' : 'is-live' });
    stage.dataset.state = r.refused ? 'refused' : 'ok';

    error.hidden = !r.refused;
    renderBox.hidden = r.refused;
    if (r.refused) {
      outHtml.textContent = 'nothing: the template does not compile';
      outHtml.parentElement.classList.add('is-void');
      errorText.textContent = `${TEMPLATE_PATH}:${at + 1}: ${r.reason}`;
      tell('Refused when the template compiles: a hole in an onclick attribute would run code.');
      return;
    }
    outHtml.parentElement.classList.remove('is-void');
    outHtml.textContent = r.html;

    const shown = value === '' ? '(empty)' : value;
    if (pos === 'text') {
      render.replaceChildren(el('p', { class: 'preview__h1', text: shown }));
      tell('Element text: escaped, so the title shows exactly as typed and nothing runs.');
    } else if (pos === 'title') {
      const h = el('p', { class: 'preview__h1', text: 'Post' });
      h.setAttribute('title', value);
      render.replaceChildren(h, el('p', { class: 'preview__meta' }, 'hover text: ', el('code', { text: shown })));
      tell('Attribute: escaped, so the value cannot close its quote or open a tag.');
    } else {
      const target = r.dropped ? null : value;
      render.replaceChildren(
        el('p', { class: 'preview__link', text: 'Read' }),
        el('p', { class: 'preview__meta' }, target === null ? 'links nowhere: the value was dropped' : 'links to: ', target === null ? null : el('code', { text: target || '(this page)' })),
      );
      tell(r.dropped ? `URL: ${r.reason}.` : 'URL: escaped, and relative, http, https and mailto links pass.');
    }
  };
  input.addEventListener('input', update);
  for (const r of radios) r.addEventListener('change', update);
  update({ quiet: true });
}

// ---------- 2. Routes that cannot rot ----------

function routes(stage, article) {
  const input = stage.querySelector('[data-input]');
  const del = stage.querySelector('[data-delete]');
  const wire = stage.querySelector('[data-wire]');
  const url = stage.querySelector('[data-out-url]');
  const error = stage.querySelector('[data-out-error]');
  const errorText = stage.querySelector('[data-out-error-text]');
  const status = stage.querySelector('[data-status]');
  const code = article.querySelector('[data-routes-code]');
  let lastParams = ['id'];
  const announce = debounce((t) => say(status, t), 350);

  const update = ({ quiet = false } = {}) => {
    const path = input.value;
    const deleted = del.getAttribute('aria-pressed') === 'true';
    const info = routeInfo(path);
    if (info.ok) lastParams = info.params;
    const params = info.ok ? info.params : lastParams;
    const shownPath = path.replace(/["\\]/g, '\\$&');
    const head = ['@derive(http.Api)', 'pub service Posts {', '    @http.get(path: "/{id}")', '    fn show(id: i64) -> http.Response'];
    const edit = deleted ? [] : ['', `    @http.get(path: "${shownPath}")`, `    fn edit(${params.map((p) => `${p}: i64`).join(', ')}) -> http.Response`];
    const tail = ['}', '', '// app/views/posts/show.blood', 'pub fn show(post: blog.Post) -> html.Html {',
      '    vein.html"<a href=\\"${blog.Posts.Http.Url.edit(post.id)}\\">Edit</a>"', '}'];
    const all = [...head, ...edit, ...tail];
    const callLine = all.length - 1;
    const routeLine = 6;

    let problem = null;
    let marks = {};
    if (deleted) {
      problem = 'app/views/posts/show.blood:2: blog.Posts.Http.Url has no function edit';
      marks = { [callLine]: 'is-error' };
    } else if (!info.ok) {
      problem = `app/controllers/posts.blood:${routeLine}: ${info.error}`;
      marks = { [routeLine]: 'is-error' };
    } else if (params.length !== 1) {
      const takes = params.length === 0 ? 'takes no arguments' : `takes ${params.length} arguments`;
      problem = `app/views/posts/show.blood:2: blog.Posts.Http.Url.edit ${takes}, and this call passes 1`;
      marks = { [routeLine + 1]: 'is-live', [callLine]: 'is-error' };
    } else {
      marks = { [routeLine]: 'is-live', [routeLine + 1]: 'is-live', [callLine]: 'is-live' };
    }
    paintLines(code, all.join('\n'), marks);

    error.hidden = !problem;
    wire.classList.toggle('is-broken', Boolean(problem));
    if (problem) {
      errorText.textContent = problem;
      url.textContent = 'does not compile';
      if (!quiet) announce(`Compile error: ${problem}`);
    } else {
      const answer = routeUrl('/posts', path, { [params[0]]: 42 });
      url.textContent = answer;
      if (!quiet) announce(`Posts.Http.Url.edit(post.id) answers ${answer}`);
    }
  };
  input.addEventListener('input', update);
  del.addEventListener('click', () => {
    del.setAttribute('aria-pressed', String(del.getAttribute('aria-pressed') !== 'true'));
    input.disabled = del.getAttribute('aria-pressed') === 'true';
    update();
  });
  update({ quiet: true });
}

// ---------- 3. Three shapes of a model ----------

const quoted = (s) => `"${String(s).replace(/["\\]/g, '\\$&')}"`;

function shapes(stage) {
  const title = stage.querySelector('[data-title]');
  const body = stage.querySelector('[data-body]');
  const smuggle = stage.querySelector('[data-smuggle]');
  const outBody = stage.querySelector('[data-out-body]');
  const outDraft = stage.querySelector('[data-out-draft]');
  const ignoredBox = stage.querySelector('[data-out-ignored-box]');
  const outIgnored = stage.querySelector('[data-out-ignored]');
  const status = stage.querySelector('[data-status]');
  const announce = debounce((t) => say(status, t), 350);

  const update = ({ quiet = false } = {}) => {
    const pairs = [['post[title]', title.value], ['post[body]', body.value]];
    if (smuggle.checked) pairs.push(['post[admin]', 'true']);
    const encoded = pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v).replace(/%20/g, '+')}`).join('&');
    outBody.textContent = encoded;

    const { values, ignored } = decodeParams(encoded, 'post', ['title', 'body']);
    const t = values.title ?? '';
    const problem = t.trim() === '' ? 'Blank' : [...t].length > 120 ? 'TooLong' : null;
    const check = problem ? `// check: Invalid, title ${problem}; the form shows again (422)` : '// check: valid';
    const draft = `PostDraft {\n    title: ${quoted(t)},\n    body: ${quoted(values.body ?? '')},\n}\n${check}`;
    paintLines(outDraft, draft, problem ? { 2: 'is-error' } : {});
    stage.dataset.state = problem ? 'invalid' : 'ok';

    if (ignored.length) {
      outIgnored.replaceChildren(...ignored.map((k) => el('code', { class: 'ignored__key', text: k })),
        el('span', { class: 'ignored__why', text: 'PostDraft declares no such field, so the decoder never looks at it.' }));
    } else {
      outIgnored.replaceChildren(el('span', { class: 'ignored__why', text: 'nothing: every key sent is a declared field.' }));
    }
    ignoredBox.classList.toggle('has-keys', ignored.length > 0);
    const decoded = ignored.length ? `Decoded title and body; ${ignored.join(', ')} was never read.` : 'Decoded title and body.';
    if (!quiet) announce(problem ? `${decoded} The title is ${problem === 'Blank' ? 'blank' : 'over 120 characters'}, so the draft is invalid.` : decoded);
  };
  for (const c of [title, body]) c.addEventListener('input', update);
  smuggle.addEventListener('change', update);
  update({ quiet: true });
}

// ---------- 4. Effects you can read ----------

function effects(stage, article) {
  initTabs(stage);
  const list = stage.querySelector('[data-mode-tabs]');
  const status = stage.querySelector('[data-status]');
  const figures = [...article.querySelectorAll('[data-mode]')];
  const show = (mode) => {
    for (const f of figures) f.hidden = f.dataset.mode !== mode;
    say(status, mode === 'test'
      ? 'In a test: sql.sqlite.MemoryWith, std.sys.Clock.Test, Keys.Fixed, Queue.Memory and Delivery.Memory.'
      : 'In the app: sql.sqlite.Open, std.sys.Host, Keys.Live, Queue.Db and vein.mail.smtp.Delivery.');
  };
  list.addEventListener('tabchange', (e) => { stage.classList.add('has-switched'); show(e.detail.id); });
  const selected = list.querySelector('[aria-selected="true"]');
  for (const f of figures) f.hidden = f.dataset.mode !== (selected?.dataset.tab ?? 'main');
}

// ---------- 5. Jobs ride the transaction ----------

const FENCE_STEPS = [
  { who: 'A', text: 'claim(job 7)', claim: 1 },
  { who: 'A', text: 'stalls mid-job' },
  { who: 'queue', text: 'lease of token 1 runs out (database clock)', expire: true },
  { who: 'B', text: 'claim(job 7)', claim: 2 },
  { who: 'A', text: 'complete(token 1)', write: 1 },
  { who: 'B', text: 'complete(token 2)', write: 2 },
];

function pulse(stage) {
  // One transaction.
  const postsBody = stage.querySelector('[data-posts]');
  const jobsBody = stage.querySelector('[data-jobs]');
  const txStatus = stage.querySelector('[data-status]');
  let state = { posts: [], jobs: [] };
  let busy = false;

  const rows = (tbody, items, cells, extra = []) => {
    const all = [...items.map((v, i) => ({ v, i, cls: '' })), ...extra];
    if (!all.length) {
      tbody.replaceChildren(el('tr', { class: 'minitable__empty' }, el('td', { colspan: 2, text: 'no rows' })));
      return;
    }
    const shown = all.slice(-4);
    tbody.replaceChildren(...shown.map(({ v, i, cls }) => el('tr', { class: cls || null }, ...cells(v, i))));
  };
  const postCells = (v, i) => [el('td', { text: String(i + 1) }), el('td', { text: v })];
  const jobCells = (v, i) => [el('td', { text: String(i + 1) }), el('td', { class: 'mono', text: v })];
  const draw = (pending = null, cls = '') => {
    const extraPost = pending ? [{ v: pending.posts.at(-1), i: pending.posts.length - 1, cls }] : [];
    const extraJob = pending ? [{ v: pending.jobs.at(-1), i: pending.jobs.length - 1, cls }] : [];
    rows(postsBody, state.posts, postCells, extraPost);
    rows(jobsBody, state.jobs, jobCells, extraJob);
  };

  const run = async (commit) => {
    if (busy) return;
    busy = true;
    stage.dataset.tx = 'open';
    const next = publish(state, true);
    draw(next, 'is-pending');
    say(txStatus, 'Transaction open: the post and its job are written, not yet committed.');
    await wait(700);
    if (commit) {
      state = next;
      draw();
      for (const tr of [postsBody.lastElementChild, jobsBody.lastElementChild]) tr?.classList.add('is-new');
      say(txStatus, `Committed: post ${state.posts.length} and its job are both stored.`);
    } else {
      draw(next, 'is-dropping');
      await wait(450);
      state = publish(state, false);
      draw();
      say(txStatus, 'Rolled back: neither the post nor its job was written.');
    }
    stage.dataset.tx = commit ? 'committed' : 'rolled-back';
    busy = false;
  };
  stage.querySelector('[data-commit]').addEventListener('click', () => run(true));
  stage.querySelector('[data-rollback]').addEventListener('click', () => run(false));
  stage.querySelector('[data-clear]').addEventListener('click', () => {
    if (busy) return;
    state = { posts: [], jobs: [] };
    draw();
    say(txStatus, 'Cleared.');
  });

  // Fenced claims.
  const timeline = stage.querySelector('[data-timeline]');
  const token = stage.querySelector('[data-token]');
  const fenceStatus = stage.querySelector('[data-fence-status]');
  const playBtn = stage.querySelector('[data-play]');
  const items = FENCE_STEPS.map((s) => el('li', { class: 'timeline__item is-future', 'data-who': s.who },
    el('span', { class: 'timeline__who', text: s.who === 'queue' ? 'queue' : `worker ${s.who}` }),
    el('code', { class: 'timeline__what', text: s.text }),
    el('span', { class: 'timeline__result' })));
  timeline.replaceChildren(...items);
  let at = -1;
  let current = 0;
  let playing = null;

  const apply = (i) => {
    const s = FENCE_STEPS[i];
    const result = items[i].querySelector('.timeline__result');
    let text = '';
    if (s.claim) {
      current = s.claim;
      text = `token ${s.claim}`;
      token.textContent = `held by ${s.who}, token ${s.claim}`;
      token.dataset.state = 'held';
    } else if (s.expire) {
      text = 'lease lost';
      token.textContent = 'lease expired';
      token.dataset.state = 'free';
    } else if (s.write) {
      const verdict = fencedWrite(current, s.write);
      text = verdict === 'accepted' ? 'accepted' : 'refused: LeaseLost';
      items[i].dataset.verdict = verdict;
      if (verdict === 'accepted') { token.textContent = `completed by ${s.who}`; token.dataset.state = 'done'; }
    }
    result.textContent = text;
    items.forEach((li, j) => {
      li.classList.toggle('is-done', j < i);
      li.classList.toggle('is-current', j === i);
      li.classList.toggle('is-future', j > i);
    });
    const who = s.who === 'queue' ? 'The queue' : `Worker ${s.who}`;
    say(fenceStatus, `Step ${i + 1} of ${FENCE_STEPS.length}. ${who}: ${s.text}${text ? `, ${text}` : ''}.`);
  };
  const reset = () => {
    clearTimeout(playing);
    playing = null;
    playBtn.textContent = 'Play';
    at = -1;
    current = 0;
    token.textContent = 'no claim';
    token.dataset.state = 'free';
    items.forEach((li) => {
      li.className = 'timeline__item is-future';
      delete li.dataset.verdict;
      li.querySelector('.timeline__result').textContent = '';
    });
  };
  const step = () => {
    if (at >= FENCE_STEPS.length - 1) reset();
    at += 1;
    apply(at);
  };
  const stop = () => { clearTimeout(playing); playing = null; playBtn.textContent = 'Play'; };
  const play = () => {
    if (playing) { stop(); return; }
    if (at >= FENCE_STEPS.length - 1) reset();
    if (reducedMotion()) {
      while (at < FENCE_STEPS.length - 1) step();
      return;
    }
    playBtn.textContent = 'Pause';
    const tick = () => {
      step();
      playing = at < FENCE_STEPS.length - 1 ? setTimeout(tick, 1100) : null;
      if (!playing) playBtn.textContent = 'Play';
    };
    tick();
  };
  playBtn.addEventListener('click', play);
  stage.querySelector('[data-step]').addEventListener('click', () => { stop(); step(); });
  stage.querySelector('[data-reset]').addEventListener('click', () => { reset(); say(fenceStatus, 'Reset: job 7 is ready and unclaimed.'); });
  reset();
}

// ---------- 6. N+1 fails loudly ----------

const BUDGET = 20;
const ROWS = 50;
const BUDGET_CODE = {
  head: [
    '// In development and test, Site.Web provides sql.QueryBudget(config.query_budget)',
    '// for each request; here the budget is 20.',
    'fn index() -> http.Response {',
    '    vein.web.record.reply(try {',
    '        let posts = Post.all().limit(50).load()?',
  ],
  each: [
    '        let rows = []',
    '        for post in posts {',
    '            rows.push((post, post.comments().load()?))    // one query per post',
    '        }',
    '        vein.web.html(200, views.posts.index(rows))',
  ],
  preload: [
    '        let comments = vein.record.preload<Comment>(Comment.c().post_id, ids_of(posts))?    // one query',
    '        vein.web.html(200, views.posts.index(posts, comments))',
  ],
  tail: ['    })', '}'],
};

function budget(stage, article) {
  const radios = [...stage.querySelectorAll('input[type="radio"]')];
  const cellsBox = stage.querySelector('[data-cells]');
  const count = stage.querySelector('[data-count]');
  const meter = stage.querySelector('[data-meter]');
  const error = stage.querySelector('[data-out-error]');
  const errorText = stage.querySelector('[data-out-error-text]');
  const ok = stage.querySelector('[data-out-ok]');
  const status = stage.querySelector('[data-status]');
  const code = article.querySelector('[data-budget-code]');
  const cells = Array.from({ length: BUDGET + 1 }, (_, i) => el('span', { class: i === BUDGET ? 'meter__cell meter__cell--over' : 'meter__cell' }));
  cellsBox.replaceChildren(...cells);
  let runId = 0;

  const paint = (mode) => {
    const body = BUDGET_CODE[mode];
    const src = [...BUDGET_CODE.head, ...body, ...BUDGET_CODE.tail].join('\n');
    const first = BUDGET_CODE.head.length + 1;
    const marks = mode === 'each' ? { [first + 2]: 'is-error' } : { [first]: 'is-live' };
    paintLines(code, src, marks);
  };
  const fill = (n, failed) => {
    cells.forEach((c, i) => c.classList.toggle('is-on', i < n));
    meter.dataset.state = failed ? 'over' : n ? 'ok' : 'idle';
    count.textContent = `${Math.min(n, BUDGET + 1)} / ${BUDGET}`;
  };
  const finish = (mode, quiet = false) => {
    const n = queryCount(mode, ROWS);
    const res = budgetResult(n, BUDGET);
    fill(Math.min(n, BUDGET + 1), !res.ok);
    error.hidden = res.ok;
    ok.hidden = !res.ok;
    if (res.ok) {
      ok.textContent = `200 · ${res.message}`;
      if (!quiet) say(status, `Preload: the page answers with ${res.message}.`);
    } else {
      errorText.textContent = `GET /posts: ${res.message}; one post at a time would have sent ${n}`;
      if (!quiet) say(status, `One post at a time: ${res.message}. The request fails.`);
    }
  };
  const run = async (animate, quiet = false) => {
    const id = ++runId;
    const mode = radios.find((r) => r.checked)?.value ?? 'each';
    paint(mode);
    error.hidden = true;
    ok.hidden = true;
    if (animate && !reducedMotion()) {
      const target = Math.min(queryCount(mode, ROWS), BUDGET + 1);
      for (let i = 0; i <= target; i++) {
        if (id !== runId) return;
        fill(i, i > BUDGET);
        await wait(45);
      }
    }
    if (id === runId) finish(mode, quiet);
  };
  for (const r of radios) r.addEventListener('change', () => run(true));
  stage.querySelector('[data-run]').addEventListener('click', () => run(true));
  run(false, true);
}

// ---------- 7. Tests read like a visit ----------

const VISIT_STEPS = [
  { lines: [2, 3, 4], say: 'Provided in-memory layers: a fresh database, a test clock and fixed keys. No socket, no port.' },
  { lines: [5], say: 'Created a post titled Hello in the in-memory database.' },
  { lines: [6], say: 'Opened a test browser: it keeps cookies and follows redirects.' },
  { lines: [7], say: 'Visited /posts through the app’s own router.' },
  { lines: [8], say: 'Assertion passed: the status is 200.' },
  { lines: [9], say: 'Assertion passed: the link in ul.posts reads Hello. The test passes.' },
];

function visit(stage, article) {
  const code = article.querySelector('[data-visit-code]');
  const src = code.textContent;
  const url = stage.querySelector('[data-url]');
  const page = stage.querySelector('[data-page]');
  const db = stage.querySelector('[data-db]');
  const asserts = stage.querySelector('[data-asserts]');
  const stepBtn = stage.querySelector('[data-step]');
  const status = stage.querySelector('[data-status]');
  const checks = [
    el('li', { class: 'asserts__item' }, el('span', { class: 'asserts__mark', 'aria-hidden': 'true' }), el('code', { text: 'page.status == 200' })),
    el('li', { class: 'asserts__item' }, el('span', { class: 'asserts__mark', 'aria-hidden': 'true' }), el('code', { text: 'select(page, "ul.posts li a").text() == "Hello"' })),
  ];
  asserts.replaceChildren(...checks);
  let at = -1;

  const draw = () => {
    const marks = {};
    VISIT_STEPS.forEach((s, i) => {
      for (const n of s.lines) {
        if (i < at) marks[n] = 'is-done';
        if (i === at) marks[n] = 'is-live';
      }
    });
    paintLines(code, src, marks);

    if (at < 0) db.replaceChildren(el('tr', { class: 'minitable__empty' }, el('td', { text: 'no database yet' })));
    else if (at < 1) db.replaceChildren(el('tr', { class: 'minitable__empty' }, el('td', { text: 'migrated, no rows' })));
    else db.replaceChildren(el('tr', { class: at === 1 ? 'is-new' : null }, el('td', { text: '1' }), el('td', { text: 'Hello' })));

    if (at < 2) {
      url.textContent = 'no page yet';
      page.replaceChildren(el('p', { class: 'browser__empty', text: 'The browser has not visited anything.' }));
    } else if (at < 3) {
      url.textContent = 'ready';
      page.replaceChildren(el('p', { class: 'browser__empty', text: 'A test browser, ready. No socket, no port.' }));
    } else {
      url.textContent = 'GET /posts · 200';
      const link = el('span', { class: ['browser__link', at >= 5 ? 'is-selected' : ''].join(' ').trim(), text: 'Hello' });
      page.replaceChildren(el('p', { class: 'browser__h1', text: 'Posts' }), el('ul', { class: 'browser__list' }, el('li', {}, link)));
    }
    checks[0].classList.toggle('is-pass', at >= 4);
    checks[1].classList.toggle('is-pass', at >= 5);
    stage.dataset.at = String(at);
    stepBtn.textContent = at >= VISIT_STEPS.length - 1 ? 'Run again' : at < 0 ? 'Step' : 'Next step';
  };
  stepBtn.addEventListener('click', () => {
    at = at >= VISIT_STEPS.length - 1 ? 0 : at + 1;
    draw();
    say(status, `Step ${at + 1} of ${VISIT_STEPS.length}: ${VISIT_STEPS[at].say}`);
  });
  stage.querySelector('[data-reset]').addEventListener('click', () => {
    at = -1;
    draw();
    say(status, 'Reset: nothing has run.');
  });
  draw();
}

// ---------- entry ----------

const DEMOS = { escaping, routes, shapes, effects, pulse, budget, visit };

/** Wires every demo stage inside `root` (the element with data-demos). Safe to call twice. */
export function initDemos(root) {
  if (root.dataset.demosReady) return;
  root.dataset.demosReady = 'true';
  for (const stage of root.querySelectorAll('[data-demo]')) {
    const wire = DEMOS[stage.dataset.demo];
    if (!wire) continue;
    try {
      wire(stage, stage.closest('.demo') ?? root);
      stage.querySelector('[data-ui]')?.removeAttribute('hidden');
      stage.querySelector('[data-fallback]')?.setAttribute('hidden', '');
      stage.classList.add('is-ready');
    } catch (e) {
      console.warn(`vein site: the ${stage.dataset.demo} demo did not start`, e);
    }
  }
}

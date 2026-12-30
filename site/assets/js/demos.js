// The feature demos on the landing page. initDemos(root) finds each [data-demo] stage inside
// root, wires it, then shows its controls in place of the no-JavaScript line. Nothing a visitor
// types is ever parsed as HTML: every output is built with textContent or setAttribute.
import { tokenize } from './highlight.js';
import { initTabs } from './ui.js';
import {
  renderHole, decodeParams, queryCount, budgetResult, publish, fencedWrite, routeInfo, routeUrl,
  liveStart, livePublish, liveToggle, uploadPlan, sizeText, channelSubscribe, channelMessage,
  signIn, SIGN_IN_LIMIT, MOST_TITLE_BYTES, storeFromEditor, toEditor,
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
  const outText = stage.querySelector('[data-out-text]');
  const ignoredBox = stage.querySelector('[data-out-ignored-box]');
  const outIgnored = stage.querySelector('[data-out-ignored]');
  const status = stage.querySelector('[data-status]');
  const announce = debounce((t) => say(status, t), 350);

  const update = ({ quiet = false } = {}) => {
    const pairs = [['post[title]', title.value], ['post[body]', body.value]];
    if (smuggle.checked) pairs.push(['post[admin]', 'true']);
    const encoded = pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v).replace(/%20/g, '+')}`).join('&');
    outBody.textContent = encoded;

    // One form, read twice: PostDraft declares `title`, PostText declares `body`. A key that
    // neither declares is never read by either decoder.
    const drafted = decodeParams(encoded, 'post', ['title']);
    const texted = decodeParams(encoded, 'post', ['body']);
    const ignored = drafted.ignored.filter((k) => texted.ignored.includes(k));
    const t = drafted.values.title ?? '';
    const b = texted.values.body ?? '';
    const problem = t.trim() === '' ? 'Blank' : new TextEncoder().encode(t).length > MOST_TITLE_BYTES ? 'TooLong' : null;
    const bodyBlank = b.trim() === '';
    const draft = `PostDraft {\n    title: ${quoted(t)},\n}\n${problem ? `// check: Invalid, title ${problem}; the form shows again (422)` : '// check: valid'}`;
    paintLines(outDraft, draft, problem ? { 2: 'is-error' } : {});
    const text = `PostText {\n    body: ${quoted(b)},\n}\n${bodyBlank ? '// Post.create: Invalid, body Blank; the form shows again (422)' : '// sanitised when it is stored'}`;
    paintLines(outText, text, bodyBlank ? { 2: 'is-error' } : {});
    stage.dataset.state = problem || bodyBlank ? 'invalid' : 'ok';

    if (ignored.length) {
      outIgnored.replaceChildren(...ignored.map((k) => el('code', { class: 'ignored__key', text: k })),
        el('span', { class: 'ignored__why', text: 'Neither PostDraft nor PostText declares such a field, so no decoder looks at it.' }));
    } else {
      outIgnored.replaceChildren(el('span', { class: 'ignored__why', text: 'nothing: every key sent is a declared field.' }));
    }
    ignoredBox.classList.toggle('has-keys', ignored.length > 0);
    const decoded = ignored.length ? `Decoded the title and the body; ${ignored.join(', ')} was never read.` : 'Decoded the title and the body.';
    const why = problem ? ` The title is ${problem === 'Blank' ? 'blank' : 'over 10,000 bytes'}, so the draft is invalid.`
      : bodyBlank ? ' The body is blank, so the example refuses the post.' : '';
    if (!quiet) announce(`${decoded}${why}`);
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
      ? 'In a test: sql.sqlite.Memory, std.sys.Clock.Fixed, Keys.Fixed, Blobs.Memory and Catalog.Memory.'
      : 'In the app: sql.sqlite.Open, std.sys.Host, Keys.Live, Blobs.Disk and Catalog.Live.');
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
    '// Site.Web provides sql.QueryBudget(config.query_budget) for each request: 100 in a',
    '// generated app\'s tests (web.query_budget under [test]). Here the budget is 20.',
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
  { lines: [2, 3, 4, 5, 6, 7, 8, 9], say: 'Provided in-memory layers: a fresh database, a fixed clock, fixed keys and in-memory files; ready migrated the database. No socket, no port.' },
  { lines: [10], say: 'Stored a post titled Listed, with its body, in the in-memory database.' },
  { lines: [11], say: 'Opened a test browser: it keeps cookies and follows redirects.' },
  { lines: [12], say: 'Visited /posts through the app’s own router.' },
  { lines: [13], say: 'Assertion passed: the status is 200.' },
  { lines: [14], say: 'Assertion passed: the list item post_1 reads Listed. The test passes.' },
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
    el('li', { class: 'asserts__item' }, el('span', { class: 'asserts__mark', 'aria-hidden': 'true' }), el('code', { text: '_listing.status == 200' })),
    el('li', { class: 'asserts__item' }, el('span', { class: 'asserts__mark', 'aria-hidden': 'true' }), el('code', { text: 'select(_listing, "li#post_1").text() == "Listed"' })),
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
    else db.replaceChildren(el('tr', { class: at === 1 ? 'is-new' : null }, el('td', { text: '1' }), el('td', { text: 'Listed' })));

    if (at < 2) {
      url.textContent = 'no page yet';
      page.replaceChildren(el('p', { class: 'browser__empty', text: 'The browser has not visited anything.' }));
    } else if (at < 3) {
      url.textContent = 'ready';
      page.replaceChildren(el('p', { class: 'browser__empty', text: 'A test browser, ready. No socket, no port.' }));
    } else {
      url.textContent = 'GET /posts · 200';
      const link = el('span', { class: ['browser__link', at >= 5 ? 'is-selected' : ''].join(' ').trim(), text: 'Listed' });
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

// ---------- 8. A page that updates itself ----------

/** Paints every static template sample of a demo (`code[data-paint-template]`). */
function paintTemplates(article) {
  for (const code of article.querySelectorAll('code[data-paint-template]')) paintTemplate(code, code.textContent);
}

function live(stage, article) {
  paintTemplates(article);
  const status = stage.querySelector('[data-status]');
  const drop = stage.querySelector('[data-drop]');
  const messages = stage.querySelector('[data-messages]');
  const readers = Object.fromEntries([...stage.querySelectorAll('[data-reader]')].map((box) => [box.dataset.reader, {
    page: box.querySelector('[data-page]'),
    conn: box.querySelector('[data-conn]'),
  }]));
  let state = liveStart();
  let busy = false;

  const eventText = (m) => `<turbo-stream action="prepend" target="posts">… ${m.title} …`;
  // `fresh` maps a reader to how many posts just arrived at the top of its list.
  const draw = ({ fresh = {}, pending = null, dropping = false, arrived = false } = {}) => {
    for (const [name, ui] of Object.entries(readers)) {
      const r = state.readers[name];
      const items = r.posts.slice(0, 3).map((title, i) => el('li', { class: i < (fresh[name] ?? 0) ? 'is-new' : null },
        el('span', { class: 'browser__link', text: title })));
      ui.page.replaceChildren(...[
        el('p', { class: 'browser__h1', text: 'Posts' }),
        items.length ? el('ul', { class: 'browser__list' }, items) : el('p', { class: 'browser__empty', text: 'No posts yet.' }),
        r.posts.length > 3 ? el('p', { class: 'browser__more', text: `and ${r.posts.length - 3} older` }) : null,
      ].filter(Boolean));
      ui.conn.textContent = r.online ? `listening · last id ${r.last}` : `offline · last id ${r.last}`;
      ui.conn.dataset.state = r.online ? 'held' : 'free';
    }
    const rows = state.messages.slice(-3).map((m, i, shown) => el('tr', { class: !pending && arrived && i === shown.length - 1 ? 'is-new' : null },
      el('td', { text: String(m.id) }), el('td', { text: eventText(m) })));
    if (pending) {
      rows.push(el('tr', { class: dropping ? 'is-dropping' : 'is-pending' },
        el('td', { text: String(pending.id) }), el('td', { text: eventText(pending) })));
    }
    messages.replaceChildren(...(rows.length ? rows.slice(-3) : [el('tr', { class: 'minitable__empty' }, el('td', { colspan: 2, text: 'no rows' }))]));
  };

  const names = (list) => list.map((n) => `reader ${n.toUpperCase()}`).join(' and ');
  const run = async (commit) => {
    if (busy) return;
    busy = true;
    const next = livePublish(state, true);
    draw({ pending: next.message });
    say(status, 'Transaction open: the post and its broadcast are written, not yet committed. No page has heard.');
    await wait(700);
    if (commit) {
      state = next.state;
      const got = next.delivered;
      draw({ fresh: Object.fromEntries(got.map((n) => [n, 1])), arrived: true });
      const off = Object.keys(state.readers).filter((n) => !state.readers[n].online);
      say(status, `Committed: event ${next.message.id} went to ${got.length ? names(got) : 'no page'}${off.length ? `; ${names(off)} is offline and missed it` : ''}.`);
    } else {
      draw({ pending: next.message, dropping: true });
      await wait(450);
      draw();
      say(status, 'Rolled back: no post, no message row, and no page heard anything.');
    }
    busy = false;
  };
  stage.querySelector('[data-commit]').addEventListener('click', () => run(true));
  stage.querySelector('[data-rollback]').addEventListener('click', () => run(false));
  drop.addEventListener('click', () => {
    if (busy) return;
    const res = liveToggle(state, 'b');
    state = res.state;
    drop.setAttribute('aria-pressed', String(!res.online));
    if (!res.online) {
      draw();
      say(status, `Reader B is offline. The last event it saw was ${res.lastEventId}.`);
      return;
    }
    draw({ fresh: res.caughtUp.length ? { b: res.caughtUp.length } : {} });
    say(status, res.caughtUp.length
      ? `Reader B reconnected with Last-Event-ID: ${res.lastEventId} and was sent ${res.caughtUp.length === 1 ? `event ${res.caughtUp[0]}` : `events ${res.caughtUp.join(', ')}`} before rejoining the stream.`
      : `Reader B reconnected with Last-Event-ID: ${res.lastEventId}. It had missed nothing.`);
  });
  stage.querySelector('[data-reset]').addEventListener('click', () => {
    if (busy) return;
    state = liveStart();
    drop.setAttribute('aria-pressed', 'false');
    draw();
    say(status, 'Reset: two pages listening, no posts.');
  });
  draw();
}

// ---------- 9. An upload that goes straight to storage ----------

const UPLOAD_FILES = {
  png: { name: 'cover.png', type: 'image/png', size: 2516582, checksum: '9f2c41d0…e7a3' },
  mp4: { name: 'talk.mp4', type: 'video/mp4', size: 50331648, checksum: '41b7c9a6…08fd' },
  mov: { name: 'raw.mov', type: 'video/quicktime', size: 188743680, checksum: '' },
};

function upload(stage, article) {
  paintTemplates(article);
  const radios = [...stage.querySelectorAll('input[type="radio"]')];
  const corrupt = stage.querySelector('[data-corrupt]');
  const box = stage.querySelector('[data-upload]');
  const bar = stage.querySelector('[data-bar]');
  const count = stage.querySelector('[data-count]');
  const timeline = stage.querySelector('[data-timeline]');
  const events = stage.querySelector('[data-events]');
  const error = stage.querySelector('[data-out-error]');
  const errorText = stage.querySelector('[data-out-error-text]');
  const ok = stage.querySelector('[data-out-ok]');
  const status = stage.querySelector('[data-status]');
  let runId = 0;

  const chosen = () => UPLOAD_FILES[radios.find((r) => r.checked)?.value ?? 'png'];
  const setBar = (fraction, file) => {
    bar.style.inlineSize = `${Math.round(fraction * 100)}%`;
    count.textContent = fraction === 0 ? 'nothing sent' : `${sizeText(Math.round(file.size * fraction))} of ${sizeText(file.size)}`;
  };
  const showEvents = (list) => {
    events.replaceChildren(...(list.length
      ? list.map((name) => el('code', { class: name.endsWith('error') ? 'events__item is-error' : 'events__item', text: name }))
      : [el('span', { class: 'events__none', text: 'none yet' })]));
  };
  const reset = () => {
    runId += 1;
    box.dataset.state = 'idle';
    setBar(0, chosen());
    timeline.replaceChildren();
    showEvents([]);
    error.hidden = true;
    ok.hidden = true;
  };
  const item = (s) => el('li', { class: 'timeline__item is-current', 'data-who': s.who, 'data-verdict': s.ok ? null : 'refused' },
    el('span', { class: 'timeline__who', text: s.who }),
    el('code', { class: 'timeline__what', text: s.text }),
    el('span', { class: 'timeline__result', text: s.result }));

  const run = async () => {
    reset();
    const id = runId;
    const file = chosen();
    const plan = uploadPlan(file, { corrupt: corrupt.checked });
    const seen = [];
    const push = (name) => { if (!seen.includes(name)) { seen.push(name); showEvents(seen); } };
    push('vein:upload:start');
    box.dataset.state = 'busy';
    for (const s of plan.steps) {
      if (id !== runId) return;
      for (const li of timeline.children) li.className = 'timeline__item is-done';
      if (s.who === 'storage') {
        push('vein:upload:progress');
        // The whole body travels before storage answers, whether it is then stored or refused.
        for (let i = 1; i <= 10; i++) {
          if (id !== runId) return;
          setBar(i / 10, file);
          await wait(70);
        }
      }
      timeline.append(item(s));
      await wait(520);
    }
    if (id !== runId) return;
    showEvents(plan.events);
    if (plan.attached) {
      box.dataset.state = 'done';
      ok.hidden = false;
      ok.textContent = `303 · the post has its cover: ${file.name}, ${sizeText(file.size)}, stored as ${file.type}`;
      say(status, `Stored and attached. The form sent a signed id, never the ${sizeText(file.size)} of the file.`);
    } else {
      box.dataset.state = 'refused';
      if (plan.status === 422) count.textContent = `${sizeText(file.size)} sent, nothing stored`;
      error.hidden = false;
      errorText.textContent = plan.status === 413
        ? `status 413 · file too large: ${file.name} is ${sizeText(file.size)} and the limit is 100 MiB. The script never read it, and the form was not submitted.`
        : 'status 422 · storage refused the bytes: their SHA-256 is not the one the target was signed for. Nothing was stored, and the form was not submitted.';
      say(status, plan.status === 413 ? 'Refused before a byte was read: the file is over 100 MiB.' : 'Refused by storage: the checksum did not match, so nothing was stored.');
    }
  };
  stage.querySelector('[data-run]').addEventListener('click', run);
  stage.querySelector('[data-reset]').addEventListener('click', () => { reset(); say(status, 'Reset: nothing has been sent.'); });
  for (const r of radios) r.addEventListener('change', reset);
  corrupt.addEventListener('change', reset);
  reset();
}

// ---------- 10. A channel that denies by default ----------

function channel(stage, article) {
  const whoRadios = [...stage.querySelectorAll('input[name="d10-who"]')];
  const paramRadios = [...stage.querySelectorAll('input[name="d10-params"]')];
  const text = stage.querySelector('[data-text]');
  const smuggle = stage.querySelector('[data-smuggle]');
  const frames = stage.querySelector('[data-frames]');
  const token = stage.querySelector('[data-token]');
  const send = stage.querySelector('[data-send]');
  const status = stage.querySelector('[data-status]');
  const heard = { 1: stage.querySelector('[data-heard="1"]'), 2: stage.querySelector('[data-heard="2"]') };
  const code = article.querySelector('[data-channel-code]');
  const src = code.textContent;
  let stream = null;
  let log = [];
  let received = { 1: [], 2: [] };

  const frame = (dir, obj) => ({ dir, text: JSON.stringify(obj) });
  const draw = (marks = {}) => {
    frames.replaceChildren(...log.slice(-5).map((f) => el('li', { class: `frames__item frames__item--${f.dir}` },
      el('span', { class: 'frames__dir', text: f.dir === 'out' ? 'page →' : '← app' }),
      el('code', { class: 'frames__text', text: f.text }))));
    for (const n of [1, 2]) {
      heard[n].replaceChildren(...(received[n].length
        ? received[n].slice(-3).map((c, i, shown) => el('tr', { class: i === shown.length - 1 && marks.fresh === n ? 'is-new' : null }, el('td', { text: `${c.by}: ${c.text}` })))
        : [el('tr', { class: 'minitable__empty' }, el('td', { text: 'nothing' }))]));
    }
    token.textContent = stream ? `confirmed on ${stream}` : 'no subscription';
    token.dataset.state = stream ? 'held' : 'free';
    paintLines(code, src, marks.lines ?? {});
  };

  const identity = () => (whoRadios.find((r) => r.checked)?.value === 'user' ? '7' : null);
  const params = () => {
    const v = paramRadios.find((r) => r.checked)?.value;
    return v === 'none' ? {} : { post: Number(v) };
  };
  const subscribe = ({ quiet = false } = {}) => {
    const p = params();
    const answer = channelSubscribe(identity(), p);
    log = [frame('out', { op: 'subscribe', id: 's1', channel: 'Comments', params: p })];
    received = { 1: [], 2: [] };
    if (answer.op === 'confirm') {
      stream = answer.stream;
      log.push(frame('in', { op: 'confirm', id: 's1' }));
      draw({ lines: { 4: 'is-live' } });
      if (!quiet) say(status, `Confirmed. The server recorded this subscription on the stream ${stream}; the page never chose that name.`);
    } else {
      stream = null;
      log.push(frame('in', { op: 'reject', id: 's1', reason: answer.reason }));
      draw({ lines: { [answer.reason === 'sign in first' ? 2 : 3]: 'is-error' } });
      if (!quiet) say(status, answer.reason === 'sign in first'
        ? 'Rejected: “sign in first”. A page with no identity gets no stream.'
        : 'Rejected: “no post”. The subscription named no post, so there is no stream to follow.');
    }
  };
  for (const r of [...whoRadios, ...paramRadios]) r.addEventListener('change', () => subscribe());
  send.addEventListener('click', () => {
    const data = { text: text.value };
    if (smuggle.checked) data.post = 2;
    if (!stream) {
      say(status, 'Nothing sent: the client script sends only on a confirmed subscription, and this one was rejected.');
      return;
    }
    log.push(frame('out', { op: 'message', id: 's1', data }));
    const out = channelMessage(identity(), stream, data);
    if (!out.length) {
      draw({ lines: { 14: 'is-error' } });
      say(status, 'Dropped: a comment must be 1 to 500 bytes of text. Nobody received anything.');
      return;
    }
    const post = Number(out[0].stream.split(':')[1]);
    received[post].push(out[0].data);
    log.push(frame('in', { op: 'message', id: 's1', data: out[0].data }));
    draw({ fresh: post, lines: { 9: 'is-live', 16: 'is-live' } });
    const other = post === 1 ? 2 : 1;
    say(status, smuggle.checked && post !== 2
      ? `Sent to ${out[0].stream}, the confirmed stream. The message's "post": 2 was never read, so the reader of post ${other} received nothing.`
      : `Sent to ${out[0].stream}, the confirmed stream. The reader of post ${other} received nothing.`);
  });
  stage.querySelector('[data-reset]').addEventListener('click', () => { subscribe({ quiet: true }); say(status, 'Cleared: subscribed again with the same choices.'); });
  subscribe({ quiet: true });
}

// ---------- 11. Sign-in from one command ----------

const SIGN_IN_USERS = { 'ada@example.com': 'ada-reads-the-desk' };

function signin(stage, article) {
  const email = stage.querySelector('[data-email]');
  const password = stage.querySelector('[data-password]');
  const meter = stage.querySelector('[data-meter]');
  const cellsBox = stage.querySelector('[data-cells]');
  const count = stage.querySelector('[data-count]');
  const outReply = stage.querySelector('[data-out-reply]');
  const outWork = stage.querySelector('[data-out-work]');
  const status = stage.querySelector('[data-status]');
  const code = article.querySelector('[data-signin-code]');
  const src = code.textContent;
  const cells = Array.from({ length: SIGN_IN_LIMIT + 1 }, (_, i) => el('span', { class: i === SIGN_IN_LIMIT ? 'meter__cell meter__cell--over' : 'meter__cell' }));
  cellsBox.replaceChildren(...cells);
  let attempts = 0;

  const fill = () => {
    const over = attempts > SIGN_IN_LIMIT;
    cells.forEach((c, i) => c.classList.toggle('is-on', i < Math.min(attempts, SIGN_IN_LIMIT + 1)));
    meter.dataset.state = over ? 'over' : attempts ? 'ok' : 'idle';
    count.textContent = `${Math.min(attempts, SIGN_IN_LIMIT + 1)} / ${SIGN_IN_LIMIT}`;
  };
  const submit = () => {
    const r = signIn(email.value, password.value, attempts, SIGN_IN_USERS);
    attempts += 1;
    fill();
    stage.dataset.state = r.status === 429 ? 'limited' : r.signedIn ? 'in' : 'refused';
    if (r.status === 429) {
      outReply.textContent = `429 Too Many Requests\nRetry-After: ${r.retryAfter}`;
      outWork.textContent = 'rate_limit: over 10 attempts counted in 180 s\nno lookup, no password work';
      paintLines(code, src, { 2: 'is-error' });
      say(status, 'The eleventh attempt in three minutes: 429, before any address is looked up.');
      return;
    }
    if (r.signedIn) {
      outReply.textContent = '303 See Other\nLocation: /\na new session cookie';
      outWork.textContent = 'lookup: a user has this address\nArgon2id: verified the password against the user\u2019s digest\nsession: renewed (new id, new CSRF secret), then the user\u2019s id';
      paintLines(code, src, { 5: 'is-live', 6: 'is-live', 7: 'is-live' });
      say(status, 'Signed in. The session was renewed first, so nothing planted before sign-in survives it.');
      return;
    }
    outReply.textContent = `303 See Other\nLocation: /session/new\nflash: ${r.flash}`;
    outWork.textContent = r.lookup === 'found'
      ? 'lookup: a user has this address\nArgon2id: verified the password against the user\u2019s digest: no match'
      : 'lookup: no user has this address\nArgon2id: hashed the password anyway and dropped the result';
    paintLines(code, src, { 9: 'is-live', 10: 'is-live', 11: 'is-live' });
    say(status, r.lookup === 'found'
      ? 'Wrong password for a real address. The visitor gets the same redirect and the same sentence as for an unknown address.'
      : 'Unknown address. The server still did one Argon2id run, and the visitor gets the same redirect and sentence as for a wrong password.');
  };
  stage.querySelector('[data-submit]').addEventListener('click', submit);
  for (const input of [email, password]) {
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }
  stage.querySelector('[data-reset]').addEventListener('click', () => {
    attempts = 0;
    fill();
    outReply.textContent = 'nothing yet';
    outWork.textContent = 'nothing yet';
    delete stage.dataset.state;
    paintLines(code, src, {});
    say(status, 'A new window: the count starts again at the next attempt.');
  });
  fill();
  paintLines(code, src, {});
}

// ---------- 12. Rich text that comes back the same ----------

// The references are shortened: a real one is the file's id signed for `vein.richtext.embed`.
const EDITOR_FILES = {
  'signed:desk': { name: 'desk.png', type: 'image/png', size: 245760, attachedTo: null },
  'signed:old': { name: 'old.png', type: 'image/png', size: 81920, attachedTo: 'post 2' },
};
const EDITOR_CASES = {
  image: '<p>Our new desk, by the window.</p><action-text-attachment sgid="signed:desk" url="/vein/files/…/desk.png" content-type="image/png" filename="desk.png" filesize="245760" caption="The desk"></action-text-attachment>',
  table: '<table class="lexxy-content__table"><tbody><tr><th>Setting</th><th>Default</th></tr><tr><td>web.editor_images</td><td>false</td></tr></tbody></table><pre data-language="toml">web.editor_images = true</pre>',
  copied: '<p>Same picture again.</p><action-text-attachment sgid="signed:old" url="/vein/files/…/old.png" content-type="image/png" filename="old.png" filesize="81920"></action-text-attachment>',
  forged: '<p>A picture.</p><action-text-attachment sgid="forged:desk" url="/vein/files/…/desk.png" content-type="image/png" filename="desk.png" filesize="245760"></action-text-attachment>',
  nosgid: '<p>Hello.</p><action-text-attachment url="/x.png"><script>alert(1)</script></action-text-attachment>',
};
const EDITOR_SAID = {
  image: 'Saved: the attachment became an embed that keeps only its reference; the caption was dropped. Opened again, the editor gets the same file back with the five attributes it needs.',
  table: 'Saved: the table and the code block are kept, the class is dropped, and the code block keeps its language name. Opened again, it is unchanged.',
  copied: 'Dropped: that file is already attached to post 2, so a reference copied out of it embeds nothing here. The rest of the text is kept.',
  forged: 'Dropped: the reference does not verify with the app\u2019s keys. The rest of the text is kept, and nothing fails.',
  nosgid: 'Removed: an attachment without an sgid goes with everything inside it, the script included.',
};

function roundtrip(stage, article) {
  const radios = [...stage.querySelectorAll('input[name="d12-case"]')];
  const gone = stage.querySelector('[data-gone]');
  const outSent = stage.querySelector('[data-out-sent]');
  const outStored = stage.querySelector('[data-out-stored]');
  const outOpened = stage.querySelector('[data-out-opened]');
  const status = stage.querySelector('[data-status]');
  const saveCode = article.querySelector('[data-roundtrip-save]');
  const openCode = article.querySelector('[data-roundtrip-open]');
  const saveSrc = saveCode.textContent;
  const openSrc = openCode.textContent;

  const show = ({ quiet = false } = {}) => {
    const which = radios.find((r) => r.checked)?.value ?? 'image';
    const sent = EDITOR_CASES[which];
    const stored = storeFromEditor(sent, EDITOR_FILES, 'post 1');
    const files = gone.checked
      ? Object.fromEntries(Object.entries(EDITOR_FILES).map(([k, f]) => [k, { ...f, gone: true }]))
      : EDITOR_FILES;
    const opened = toEditor(stored.body, files, (ref) => `/vein/files/…/${EDITOR_FILES[ref].name}`);
    outSent.textContent = sent;
    outStored.textContent = stored.body;
    outOpened.textContent = opened;
    paintLines(saveCode, saveSrc, { 2: 'is-live', 3: stored.dropped.length || which === 'nosgid' ? 'is-error' : 'is-live' });
    paintLines(openCode, openSrc, { 3: 'is-live' });
    if (quiet) return;
    const lost = gone.checked && stored.kept.length
      ? ' The file was removed before the edit, so the editor opens without it: only that embed is lost.'
      : '';
    say(status, EDITOR_SAID[which] + lost);
  };
  for (const r of radios) r.addEventListener('change', () => show());
  gone.addEventListener('change', () => show());
  show({ quiet: true });
}

// ---------- entry ----------

const DEMOS = { escaping, routes, shapes, effects, pulse, budget, visit, live, upload, channel, signin, roundtrip };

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

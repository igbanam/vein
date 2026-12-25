// The circulation (the hero): runs a chosen request along its route through the SVG network.
// The SVG is in the HTML and shows GET /posts/42 without this module; this adds the picker,
// the travelling pulse, the stage tooltips and the breathing of the resting vessels.
// One requestAnimationFrame loop at most, paused when the hero is offscreen or the tab hidden;
// none at all with reduced motion.
import { STAGES, routeFor, describe, tipFor } from './circulation-model.js';

const SPEED = 470; // SVG units per second
const TAIL = 46; // length of the pulse's bright tail
const CYCLE = 4000; // the idle loop replays GET /posts/42 every 4 s
const FIRST_RUN = 1500; // after the vessels have drawn in
const FLASH = 320;
const BREATH = 1.5; // control-point drift, SVG units

/** @param {HTMLElement} root the element with data-circulation */
export function initCirculation(root) {
  if (root.dataset.ready) return;
  const svg = root.querySelector('[data-circulation-svg]');
  const picker = root.querySelector('[data-picker]');
  const logEl = root.querySelector('[data-log]');
  if (!svg || !picker || !logEl) throw new Error('circulation: missing svg, picker or log');
  root.dataset.ready = '';
  start(root, svg, picker, logEl);
}

function start(root, svg, picker, logEl) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motion.matches;
  const statusEl = root.querySelector('[data-status]');
  const tip = root.querySelector('[data-tip]');
  const box = root.querySelector('.circulation__stage') ?? svg.parentElement;
  const pulse = svg.querySelector('[data-pulse]');
  const tail = svg.querySelector('[data-pulse-tail]');
  const badge = svg.querySelector('[data-badge]');
  const badgeText = svg.querySelector('[data-badge-text]');
  const badgeHome = badge?.getAttribute('transform') ?? '';

  // The SVG becomes a group of focusable stages rather than one image; the status line, not the
  // static description, now says which request is shown.
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-labelledby', 'circ-title');
  const stageEls = new Map();
  for (const s of STAGES) {
    const el = svg.querySelector(`[data-stage="${s.id}"]`);
    if (!el) continue;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', s.label);
    if (tip) el.setAttribute('aria-describedby', tip.id);
    stageEls.set(s.id, el);
  }
  const stageXY = (id) => {
    const m = stageEls.get(id)?.transform.baseVal.consolidate()?.matrix;
    return m ? { x: m.e, y: m.f } : null;
  };

  const routes = new Map();
  for (const g of svg.querySelectorAll('[data-route]')) {
    const at = {};
    for (const pair of (g.dataset.at ?? '').split(' ')) {
      const [k, v] = pair.split(':');
      if (k) at[k] = Number(v);
    }
    routes.set(g.dataset.route, { g, line: g.querySelector('.route__line'), glow: g.querySelector('.route__glow'), at, length: Number(g.dataset.length) });
  }

  // ---------- state ----------
  let current = 'show';
  let idle = true; // the GET /posts/42 loop runs until the visitor does anything
  let run = null; // { id, route, t0, hit: Set }
  let nextRunAt = 0;
  let visible = true;
  let raf = 0;
  const flashes = new Map(); // stage id → time the flash ends

  // ---------- drawing ----------
  function setDash(r, shown) {
    for (const p of [r.line, r.glow]) {
      if (!p) continue;
      if (shown === null) {
        p.style.strokeDasharray = '';
        p.style.strokeDashoffset = '';
      } else {
        p.style.strokeDasharray = `${r.length} ${r.length}`;
        p.style.strokeDashoffset = String(r.length - shown);
      }
    }
  }

  function placeBadge(id) {
    if (!badge) return;
    const { stop, status } = routeFor(id);
    if (badgeText) badgeText.textContent = String(status);
    const p = stop ? stageXY(stop) : null;
    if (!p) { badge.setAttribute('transform', badgeHome); return; }
    const arm = STAGES.find((s) => s.id === stop).arm;
    const [dx, dy] = arm === 'core' ? [-32, -36] : [-50, -2];
    badge.setAttribute('transform', `translate(${p.x + dx} ${p.y + dy})`);
  }

  function markStages(id, hitAll) {
    const { stages, stop } = routeFor(id);
    for (const [sid, el] of stageEls) {
      const on = stages.includes(sid);
      el.classList.toggle('is-hit', on && hitAll);
      el.classList.toggle('is-skip', !on);
      el.classList.toggle('is-stop', sid === stop);
      el.classList.remove('is-flash');
    }
  }

  function showRoute(id) {
    for (const [rid, r] of routes) {
      r.g.classList.toggle('is-active', rid === id);
      setDash(r, null);
    }
  }

  // Show a request's whole route at once (reduced motion, and the end of each run).
  function settle(id) {
    showRoute(id);
    markStages(id, true);
    placeBadge(id);
    logEl.textContent = routeFor(id).log;
    root.removeAttribute('data-moving');
  }

  function choose(id, { announce = true } = {}) {
    current = id;
    root.dataset.request = id;
    if (announce && statusEl) statusEl.textContent = describe(id);
    if (reduced()) { run = null; settle(id); return; }
    begin(id, performance.now());
    wake();
  }

  function begin(id, now) {
    const route = routes.get(id);
    if (!route || !route.line) { settle(id); return; }
    showRoute(id);
    markStages(id, false);
    placeBadge(id);
    setDash(route, 0);
    if (tail) {
      tail.setAttribute('d', route.line.getAttribute('d') ?? '');
      tail.style.strokeDasharray = `${TAIL} ${route.length + TAIL}`;
    }
    root.setAttribute('data-moving', '');
    run = { id, route, t0: now, hit: new Set() };
  }

  function step(now) {
    if (!run) return;
    const { route } = run;
    const s = Math.min(route.length, ((now - run.t0) / 1000) * SPEED);
    setDash(route, s);
    const p = route.line.getPointAtLength(s);
    pulse?.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    if (tail) tail.style.strokeDashoffset = String(TAIL - s);
    for (const [sid, len] of Object.entries(route.at)) {
      if (s >= len && !run.hit.has(sid)) {
        run.hit.add(sid);
        const el = stageEls.get(sid);
        el?.classList.add('is-hit', 'is-flash');
        flashes.set(sid, now + FLASH);
        if (sid === 'log') logEl.textContent = routeFor(run.id).log;
      }
    }
    if (s >= route.length) {
      const { id, t0 } = run;
      run = null;
      settle(id);
      if (idle && id === 'show') nextRunAt = Math.max(now + 600, t0 + CYCLE);
    }
  }

  // ---------- breathing ----------
  const breathers = [...svg.querySelectorAll('[data-breathe]')].map((el) => {
    const d = el.getAttribute('d') ?? '';
    const parts = d.split(/(?=[MC])/);
    const nums = parts.map((p) => p.slice(1).trim().split(/[\s,]+/).map(Number));
    return { el, k: Number(el.dataset.breathe), cmds: parts.map((p) => p[0]), nums };
  });
  let lastBreath = 0;
  function breathe(now) {
    if (now - lastBreath < 33) return; // ~30 fps is plenty for a 1.5-unit drift
    lastBreath = now;
    const t = now / 1000;
    for (const b of breathers) {
      let d = '';
      for (let i = 0; i < b.cmds.length; i++) {
        const n = b.nums[i];
        d += b.cmds[i];
        for (let j = 0; j + 1 < n.length; j += 2) {
          const x = n[j], y = n[j + 1];
          const w = Math.min(1, Math.max(0, (y - 90) / 90)); // ports stay put
          const dx = BREATH * w * Math.sin(t * 0.9 + y * 0.011 + b.k * 0.8);
          const dy = BREATH * w * Math.cos(t * 0.7 + x * 0.009 + b.k * 1.3);
          d += `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}${j + 2 < n.length ? ' ' : ''}`;
        }
      }
      b.el.setAttribute('d', d);
    }
  }

  // ---------- the loop ----------
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden || reduced()) return;
    if (!run && idle && current === 'show' && nextRunAt && now >= nextRunAt) {
      nextRunAt = now;
      begin('show', now);
    }
    step(now);
    for (const [sid, until] of flashes) {
      if (now >= until) { stageEls.get(sid)?.classList.remove('is-flash'); flashes.delete(sid); }
    }
    breathe(now);
    raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && visible && !document.hidden && !reduced()) raf = requestAnimationFrame(frame);
  }
  function sleep() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) wake(); else sleep();
    }).observe(root);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  motion.addEventListener('change', () => {
    if (reduced()) { sleep(); run = null; settle(current); } else { wake(); }
  });

  // ---------- interaction ----------
  const stopIdle = () => { idle = false; nextRunAt = 0; };
  root.addEventListener('pointerdown', stopIdle);
  root.addEventListener('keydown', stopIdle);

  picker.addEventListener('change', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    stopIdle();
    choose(input.value);
  });

  // Tooltips: hover or focus a stage; Escape hides; Enter or Space toggles.
  let tipEl = null;
  function showTip(el) {
    if (!tip) return;
    if (!STAGES.some((x) => x.id === el.dataset.stage)) return;
    const s = tipFor(el.dataset.stage, current);
    if (tipEl && tipEl !== el) tipEl.removeAttribute('data-tip-open');
    if (!tipEl) document.addEventListener('keydown', escapeTip);
    tipEl = el;
    el.setAttribute('data-tip-open', '');
    tip.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = s.label;
    const code = document.createElement('code');
    code.textContent = s.code;
    tip.append(strong, code);
    tip.hidden = false;
    // One read of layout, then one write.
    const b = box.getBoundingClientRect();
    const r = el.querySelector('.stage__ring')?.getBoundingClientRect() ?? el.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const cx = r.left + r.width / 2 - b.left;
    let x = Math.round(Math.min(Math.max(cx - tw / 2, 0), Math.max(0, b.width - tw)));
    let y = Math.round(r.top - b.top - th - 10);
    if (y < 0) y = Math.round(r.bottom - b.top + 10);
    tip.style.setProperty('--tip-x', `${x}px`);
    tip.style.setProperty('--tip-y', `${y}px`);
  }
  function hideTip() {
    if (!tip) return;
    tip.hidden = true;
    tipEl?.removeAttribute('data-tip-open');
    tipEl = null;
    document.removeEventListener('keydown', escapeTip);
  }
  // WCAG 1.4.13: a tooltip opened by hover closes on Escape wherever focus is.
  function escapeTip(e) { if (e.key === 'Escape' && tipEl) hideTip(); }
  for (const el of stageEls.values()) {
    el.addEventListener('pointerenter', () => showTip(el));
    el.addEventListener('pointerleave', () => { if (document.activeElement !== el) hideTip(); });
    el.addEventListener('focus', () => showTip(el));
    el.addEventListener('blur', hideTip);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (tipEl === el) hideTip(); else showTip(el);
      }
    });
  }

  // ---------- go ----------
  const checked = picker.querySelector('input[type="radio"]:checked');
  current = checked instanceof HTMLInputElement ? checked.value : 'show';
  if (current !== 'show') { idle = false; choose(current); return; }
  settle('show');
  if (statusEl && statusEl.textContent !== describe('show')) statusEl.textContent = describe('show');
  if (!reduced()) {
    nextRunAt = performance.now() + FIRST_RUN;
    wake();
  }
}

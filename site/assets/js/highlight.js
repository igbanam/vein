// A small Blood highlighter. tokenize() is pure; highlightAll() wraps tokens in spans.
// Token types: kw keyword, ty capitalised identifier, at attribute (@a.b), st string,
// nu number, cm comment, fn identifier before "(", pu punctuation, tx everything else.
// Joining every token's v reproduces the source exactly.

const KEYWORDS = new Set(('fn pub priv let mut move if else match for in while return struct enum ' +
  'service layer trait impl namespace needs fails provide test assert try catch is true false ' +
  'break continue const type where view').split(' '));

const NUMBER = /^(?:0x[0-9A-Fa-f_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)(?:[iuf](?:8|16|32|64|128|size))?/;
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*/;
const ATTR = /^@[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*/;
const PUNCT = /^(?:->|=>|::|==|!=|<=|>=|&&|\|\||\.\.=?|[{}()[\]<>.,:;=+\-*/%!&|^~?#$])/;
const SPACE = /^\s+/;

/** The end index of a "..." string starting at `i` (handles \ escapes and ${...} holes). */
function stringEnd(src, i) {
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '"') return j + 1;
    if (c === '\n') return j;
    if (c === '$' && src[j + 1] === '{') {
      let depth = 1;
      j += 2;
      while (j < src.length && depth > 0) {
        const h = src[j];
        if (h === '"') { j = stringEnd(src, j); continue; }
        if (h === '\n') return j;
        if (h === '{') depth += 1;
        else if (h === '}') depth -= 1;
        j += 1;
      }
      continue;
    }
    j += 1;
  }
  return Math.min(j, src.length);
}

/** Splits Blood source into tokens {t, v}. */
export function tokenize(src) {
  const out = [];
  const push = (t, v) => {
    const last = out[out.length - 1];
    if (t === 'tx' && last?.t === 'tx') last.v += v;
    else out.push({ t, v });
  };
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    const c = src[i];
    let m;
    if (rest.startsWith('//')) {
      const nl = src.indexOf('\n', i);
      const end = nl < 0 ? src.length : nl;
      push('cm', src.slice(i, end)); i = end;
    } else if (rest.startsWith('"""')) {
      const close = src.indexOf('"""', i + 3);
      const end = close < 0 ? src.length : close + 3;
      push('st', src.slice(i, end)); i = end;
    } else if (c === '"') {
      const end = stringEnd(src, i);
      push('st', src.slice(i, end)); i = end;
    } else if ((m = ATTR.exec(rest))) {
      push('at', m[0]); i += m[0].length;
    } else if ((m = NUMBER.exec(rest))) {
      push('nu', m[0]); i += m[0].length;
    } else if ((m = IDENT.exec(rest))) {
      const w = m[0];
      let t = 'tx';
      if (KEYWORDS.has(w)) t = 'kw';
      else if (w[0] >= 'A' && w[0] <= 'Z') t = 'ty';
      else if (src[i + w.length] === '(') t = 'fn';
      push(t, w); i += w.length;
    } else if ((m = SPACE.exec(rest))) {
      push('tx', m[0]); i += m[0].length;
    } else if ((m = PUNCT.exec(rest))) {
      push('pu', m[0]); i += m[0].length;
    } else {
      const ch = String.fromCodePoint(src.codePointAt(i));
      push('tx', ch); i += ch.length;
    }
  }
  return out;
}

/** Highlights every `pre > code[data-lang="blood"]` under root (once per element). */
export function highlightAll(root = globalThis.document) {
  if (!root?.querySelectorAll) return;
  for (const code of root.querySelectorAll('pre > code[data-lang="blood"]')) {
    if (code.dataset.highlighted) continue;
    const doc = code.ownerDocument;
    const frag = doc.createDocumentFragment();
    for (const { t, v } of tokenize(code.textContent)) {
      if (t === 'tx') { frag.append(v); continue; }
      const span = doc.createElement('span');
      span.className = `tok-${t}`;
      span.textContent = v;
      frag.append(span);
    }
    code.replaceChildren(frag);
    code.dataset.highlighted = 'true';
  }
}

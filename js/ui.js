// Small DOM helpers, KaTeX typesetting and data loading shared by all views.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// Macros used by the source papers (gvv.sty), written for KaTeX.
export const MACROS = {
  "\\brak": "\\left(#1\\right)", "\\sbrak": "\\left[#1\\right]", "\\cbrak": "\\left\\{#1\\right\\}",
  "\\abs": "\\left\\vert#1\\right\\vert", "\\norm": "\\left\\lVert#1\\right\\rVert",
  "\\myvec": "\\begin{pmatrix}#1\\end{pmatrix}", "\\mydet": "\\begin{vmatrix}#1\\end{vmatrix}",
  "\\pr": "\\Pr\\left(#1\\right)", "\\qfunc": "Q\\left(#1\\right)", "\\mean": "E\\left[#1\\right]",
  "\\diff": "\\frac{d#1}{d#2}", "\\gauss": "\\mathcal{N}\\left(#1,#2\\right)", "\\myceil": "\\left\\lceil #1\\right\\rceil",
  "\\sinc": "\\,\\text{sinc}\\,", "\\rect": "\\,\\text{rect}\\,", "\\cosec": "\\,\\text{cosec}\\,",
  "\\ohm": "\\Omega", "\\degree": "^{\\circ}", "\\sgn": "\\operatorname{sgn}", "\\rank": "\\text{rank}",
  "\\mtx": "\\mathbf{#1}", "\\cond": "#1\\middle|#2", "\\lbrak": "\\left(#1\\right.", "\\rbrak": "\\left.#1\\right)",
  "\\textmu": "\\mu",
};

const DELIMS = [
  { left: "$$", right: "$$", display: true }, { left: "\\[", right: "\\]", display: true },
  { left: "\\begin{align*}", right: "\\end{align*}", display: true }, { left: "\\begin{align}", right: "\\end{align}", display: true },
  { left: "\\begin{equation*}", right: "\\end{equation*}", display: true }, { left: "\\begin{equation}", right: "\\end{equation}", display: true },
  { left: "\\begin{eqnarray*}", right: "\\end{eqnarray*}", display: true },
  { left: "\\(", right: "\\)", display: false }, { left: "$", right: "$", display: false },
];

export function typeset(el) {
  if (typeof globalThis.renderMathInElement === "function") {
    try {
      globalThis.renderMathInElement(el, { delimiters: DELIMS, macros: { ...MACROS }, throwOnError: false, strict: false });
    } catch { /* leave the raw text readable */ }
  }
  return el;
}

const cache = {};
export async function loadBranch(branch) {
  if (!cache[branch]) {
    cache[branch] = fetch(`data/${branch.toLowerCase()}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${branch} questions (${r.status})`);
      return r.json();
    });
  }
  return cache[branch];
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const stripHtml = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\$/g, "").replace(/\s+/g, " ").trim();

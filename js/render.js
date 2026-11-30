// Rendering of one question (text, figures, tables, year line) and of its answer input.
import { h, typeset } from "./ui.js";
import { paperLabel } from "./paper.js";

export const LETTERS = ["A", "B", "C", "D"];

export function yearLine(q) {
  const set = q.session !== "1" && q.session !== "S" ? ` · set ${q.session}` : "";
  const marks = `${q.marks} ${q.marks === 1 ? "mark" : "marks"}`;
  return `GATE ${q.branch} ${paperLabel(q)}${set} · Q.${q.number} · ${marks} · ${q.type}`;
}

export function sourceLabel(q) {
  const a = q.answer;
  if (!a) return { text: "No answer key for this question", cls: "unverified" };
  if (a.source === "official") return { text: "Official GATE answer key", cls: "" };
  if (a.source === "solved-book") return { text: `Answer printed in the ${a.book} solved paper, not an official key`, cls: "" };
  return { text: "Worked out by Claude, not checked against an official key", cls: "unverified" };
}

const imgs = (list, cls) => h("div", { class: cls }, list.map((src) => h("img", { src, alt: "Figure for this question", loading: "lazy" })));

export function questionBlock(q) {
  const node = h("div", { class: "qbody" });
  if (q.common_data) node.append(h("div", { class: "common" }, h("span", { class: "label" }, "Common data for this and the linked question"), h("div", { html: q.common_data })));
  node.append(h("div", { class: "qtext", html: q.stem }));
  for (const t of q.tables) node.append(h("div", { class: "qtext", html: t }));
  if (q.figures.length) node.append(imgs(q.figures, "figs"));
  node.append(h("p", { class: "yearline" }, yearLine(q)));
  if (q.warning) node.append(h("p", { class: "note", style: "white-space:pre-wrap" }, `Check this question. ${q.warning}`));
  return typeset(node);
}

// The answer area: option buttons for MCQ/MSQ, a text box for NAT.
export function answerInput(q, onChange = () => {}) {
  const root = h("div", { class: "answer" });
  const selected = new Set();
  let locked = false;
  let natInput = null;
  const buttons = [];

  if (q.type === "NAT") {
    natInput = h("input", { type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Your numerical answer", oninput: () => onChange() });
    root.append(h("div", { class: "nat" }, natInput, h("p", { class: "hint" }, "Type a number. Decimals are fine; no units needed.")));
  } else {
    const multi = q.type === "MSQ";
    const list = h("div", { class: "opts", role: multi ? "group" : "radiogroup", "aria-label": "Answer options" });
    q.options.forEach((html, i) => {
      const letter = LETTERS[i];
      const body = h("span", {}, html ? h("span", { html }) : null, q.option_figures[i] ? imgs([q.option_figures[i]], "optfig") : null);
      const btn = h("button", {
        type: "button", class: "opt", "aria-pressed": "false", "data-letter": letter,
        onclick: () => {
          if (locked) return;
          if (!multi) { selected.clear(); buttons.forEach((b) => b.setAttribute("aria-pressed", "false")); }
          if (selected.has(letter)) selected.delete(letter); else selected.add(letter);
          btn.setAttribute("aria-pressed", String(selected.has(letter)));
          onChange();
        },
      }, h("span", { class: "letter" }, letter), body);
      buttons.push(btn);
      list.append(btn);
    });
    root.append(list);
    if (multi) root.append(h("p", { class: "hint" }, "More than one option can be correct. Choose all that apply."));
  }
  typeset(root);

  return {
    node: root,
    get() { return natInput ? natInput.value : q.type === "MSQ" ? [...selected] : [...selected][0] || ""; },
    isBlank() { return natInput ? !natInput.value.trim() : selected.size === 0; },
    lock(expectedLetters = []) {
      locked = true;
      if (natInput) natInput.disabled = true;
      for (const b of buttons) {
        const l = b.dataset.letter;
        b.disabled = true;
        if (expectedLetters.includes(l)) b.classList.add("right");
        else if (selected.has(l)) b.classList.add("wrong");
      }
    },
    unlock() {
      locked = false; selected.clear();
      if (natInput) { natInput.disabled = false; natInput.value = ""; }
      for (const b of buttons) { b.disabled = false; b.classList.remove("right", "wrong"); b.setAttribute("aria-pressed", "false"); }
    },
    set(response) {
      if (natInput) natInput.value = response || "";
      else { selected.clear(); [].concat(response || []).forEach((l) => selected.add(l)); buttons.forEach((b) => b.setAttribute("aria-pressed", String(selected.has(b.dataset.letter)))); }
    },
    focus() { (natInput || buttons[0])?.focus(); },
  };
}

// The worked solution: pages cut from the solved-paper PDFs, and/or a written explanation.
export function solutionBlock(q, emptyText = "No solution for this question yet.") {
  const node = h("div", { class: "solution" }, h("h4", {}, "Solution"));
  const pictures = q.solution_images || [];
  if (pictures.length) {
    node.append(h("p", { class: "source" }, `From the ${q.solution_source} solved paper`));
    if (q.solution_note) node.append(h("p", { class: "note" }, q.solution_note));      // native append() would print "null"
    node.append(h("div", { class: "solution-pages" }, pictures.map((src) => h("img", { src, alt: "Worked solution for this question", loading: "lazy" }))));
  }
  if (q.solution) {
    const written = h("div", {}, h("p", { class: "source unverified" }, "Written by Claude, not checked by a person"), h("div", { html: q.solution }));
    node.append(pictures.length ? h("details", {}, h("summary", {}, "Another explanation"), written) : written);
  }
  if (!pictures.length && !q.solution) node.append(h("p", { class: "muted" }, emptyText));
  return typeset(node);
}

export function expectedLetters(q) {
  const a = q.answer;
  if (!a || !a.v) return [];
  return [...a.v.split(""), ...(a.alt || [])];
}

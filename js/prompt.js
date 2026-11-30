// Turn a question into a message that can be pasted into ChatGPT, Claude or any other assistant.
import { grade } from "./grade.js";
import { paperLabel } from "./paper.js";

// The papers use their own LaTeX shorthands; spell them out so any assistant reads them.
const MACROS = {
  brak: ["\\left(", "\\right)"], sbrak: ["\\left[", "\\right]"], cbrak: ["\\left\\{", "\\right\\}"],
  abs: ["\\left|", "\\right|"], myvec: ["\\begin{pmatrix}", "\\end{pmatrix}"], mydet: ["\\begin{vmatrix}", "\\end{vmatrix}"],
};

function expandMacro(text, name, open, close) {
  const mark = `\\${name}{`;
  let out = text;
  for (let at = out.indexOf(mark); at >= 0; at = out.indexOf(mark)) {
    let depth = 1;
    let i = at + mark.length;
    for (; i < out.length && depth; i++) {
      if (out[i] === "\\") i++; // skip escaped braces such as \{
      else if (out[i] === "{") depth++;
      else if (out[i] === "}") depth--;
    }
    if (depth) break; // unbalanced: leave the rest as it is
    out = out.slice(0, at) + open + out.slice(at + mark.length, i - 1) + close + out.slice(i);
  }
  return out;
}

const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export function plainText(html) {
  const code = []; // program code is set aside so that its indentation survives
  let s = String(html || "").replace(/<pre[^>]*>([\s\S]*?)<\/pre>/g, (_, body) => `\n\u0000${code.push(body) - 1}\u0000\n`);
  for (const [name, [open, close]] of Object.entries(MACROS)) s = expandMacro(s, name, open, close);
  return unescape(s
    .replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, " | ")
    .replace(/<\/tr>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => unescape(code[Number(i)]))
    .trim();
}

const LETTERS = ["A", "B", "C", "D"];
const KIND = {
  MCQ: "It is multiple choice: say which option is correct.",
  MSQ: "More than one option may be correct: list every correct option.",
  NAT: "It is a numerical answer question: give the number.",
};

export function promptFor(q) {
  const marks = `${q.marks} ${q.marks === 1 ? "mark" : "marks"}`;
  const optionImages = (q.option_figures || []).some(Boolean);
  const lines = [`Solve this GATE ${q.branch} ${paperLabel(q)} question (Q.${q.number}, ${marks}) step by step, then state the final answer clearly.`, KIND[q.type] || ""];
  if (q.figures.length) lines.push("The question has a figure. I will attach it as an image; ask me for it if you do not see it.");
  if (optionImages) lines.push("The options are drawn in the image I will attach (labelled A to D).");
  const source = q.answer?.source;
  if ((source === "official" || source === "solved-book") && q.answer.t !== "BONUS") {
    lines.push(`The answer key says: ${grade(q, "").expected}. Explain how to reach it, and tell me if you think the key is wrong.`);
  }
  if (q.common_data) lines.push("", "Common data:", plainText(q.common_data));
  lines.push("", "Question:", plainText(q.stem));
  for (const t of q.tables || []) lines.push("", plainText(t));
  if (q.options.some((o) => plainText(o))) lines.push("", ...q.options.map((o, i) => `(${LETTERS[i]}) ${plainText(o) || "(see the image)"}`));
  return lines.join("\n");
}

const CHATS = [
  { name: "ChatGPT", home: "https://chatgpt.com/", query: "https://chatgpt.com/?q=" },
  { name: "Claude", home: "https://claude.ai/new", query: "https://claude.ai/new?q=" },
];
const MAX_QUERY = 6000; // very long links get cut off by browsers and servers

export function chatLinks(prompt) {
  const q = encodeURIComponent(prompt);
  const filled = q.length <= MAX_QUERY;
  return CHATS.map((c) => ({ name: c.name, url: filled ? c.query + q : c.home, filled }));
}

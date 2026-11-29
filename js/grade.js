// Answer checking for MCQ, MSQ, NAT and bonus ("marks to all") questions.
const EPS = 1e-9;
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

export function parseNumber(text) {
  const s = String(text ?? "").trim().replace(/,/g, "");
  return NUMBER.test(s) ? Number(s) : null;
}

const fmt = (n) => String(Number(n));
const rangeText = (min, max) => (min === max ? fmt(min) : `${fmt(min)} to ${fmt(max)}`);

function natRanges(a) {
  return [[a.min, a.max], ...(a.alt || [])];
}

export function grade(q, response) {
  const a = q.answer;
  if (!a) return { correct: null, expected: null };
  if (a.t === "BONUS") return { correct: true, expected: "Marks to all" };

  if (a.t === "NAT") {
    const ranges = natRanges(a);
    const expected = ranges.map(([lo, hi]) => rangeText(lo, hi)).join(" or ");
    const n = parseNumber(response);
    const correct = n !== null && ranges.some(([lo, hi]) => n >= lo - EPS && n <= hi + EPS);
    return { correct, expected };
  }

  const letters = String(a.v || "").toUpperCase().split("");
  if (q.type === "MSQ") {
    const given = [...new Set([].concat(response || []).map((x) => String(x).toUpperCase()))].sort();
    const sets = [letters, ...(a.alt_sets || []).map((s) => s.split(""))].map((s) => [...s].sort());
    const same = (want) => given.length === want.length && given.every((x, i) => x === want[i]);
    return { correct: sets.some(same), expected: sets.map((s) => s.join(", ")).join(" or ") };
  }

  const accepted = [...letters, ...(a.alt || []).map((x) => String(x).toUpperCase())];
  const given = String(Array.isArray(response) ? response[0] ?? "" : response ?? "").trim().toUpperCase();
  const expected = [a.v, ...(a.alt || [])].filter(Boolean).join(" or ");
  return { correct: given !== "" && accepted.includes(given), expected };
}

// Timed topic tests: set up, run, and review.
import { h, loadBranch, plural, typeset } from "../ui.js";
import { buildTest, scoreTest } from "../testgen.js";
import { askPanel, needsHelp } from "../askai.js";
import { paperLabel } from "../paper.js";
import { answerInput, questionBlock, solutionBlock, sourceLabel } from "../render.js";

const KEY = "gate2027.test";
const loadSaved = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
const save = (s) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* in-memory only */ } };
let live = null;      // the running test, also mirrored to sessionStorage
let finished = null;  // the last result, for the review page

export async function setupPage({ branch }) {
  const data = await loadBranch(branch);
  const eligible = data.questions.filter((q) => q.answer && !q.warning);
  const topicBox = h("div", { class: "checks" });
  const boxes = [];
  for (const t of data.topics) {
    const n = eligible.filter((q) => q.topic === t.id).length;
    if (!n) continue;
    const cb = h("input", { type: "checkbox", value: t.id, checked: true });
    boxes.push(cb);
    topicBox.append(h("label", {}, cb, `${t.name} (${n})`));
  }
  const count = h("input", { type: "number", min: 1, max: 65, value: 10, id: "count" });
  const minutes = h("input", { type: "number", min: 1, max: 180, value: 18, id: "minutes" });
  let touched = false;
  minutes.addEventListener("input", () => { touched = true; });
  count.addEventListener("input", () => { if (!touched) minutes.value = Math.max(1, Math.round(Number(count.value) * 1.8)); });
  const msg = h("p", { class: "hint", "aria-live": "polite" });
  const start = h("button", { type: "button", class: "btn primary", onclick: () => {
    const topics = boxes.filter((b) => b.checked).map((b) => b.value);
    if (!topics.length) { msg.textContent = "Choose at least one topic."; return; }
    const qs = buildTest({ questions: data.questions, topics, count: Math.max(1, Number(count.value) || 10), seed: Date.now() });
    if (!qs.length) { msg.textContent = "No questions with answers are available for these topics."; return; }
    live = { branch, ids: qs.map((q) => q.id), responses: {}, flagged: [], index: 0, endsAt: Date.now() + Math.max(1, Number(minutes.value) || 10) * 60000 };
    save(live);
    location.hash = "#/test/run";
  } }, "Start test");
  return h("section", { class: "stack" },
    h("h1", {}, "Take a timed test"),
    h("p", { class: "lede" }, `Pick the ${branch} topics you want to be tested on, how many questions, and how long you get. Marking follows GATE: one-third of the marks are deducted for a wrong multiple-choice answer, nothing for numerical or multi-select answers.`),
    h("div", { class: "panel stack" }, h("h2", {}, "Topics"),
      h("div", { class: "row" }, h("button", { type: "button", class: "btn quiet", onclick: () => boxes.forEach((b) => (b.checked = true)) }, "Select all"),
        h("button", { type: "button", class: "btn quiet", onclick: () => boxes.forEach((b) => (b.checked = false)) }, "Clear")), topicBox,
      h("div", { class: "filters" }, h("label", {}, "Number of questions", count), h("label", {}, "Time limit (minutes)", minutes)),
      h("p", { class: "hint" }, "Only questions that have an answer key or worked answer are used in tests."), start, msg));
}

export async function runPage({ store }) {
  live = live || loadSaved();
  if (!live) return h("p", { class: "note" }, "No test is running. ", h("a", { href: "#/test" }, "Set one up"));
  const data = await loadBranch(live.branch);
  const byId = new Map(data.questions.map((q) => [q.id, q]));
  const qs = live.ids.map((id) => byId.get(id)).filter(Boolean);
  const palette = h("div", { class: "palette" });
  const stage = h("div");
  const timer = h("div", { class: "timer", role: "timer" });
  let ticking;

  const finish = () => {
    clearInterval(ticking);
    const result = scoreTest(qs, live.responses);
    for (const q of qs) {
      const r = result.results[q.id];
      const blank = live.responses[q.id] === undefined || live.responses[q.id] === "" || (Array.isArray(live.responses[q.id]) && !live.responses[q.id].length);
      if (r.correct !== null && !blank) store.recordAttempt(q.id, r.correct);
    }
    store.recordTest({ branch: live.branch, at: Date.now(), score: Math.round(result.score * 100) / 100, total: result.total, correct: result.correct, wrong: result.wrong, skipped: result.skipped, count: qs.length });
    finished = { branch: live.branch, qs, responses: live.responses, result };
    live = null;
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    location.hash = "#/test/result";
  };

  const tick = () => {
    const left = Math.max(0, live.endsAt - Date.now());
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    timer.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    timer.classList.toggle("low", left < 60000);
    if (left <= 0) finish();
  };

  const isAnswered = (id) => { const r = live.responses[id]; return !(r === undefined || r === "" || (Array.isArray(r) && !r.length)); };
  const drawPalette = () => palette.replaceChildren(...qs.map((q, i) => h("button", {
    type: "button", class: `${isAnswered(q.id) ? "answered" : ""} ${live.flagged.includes(q.id) ? "flag" : ""}`, "aria-current": String(i === live.index),
    "aria-label": `Question ${i + 1}${isAnswered(q.id) ? ", answered" : ""}${live.flagged.includes(q.id) ? ", marked for review" : ""}`,
    onclick: () => go(i) }, String(i + 1))));

  function go(i) {
    live.index = Math.max(0, Math.min(qs.length - 1, i));
    save(live);
    const q = qs[live.index];
    const input = answerInput(q, () => {
      if (input.isBlank()) delete live.responses[q.id]; else live.responses[q.id] = input.get();
      save(live); drawPalette();
    });
    if (live.responses[q.id] !== undefined) input.set(live.responses[q.id]);
    const flagged = live.flagged.includes(q.id);
    stage.replaceChildren(h("article", { class: "panel qcard" },
      h("div", { class: "qhead" }, h("span", {}, `Question ${live.index + 1} of ${qs.length}`), h("span", {}, `${q.marks} ${q.marks === 1 ? "mark" : "marks"}`)),
      questionBlock({ ...q, stem: q.stem }), input.node,
      h("div", { class: "actions" },
        h("button", { type: "button", class: "btn quiet", disabled: live.index === 0, onclick: () => go(live.index - 1) }, "Previous"),
        h("button", { type: "button", class: "btn", onclick: () => go(live.index + 1), disabled: live.index === qs.length - 1 }, "Next"),
        h("button", { type: "button", class: "btn quiet", onclick: () => { live.flagged = flagged ? live.flagged.filter((x) => x !== q.id) : [...live.flagged, q.id]; save(live); go(live.index); } }, flagged ? "Remove review mark" : "Mark for review"))));
    drawPalette();
  }

  const submit = h("button", { type: "button", class: "btn primary", onclick: () => {
    const open = qs.filter((q) => !isAnswered(q.id)).length;
    if (!open || confirm(`${plural(open, "question")} not answered. Submit the test anyway?`)) finish();
  } }, "Submit test");
  go(live.index);
  tick();
  ticking = setInterval(tick, 1000);
  const page = h("section", { class: "stack" }, h("div", { class: "row panel" }, timer, h("div", { style: "flex:1" }, palette), submit), stage);
  page.addEventListener("DOMNodeRemovedFromDocument", () => {});
  return page;
}

export async function resultPage({ store }) {
  if (!finished) return h("p", { class: "note" }, "No finished test to show. ", h("a", { href: "#/test" }, "Take a test"));
  const { qs, responses, result, branch } = finished;
  const data = await loadBranch(branch);
  const names = Object.fromEntries(data.topics.map((t) => [t.id, t.name]));
  const stat = (n, label) => h("div", { class: "panel stat" }, h("b", {}, n), label);
  const rows = qs.map((q, i) => {
    const g = result.results[q.id];
    const blank = responses[q.id] === undefined || responses[q.id] === "" || (Array.isArray(responses[q.id]) && !responses[q.id].length);
    const verdict = blank ? "Not answered" : g.correct ? "Correct" : "Wrong";
    const src = sourceLabel(q);
    const details = h("details", { class: "panel" }, h("summary", {}, `${i + 1}. ${verdict} · ${names[q.topic]} · ${paperLabel(q)}`),
      h("div", { class: "stack" }, questionBlock(q),
        h("p", {}, "Your answer: ", h("b", {}, blank ? "none" : [].concat(responses[q.id]).join(", ")), " · Correct answer: ", h("b", {}, g.expected)),
        h("p", { class: `source ${src.cls}` }, src.text),
        solutionBlock(q), needsHelp(q, store) ? askPanel(q, store) : null));
    return typeset(details);
  });
  return h("section", { class: "stack" }, h("h1", {}, "Test result"),
    h("div", { class: "stat-row" }, stat(`${Math.round(result.score * 100) / 100} / ${result.total}`, "Score"), stat(result.correct, "Correct"), stat(result.wrong, "Wrong"), stat(result.skipped, "Not answered")),
    h("h2", {}, "By topic"),
    h("table", { class: "plain" }, h("thead", {}, h("tr", {}, ["Topic", "Correct", "Wrong", "Not answered"].map((t) => h("th", {}, t)))),
      h("tbody", {}, Object.entries(result.byTopic).map(([id, t]) => h("tr", {}, h("td", {}, names[id]), h("td", {}, t.correct), h("td", {}, t.wrong), h("td", {}, t.skipped))))),
    h("h2", {}, "Review every question"), ...rows,
    h("div", { class: "actions" }, h("a", { class: "btn primary", href: "#/test" }, "Take another test"), h("a", { class: "btn", href: `#/progress/${branch}` }, "See progress")));
}

export const hasRunningTest = () => !!(live || loadSaved());

// Practice mode: topics -> question list -> one question at a time with instant feedback.
import { h, loadBranch, plural, stripHtml, typeset } from "../ui.js";
import { grade } from "../grade.js";
import { coverage } from "../progress.js";
import { askPanel, needsHelp } from "../askai.js";
import { paperLabel } from "../paper.js";
import { answerInput, expectedLetters, questionBlock, solutionBlock, sourceLabel } from "../render.js";

const filters = { year: "all", status: "all" };
const order = (a, b) => a.year - b.year || String(a.session).localeCompare(String(b.session)) || a.number - b.number;
const status = (store, q) => {
  const a = store.getAttempts()[q.id];
  return !a ? "new" : a.right > 0 ? "done" : "wrong";
};
const passes = (store, q) => (filters.year === "all" || String(q.year) === filters.year) && (filters.status === "all" || status(store, q) === filters.status);

export async function topicsPage({ store, branch }) {
  const data = await loadBranch(branch);
  const cov = coverage(data.questions, store.getAttempts(), branch);
  const list = h("ul", { class: "topics" });
  for (const t of data.topics) {
    const c = cov.byTopic[t.id] || { done: 0, total: 0, pct: 0 };
    if (!c.total) continue;
    list.append(h("li", {}, h("a", { class: "panel topic", href: `#/practice/${branch}/${t.id}` },
      h("div", {}, h("h3", {}, t.name), h("div", { class: "sub" }, t.subtopics.join(", "))),
      h("div", { class: "count" }, `${c.done} / ${c.total}`),
      h("div", { class: "bar", role: "progressbar", "aria-valuenow": c.pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": `${t.name} solved` }, h("i", { style: `width:${c.pct}%` })))));
  }
  return h("section", {}, h("h1", {}, "Practice by topic"),
    h("p", { class: "lede" }, `${plural(data.questions.length, "question")} from past GATE ${branch} papers, grouped by the GATE 2027 syllabus. Pick a topic to start.`), list);
}

export async function topicPage({ store, branch }, topicId) {
  const data = await loadBranch(branch);
  const topic = data.topics.find((t) => t.id === topicId);
  if (!topic) return h("p", { class: "note" }, "That topic does not exist. ", h("a", { href: `#/practice/${branch}` }, "Back to all topics"));
  const all = data.questions.filter((q) => q.topic === topicId).sort(order);
  const years = [...new Set(all.map((q) => q.year))];
  const body = h("div");

  const draw = () => {
    const shown = all.filter((q) => passes(store, q));
    const first = shown.find((q) => status(store, q) !== "done") || shown[0];
    body.replaceChildren(
      h("div", { class: "row" }, h("p", { class: "muted" }, `${plural(shown.length, "question")} shown`),
        first ? h("a", { class: "btn primary", href: `#/practice/${branch}/${topicId}/${first.id}` }, "Start practising") : null),
      h("ul", { class: "qlist", style: "margin-top:.8rem" }, shown.map((q) => h("li", {}, h("a", { href: `#/practice/${branch}/${topicId}/${q.id}` },
        h("span", { class: `dot ${status(store, q) === "new" ? "" : status(store, q)}`, title: status(store, q) }),
        h("span", { class: "tag" }, `${q.session === "S" ? "Sample" : q.year} Q.${q.number}`),
        h("span", { class: "snippet" }, stripHtml(q.stem).slice(0, 120) || "(figure question)"),
        h("span", { class: "tag" }, `${q.marks}m ${q.type}`))))));
    if (!shown.length) body.append(h("p", { class: "note" }, "No questions match these filters."));
  };
  const sel = (label, key, opts) => h("label", {}, label, h("select", { onchange: (e) => { filters[key] = e.target.value; draw(); } },
    opts.map(([v, t]) => h("option", { value: v, selected: filters[key] === v }, t))));
  const page = h("section", {},
    h("p", { class: "crumbs" }, h("a", { href: `#/practice/${branch}` }, `${branch} topics`), " / ", topic.name),
    h("h1", {}, topic.name), h("p", { class: "lede" }, topic.subtopics.join(" · ")),
    h("div", { class: "filters" },
      sel("Year", "year", [["all", "All years"], ...years.map((y) => [String(y), paperLabel(all.find((q) => q.year === y))])]),
      sel("Status", "status", [["all", "All"], ["new", "Not tried"], ["wrong", "Tried, not solved"], ["done", "Solved"]])),
    body);
  draw();
  return page;
}

export async function questionPage({ store, branch }, topicId, qid) {
  const data = await loadBranch(branch);
  const topicQs = data.questions.filter((q) => q.topic === topicId).sort(order);
  const idx = topicQs.findIndex((q) => q.id === qid);
  if (idx < 0) return h("p", { class: "note" }, "That question is not in this topic. ", h("a", { href: `#/practice/${branch}/${topicId}` }, "Back to the list"));
  const q = topicQs[idx];
  const topic = data.topics.find((t) => t.id === topicId);
  const next = topicQs.slice(idx + 1).find((x) => passes(store, x));
  const feedback = h("div", { "aria-live": "polite" });
  const submit = h("button", { type: "button", class: "btn primary", disabled: true }, "Check answer");
  const input = answerInput(q, () => { submit.disabled = input.isBlank(); });
  const nextLink = next ? h("a", { class: "btn primary", href: `#/practice/${branch}/${topicId}/${next.id}` }, "Next question")
                        : h("a", { class: "btn primary", href: `#/practice/${branch}/${topicId}` }, "Back to the list");
  const skip = next ? h("a", { class: "btn quiet", href: `#/practice/${branch}/${topicId}/${next.id}` }, "Skip") : null;
  const tryAgain = h("button", { type: "button", class: "btn quiet", onclick: () => { input.unlock(); feedback.replaceChildren(); actions.replaceChildren(...[submit, skip].filter(Boolean)); submit.disabled = true; input.focus(); } }, "Try again");
  const actions = h("div", { class: "actions" }, submit, skip);

  submit.addEventListener("click", () => {
    if (input.isBlank()) { feedback.replaceChildren(h("p", { class: "hint" }, "Choose or type an answer first.")); return; }
    const g = grade(q, input.get());
    const src = sourceLabel(q);
    if (g.correct === null) {
      input.lock([]);
      feedback.replaceChildren(h("div", { class: "feedback info" }, h("h3", {}, "No answer key for this question yet"),
        h("p", {}, q.session === "S" ? "This sample paper has no official key, so this one can't be checked here." : "This paper's official key is not in the site yet, so it can't be checked here."), q.solution || q.solution_images.length ? solutionBlock(q) : null));
      actions.replaceChildren(nextLink);
      return;
    }
    store.recordAttempt(q.id, g.correct);
    input.lock(g.correct ? [] : expectedLetters(q));
    const box = h("div", { class: `feedback ${g.correct ? "ok" : "bad"}` },
      h("h3", {}, g.correct ? "Correct" : "Not quite"),
      g.correct ? h("p", {}, "Move on to the next question.") : h("p", {}, "The correct answer is ", h("b", {}, g.expected), "."),
      h("p", { class: `source ${src.cls}` }, src.text),
      g.correct && !q.solution && !q.solution_images.length ? null : solutionBlock(q));
    feedback.replaceChildren(typeset(box));
    actions.replaceChildren(...[nextLink, g.correct ? null : tryAgain].filter(Boolean));
    nextLink.focus();
  });

  return h("section", {},
    h("p", { class: "crumbs" }, h("a", { href: `#/practice/${branch}` }, `${branch} topics`), " / ", h("a", { href: `#/practice/${branch}/${topicId}` }, topic.name), ` / question ${idx + 1} of ${topicQs.length}`),
    h("article", { class: "panel qcard" }, questionBlock(q), input.node, actions, feedback, needsHelp(q, store) ? askPanel(q, store) : null));
}

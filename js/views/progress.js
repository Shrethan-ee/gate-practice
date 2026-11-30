// Progress: how much of each branch's syllabus has been solved, drawn as a map with one cell per question.
import { h, loadBranch, plural } from "../ui.js";
import { coverage } from "../progress.js";
import { paperLabel } from "../paper.js";

const cellClass = (store, q) => {
  const a = store.getAttempts()[q.id];
  const base = q.answer ? "" : " pending";
  return !a ? `cell${base}` : a.right > 0 ? `cell done${base}` : `cell wrong${base}`;
};

export function miniMap(store, data) {
  return h("div", { class: "map", "aria-hidden": "true" }, data.questions.map((q) => h("span", { class: cellClass(store, q) })));
}

export async function progressPage({ store, branch }) {
  const data = await loadBranch(branch);
  const attempts = store.getAttempts();
  const cov = coverage(data.questions, attempts, branch);
  const names = Object.fromEntries(data.topics.map((t) => [t.id, t.name]));

  const sections = data.topics.map((t) => {
    const c = cov.byTopic[t.id];
    if (!c) return null;
    const qs = data.questions.filter((q) => q.topic === t.id);
    return h("section", { class: "panel" },
      h("div", { class: "row", style: "justify-content:space-between" }, h("h3", {}, t.name),
        h("span", { class: "tag" }, `${c.done}/${c.total} solved${c.accuracy === null ? "" : ` · ${c.accuracy}% of tries right`}`)),
      h("div", { class: "map big" }, qs.map((q) => h("a", { class: cellClass(store, q), href: `#/practice/${branch}/${t.id}/${q.id}`, title: `${paperLabel(q)} Q.${q.number}`, "aria-label": `${paperLabel(q)} question ${q.number}` }))));
  }).filter(Boolean);

  const weak = Object.entries(cov.byTopic).filter(([, t]) => t.accuracy !== null).sort((a, b) => a[1].accuracy - b[1].accuracy).slice(0, 3);
  const tests = [...store.getTests()].reverse().slice(0, 8);

  const file = h("input", { type: "file", accept: "application/json", hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    msg.textContent = store.importJSON(await f.text()) ? "Progress imported." : "That file is not a progress export.";
    if (store.importJSON) setTimeout(() => location.reload(), 600);
  } });
  const msg = h("p", { class: "hint", "aria-live": "polite" });
  return h("section", { class: "stack" },
    h("h1", {}, `${branch} syllabus progress`),
    h("div", { class: "panel" },
      h("div", { class: "row", style: "justify-content:space-between" }, h("div", {}, h("div", { style: "font:800 2.6rem var(--sans);color:var(--accent)" }, `${cov.overall.pct}%`), h("span", { class: "muted" }, `${cov.overall.done} of ${plural(cov.overall.total, "question")} solved`)),
        h("div", { class: "legend" }, h("span", {}, h("span", { class: "cell done" }), "Solved"), h("span", {}, h("span", { class: "cell wrong" }), "Tried, not solved"), h("span", {}, h("span", { class: "cell" }), "Not tried"), h("span", {}, h("span", { class: "cell pending" }), "No answer key yet"))),
      h("div", { class: "bar", style: "margin-top:.8rem" }, h("i", { style: `width:${cov.overall.pct}%` }))),
    weak.length ? h("div", { class: "panel" }, h("h2", {}, "Topics to revisit"), h("ul", {}, weak.map(([id, t]) => h("li", {}, h("a", { href: `#/practice/${branch}/${id}` }, names[id]), ` — ${t.accuracy}% of tries right`)))) : null,
    ...sections,
    tests.length ? h("div", { class: "panel" }, h("h2", {}, "Recent tests"), h("table", { class: "plain" }, h("thead", {}, h("tr", {}, ["Date", "Branch", "Score", "Questions"].map((x) => h("th", {}, x)))),
      h("tbody", {}, tests.map((t) => h("tr", {}, h("td", {}, new Date(t.at).toLocaleString()), h("td", {}, t.branch || ""), h("td", {}, `${t.score} / ${t.total}`), h("td", {}, t.count ?? "")))))) : null,
    h("div", { class: "panel stack" }, h("h2", {}, "Your data"),
      h("p", { class: "muted" }, store.persistent ? "Progress is saved in this browser only. Export it to move to another device." : "This browser is not allowing storage, so progress will be lost when you close the tab. Export it before leaving."),
      h("div", { class: "row" },
        h("button", { type: "button", class: "btn", onclick: () => {
          const a = h("a", { href: URL.createObjectURL(new Blob([store.exportJSON()], { type: "application/json" })), download: "gate2027-progress.json" });
          a.click();
        } }, "Export progress"),
        h("button", { type: "button", class: "btn", onclick: () => file.click() }, "Import progress"), file,
        h("button", { type: "button", class: "btn quiet", onclick: () => { if (confirm("Delete all saved progress and test history? Your saved solutions are kept.")) { store.clear(); location.reload(); } } }, "Reset progress")), msg));
}

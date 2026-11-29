import { h, loadBranch, plural } from "../ui.js";
import { coverage } from "../progress.js";
import { miniMap } from "./progress.js";

const NAMES = { EE: "Electrical Engineering", EC: "Electronics and Communication" };

export async function homePage({ store }) {
  const cards = await Promise.all(["EE", "EC"].map(async (b) => {
    const data = await loadBranch(b);
    const cov = coverage(data.questions, store.getAttempts(), b);
    const years = [...new Set(data.questions.map((q) => q.year))];
    return h("article", { class: "panel branch", "data-branch": b },
      h("header", {}, h("h2", {}, NAMES[b]), h("span", { class: "big" }, `${cov.overall.pct}%`)),
      h("p", { class: "muted" }, `${plural(data.questions.length, "question")} · ${Math.min(...years)}–${Math.max(...years)} · ${data.topics.length - 1} syllabus topics plus aptitude`),
      miniMap(store, data),
      h("p", { class: "hint" }, `${cov.overall.done} solved. Each square is one question; filled squares are solved.`),
      h("div", { class: "row" },
        h("a", { class: "btn primary", href: `#/practice/${b}`, style: `background:var(--${b.toLowerCase()});border-color:var(--${b.toLowerCase()})` }, `Practice ${b}`),
        h("a", { class: "btn", href: `#/test/${b}` }, "Take a test"),
        h("a", { class: "btn quiet", href: `#/progress/${b}` }, "Progress")));
  }));
  return h("section", {},
    h("div", { class: "hero" }, h("h1", {}, "Every past GATE question for EE and EC"),
      h("p", { class: "lede" }, "Practise topic by topic, see the year each question came from, check your answer straight away, then test yourself against the clock.")),
    h("div", { class: "branches" }, cards));
}

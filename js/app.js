// App shell: hash router, branch switch and view mounting.
import { createStore } from "./store.js";
import { h } from "./ui.js";
import { BRANCHES } from "./paper.js";
import { homePage } from "./views/home.js";
import { topicsPage, topicPage, questionPage } from "./views/practice.js";
import { setupPage, runPage, resultPage } from "./views/test.js";
import { progressPage } from "./views/progress.js";

const safe = (fn, fallback = null) => { try { return fn(); } catch { return fallback; } };
const store = createStore(safe(() => window.localStorage));
const saved = safe(() => localStorage.getItem("gate2027.branch"));
let branch = BRANCHES.includes(saved) ? saved : "EE";
const app = document.getElementById("app");

function applyBranch() {
  document.documentElement.dataset.branch = branch;
  document.querySelectorAll("[data-branch-btn]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.branchBtn === branch)));
}

function setBranch(b, rewrite = true) {
  branch = b;
  safe(() => localStorage.setItem("gate2027.branch", b));
  applyBranch();
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (rewrite && ["practice", "progress"].includes(parts[0]) && BRANCHES.includes(parts[1])) location.hash = `#/${parts[0]}/${b}`;
  else if (rewrite) route();
}

document.querySelectorAll("[data-branch-btn]").forEach((b) => b.addEventListener("click", () => setBranch(b.dataset.branchBtn)));
applyBranch();

async function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [area, a, b2, c] = parts;
  if (BRANCHES.includes(a) && a !== branch && ["practice", "progress", "test"].includes(area)) setBranch(a, false);
  const ctx = { store, branch };
  document.querySelectorAll("[data-nav]").forEach((l) => (area === l.dataset.nav ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current")));
  let view;
  try {
    if (!area) view = await homePage(ctx);
    else if (area === "practice") view = !a ? await topicsPage(ctx) : !b2 ? await topicsPage({ ...ctx, branch: a }) : !c ? await topicPage({ ...ctx, branch: a }, b2) : await questionPage({ ...ctx, branch: a }, b2, c);
    else if (area === "test") view = a === "run" ? await runPage(ctx) : a === "result" ? await resultPage(ctx) : await setupPage(ctx);
    else if (area === "progress") view = await progressPage({ ...ctx, branch: BRANCHES.includes(a) ? a : branch });
    else view = h("p", { class: "note" }, "That page does not exist. ", h("a", { href: "#/" }, "Go to the home page"));
  } catch (err) {
    view = h("div", { class: "note" }, h("b", {}, "Something went wrong loading this page. "), String(err.message || err), " ",
      location.protocol === "file:" ? "Open the site through a local web server (see README) instead of double-clicking index.html." : "");
  }
  app.replaceChildren(view);
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);
route();

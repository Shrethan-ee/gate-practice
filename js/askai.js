// "Ask an assistant" panel for questions that have no solution: copy, open a chat, and keep the reply.
import { h, typeset } from "./ui.js";
import { chatLinks, promptFor } from "./prompt.js";

export const needsHelp = (q, store) => (!q.solution && !(q.solution_images || []).length) || !!store.getNote(q.id);

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = h("textarea", { style: "position:fixed;opacity:0" });
    box.value = text;
    document.body.append(box);
    box.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    box.remove();
    return ok;
  }
}

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(`Could not load ${src}`));
  img.src = src;
});

// All of a question's figures stacked into one PNG, so a single paste carries them.
export async function figurePicture(q) {
  const items = [
    ...q.figures.map((src) => ({ src, label: "" })),
    ...(q.option_figures || []).map((src, i) => ({ src, label: `(${"ABCD"[i]})` })),
  ].filter((it) => it.src);
  const images = await Promise.all(items.map((it) => loadImage(it.src)));
  const pad = 16;
  const labelHeight = (it) => (it.label ? 28 : 0);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...images.map((im) => im.naturalWidth)) + pad * 2;
  canvas.height = images.reduce((sum, im, i) => sum + im.naturalHeight + labelHeight(items[i]) + pad, pad);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  ctx.font = "bold 20px sans-serif";
  let y = pad;
  images.forEach((im, i) => {
    if (items[i].label) { ctx.fillText(items[i].label, pad, y + 20); y += 28; }
    ctx.drawImage(im, pad, y);
    y += im.naturalHeight + pad;
  });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

export function askPanel(q, store) {
  const prompt = promptFor(q);
  const hasFigure = q.figures.length > 0 || (q.option_figures || []).some(Boolean);
  const status = h("p", { class: "hint", "aria-live": "polite" });
  const manual = h("div");
  const say = (text) => { status.textContent = text; };

  async function copyQuestion() {
    if (await copyText(prompt)) {
      say(hasFigure ? "Question copied. Paste it, then use Copy figure and paste the picture too." : "Question copied. Paste it into any assistant.");
      return;
    }
    const box = h("textarea", { rows: 8, readonly: true, "aria-label": "Question text to copy" });
    box.value = prompt;
    manual.replaceChildren(box);
    box.select();
    say("This browser blocked copying. Select the text below and copy it.");
  }

  async function copyFigure() {
    const picture = figurePicture(q);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
      say("Figure copied. Paste it into the same chat.");
    } catch {
      try {
        const url = URL.createObjectURL(await picture);
        h("a", { href: url, download: `${q.id}-figure.png` }).click();
        say("This browser cannot copy pictures, so the figure was downloaded. Attach that file to your chat.");
      } catch {
        say("The figure could not be copied. Right-click it above and choose Copy image.");
      }
    }
  }

  const links = chatLinks(prompt).map((l) => h("a", {
    class: "btn quiet", href: l.url, target: "_blank", rel: "noopener noreferrer",
    onclick: () => { copyText(prompt); say(`${l.name} is opening. The question is also copied: paste it if the box is empty.${hasFigure ? " Attach the figure too." : ""}`); },
  }, `Open in ${l.name}`));

  const saved = h("div");
  const draw = (editing) => {
    const note = store.getNote(q.id);
    if (note && !editing) {
      saved.replaceChildren(
        h("h4", {}, "Your saved solution"),
        h("p", { class: "source unverified" }, "Pasted by you, not checked. Compare its final answer with the answer key."),
        typeset(h("div", { class: "saved-note" }, note)),   // plain text node: nothing pasted is run as HTML
        h("div", { class: "row" },
          h("button", { type: "button", class: "btn quiet", onclick: () => draw(true) }, "Edit"),
          h("button", { type: "button", class: "btn quiet", onclick: () => { if (confirm("Delete this saved solution?")) { store.saveNote(q.id, ""); draw(false); } } }, "Delete")));
      return;
    }
    const box = h("textarea", { rows: 5, id: `note-${q.id}`, placeholder: "Paste the reply here to keep it with this question" });
    box.value = note;
    saved.replaceChildren(
      h("label", { for: `note-${q.id}` }, "Got a solution? Keep it here"),
      box,
      h("button", { type: "button", class: "btn", onclick: () => {
        if (!box.value.trim() && !note) { say("Paste a solution first."); return; }
        store.saveNote(q.id, box.value);
        say(store.persistent ? "Saved in this browser." : "Kept for this visit only: this browser is not allowing storage.");
        draw(false);
      } }, "Save solution"));
  };
  draw(false);

  return h("div", { class: "askai" },
    h("h3", {}, "Ask an assistant"),
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn", onclick: copyQuestion }, "Copy question"),
      hasFigure ? h("button", { type: "button", class: "btn", onclick: copyFigure }, "Copy figure") : null,
      ...links),
    status, manual, saved);
}

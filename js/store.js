// Progress storage: localStorage when it works, otherwise memory only. Never throws.
const KEY = "gate2027.v1";
const empty = () => ({ attempts: {}, tests: [], notes: {} });

const isRecord = (x) => x && typeof x === "object" && !Array.isArray(x);
const validData = (d) =>
  isRecord(d) &&
  isRecord(d.attempts) &&
  Object.values(d.attempts).every((a) => isRecord(a) && Number.isFinite(a.right) && Number.isFinite(a.wrong)) &&
  Array.isArray(d.tests) &&
  (d.notes === undefined || (isRecord(d.notes) && Object.values(d.notes).every((n) => typeof n === "string")));
const complete = (d) => ({ ...d, notes: d.notes || {} }); // older saves have no saved solutions yet

export function createStore(storage) {
  let persistent = !!storage;
  let data = empty();

  try {
    const raw = storage ? storage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (validData(parsed)) data = complete(parsed);
    }
  } catch {
    persistent = false;
  }

  function save() {
    if (!storage) return;
    try {
      storage.setItem(KEY, JSON.stringify(data));
    } catch {
      persistent = false;
    }
  }

  return {
    get persistent() {
      return persistent;
    },
    getAttempts: () => data.attempts,
    getTests: () => data.tests,
    recordAttempt(id, correct) {
      const a = data.attempts[id] || { right: 0, wrong: 0 };
      if (correct) a.right += 1;
      else a.wrong += 1;
      a.last = correct ? "right" : "wrong";
      a.at = Date.now();
      data.attempts[id] = a;
      save();
    },
    recordTest(result) {
      data.tests.push(result);
      save();
    },
    // A solution the user pasted in for a question (plain text).
    getNote: (id) => data.notes[id] || "",
    saveNote(id, text) {
      const clean = String(text || "").trim();
      if (clean) data.notes[id] = clean;
      else delete data.notes[id];
      save();
    },
    exportJSON: () => JSON.stringify(data),
    importJSON(text) {
      try {
        const parsed = JSON.parse(text);
        if (!validData(parsed)) return false;
        data = complete(parsed);
        save();
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      data = { ...empty(), notes: data.notes }; // resetting progress must not throw away saved solutions
      save();
    },
  };
}

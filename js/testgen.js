// Timed-test helpers: choose questions for a test and score the responses with GATE marking.
import { grade } from "./grade.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Questions that share a common-data statement (same paper) must be asked together.
function groupLinked(questions) {
  const groups = [];
  const byKey = new Map();
  for (const q of questions) {
    if (!q.common_data) {
      groups.push([q]);
      continue;
    }
    const key = `${q.year}|${q.session}|${q.common_data}`;
    if (!byKey.has(key)) {
      const g = [];
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).push(q);
  }
  return groups;
}

export function buildTest({ questions, topics, count, seed = 1 }) {
  const wanted = new Set(topics);
  const eligible = questions.filter((q) => wanted.has(q.topic) && q.answer && !q.warning);
  const rand = mulberry32(seed);
  const picked = [];
  for (const group of shuffle(groupLinked(eligible), rand)) {
    if (picked.length + group.length > count) continue;
    picked.push(...group);
    if (picked.length === count) break;
  }
  return picked;
}

const isBlank = (r) => r === undefined || r === null || r === "" || (Array.isArray(r) && r.length === 0);

export function scoreTest(questions, responses) {
  const out = { score: 0, total: 0, correct: 0, wrong: 0, skipped: 0, byTopic: {}, results: {} };
  for (const q of questions) {
    const t = (out.byTopic[q.topic] ||= { correct: 0, wrong: 0, skipped: 0 });
    const r = responses[q.id];
    out.total += q.marks;
    const g = grade(q, r);
    out.results[q.id] = g;
    if (g.correct === true && (isBlank(r) ? q.answer?.t === "BONUS" : true)) {
      out.score += q.marks;
      out.correct += 1;
      t.correct += 1;
    } else if (isBlank(r)) {
      out.skipped += 1;
      t.skipped += 1;
    } else {
      out.wrong += 1;
      t.wrong += 1;
      if (q.type === "MCQ") out.score -= q.marks / 3;
    }
  }
  return out;
}

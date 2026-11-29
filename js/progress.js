// Syllabus coverage: a question is "done" once it has been answered correctly at least once.
const pct = (done, total) => (total ? Math.round((100 * done) / total) : 0);

export function coverage(questions, attempts, branch) {
  const byTopic = {};
  let done = 0;
  let total = 0;
  for (const q of questions) {
    if (q.branch !== branch) continue;
    const t = (byTopic[q.topic] ||= { done: 0, total: 0, right: 0, tries: 0 });
    const a = attempts[q.id];
    t.total += 1;
    total += 1;
    if (a) {
      t.right += a.right;
      t.tries += a.right + a.wrong;
      if (a.right > 0) {
        t.done += 1;
        done += 1;
      }
    }
  }
  for (const t of Object.values(byTopic)) {
    t.pct = pct(t.done, t.total);
    t.accuracy = t.tries ? Math.round((100 * t.right) / t.tries) : null;
    delete t.right;
    delete t.tries;
  }
  return { overall: { done, total, pct: pct(done, total) }, byTopic };
}

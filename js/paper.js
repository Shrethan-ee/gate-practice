// The branches on the site, and how a paper is named.
export const BRANCHES = ["EE", "EC", "DA"];

export const NAMES = { EE: "Electrical Engineering", EC: "Electronics and Communication", DA: "Data Science and AI" };

// Session "S" is a sample paper released before the exam existed.
export const paperLabel = (q) => (q.session === "S" ? `${q.year} sample paper` : `${q.year}`);

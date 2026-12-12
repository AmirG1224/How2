// Browser copy of the grading rules in blocks.py, used for guests and admin previews.
// Signed-in learners are graded by the server (POST /api/lesson/<id>/answer).
export const GRADED = ["multiple_choice", "true_false", "ordering", "matching", "fill_blank"];

const norm = (s) => String(s).toLowerCase().split(/\s+/).filter(Boolean).join(" ");

export function grade(block, response) {
  switch (block.type) {
    case "multiple_choice": {
      const want = block.options.flatMap((o, i) => (o.correct ? [i] : []));
      const got = [...new Set(response)].sort((a, b) => a - b);
      return got.length === want.length && got.every((v, i) => v === want[i]);
    }
    case "true_false":
      return response === block.answer;
    case "ordering":
    case "matching":
      return response.every((v, i) => v === i);
    case "fill_blank": {
      if (block.kind === "text") return block.accepted.some((a) => norm(a) === norm(response));
      const cleaned = String(response).replace(/[,$%]/g, "").trim();
      const value = Number(cleaned);
      return (
        cleaned !== "" &&
        Number.isFinite(value) &&
        Math.abs(value - block.answer) <= block.tolerance + 1e-9
      );
    }
  }
  return false;
}

// Share of graded blocks answered correctly on the first try, or null if nothing is graded.
export function score(blocks, answers) {
  const graded = blocks.filter((b) => GRADED.includes(b.type));
  if (!graded.length) return null;
  return (
    Math.round((graded.filter((b) => answers[b.id]?.first).length / graded.length) * 10000) / 10000
  );
}

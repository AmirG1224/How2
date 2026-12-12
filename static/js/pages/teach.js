// Printable "Teach this" guide for a block lesson: objectives, timing, discussion, answer key and a
// black-and-white worksheet. Everything is built from the lesson's own blocks; nothing is stored.
import { S, category, esc, icon } from "../core.js";
import { GRADED } from "../lessons/grade.js";
import { lessonBlocks } from "../lessons/player.js";
import { notFound } from "./info.js";

const parse = (v) => {
  try {
    return JSON.parse(v || "[]");
  } catch {
    return [];
  }
};
// Rough share of class time per block, scaled to the lesson's minutes below.
const WEIGHT = {
  text: 1,
  callout: 0.5,
  flashcards: 1.5,
  scenario: 2,
  checklist: 1,
  calculator: 2,
  reflection: 1.5,
  video: 3,
};
const isCheckHeading = (b) => b.type === "text" && /^## Knowledge check/.test(b.body || "");
const prompt = (b) => b.question || b.statement || b.prompt || "";
const alpha = (xs) => [...xs].sort((a, b) => a.localeCompare(b));
const lines = (n) => `<div class="ws-lines">${"<span></span>".repeat(n)}</div>`;

// Splits the lesson into four phases and gives each whole minutes that add up to the lesson length.
export function timing(blocks, minutes) {
  const kc = blocks.findIndex(isCheckHeading);
  const phases = [
    ["Introduce the topic", (b, i) => i < 2],
    ["Teach and practice", (b, i) => i >= 2 && (kc < 0 || i < kc) && b.type !== "reflection"],
    ["Knowledge check", (b, i) => kc >= 0 && i >= kc && b.type !== "reflection"],
    ["Reflect and wrap up", (b) => b.type === "reflection"],
  ].map(([name, test]) => [
    name,
    blocks.reduce((w, b, i) => w + (test(b, i) ? (WEIGHT[b.type] ?? 1) : 0), 0),
  ]);
  const used = phases.filter(([, w]) => w > 0),
    total = used.reduce((s, [, w]) => s + w, 0) || 1;
  const out = used.map(([name, w]) => [name, Math.max(1, Math.round((w / total) * minutes))]);
  if (out.length) out[out.length - 1][1] += minutes - out.reduce((s, [, m]) => s + m, 0);
  return out.filter(([, m]) => m > 0);
}

function answer(b) {
  switch (b.type) {
    case "multiple_choice":
      return b.options
        .filter((o) => o.correct)
        .map((o) => esc(o.text))
        .join("; ");
    case "true_false":
      return b.answer ? "True" : "False";
    case "ordering":
      return `<ol>${b.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
    case "matching":
      return `<ul>${b.pairs.map((p) => `<li>${esc(p.term)} → ${esc(p.definition)}</li>`).join("")}</ul>`;
    case "fill_blank":
      return b.kind === "number"
        ? esc(String(b.answer)) + (b.tolerance ? ` (± ${esc(String(b.tolerance))})` : "")
        : (b.accepted || []).map(esc).join(" or ");
  }
  return "";
}

function worksheetItem(b, n) {
  const q = `<p><strong>${n}.</strong> ${esc(prompt(b))}</p>`;
  switch (b.type) {
    case "multiple_choice":
      return (
        q + `<ul class="ws-boxes">${b.options.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>`
      );
    case "true_false":
      return q + `<ul class="ws-boxes ws-inline"><li>True</li><li>False</li></ul>`;
    case "ordering":
      return (
        q +
        `<p class="ws-hint">Number the steps in order.</p><ul class="ws-blanks">${alpha(b.items)
          .map((x) => `<li>${esc(x)}</li>`)
          .join("")}</ul>`
      );
    case "matching": {
      const defs = alpha(b.pairs.map((p) => p.definition));
      return (
        q +
        `<p class="ws-hint">Write the letter of the matching description.</p><div class="ws-match"><ul class="ws-blanks">${b.pairs.map((p) => `<li>${esc(p.term)}</li>`).join("")}</ul>` +
        `<ol type="A">${defs.map((d) => `<li>${esc(d)}</li>`).join("")}</ol></div>`
      );
    }
    case "fill_blank":
      return q + lines(1);
  }
  return "";
}

export function teachPage(id) {
  const l = S.lessons.find((l) => l.id === id);
  const blocks = l ? lessonBlocks(l) : [];
  if (!l || !blocks.length) return notFound();
  const c = category(l.category_id),
    objectives = parse(l.objectives),
    vocab = parse(l.vocabulary),
    checks = blocks.filter((b) => GRADED.includes(b.type));
  const discussion = [
    ...blocks
      .filter((b) => b.type === "scenario")
      .map(
        (b) =>
          `${b.title ? esc(b.title) + ": " : ""}${esc(b.nodes[0].text)} What would you do, and why?`,
      ),
    ...blocks.filter((b) => b.type === "reflection").map((b) => esc(b.prompt)),
    "Which step in this lesson would be hardest to do in real life, and what would help?",
  ];
  const activities = blocks.filter((b) => b.type === "checklist" || b.type === "calculator");
  return (
    `<div class="layout"><article class="reader teach">` +
    `<div class="no-print flex"><a class="text-link" href="/lesson/${l.id}">← Back to the lesson</a>` +
    `<button class="primary" data-print>${icon("check")} Print this guide</button></div>` +
    `<p class="eyebrow">Teacher guide · ${esc(c.name)}</p><h1>Teach this: ${esc(l.title)}</h1>` +
    `<p class="intro">${esc(l.description)}</p>` +
    `<p>${l.minutes} minutes · ${esc(l.difficulty)}${l.audience ? ` · For: ${esc(l.audience)}` : ""}</p>` +
    `<p class="muted">General education, not legal, tax, medical or financial advice. Content date: ${esc(l.review_date || "Not specified")}.${l.needs_review ? " Editorial review pending; this content has not been expert-reviewed." : ""}</p>` +
    (objectives.length
      ? `<h2>Learning objectives</h2><p>By the end, learners can:</p><ul>${objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>`
      : "") +
    `<h2>Timing</h2><table class="teach-table"><thead><tr><th scope="col">Part</th><th scope="col">Minutes</th></tr></thead><tbody>` +
    timing(blocks, l.minutes)
      .map(([n, m]) => `<tr><td>${n}</td><td>${m}</td></tr>`)
      .join("") +
    `</tbody></table>` +
    (vocab.length
      ? `<h2>Key words</h2><dl class="teach-vocab">${vocab.map((v) => `<dt>${esc(v.term)}</dt><dd>${esc(v.definition)}</dd>`).join("")}</dl>`
      : "") +
    `<h2>Discussion questions</h2><ol>${discussion.map((d) => `<li>${d}</li>`).join("")}</ol>` +
    (activities.length
      ? `<h2>Hands-on activity</h2><ul>${activities.map((b) => (b.type === "checklist" ? `<li>${esc(b.title || "Checklist")}: ${b.items.map(esc).join("; ")}</li>` : `<li>Use the ${esc(b.tool)} calculator in the lesson or on the Tools page.</li>`)).join("")}</ul>`
      : "") +
    `<h2>Answer key</h2><ol class="teach-key">${checks.map((b) => `<li><p>${esc(prompt(b))}</p><p><strong>Answer:</strong> ${answer(b)}</p>${b.explanation ? `<p class="muted">${esc(b.explanation)}</p>` : ""}</li>`).join("")}</ol>` +
    `<h2>Sources</h2><ul>${String(l.sources || "")
      .split("\n")
      .filter(Boolean)
      .map((s) => `<li>${esc(s)}</li>`)
      .join("")}</ul>` +
    `<section class="worksheet" aria-label="Printable worksheet"><h2>Worksheet: ${esc(l.title)}</h2>` +
    `<p class="ws-name">Name: <span></span> Date: <span></span></p>` +
    (vocab.length
      ? `<h3>Key words</h3><p class="ws-hint">Write what each word means.</p>${vocab.map((v) => `<p><strong>${esc(v.term)}</strong></p>${lines(1)}`).join("")}`
      : "") +
    `<h3>Questions</h3>${checks.map((b, i) => `<div class="ws-item">${worksheetItem(b, i + 1)}</div>`).join("")}` +
    `<h3>Think about it</h3>${
      blocks
        .filter((b) => b.type === "reflection")
        .map((b) => `<p>${esc(b.prompt)}</p>${lines(3)}`)
        .join("") || `<p>What is one thing you will do after this lesson?</p>${lines(3)}`
    }` +
    `</section></article></div>`
  );
}

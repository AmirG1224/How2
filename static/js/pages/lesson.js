import { S, category, esc, icon } from "../core.js";
import { formatContent } from "../lessons/format.js";
import { blockLessonBody, lessonBlocks } from "../lessons/player.js";
import { notFound } from "./info.js";

export function lessonPage(id) {
  const l = S.lessons.find((l) => l.id === id);
  if (!l) return notFound();
  const c = category(l.category_id),
    done = S.progress.some((p) => p.lesson_id === id && p.completed);
  if (lessonBlocks(l).length) return blockLessonPage(l, c);
  let quiz = [];
  try {
    quiz = JSON.parse(l.quiz);
  } catch {}
  return (
    `<div class="layout"><article class="reader">` +
    `<a class="text-link" href="/category/${c.id}">← ${esc(c.name)}</a><h1>${esc(l.title)}</h1>` +
    `<p class="intro">${esc(l.description)}</p><div class="flex">` +
    `<span class="pill">${icon("clock")} ${l.minutes} minutes</span>` +
    `<span class="pill">${esc(l.difficulty)}</span>` +
    `<button class="secondary" data-save="${id}">${S.saved.includes(id) ? "Saved ✓" : "Save lesson"}</button>` +
    `</div>` +
    `<div class="reader-body">${formatContent(l.content)}${l.example ? `<div class="example"><h3>A real-life example</h3><p>${esc(l.example)}</p></div>` : ""}<div class="source">Content date: ${esc(l.review_date || "Not specified")}. ${l.needs_review ? "Editorial review pending; this content has not been expert-reviewed." : ""}<br>References: ${String(
      l.sources || "",
    )
      .split("\n")
      .filter(Boolean)
      .map((s) =>
        /^https:\/\//.test(s)
          ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>`
          : esc(s),
      )
      .join(
        "<br>",
      )}</div>${quiz.map((q, i) => `<form class="quiz" data-quiz="${i}" data-lesson="${id}">` + `<h3>Quick knowledge check ${quiz.length > 1 ? i + 1 : ""}</h3>` + `<p>${esc(q.question)}</p>${q.options.map((o, j) => `<label><input type="radio" name="answer" value="${j}" required> ${esc(o)}</label>`).join("")}<button class="secondary" type="submit">Check answer</button>` + `<output aria-live="polite"></output></form>`).join("")}<div class="flex" style="margin-top:30px">` +
    `<button class="primary" data-complete="${id}" data-done="${done}">${done ? "Completed ✓ — mark incomplete" : "Mark lesson complete " + icon("check")}</button>` +
    `<a class="text-link" href="/learn">Keep exploring ↗</a></div>` +
    `<p class="muted" style="margin-top:15px">${S.user ? "Your progress is private and saved to your account." : "Sign in to save your progress across visits."}</p>` +
    `<a class="text-link" href="/suggest?type=Error%20report&lesson=${id}">Report an issue with this lesson</a>` +
    `</div></article></div>`
  );
}

function sourcesHTML(l) {
  return String(l.sources || "")
    .split("\n")
    .filter(Boolean)
    .map((s) =>
      /^https:\/\//.test(s)
        ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>`
        : esc(s),
    )
    .join("<br>");
}

// Lessons made of steps; older lessons without blocks keep the single-page layout above.
function blockLessonPage(l, c) {
  return (
    `<div class="layout"><article class="reader">` +
    `<a class="text-link" href="/category/${c.id}">← ${esc(c.name)}</a><h1>${esc(l.title)}</h1>` +
    `<p class="intro">${esc(l.description)}</p><div class="flex">` +
    `<span class="pill">${icon("clock")} ${l.minutes} minutes</span>` +
    `<span class="pill">${esc(l.difficulty)}</span>` +
    (l.audience ? `<span class="pill">For: ${esc(l.audience)}</span>` : "") +
    `<button class="secondary" data-save="${l.id}">${S.saved.includes(l.id) ? "Saved ✓" : "Save lesson"}</button>` +
    `</div>${blockLessonBody(l)}` +
    `<div class="source">Content date: ${esc(l.review_date || "Not specified")}. ${l.needs_review ? "Editorial review pending; this content has not been expert-reviewed." : ""}<br>References: ${sourcesHTML(l)}</div>` +
    `<div class="flex"><a class="text-link" href="/lesson/${l.id}/teach">Teach this lesson (printable guide)</a>` +
    `<a class="text-link" href="/suggest?type=Error%20report&lesson=${l.id}">Report an issue with this lesson</a></div>` +
    `</article></div>`
  );
}

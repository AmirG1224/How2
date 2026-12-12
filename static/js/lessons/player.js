// Step-by-step player for lessons made of blocks (see blocks.py for the block schema).
import { $, S, api, esc, icon, toast } from "../core.js";
import { formatContent } from "./format.js";
import { GRADED, grade, score } from "./grade.js";
import { calcForm, calculate } from "../tools/calculators.js";

// One player at a time. mode: "user" (saved and graded on the server), "guest" (kept in
// localStorage only) or "preview" (admin preview of unsaved work, nothing stored).
let P = null;
const CALLOUT_TITLES = {
  tip: "Tip",
  warning: "Watch out",
  safety: "Safety first",
  mistakes: "Common mistakes",
};
const parse = (v, fallback) => {
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
};
export const lessonBlocks = (l) => parse(l.blocks || "[]", []);

// Objectives, vocabulary and the empty player container, shared by the lesson page and the preview.
export function blockLessonBody(l, playerId = "player") {
  const objectives = parse(l.objectives || "[]", []),
    vocab = parse(l.vocabulary || "[]", []);
  return (
    (objectives.length || vocab.length
      ? `<details class="objectives" open><summary>What you'll learn</summary>` +
        (objectives.length
          ? `<p>By the end you can:</p><ul>${objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>`
          : "") +
        (vocab.length
          ? `<h3>Key words</h3><dl>${vocab.map((v) => `<dt>${esc(v.term)}</dt><dd>${esc(v.definition)}</dd>`).join("")}</dl>`
          : "") +
        `</details>`
      : "") + `<div id="${playerId}" class="player" data-lesson="${l.id ?? ""}"></div>`
  );
}

const storeKey = (id) => "how2-lesson-" + id;

// Called after every render. Loads saved progress the first time a lesson's player appears.
export async function mountPlayer() {
  const el = $("#player");
  if (!el) return;
  const l = S.lessons.find((x) => x.id === Number(el.dataset.lesson));
  const mode = S.user ? "user" : "guest";
  if (P && P.lesson.id === l.id && P.mode === mode) {
    P.el = el;
    return draw();
  }
  const blocks = lessonBlocks(l);
  P = { lesson: l, blocks, mode, el, step: 0, answers: {}, ui: {}, done: null };
  el.innerHTML = '<p class="muted">Loading your place…</p>';
  try {
    const saved =
      mode === "user"
        ? await api(`lesson/${l.id}/state`)
        : parse(localStorage.getItem(storeKey(l.id)), {}) || {};
    if (P?.el !== el) return;
    P.step = Math.min(saved.step_index || 0, blocks.length);
    P.answers = saved.answers || {};
    P.best = saved.best_score ?? null;
  } catch (e) {
    toast(e.message);
  }
  if (P.step >= blocks.length) P.step = 0; // a finished lesson reopens at the start
  draw();
}

export function mountPreview(lesson, el) {
  P = {
    lesson,
    blocks: lessonBlocks(lesson),
    mode: "preview",
    el,
    step: 0,
    answers: {},
    ui: {},
    done: null,
  };
  draw();
}

function saveLocal() {
  if (P.mode === "guest")
    localStorage.setItem(
      storeKey(P.lesson.id),
      JSON.stringify({ step_index: P.step, answers: P.answers, best_score: P.best }),
    );
}

function draw(focus) {
  const n = P.blocks.length;
  if (P.step >= n) return drawDone();
  const b = P.blocks[P.step];
  P.el.innerHTML =
    `<div class="step-progress" role="progressbar" aria-label="Lesson progress" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${P.step + 1}">` +
    `<span style="width:${((P.step + 1) / n) * 100}%"></span></div>` +
    `<p class="muted step-count" tabindex="-1">Step ${P.step + 1} of ${n}</p>` +
    `<section class="step">${renderBlock(b)}</section>` +
    `<div class="flex step-nav"><button type="button" class="secondary" data-p-back ${P.step === 0 ? "disabled" : ""}>Back</button>` +
    `<button type="button" class="primary" data-p-next>${P.step === n - 1 ? "Finish lesson" : "Next"}</button></div>`;
  P.el.querySelectorAll(".calc").forEach(calculate);
  if (focus) P.el.querySelector(focus)?.focus();
}

function feedback(b) {
  const a = P.answers[b.id];
  if (!a || a.correct === undefined) return "";
  let detail = "";
  if (b.type === "multiple_choice")
    detail = a.response
      .map((i) => b.options[i])
      .filter((o) => o?.explanation)
      .map((o) => `<li><strong>${esc(o.text)}:</strong> ${esc(o.explanation)}</li>`)
      .join("");
  detail = detail ? `<ul>${detail}</ul>` : "";
  if (b.explanation) detail += `<p>${esc(b.explanation)}</p>`;
  if (!a.correct && (b.type === "ordering" || b.type === "matching")) {
    const right = a.response.filter((v, i) => v === i).length;
    detail = `<p>${right} of ${a.response.length} in the right place.</p>` + detail;
  }
  return (
    `<p class="${a.correct ? "is-correct" : "is-wrong"}"><strong>${a.correct ? "✓ That's right!" : "Not quite. Try again."}</strong></p>` +
    detail
  );
}

// Learners can change their answer; P.ui holds the current arrangement for ordering/matching.
function order(b) {
  if (!P.ui[b.id]) {
    const prev = P.answers[b.id]?.response;
    let o = Array.isArray(prev) ? [...prev] : b.items.map((_, i) => i);
    // Start shuffled (but never already solved) when there is no earlier answer.
    while (!prev && o.every((v, i) => v === i))
      o = o
        .map((v) => [Math.random(), v])
        .sort((x, y) => x[0] - y[0])
        .map((x) => x[1]);
    P.ui[b.id] = o;
  }
  return P.ui[b.id];
}

function check(b, inner, hint = "") {
  return (
    `<form class="check-form" data-p-check="${esc(b.id)}">${inner}${hint}` +
    `<button class="secondary" type="submit">Check answer</button>` +
    `<div class="feedback" aria-live="polite">${feedback(b)}</div></form>`
  );
}

function renderBlock(b) {
  const prev = P.answers[b.id]?.response;
  switch (b.type) {
    case "text":
      return `<div class="reader-body">${formatContent(b.body)}</div>`;
    case "callout":
      return `<aside class="callout callout-${b.style}"><h3>${esc(b.title || CALLOUT_TITLES[b.style])}</h3>${formatContent(b.body)}</aside>`;
    case "multiple_choice": {
      const many = b.options.filter((o) => o.correct).length > 1;
      return check(
        b,
        `<fieldset><legend>${esc(b.question)}</legend>${many ? '<p class="muted">Select all that apply.</p>' : ""}` +
          b.options
            .map(
              (o, i) =>
                `<label><input type="${many ? "checkbox" : "radio"}" name="choice" value="${i}" ${prev?.includes(i) ? "checked" : ""}> ${esc(o.text)}</label>`,
            )
            .join("") +
          `</fieldset>`,
      );
    }
    case "true_false":
      return check(
        b,
        `<fieldset><legend>True or false: ${esc(b.statement)}</legend>` +
          [true, false]
            .map(
              (v) =>
                `<label><input type="radio" name="choice" value="${v}" ${prev === v ? "checked" : ""} required> ${v ? "True" : "False"}</label>`,
            )
            .join("") +
          `</fieldset>`,
      );
    case "ordering": {
      const o = order(b);
      return check(
        b,
        `<p id="ord-${esc(b.id)}"><strong>${esc(b.prompt)}</strong></p>` +
          `<p class="muted">Drag the items, or use the Up and Down buttons.</p>` +
          `<ol class="order-list" aria-labelledby="ord-${esc(b.id)}">` +
          o
            .map(
              (item, pos) =>
                `<li draggable="true" data-p-pos="${pos}"><span>${esc(b.items[item])}</span>` +
                `<span class="flex"><button type="button" class="secondary" data-p-move="${pos}" data-p-dir="-1" ${pos === 0 ? "disabled" : ""} aria-label="Move ${esc(b.items[item])} up">↑ Up</button>` +
                `<button type="button" class="secondary" data-p-move="${pos}" data-p-dir="1" ${pos === o.length - 1 ? "disabled" : ""} aria-label="Move ${esc(b.items[item])} down">↓ Down</button></span></li>`,
            )
            .join("") +
          `</ol>`,
      );
    }
    case "matching": {
      // Definitions are listed alphabetically so their order gives nothing away.
      const defs = b.pairs
        .map((p, i) => [p.definition, i])
        .sort((x, y) => x[0].localeCompare(y[0]));
      return check(
        b,
        `<p><strong>${esc(b.prompt)}</strong></p>` +
          b.pairs
            .map(
              (p, i) =>
                `<label class="field">${esc(p.term)}<select name="match" required><option value="">Choose a match…</option>` +
                defs
                  .map(
                    ([d, j]) =>
                      `<option value="${j}" ${prev?.[i] === j ? "selected" : ""}>${esc(d)}</option>`,
                  )
                  .join("") +
                `</select></label>`,
            )
            .join(""),
      );
    }
    case "fill_blank":
      return check(
        b,
        `<label class="field">${esc(b.prompt)}<input name="answer" autocomplete="off" required ${b.kind === "number" ? 'inputmode="decimal"' : ""} value="${esc(prev ?? "")}"></label>`,
      );
    case "scenario": {
      const s = (P.ui[b.id] ??= { node: 0, picked: null });
      const node = b.nodes[s.node],
        choice = s.picked === null ? null : node.choices[s.picked];
      const ended = !node.choices.length || (choice && choice.next === null);
      return (
        `<div class="scenario">${b.title ? `<h3>${esc(b.title)}</h3>` : ""}<p>${esc(node.text)}</p>` +
        (choice
          ? `<div class="feedback" aria-live="polite"><p><strong>You chose:</strong> ${esc(choice.label)}</p>${choice.feedback ? `<p>${esc(choice.feedback)}</p>` : ""}</div>`
          : node.choices.length
            ? `<div class="choice-list">${node.choices.map((c, j) => `<button type="button" class="secondary" data-p-choice="${j}">${esc(c.label)}</button>`).join("")}</div>`
            : "") +
        (ended
          ? `<p class="is-correct"><strong>End of the story.</strong></p><button type="button" class="secondary" data-p-restart>Try a different path</button>`
          : choice
            ? `<button type="button" class="secondary" data-p-continue>Continue the story</button>`
            : "") +
        `</div>`
      );
    }
    case "checklist": {
      const checked = P.answers[b.id]?.checked || [];
      return (
        `<fieldset class="checklist"><legend>${esc(b.title || "Try it in real life")}</legend>` +
        b.items
          .map(
            (it, i) =>
              `<label class="check-row"><input type="checkbox" data-p-list="${i}" ${checked.includes(i) ? "checked" : ""}> ${esc(it)}</label>`,
          )
          .join("") +
        `<p class="muted">${P.mode === "user" ? "Your checklist is saved to your account." : P.mode === "guest" ? "Your checklist is kept in this browser only." : "Preview: nothing is saved."}</p></fieldset>`
      );
    }
    case "flashcards": {
      const vocab = parse(P.lesson.vocabulary || "[]", []);
      if (!vocab.length) return "<p>No vocabulary yet.</p>";
      const f = (P.ui[b.id] ??= { i: 0, flipped: false });
      const card = vocab[f.i];
      return (
        `<div class="flashcards"><h3>${esc(b.title || "Flashcards")}</h3><p class="muted">Card ${f.i + 1} of ${vocab.length}</p>` +
        `<div class="flashcard" aria-live="polite"><strong>${esc(card.term)}</strong>${f.flipped ? `<p>${esc(card.definition)}</p>` : ""}</div>` +
        `<div class="flex"><button type="button" class="secondary" data-p-card="-1" ${f.i === 0 ? "disabled" : ""}>Previous</button>` +
        `<button type="button" class="secondary" data-p-flip aria-pressed="${f.flipped}">${f.flipped ? "Hide definition" : "Show definition"}</button>` +
        `<button type="button" class="secondary" data-p-card="1" ${f.i === vocab.length - 1 ? "disabled" : ""}>Next card</button></div></div>`
      );
    }
    case "calculator":
      return `<p class="muted">Example numbers are filled in. Change them to try your own; nothing you type is sent anywhere.</p>${calcForm(b.tool, b.values)}`;
    case "reflection": {
      const text = P.answers[b.id]?.text || "";
      return (
        `<div class="reflection"><label class="field">${esc(b.prompt)}<textarea data-p-reflect maxlength="2000">${esc(text)}</textarea></label>` +
        (P.mode === "user"
          ? `<p class="muted">Private: only you can see this. Administrators cannot read it.</p><div class="flex"><button type="button" class="secondary" data-p-save-reflect>Save my answer</button>${text ? '<button type="button" class="secondary" data-p-delete-reflect>Delete my answer</button>' : ""}</div>`
          : `<p class="muted">${P.mode === "guest" ? "This is just for thinking. Nothing you type here is saved. Sign in to keep a private answer." : "Preview: nothing is saved."}</p>`) +
        `</div>`
      );
    }
    case "video":
      return /^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]+$/.test(b.url)
        ? `<iframe class="lesson-video" src="${esc(b.url)}" title="${esc(b.title)}" loading="lazy" allowfullscreen></iframe>`
        : "<p>Video address is not supported.</p>";
  }
  return "";
}

async function finish() {
  let result = { score: score(P.blocks, P.answers) };
  if (P.mode === "user") {
    result = await api(`lesson/${P.lesson.id}/complete`, "POST", {});
    const lib = await api("library");
    S.progress = lib.progress;
  }
  if (result.score !== null && result.score !== undefined)
    P.best = result.best_score ?? Math.max(result.score, P.best ?? 0);
  P.done = result;
  P.step = P.blocks.length;
  saveLocal();
  drawDone(true);
}

function drawDone(focus) {
  const graded = P.blocks.map((b, i) => [b, i]).filter(([b]) => GRADED.includes(b.type));
  const right = graded.filter(([b]) => P.answers[b.id]?.first).length;
  const missed = graded.filter(([b]) => !P.answers[b.id]?.first);
  const pct = (x) => Math.round(x * 100) + "%";
  const path = S.paths
    .map((p) => parse(p.lessons, []))
    .find((ids) => ids.includes(P.lesson.id) && ids.indexOf(P.lesson.id) < ids.length - 1);
  const next = path && S.lessons.find((l) => l.id === path[path.indexOf(P.lesson.id) + 1]);
  const tools = P.blocks.some((b) => b.type === "calculator");
  const label = (b) => b.question || b.statement || b.prompt || "Question";
  P.el.innerHTML =
    `<section class="lesson-done"><h2 tabindex="-1">Lesson complete!</h2>` +
    (graded.length
      ? `<p class="score">You got <strong>${right} of ${graded.length}</strong> checks right on the first try (${pct(right / graded.length)}).` +
        (P.best !== null && P.best !== undefined ? ` Your best: ${pct(P.best)}.` : "") +
        `</p>`
      : "") +
    (missed.length
      ? `<h3>What to review</h3><ul>${missed.map(([b, i]) => `<li><button type="button" class="text-link" data-p-goto="${i}">Step ${i + 1}: ${esc(label(b))}</button></li>`).join("")}</ul>`
      : graded.length
        ? "<p>Perfect, nothing to review.</p>"
        : "") +
    (next
      ? `<h3>Next in your path</h3><p><a class="text-link" href="/lesson/${next.id}">${esc(next.title)} ↗</a></p>`
      : "") +
    (tools
      ? `<h3>Related tools</h3><p><a class="text-link" href="/tools">Try the money tools ↗</a></p>`
      : "") +
    `<div class="flex"><button type="button" class="secondary" data-p-goto="0">Review from the start</button><a class="text-link" href="/learn">Keep exploring ↗</a></div>` +
    `<p class="muted">${P.mode === "user" ? "Your progress is private and saved to your account." : P.mode === "guest" ? "Sign in to save your progress across visits." : "Preview: nothing is saved."}</p></section>`;
  P.el.innerHTML = P.el.innerHTML.replaceAll("↗", icon("arrow"));
  if (focus) P.el.querySelector("h2").focus();
}

async function goTo(step) {
  P.step = step;
  P.ui = {};
  draw(".step-count");
  saveLocal();
  if (P.mode === "user" && step < P.blocks.length)
    await api(`lesson/${P.lesson.id}/step`, "POST", { step_index: step });
}

async function answer(b, response) {
  const prev = P.answers[b.id];
  let correct, first;
  if (P.mode === "user") {
    ({ correct, first } = await api(`lesson/${P.lesson.id}/answer`, "POST", {
      block_id: b.id,
      response,
    }));
  } else {
    correct = grade(b, response);
    first = prev?.first ?? correct;
  }
  P.answers[b.id] = { ...prev, response, correct, first };
  saveLocal();
  draw();
  P.el.querySelector(".feedback")?.setAttribute("tabindex", "-1");
  P.el.querySelector(".feedback")?.focus();
}

function current() {
  return P.blocks[P.step];
}

function moveItem(from, to) {
  const o = P.ui[current().id];
  if (to < 0 || to >= o.length) return;
  o.splice(to, 0, o.splice(from, 1)[0]);
  draw();
}

export function bindPlayerEvents() {
  const inPlayer = (e) => P && P.el.contains(e.target);
  const guard = (fn) => async (e) => {
    if (!inPlayer(e)) return;
    try {
      await fn(e);
    } catch (err) {
      toast(err.message);
    }
  };
  document.addEventListener(
    "click",
    guard(async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset,
        blk = current();
      if ("pNext" in d) {
        if (P.step === P.blocks.length - 1) await finish();
        else await goTo(P.step + 1);
      } else if ("pBack" in d) await goTo(P.step - 1);
      else if ("pGoto" in d) await goTo(Number(d.pGoto));
      else if ("pMove" in d) {
        moveItem(Number(d.pMove), Number(d.pMove) + Number(d.pDir));
        P.el
          .querySelector(`[data-p-pos="${Number(d.pMove) + Number(d.pDir)}"] button:not(:disabled)`)
          ?.focus();
      } else if ("pChoice" in d) {
        P.ui[blk.id].picked = Number(d.pChoice);
        draw(".scenario .feedback");
      } else if ("pContinue" in d) {
        const s = P.ui[blk.id];
        P.ui[blk.id] = { node: blk.nodes[s.node].choices[s.picked].next, picked: null };
        draw(".scenario p");
      } else if ("pRestart" in d) {
        P.ui[blk.id] = { node: 0, picked: null };
        draw(".scenario p");
      } else if ("pFlip" in d) {
        P.ui[blk.id].flipped = !P.ui[blk.id].flipped;
        draw("[data-p-flip]");
      } else if ("pCard" in d) {
        P.ui[blk.id] = { i: P.ui[blk.id].i + Number(d.pCard), flipped: false };
        draw(`[data-p-card="${d.pCard}"]:not(:disabled), [data-p-flip]`);
      } else if ("pSaveReflect" in d || "pDeleteReflect" in d) {
        const text = "pDeleteReflect" in d ? "" : P.el.querySelector("[data-p-reflect]").value;
        await api(`lesson/${P.lesson.id}/reflection`, "POST", { block_id: blk.id, text });
        if (text.trim()) P.answers[blk.id] = { text };
        else delete P.answers[blk.id];
        draw();
        toast(text.trim() ? "Saved privately." : "Your answer was deleted.");
      }
    }),
  );
  document.addEventListener(
    "submit",
    guard(async (e) => {
      const f = e.target.closest("[data-p-check]");
      if (!f) return;
      const b = current(),
        fd = new FormData(f);
      let response;
      if (b.type === "multiple_choice") response = fd.getAll("choice").map(Number);
      else if (b.type === "true_false") response = fd.get("choice") === "true";
      else if (b.type === "ordering") response = [...P.ui[b.id]];
      else if (b.type === "matching") response = fd.getAll("match").map(Number);
      else response = String(fd.get("answer") || "");
      if (b.type === "multiple_choice" && !response.length) return toast("Choose an answer first.");
      await answer(b, response);
    }),
  );
  document.addEventListener(
    "change",
    guard(async (e) => {
      if (!e.target.matches("[data-p-list]")) return;
      const b = current();
      const checked = [...P.el.querySelectorAll("[data-p-list]:checked")].map((x) =>
        Number(x.dataset.pList),
      );
      P.answers[b.id] = { checked };
      saveLocal();
      if (P.mode === "user")
        await api(`lesson/${P.lesson.id}/checklist`, "POST", { block_id: b.id, checked });
    }),
  );
  // Drag and drop for ordering steps; the Up/Down buttons are the keyboard alternative.
  let dragFrom = null;
  document.addEventListener("dragstart", (e) => {
    const li = inPlayer(e) && e.target.closest?.("[data-p-pos]");
    if (!li) return;
    dragFrom = Number(li.dataset.pPos);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(dragFrom));
  });
  document.addEventListener("dragover", (e) => {
    if (dragFrom !== null && inPlayer(e) && e.target.closest?.("[data-p-pos]")) e.preventDefault();
  });
  document.addEventListener("drop", (e) => {
    const li = dragFrom !== null && inPlayer(e) && e.target.closest?.("[data-p-pos]");
    if (!li) return;
    e.preventDefault();
    moveItem(dragFrom, Number(li.dataset.pPos));
    dragFrom = null;
  });
  document.addEventListener("dragend", () => (dragFrom = null));
}

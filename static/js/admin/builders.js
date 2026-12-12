import { $, S, esc } from "../core.js";

export function quizBuilder() {
  const store = $('#editor-form [name="quiz"]');
  if (!store) return;
  let qs = [];
  try {
    qs = JSON.parse(store.value);
  } catch {}
  let holder = $("#quiz-builder");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "quiz-builder";
    store.after(holder);
  }
  holder.innerHTML = qs
    .map(
      (q, i) =>
        `<section class="quiz" data-question="${i}">` +
        `<label class="field">Question ${i + 1}<input data-qfield="question" value="${esc(q.question)}" required>` +
        `</label>${q.options.map((o, j) => `<label class="field">Answer option ${j + 1}<input data-qoption="${j}" value="${esc(o)}" required>` + `</label>`).join("")}<label class="field">Correct answer<select data-qfield="answer">${q.options.map((o, j) => `<option value="${j}" ${j === q.answer ? "selected" : ""}>Option ${j + 1}</option>`).join("")}</select>` +
        `</label>` +
        `<label class="field">Answer explanation<textarea data-qfield="explanation" required>${esc(q.explanation)}</textarea>` +
        `</label>` +
        `<button class="secondary" type="button" data-remove-question="${i}">Remove question</button>` +
        `</section>`,
    )
    .join("");
}

export function pathBuilder() {
  const store = $('#editor-form [name="lessons"]');
  if (!store) return;
  let ids = [];
  try {
    ids = JSON.parse(store.value);
  } catch {}
  let holder = $("#path-builder");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "path-builder";
    store.after(holder);
  }
  holder.innerHTML =
    `<label class="field">Add a lesson<select id="path-lesson-select">${S.admin.lessons
      .filter((l) => !ids.includes(l.id))
      .map((l) => `<option value="${l.id}">${esc(l.title)} (${esc(l.status)})</option>`)
      .join("")}</select>` +
    `</label>` +
    `<button type="button" class="secondary" data-add-path-lesson>Add selected lesson</button>` +
    `<ol>${ids.map((id, i) => `<li class="path">` + `<p>${esc(S.admin.lessons.find((l) => l.id === id)?.title || "Unavailable lesson")}</p>` + `<div class="flex">` + `<button class="secondary" type="button" data-move-lesson="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""}>Move up</button>` + `<button class="secondary" type="button" data-move-lesson="${i}" data-dir="1" ${i === ids.length - 1 ? "disabled" : ""}>Move down</button>` + `<button class="secondary" type="button" data-remove-lesson="${i}">Remove</button></div>` + `</li>`).join("")}</ol>`;
}

export function bindBuilderEvents() {
  document.addEventListener("input", (e) => {
    const question = e.target.closest("[data-question]");
    if (!question) return;
    const store = $('[name="quiz"]');
    let qs = JSON.parse(store.value);
    const q = qs[Number(question.dataset.question)];
    if (e.target.dataset.qfield) {
      const field = e.target.dataset.qfield;
      q[field] = field === "answer" ? Number(e.target.value) : e.target.value;
    }
    if (e.target.dataset.qoption !== undefined)
      q.options[Number(e.target.dataset.qoption)] = e.target.value;
    store.value = JSON.stringify(qs);
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.removeQuestion !== undefined) {
      const store = $('[name="quiz"]');
      const qs = JSON.parse(store.value);
      qs.splice(Number(b.dataset.removeQuestion), 1);
      store.value = JSON.stringify(qs);
      quizBuilder();
    }
    if (b.hasAttribute("data-add-quiz")) quizBuilder();
    if (
      b.hasAttribute("data-add-path-lesson") ||
      b.dataset.moveLesson !== undefined ||
      b.dataset.removeLesson !== undefined
    ) {
      const store = $('[name="lessons"]'),
        ids = JSON.parse(store.value);
      if (b.hasAttribute("data-add-path-lesson")) {
        const id = Number($("#path-lesson-select").value);
        if (id && !ids.includes(id)) ids.push(id);
      }
      if (b.dataset.removeLesson !== undefined) ids.splice(Number(b.dataset.removeLesson), 1);
      if (b.dataset.moveLesson !== undefined) {
        const i = Number(b.dataset.moveLesson),
          j = i + Number(b.dataset.dir);
        if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      store.value = JSON.stringify(ids);
      pathBuilder();
    }
  });
}

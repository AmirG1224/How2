// Form-based editor for lesson steps (blocks), objectives and vocabulary.
// The JSON lives in hidden textareas (name="blocks" | "objectives" | "vocabulary") that the
// editor form submits; every input below writes straight back into that JSON.
import { $, S, api, esc, toast } from "../core.js";
import { TOOLS, prefill } from "../tools/calculators.js";

const TYPE_LABELS = {
  text: "Text",
  callout: "Callout box (tip, warning, safety, common mistakes)",
  multiple_choice: "Multiple choice",
  true_false: "True or false",
  ordering: "Put steps in order",
  matching: "Match terms to definitions",
  fill_blank: "Fill in the blank",
  scenario: "Choose-your-path scenario",
  checklist: "Real-life checklist",
  flashcards: "Flashcards (from vocabulary)",
  calculator: "Money tool (calculator)",
  reflection: "Private reflection",
  video: "Video",
};
const EXPLAIN = ["explanation", "Explanation (shown after every answer)", "textarea"];
// [key, label, kind, extra, showWhen]
const SPEC = {
  text: [
    [
      "body",
      "Text. Use ## for headings, **bold**, - for bullets and [label](https://…) for links.",
      "textarea",
    ],
  ],
  callout: [
    ["style", "Style", "select", ["tip", "warning", "safety", "mistakes"]],
    ["title", "Title (optional)", "text"],
    ["body", "Text", "textarea"],
  ],
  multiple_choice: [
    ["question", "Question", "textarea"],
    [
      "options",
      "Answer options (2 to 6)",
      "rows",
      [
        ["text", "Option", "text"],
        ["correct", "This option is correct", "bool"],
        ["explanation", "Why (shown when picked)", "text"],
      ],
    ],
  ],
  true_false: [
    ["statement", "Statement", "textarea"],
    ["answer", "This statement is true", "bool"],
    EXPLAIN,
  ],
  ordering: [
    ["prompt", "Instructions", "text"],
    ["items", "Items in the CORRECT order (learners see them shuffled)", "list"],
    EXPLAIN,
  ],
  matching: [
    ["prompt", "Instructions", "text"],
    [
      "pairs",
      "Pairs (2 to 8)",
      "rows",
      [
        ["term", "Term", "text"],
        ["definition", "Matching definition", "text"],
      ],
    ],
    EXPLAIN,
  ],
  fill_blank: [
    ["prompt", "Question", "textarea"],
    ["kind", "Answer type", "select", ["number", "text"]],
    ["answer", "Correct number", "number", null, (b) => b.kind === "number"],
    ["tolerance", "Allowed difference (0 for exact)", "number", null, (b) => b.kind === "number"],
    ["accepted", "Accepted answers (not case-sensitive)", "list", null, (b) => b.kind === "text"],
    EXPLAIN,
  ],
  scenario: [
    ["title", "Title (optional)", "text"],
    [
      "nodes",
      "Story parts. A part with no choices ends the story.",
      "rows",
      [
        ["text", "What happens", "textarea"],
        [
          "choices",
          "Choices (up to 4)",
          "rows",
          [
            ["label", "Choice", "text"],
            ["feedback", "Feedback after choosing", "text"],
            ["next", "Then go to", "next"],
          ],
        ],
      ],
    ],
  ],
  checklist: [
    ["title", "Title (optional)", "text"],
    ["items", "Things to do", "list"],
  ],
  flashcards: [["title", "Title (optional)", "text"]],
  calculator: [
    ["tool", "Tool", "select", Object.keys(TOOLS)],
    ["values", "Example values", "toolvalues"],
  ],
  reflection: [["prompt", "Question to think about", "textarea"]],
  video: [
    ["url", "Video address (https://www.youtube-nocookie.com/embed/…)", "text"],
    ["title", "Video title (for screen readers)", "text"],
  ],
};
const blank = {
  text: "",
  textarea: "",
  select: null,
  bool: false,
  number: 0,
  list: [""],
  rows: [],
  next: null,
  toolvalues: {},
};
function template(fields) {
  return Object.fromEntries(
    fields.map(([k, , kind, extra]) => [
      k,
      kind === "select"
        ? extra[0]
        : kind === "rows"
          ? [template(extra), template(extra)]
          : structuredClone(blank[kind]),
    ]),
  );
}
const NEW_BLOCK = (type) => ({ type, ...template(SPEC[type]) });

const store = (name) => $(`#editor-form [name="${name}"]`);
const read = (name) => {
  try {
    return JSON.parse(store(name).value);
  } catch {
    return [];
  }
};
const write = (name, v) => (store(name).value = JSON.stringify(v));
const join = (p, k) => (p === "" ? String(k) : `${p}.${k}`);
const walk = (obj, path) => (path === "" ? obj : path.split(".").reduce((o, k) => o[k], obj));
function setAt(obj, path, value) {
  const keys = path.split("."),
    last = keys.pop();
  walk(obj, keys.join("."))[last] = value;
}
const ref = (name, path) => `${name}|${path}`;

function rowControls(name, path, i, len) {
  const p = join(path, i);
  return (
    `<div class="flex b-row-tools"><button type="button" class="secondary" data-b-move="${ref(name, p)}" data-b-dir="-1" ${i === 0 ? "disabled" : ""}>Up</button>` +
    `<button type="button" class="secondary" data-b-move="${ref(name, p)}" data-b-dir="1" ${i === len - 1 ? "disabled" : ""}>Down</button>` +
    `<button type="button" class="secondary" data-b-del="${ref(name, p)}">Remove</button></div>`
  );
}

function input(name, path, kind, value, label, extra, ctx) {
  const at = `data-b="${ref(name, path)}" data-bk="${kind}"`;
  if (kind === "textarea")
    return `<label class="field wide">${esc(label)}<textarea ${at}>${esc(value ?? "")}</textarea></label>`;
  if (kind === "text")
    return `<label class="field">${esc(label)}<input ${at} value="${esc(value ?? "")}"></label>`;
  if (kind === "number")
    return `<label class="field">${esc(label)}<input type="number" step="any" ${at} value="${esc(value ?? 0)}"></label>`;
  if (kind === "bool")
    return `<label class="check-row wide"><input type="checkbox" ${at} ${value ? "checked" : ""}> ${esc(label)}</label>`;
  if (kind === "select")
    return `<label class="field">${esc(label)}<select ${at}>${extra.map((o) => `<option ${o === value ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  if (kind === "next") {
    // A choice can only lead to a later story part, so every story has an end.
    const later = ctx.nodes.map((n, j) => j).filter((j) => j > ctx.node);
    return (
      `<label class="field">${esc(label)}<select ${at}><option value="">End the story</option>` +
      later
        .map((j) => `<option value="${j}" ${value === j ? "selected" : ""}>Part ${j + 1}</option>`)
        .join("") +
      `</select></label>`
    );
  }
  if (kind === "toolvalues") {
    return (
      `<fieldset class="field wide"><legend>${esc(label)} (leave blank for 0)</legend><div class="form-grid">` +
      prefill(ctx.block.tool)
        .map(
          ([l, k, o = {}]) =>
            `<label class="field">${esc(l)}${o.unit ? ` (${esc(o.unit)})` : ""}<input type="number" min="0" step="0.01" data-b="${ref(name, join(path, k))}" data-bk="money" value="${esc(value?.[k] ?? "")}"></label>`,
        )
        .join("") +
      `</div></fieldset>`
    );
  }
  if (kind === "list" || kind === "rows") {
    const items = value || [];
    return (
      `<fieldset class="field wide"><legend>${esc(label)}</legend>` +
      items
        .map(
          (it, i) =>
            `<div class="b-row">${
              kind === "list"
                ? input(name, join(path, i), "text", it, `Item ${i + 1}`)
                : `<div class="form-grid">${fields(extra, it, name, join(path, i), { ...ctx, ...(path.endsWith("nodes") ? { node: i, nodes: items } : {}) })}</div>`
            }${rowControls(name, path, i, items.length)}</div>`,
        )
        .join("") +
      `<button type="button" class="secondary" data-b-add="${ref(name, path)}" data-b-new="${esc(JSON.stringify(kind === "list" ? "" : template(extra)))}">+ Add</button></fieldset>`
    );
  }
  return "";
}

function fields(spec, obj, name, path, ctx) {
  return spec
    .filter(([, , , , when]) => !when || when(obj))
    .map(([k, label, kind, extra]) =>
      input(name, join(path, k), kind, obj[k], label, extra, { ...ctx, block: ctx.block || obj }),
    )
    .join("");
}

export function blockBuilder() {
  const blocksStore = store("blocks");
  if (!blocksStore) return;
  let holder = $("#block-builder");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "block-builder";
    blocksStore.after(holder);
  }
  // Fill in defaults for fields a step does not have yet (for example after switching answer type).
  const blocks = read("blocks").map((b) =>
    SPEC[b?.type] ? { ...template(SPEC[b.type]), ...b } : b,
  );
  write("blocks", blocks);
  holder.innerHTML =
    (blocks.length
      ? ""
      : '<p class="muted">No steps yet. Without steps the lesson shows the content, example and quiz fields below as a single page.</p>') +
    blocks
      .map(
        (b, i) =>
          `<section class="b-block" aria-label="Step ${i + 1}"><div class="section-head"><h3>Step ${i + 1}: ${esc(TYPE_LABELS[b.type] || b.type)}</h3>` +
          `<div class="flex"><button type="button" class="secondary" data-b-move="${ref("blocks", String(i))}" data-b-dir="-1" ${i === 0 ? "disabled" : ""}>Move up</button>` +
          `<button type="button" class="secondary" data-b-move="${ref("blocks", String(i))}" data-b-dir="1" ${i === blocks.length - 1 ? "disabled" : ""}>Move down</button>` +
          `<button type="button" class="secondary" data-b-dup="${i}">Duplicate</button>` +
          `<button type="button" class="secondary" data-b-del="${ref("blocks", String(i))}">Delete</button></div></div>` +
          `<div class="form-grid">${SPEC[b.type] ? fields(SPEC[b.type], b, "blocks", String(i), {}) : '<p class="muted">Unknown step type; edit it in the advanced JSON view.</p>'}</div></section>`,
      )
      .join("") +
    `<div class="flex b-add"><label class="field">New step type<select id="b-type">${Object.entries(
      TYPE_LABELS,
    )
      .map(([k, v]) => `<option value="${k}">${esc(v)}</option>`)
      .join("")}</select></label>` +
    `<button type="button" class="secondary" data-b-addblock>+ Add step</button></div>` +
    `<details class="b-raw"><summary>Advanced: edit steps as JSON</summary>` +
    `<label class="field">Steps JSON<textarea id="b-raw-json" spellcheck="false">${esc(JSON.stringify(blocks, null, 2))}</textarea></label>` +
    `<button type="button" class="secondary" data-b-raw>Apply JSON</button></details>`;
  for (const name of ["objectives", "vocabulary"]) {
    const s = store(name);
    let h = $(`#b-${name}`);
    if (!h) {
      h = document.createElement("div");
      h.id = `b-${name}`;
      s.after(h);
    }
    h.innerHTML =
      name === "objectives"
        ? input(
            name,
            "",
            "list",
            read(name),
            "Learning objectives: “By the end you can …” (2 to 4)",
          )
        : input(
            name,
            "",
            "rows",
            read(name),
            "Key vocabulary (3 to 8 terms)",
            [
              ["term", "Term", "text"],
              ["definition", "Definition", "text"],
            ],
            {},
          );
  }
}

function convert(el) {
  const k = el.dataset.bk;
  if (k === "bool") return el.checked;
  if (k === "number") return el.value === "" ? 0 : Number(el.value);
  if (k === "next") return el.value === "" ? null : Number(el.value);
  return el.value;
}

function lessonFromForm() {
  const f = $("#editor-form"),
    d = Object.fromEntries(new FormData(f));
  return {
    format: "how2-lesson",
    version: 1,
    title: d.title,
    description: d.description,
    category_id: Number(d.category_id),
    minutes: Number(d.minutes),
    difficulty: d.difficulty,
    audience: d.audience || "",
    objectives: read("objectives"),
    vocabulary: read("vocabulary"),
    blocks: read("blocks"),
    content: d.content || "",
    example: d.example || "",
    quiz: read("quiz"),
    keywords: d.keywords || "",
    review_date: d.review_date || "",
    sources: d.sources || "",
    needs_review: f.elements.needs_review.checked ? 1 : 0,
  };
}

async function importLesson(file) {
  const errBox = $("#editor-form .form-error");
  errBox.innerHTML = "";
  let x;
  try {
    x = JSON.parse(await file.text());
  } catch (e) {
    throw Error("Import failed: this file is not valid JSON (" + e.message + ").");
  }
  if (!x || typeof x !== "object" || Array.isArray(x))
    throw Error("Import failed: expected one lesson object.");
  const f = $("#editor-form");
  const cat = S.admin.categories.some((c) => c.id === x.category_id)
    ? x.category_id
    : Number(f.elements.category_id.value);
  const payload = {
    title: x.title ?? "",
    description: x.description ?? "",
    category_id: cat,
    minutes: x.minutes ?? 5,
    difficulty: x.difficulty ?? "Beginner",
    audience: x.audience ?? "",
    content: x.content ?? "",
    example: x.example ?? "",
    keywords: x.keywords ?? "",
    review_date: x.review_date ?? "",
    sources: x.sources ?? "",
    needs_review: x.needs_review === 0 ? 0 : 1,
    quiz: JSON.stringify(x.quiz ?? []),
    blocks: JSON.stringify(x.blocks ?? []),
    objectives: JSON.stringify(x.objectives ?? []),
    vocabulary: JSON.stringify(x.vocabulary ?? []),
    status: "draft",
    validate_only: true,
  };
  try {
    await api("admin/lessons", "POST", payload);
  } catch (e) {
    throw Error("Import failed: " + e.message);
  }
  for (const k of [
    "title",
    "description",
    "category_id",
    "minutes",
    "difficulty",
    "audience",
    "content",
    "example",
    "keywords",
    "review_date",
    "sources",
    "quiz",
    "blocks",
    "objectives",
    "vocabulary",
  ])
    if (f.elements[k]) f.elements[k].value = payload[k];
  f.elements.needs_review.checked = !!payload.needs_review;
  blockBuilder();
  toast("Lesson imported into the editor. Review it, then save a draft or publish.");
}

export function bindBlockEditorEvents() {
  const editing = (e) => e.target.closest?.("#block-builder, #b-objectives, #b-vocabulary");
  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-b]");
    if (!el || !editing(e) || el.tagName === "SELECT" || el.type === "checkbox") return;
    const [name, path] = el.dataset.b.split("|"),
      v = read(name);
    if (el.dataset.bk === "money") {
      const keys = path.split("."),
        k = keys.pop(),
        values = walk(v, keys.join("."));
      if (el.value === "") delete values[k];
      else values[k] = Number(el.value);
    } else setAt(v, path, convert(el));
    write(name, v);
    if (name === "blocks") $("#b-raw-json").value = JSON.stringify(v, null, 2);
  });
  document.addEventListener("change", (e) => {
    const el = e.target.closest("[data-b]");
    if (!el || !editing(e) || !(el.tagName === "SELECT" || el.type === "checkbox")) return;
    const [name, path] = el.dataset.b.split("|"),
      v = read(name);
    setAt(v, path, convert(el));
    if (path.endsWith(".tool")) walk(v, path.slice(0, -5)).values = {};
    write(name, v);
    blockBuilder(); // the form may show different fields now
    $(`[data-b="${CSS.escape(el.dataset.b)}"]`)?.focus();
  });
  document.addEventListener("change", async (e) => {
    if (!e.target.matches("[data-b-import]")) return;
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      await importLesson(file);
    } catch (err) {
      $("#editor-form .form-error").innerHTML = `<p class="error">${esc(err.message)}</p>`;
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !b.closest("#editor-form")) return;
    const d = b.dataset;
    if ("bExport" in d) {
      const lesson = lessonFromForm();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(lesson, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download =
        (lesson.title || "lesson")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") + ".json";
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (!editing(e)) return;
    let focus = null;
    if ("bAddblock" in d) {
      const v = read("blocks");
      v.push(NEW_BLOCK($("#b-type").value));
      write("blocks", v);
      focus = `[aria-label="Step ${v.length}"] [data-b]`;
    } else if ("bDup" in d) {
      const v = read("blocks"),
        i = Number(d.bDup),
        copy = structuredClone(v[i]);
      delete copy.id; // the server assigns a new stable id
      v.splice(i + 1, 0, copy);
      write("blocks", v);
      focus = `[aria-label="Step ${i + 2}"] [data-b]`;
    } else if ("bRaw" in d) {
      let v;
      try {
        v = JSON.parse($("#b-raw-json").value);
      } catch (err) {
        return toast("That JSON has a mistake: " + err.message);
      }
      if (!Array.isArray(v)) return toast("Steps JSON must be a list [ … ].");
      write("blocks", v);
      toast("Steps updated. They are checked when you save.");
    } else if (d.bAdd || d.bDel || d.bMove) {
      const [name, path] = (d.bAdd || d.bDel || d.bMove).split("|"),
        v = read(name);
      if (d.bAdd) {
        walk(v, path).push(JSON.parse(d.bNew));
      } else {
        const keys = path.split("."),
          i = Number(keys.pop()),
          list = walk(v, keys.join("."));
        if (d.bDel) list.splice(i, 1);
        else {
          const j = i + Number(d.bDir);
          if (j < 0 || j >= list.length) return;
          list.splice(j, 0, list.splice(i, 1)[0]);
        }
        // Moving or removing a story part would break the "Then go to" links that point at it.
        if (path.includes(".nodes.") && keys[keys.length - 1] === "nodes")
          list.forEach((n) => n.choices?.forEach((c) => (c.next = null)));
      }
      write(name, v);
    } else return;
    blockBuilder();
    if (focus) $(focus)?.focus();
  });
}

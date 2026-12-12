import { adminPage } from "./pages.js";
import { S, esc, field } from "../core.js";
import { notFound } from "../pages/info.js";

export function editor(kind, id) {
  if (!S.admin) return adminPage();
  const a = S.admin,
    x = id === "new" ? {} : a[kind]?.find((x) => x.id === Number(id));
  if (!x) return notFound();
  let fields = "";
  if (kind === "lessons")
    fields =
      `${field("Lesson title", "title", "text", x.title || "", "required")}<label class="field">Category<select name="category_id">${a.categories.map((c) => `<option value="${c.id}" ${c.id === x.category_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` +
      `</label>` +
      `<label class="field">Difficulty<select name="difficulty">${["Beginner", "Intermediate", "Advanced"].map((d) => `<option ${x.difficulty === d ? "selected" : ""}>${d}</option>`).join("")}</select>` +
      `</label>${field("Estimated completion time (minutes)", "minutes", "number", x.minutes || 5, 'required min="1" max="180"')}<label class="field wide">Short description<textarea name="description" required>${esc(x.description || "")}</textarea>` +
      `</label>${field("Audience (for example: Teens 15 to 19)", "audience", "text", x.audience || "", 'maxlength="120"')}<div class="wide"><h2>Lesson steps</h2>` +
      `<p class="muted">Build the lesson one step at a time. Learners see one step per screen, with feedback on every check.</p>` +
      `<textarea name="blocks" hidden>${esc(x.blocks || "[]")}</textarea></div>` +
      `<div class="wide"><textarea name="objectives" hidden>${esc(x.objectives || "[]")}</textarea></div>` +
      `<div class="wide"><textarea name="vocabulary" hidden>${esc(x.vocabulary || "[]")}</textarea></div>` +
      `<div class="wide flex b-io"><button type="button" class="secondary" data-b-export>Export lesson JSON</button>` +
      `<label class="field">Import lesson JSON<input type="file" accept="application/json,.json" data-b-import></label></div>` +
      `<div class="wide"><h2>Single-page content</h2><p class="muted">Used only when the lesson has no steps.</p><label class="field">Lesson content</label><div class="toolbar">` +
      `<button type="button" data-insert="heading">Heading</button>` +
      `<button type="button" data-insert="bold">Bold</button>` +
      `<button type="button" data-insert="step">Numbered step</button>` +
      `<button type="button" data-insert="bullet">Bullet list</button>` +
      `<button type="button" data-insert="link">Link</button>` +
      `<button type="button" data-insert="image">Image</button>` +
      `<button type="button" data-insert="video">Video</button></div><label class="field">` +
      `<span class="muted">Use the toolbar to add formatting, links, images, and reviewed videos. Replace example addresses before publishing. Videos use youtube-nocookie.com/embed/ addresses.</span>` +
      `<textarea name="content" id="content-editor" style="min-height:300px">${esc(x.content || "## Quick explanation\n\n## Why it matters\n\n## Step by step\n\n1. ")}</textarea>` +
      `</label></div>` +
      `<label class="field wide">Real-life example<textarea name="example">${esc(x.example || "")}</textarea>` +
      `</label><div class="wide">` +
      `<label class="field">Quiz questions<textarea name="quiz" hidden>${esc(x.quiz || "[]")}</textarea>` +
      `</label><button class="secondary" type="button" data-add-quiz>+ Add quiz question</button>` +
      `<p class="muted">Add questions, write the answer options, and select the correct answer.</p>` +
      `</div>${field("Search keywords", "keywords", "text", x.keywords || "")}${field("Content date", "review_date", "date", x.review_date || "")}<label class="field wide">Reference URLs (one per line)<textarea name="sources">${esc(x.sources || "")}</textarea>` +
      `</label><label class="check-row wide">` +
      `<input name="needs_review" type="checkbox" ${x.needs_review !== 0 ? "checked" : ""}> Needs editorial review (do not claim expert review without evidence)</label>`;
  if (kind === "categories")
    fields =
      `${field("Category name", "name", "text", x.name || "", "required")}<label class="field">Icon<select name="icon">${["wallet", "chef", "home", "car", "shield", "briefcase", "learn", "tools"].map((i) => `<option ${i === x.icon ? "selected" : ""}>${i}</option>`).join("")}</select>` +
      `</label>` +
      `<label class="field wide">Description<textarea name="description" required>${esc(x.description || "")}</textarea>` +
      `</label>${field("Accent color", "color", "color", x.color || "#e9e5ff")}${field("Display order", "position", "number", x.position || 0, "required")}<label class="check-row wide">` +
      `<input type="checkbox" name="visible" ${x.visible !== 0 ? "checked" : ""}> Visible (uncheck to hide or archive this category)</label>`;
  if (kind === "recipes") fields = recipeEditor(x);
  if (kind === "paths")
    fields =
      `${field("Path name", "name", "text", x.name || "", "required")}<label class="field">Status<select name="status">${["draft", "published", "archived"].map((s) => `<option ${s === x.status ? "selected" : ""}>${s}</option>`).join("")}</select>` +
      `</label>` +
      `<label class="field wide">Description<textarea name="description" required>${esc(x.description || "")}</textarea>` +
      `</label>` +
      `<label class="field wide">Lessons in learning order<textarea name="lessons" hidden>${esc(x.lessons || "[]")}</textarea>` +
      `</label><div class="wide">` +
      `<p class="muted">Select lessons and arrange the steps in your learning path.</p></div>`;
  return (
    `<div class="layout"><div class="reader">` +
    `<a href="/admin/${kind === "paths" ? "learning-paths" : kind === "recipes" ? "tools" : kind}" class="text-link">← Back to ${kind}</a>` +
    `<h1>${id === "new" ? "Create" : "Edit"} ${kind === "lessons" ? "lesson" : kind === "categories" ? "category" : kind === "recipes" ? "recipe" : "learning path"}</h1>` +
    `<form id="editor-form" class="panel" data-kind="${kind}" data-id="${x.id || ""}">` +
    `<div class="form-grid">${fields}</div><div class="form-error" role="alert"></div>` +
    `<div class="flex">${kind === "lessons" ? '<button class="secondary" type="submit" data-status="draft">Save draft</button><button class="secondary" type="button" data-preview-lesson>Preview</button><button class="primary" type="submit" data-status="published">Publish</button>' : '<button class="primary" type="submit">Save changes</button>'}<a class="secondary" href="/admin/${kind === "paths" ? "learning-paths" : kind === "recipes" ? "tools" : kind}">Cancel</a>${x.id && kind !== "categories" && kind !== "recipes" ? '<button class="secondary" type="submit" data-status="archived">Archive</button>' : ""}</div>` +
    `</form></div></div>`
  );
}

function recipeEditor(x = {}) {
  return (
    `${field("Recipe name", "name", "text", x.name || "", "required")}<label class="field">Dietary classification<select name="dietary">${["vegetarian", "vegan", "no restriction"].map((v) => `<option ${v === x.dietary ? "selected" : ""}>${v}</option>`).join("")}</select>` +
    `</label>` +
    `<label class="field wide">Ingredients, portions, and allergen notes<textarea name="ingredients" required>${esc(x.ingredients || "")}</textarea>` +
    `</label>` +
    `<label class="field wide">Complete cooking and food safety instructions<textarea name="instructions" required>${esc(x.instructions || "")}</textarea>` +
    `</label>${field("Reliable reference URL", "source", "url", x.source || "", "required")}${field("Review date", "review_date", "date", x.review_date || "")}<label class="check-row wide">` +
    `<input type="checkbox" name="reviewed" ${x.reviewed ? "checked" : ""}> I have reviewed this recipe, including food safety and dietary classification. Publish it for meal planning.</label>` +
    `<p class="muted wide">Do not mark a recipe reviewed without completing an actual review. Uncheck to remove it from public meal planning.</p>`
  );
}

import { S, esc, field } from "../core.js";
import { loginPage } from "../pages/account.js";
import { notFound } from "../pages/info.js";

const adminSections = [
  "Dashboard",
  "Lessons",
  "Categories",
  "Learning Paths",
  "Tools",
  "Users",
  "Feedback",
  "Settings",
  "Activity",
];

export function adminPage(section = "dashboard") {
  const a = S.admin;
  if (!S.user || !["owner", "content"].includes(S.user.role))
    return S.user
      ? '<div class="layout"><div class="empty"><h1>Administrator access required.</h1><a href="/" class="button">Back home</a></div></div>'
      : loginPage(false, true);
  if (!a) return '<p class="loading">Loading your workspace…</p>';
  let content = "";
  if (section === "dashboard")
    content =
      `<span class="eyebrow">YOUR CONTENT WORKSPACE</span><h1>Welcome to How2 Admin</h1>` +
      `<p class="muted">A little knowledge, ready to make a big difference.</p>` +
      `<div class="stats"><div class="stat">` +
      `<strong>${a.lessons.filter((l) => l.status === "published").length}</strong>` +
      `<span>Published lessons</span></div><div class="stat">` +
      `<strong>${a.lessons.filter((l) => l.status === "draft").length}</strong>` +
      `<span>Draft lessons</span></div><div class="stat">` +
      `<strong>${a.feedback.filter((f) => f.status === "New").length}</strong>` +
      `<span>New submissions</span></div></div>` +
      `<p>${a.categories.length} categories · ${a.lessons.filter((l) => l.needs_review).length} lessons needing editorial review</p>` +
      `<a class="button" href="/admin/lessons/new">+ Add new lesson</a><section class="section">` +
      `<h2>Recently edited</h2>${adminTable(a.lessons.slice(0, 5), "lessons")}</section>`;
  if (section === "lessons")
    content =
      `<div class="section-head"><h1>Lessons</h1>` +
      `<a class="button" href="/admin/lessons/new">+ Add new lesson</a>` +
      `</div>${adminTable(a.lessons, "lessons")}`;
  if (section === "categories")
    content =
      `<div class="section-head"><h1>Categories</h1>` +
      `<a class="button" href="/admin/categories/new">+ Add category</a>` +
      `</div>${adminTable(a.categories, "categories")}`;
  if (section === "learning-paths")
    content =
      `<div class="section-head"><h1>Learning paths</h1>` +
      `<a class="button" href="/admin/paths/new">+ Add learning path</a>` +
      `</div>${adminTable(a.paths, "paths")}`;
  if (section === "tools")
    content =
      `<div class="section-head"><h1>Recipe library</h1>` +
      `<a href="/admin/recipes/new" class="button">+ Add recipe</a></div>` +
      `<p class="muted">Only recipes you actually review and publish are used by the meal planner. No current grocery prices are claimed.</p>${adminTable(a.recipes, "recipes")}`;
  if (section === "feedback")
    content = `<h1>Feedback & lesson requests</h1>${a.feedback.length ? `<div class="table-wrap"><table><thead><tr><th>Date / type</th><th>Message</th>` + `<th>Status</th></tr></thead>` + `<tbody>${a.feedback.map((f) => `<tr><td>${esc(f.date)}<br>${esc(f.type)}</td>` + `<td>${esc(f.message)}${f.lesson_id ? `<br>Lesson #${f.lesson_id}` : ""}</td><td>` + `<select data-feedback="${f.id}" aria-label="Status for feedback ${f.id}">${["New", "Under Review", "Planned", "Resolved", "Archived"].map((x) => `<option ${x === f.status ? "selected" : ""}>${x}</option>`).join("")}</select>` + `</td></tr>`).join("")}</tbody>` + `</table></div>` : '<p class="empty">No feedback submitted yet.</p>'}`;
  if (section === "users")
    content = `<h1>People & permissions</h1>${
      S.user.role === "owner"
        ? `<p class="muted">Users register individually. Grant Content Admin to your partner’s account, or use the secure create-admin command. No shared passwords.</p>` +
          `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr>` +
          `</thead>` +
          `<tbody>${a.users
            .map(
              (u) =>
                `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>` +
                `<select data-role="${u.id}" aria-label="Role for ${esc(u.name)}">${[
                  ["user", "Learner"],
                  ["content", "Content Admin"],
                  ["owner", "Owner Admin"],
                ]
                  .map(
                    ([v, l]) =>
                      `<option value="${v}" ${u.role === v ? "selected" : ""}>${l}</option>`,
                  )
                  .join("")}</select>` +
                `</td></tr>`,
            )
            .join("")}</tbody>` +
          `</table></div>`
        : '<p class="empty">Only the owner can manage account permissions.</p>'
    }`;
  if (section === "activity")
    content = `<h1>Activity log</h1>${a.activity.length ? `<div class="table-wrap"><table><thead><tr><th>When</th><th>Action</th>` + `<th>Administrator</th></tr></thead>` + `<tbody>${a.activity.map((x) => `<tr><td>${esc(x.date)}</td><td>${esc(x.action)}</td>` + `<td>${esc(x.name || "Deleted account")}</td></tr>`).join("")}</tbody>` + `</table></div>` : '<p class="empty">Content changes will appear here.</p>'}`;
  if (section === "settings") {
    const s = a.settings;
    content =
      `<h1>Homepage editor</h1>` +
      `<p class="muted">Preview your changes, then publish them to the homepage immediately.</p>` +
      `<form id="settings-form" class="panel">${field("Homepage headline", "headline", "text", s.headline, "required")}${field("Homepage description", "description", "text", s.description, "required")}${field("Primary brand color", "primary", "color", s.primary)}${field("Announcement (leave blank to hide)", "announcement", "text", s.announcement)}${field("Homepage image URL (optional HTTPS address)", "image_url", "url", s.image_url || "")}${field("Homepage image description", "image_alt", "text", s.image_alt || "")}<fieldset class="field">` +
      `<legend>Featured lessons</legend>${a.lessons
        .filter((l) => l.status === "published")
        .map(
          (l) =>
            `<label class="check-row">` +
            `<input type="checkbox" name="featured" value="${l.id}" ${(s.featured || []).includes(l.id) ? "checked" : ""}>${esc(l.title)}</label>`,
        )
        .join("")}</fieldset>` +
      `<fieldset class="field">` +
      `<legend>Recommended learning paths</legend>${a.paths
        .filter((p) => p.status === "published")
        .map(
          (p) =>
            `<label class="check-row">` +
            `<input type="checkbox" name="recommended_paths" value="${p.id}" ${(s.recommended_paths || []).includes(p.id) ? "checked" : ""}>${esc(p.name)}</label>`,
        )
        .join(
          "",
        )}</fieldset>${field("Homepage button label", "button_label", "text", s.button_label || "Explore all lessons")}<label class="field">Button destination<select name="button_destination">${["/learn", "/tools", "/onboarding", "/progress"].map((x) => `<option ${s.button_destination === x ? "selected" : ""}>${x}</option>`).join("")}</select>` +
      `</label>` +
      `<p class="muted">Change category order, icons, and accent colors in Categories. Provide an optional image URL and descriptive alternative text. Images should be licensed for your use.</p>` +
      `<div class="flex">` +
      `<button type="button" class="secondary" data-preview-settings>Preview</button>` +
      `<button class="primary">Publish homepage</button></div>` +
      `<div class="form-error" role="alert"></div></form>`;
  }
  return (
    `<div class="layout"><div class="admin-shell">` +
    `<aside class="admin-nav" aria-label="Admin navigation">${adminSections
      .map((t) => {
        const slug = t.toLowerCase().replaceAll(" ", "-");
        return `<a href="/admin/${slug}" class="${slug === section ? "active" : ""}">${t}</a>`;
      })
      .join("")}<a href="/tools">Public tools ↗</a>` +
    `<a href="/">Back to How2 ↗</a></aside>` +
    `<section class="admin-main">${content || notFound()}</section></div></div>`
  );
}

function adminTable(items, kind) {
  return (
    `<div class="table-wrap"><table><thead><tr><th>ID / title</th>` +
    `<th>${kind === "categories" ? "Visibility" : "Status"}</th><th>Action</th></tr></thead>` +
    `<tbody>${items.map((x) => `<tr><td><span class="muted">#${x.id}</span> ${esc(x.title || x.name)}</td><td>` + `<span class="badge">${esc(x.status || (x.visible ? "Visible" : "Hidden"))}</span></td><td>` + `<a class="text-link" href="/admin/${kind}/${x.id}">Edit ↗</a></td></tr>`).join("")}</tbody>` +
    `</table></div>`
  );
}

import { blockLessonBody, lessonBlocks, mountPreview } from "./lessons/player.js";
import { $, S, api, esc, field, formData, go, modal, refresh, safeURL, toast } from "./core.js";
import { formatContent } from "./lessons/format.js";
import { filterLessons } from "./pages/library.js";
import { render } from "./router.js";
import { calculate } from "./tools/calculators.js";

export function bindAppEvents() {
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("a");
    if (
      a &&
      a.origin === location.origin &&
      a.target !== "_blank" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      a.getAttribute("href")?.startsWith("/")
    ) {
      e.preventDefault();
      go(a.pathname + a.search);
      return;
    }
    const b = e.target.closest("button");
    if (!b) return;
    try {
      if (b.hasAttribute("data-close")) $("#modal").close();
      if (b.hasAttribute("data-print")) window.print();
      if (b.dataset.save) {
        if (!S.user) {
          go("/login");
          toast("Sign in to save your lessons.");
          return;
        }
        const id = Number(b.dataset.save);
        await api(`lesson/${id}/save`, "POST", { saved: !S.saved.includes(id) });
        await refresh();
        render();
      }
      if (b.dataset.complete) {
        if (!S.user) {
          go("/login");
          toast("Sign in to keep your progress.");
          return;
        }
        await api(`lesson/${b.dataset.complete}/progress`, "POST", {
          completed: b.dataset.done !== "true",
        });
        await refresh();
        render();
        toast(
          b.dataset.done === "true"
            ? "Lesson marked incomplete."
            : "One more skill in your toolkit. Lesson complete!",
        );
      }
      if (b.dataset.path) {
        await api("path/" + b.dataset.path, "POST", { state: b.dataset.state });
        await refresh();
        render();
      }
      if (b.hasAttribute("data-logout")) {
        await api("logout", "POST", {});
        S.user = null;
        const s = await api("session");
        S.csrf = s.csrf;
        await refresh();
        go("/");
      }
      if (b.hasAttribute("data-delete-account"))
        modal(
          `<h2>Delete your account?</h2>` +
            `<p>This permanently removes your account, saved lessons, and progress.</p>` +
            `<form id="delete-form">${field("Confirm your current password", "current_password", "password", "", "required")}<button class="primary">Delete my account</button>` +
            `<div class="form-error" role="alert"></div></form>`,
        );
      if (b.dataset.insert) {
        const el = $("#content-editor"),
          v = {
            heading: "\n\n## New heading\n",
            bold: "**important text**",
            step: "\n\n1. Your next step.",
            bullet: "\n\n- First item\n- Second item",
            link: "[Link text](https://example.com)",
            image: "![Describe the image](https://example.com/image.jpg)",
            video: "\n\n@video https://www.youtube-nocookie.com/embed/VIDEO_ID",
          }[b.dataset.insert];
        el.setRangeText(v, el.selectionStart, el.selectionEnd, "end");
        el.focus();
      }
      if (b.hasAttribute("data-add-quiz")) {
        const el = $('[name="quiz"]');
        let qs;
        try {
          qs = JSON.parse(el.value);
        } catch {
          throw Error("Correct the existing quiz JSON first.");
        }
        qs.push({
          question: "Your question",
          options: ["First option", "Second option"],
          answer: 0,
          explanation: "Explain why this answer is correct.",
        });
        el.value = JSON.stringify(qs, null, 2);
      }
      if (b.hasAttribute("data-preview-lesson")) {
        const d = formData($("#editor-form"));
        if (lessonBlocks(d).length) {
          // Preview steps exactly as a learner sees them, including drafts; nothing is saved.
          modal(
            `<span class="eyebrow">UNPUBLISHED PREVIEW</span><h2>${esc(d.title)}</h2>` +
              `<p>${esc(d.description)}</p>${blockLessonBody(d, "player-preview")}`,
          );
          mountPreview(d, $("#player-preview"));
          return;
        }
        modal(
          `<span class="eyebrow">UNPUBLISHED PREVIEW</span><h2>${esc(d.title)}</h2>` +
            `<p>${esc(d.description)}</p>${formatContent(d.content)}<div class="example">${esc(d.example)}</div>`,
        );
      }
      if (b.hasAttribute("data-preview-settings")) {
        const d = formData($("#settings-form"));
        modal(
          `<span class="eyebrow">HOMEPAGE PREVIEW</span><h2>${esc(d.headline)}</h2>` +
            `<p>${esc(d.description)}</p>${d.announcement ? `<p class="notice">${esc(d.announcement)}</p>` : ""}<p>Featured lesson IDs: ${esc(new FormData($("#settings-form")).getAll("featured").join(", "))}</p>` +
            `<p>Primary color: ${esc(d.primary)}</p>`,
        );
      }
    } catch (err) {
      toast(err.message);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.closest(".calc")) calculate(e.target.closest(".calc"));
    if (e.target.id === "search" && $("#results")) filterLessons();
  });
  document.addEventListener("change", async (e) => {
    if (e.target.closest(".filters")) filterLessons();
    try {
      if (e.target.dataset.feedback) {
        await api("admin/feedback", "POST", {
          id: Number(e.target.dataset.feedback),
          status: e.target.value,
        });
        toast("Feedback updated.");
      }
      if (e.target.dataset.role) {
        if (!confirm("Change this account’s permissions?")) {
          render();
          return;
        }
        await api("admin/users", "POST", {
          id: Number(e.target.dataset.role),
          role: e.target.value,
        });
        toast("Permissions updated.");
      }
    } catch (err) {
      toast(err.message);
      render();
    }
  });
  document.addEventListener("submit", async (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    e.preventDefault();
    const errBox = f.querySelector(".form-error");
    if (errBox) errBox.innerHTML = "";
    try {
      if (f.id === "search-form") {
        if ($("#results")) {
          filterLessons();
          history.replaceState({}, "", "/learn?q=" + encodeURIComponent($("#search").value));
        } else go("/learn?q=" + encodeURIComponent($("#search").value));
        return;
      }
      if (f.classList.contains("calc")) return;
      if (f.classList.contains("quiz")) {
        const l = S.lessons.find((l) => l.id === Number(f.dataset.lesson)),
          q = JSON.parse(l.quiz)[Number(f.dataset.quiz)],
          answer = Number(new FormData(f).get("answer"));
        f.querySelector("output").textContent =
          (answer === q.answer ? "That’s right! " : "Not quite. ") + q.explanation;
        return;
      }
      const d = formData(f);
      if (f.id === "auth-form") {
        const s = await api("auth/" + f.dataset.mode, "POST", d);
        S.user = s.user;
        S.csrf = s.csrf;
        await refresh();
        if (f.dataset.admin === "true" && !["owner", "content"].includes(S.user.role)) {
          go("/");
          toast("Signed in as a learner. Administrator permission is required for the dashboard.");
        } else
          go(
            f.dataset.admin === "true"
              ? "/admin"
              : f.dataset.mode === "signup"
                ? "/onboarding"
                : "/progress",
          );
      }
      if (f.id === "feedback-form") {
        d.lesson_id = d.lesson_id ? Number(d.lesson_id) : null;
        await api("feedback", "POST", d);
        f.reset();
        toast("Thank you. Your message is in the admin feedback inbox.");
      }
      if (f.id === "onboarding-form") {
        if (S.user) {
          await api("profile", "PUT", { preferences: d });
          const s = await api("session");
          S.user = s.user;
        }
        go("/category/" + d.interest);
        toast(
          S.user
            ? "Your preferences have been saved."
            : "Here’s a place to start. Sign up if you’d like to keep your preferences.",
        );
      }
      if (f.id === "profile-form" || f.id === "password-form") {
        await api("profile", "PUT", d);
        const s = await api("session");
        S.user = s.user;
        toast("Account updated.");
        render();
      }
      if (f.id === "delete-form") {
        await api("profile", "DELETE", d);
        $("#modal").close();
        S.user = null;
        const s = await api("session");
        S.csrf = s.csrf;
        await refresh();
        go("/");
        toast("Your account and learning records have been deleted.");
      }
      if (f.id === "settings-form") {
        d.featured = new FormData(f).getAll("featured").map(Number);
        d.recommended_paths = new FormData(f).getAll("recommended_paths").map(Number);
        if (d.image_url && !safeURL(d.image_url)) throw Error("Use a valid HTTPS image address.");
        if (d.image_url && !d.image_alt.trim())
          throw Error("Describe the image for screen readers.");
        if (
          d.featured.some(
            (id) => !S.admin.lessons.some((l) => l.id === id && l.status === "published"),
          )
        )
          throw Error("Featured IDs must refer to published lessons.");
        await api("admin/settings", "POST", d);
        await refresh();
        toast("Homepage published.");
        render();
      }
      if (f.id === "editor-form") {
        const kind = f.dataset.kind;
        if (f.dataset.id) d.id = Number(f.dataset.id);
        if (kind === "lessons") {
          d.category_id = Number(d.category_id);
          d.minutes = Number(d.minutes);
          d.needs_review = f.elements.needs_review.checked ? 1 : 0;
          d.status = e.submitter?.dataset.status || "draft";
          JSON.parse(d.quiz);
        }
        if (kind === "recipes") d.reviewed = f.elements.reviewed.checked ? 1 : 0;
        if (kind === "categories") {
          d.position = Number(d.position);
          d.visible = f.elements.visible.checked ? 1 : 0;
        }
        if (kind === "paths" && e.submitter?.dataset.status) d.status = e.submitter.dataset.status;
        if (
          d.status === "archived" &&
          !confirm(
            "Archive this content? It will be hidden publicly and can be restored from this editor.",
          )
        )
          return;
        await api("admin/" + kind, "POST", d);
        await refresh();
        toast(d.status === "published" ? "Published. Your changes are live." : "Changes saved.");
        go("/admin/" + (kind === "paths" ? "learning-paths" : kind === "recipes" ? "tools" : kind));
      }
    } catch (err) {
      if (errBox) errBox.innerHTML = `<p class="error">${esc(err.message)}</p>`;
      else toast(err.message);
    }
  });
  window.addEventListener("popstate", render);
}

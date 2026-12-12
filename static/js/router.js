import { blockBuilder } from "./admin/blocks-editor.js";
import { pathBuilder, quizBuilder } from "./admin/builders.js";
import { editor } from "./admin/editor.js";
import { adminPage } from "./admin/pages.js";
import { $, S, api, icon, toast } from "./core.js";
import { chrome } from "./layout.js";
import { feedbackPage, loginPage, onboarding, profilePage } from "./pages/account.js";
import { home } from "./pages/home.js";
import { info, infoPage, notFound } from "./pages/info.js";
import { progressPage, savedPage } from "./pages/learner.js";
import { lessonPage } from "./pages/lesson.js";
import { teachPage } from "./pages/teach.js";
import { filterLessons, libraryPage } from "./pages/library.js";
import { mountPlayer } from "./lessons/player.js";
import { calculate, loadSaved, toolsPage } from "./tools/calculators.js";

let renderVersion = 0;

export async function render() {
  const version = ++renderVersion;
  chrome();
  const path = location.pathname,
    parts = path.split("/").filter(Boolean);
  let content = "";
  if (
    parts[0] === "admin" &&
    parts[1] !== "login" &&
    S.user &&
    ["owner", "content"].includes(S.user.role)
  ) {
    try {
      S.admin = await api("admin");
    } catch (e) {
      toast(e.message);
    }
    if (version !== renderVersion) return;
  }
  if (path === "/") content = home();
  else if (path === "/learn" || parts[0] === "category")
    content = libraryPage(parts[0] === "category" ? Number(parts[1]) : null);
  else if (parts[0] === "lesson" && parts[2] === "teach") content = teachPage(Number(parts[1]));
  else if (parts[0] === "lesson") content = lessonPage(Number(parts[1]));
  else if (path === "/saved") content = savedPage();
  else if (path === "/progress") content = progressPage();
  else if (parts[0] === "tools") content = toolsPage(parts[1]);
  else if (path === "/login" || path === "/signup") content = loginPage(path === "/signup");
  else if (path === "/onboarding") content = onboarding();
  else if (path === "/profile") content = profilePage();
  else if (path === "/suggest") content = feedbackPage();
  else if (path === "/admin/login") content = loginPage(false, true);
  else if (parts[0] === "admin") {
    content =
      parts.length === 3 && ["lessons", "categories", "paths", "recipes"].includes(parts[1])
        ? editor(parts[1], parts[2])
        : adminPage(parts[1] || "dashboard");
  } else if (info[parts[0]]) content = infoPage(parts[0]);
  else content = notFound();
  $("#main").innerHTML = content.replaceAll("↗", icon("arrow"));
  document.title = ($("#main h1")?.textContent || "Life, figured out.") + " — How2";
  if ($("#results")) filterLessons();
  document.querySelectorAll(".calc").forEach(calculate);
  loadSaved();
  quizBuilder();
  pathBuilder();
  blockBuilder();
  mountPlayer();
  if (new URLSearchParams(location.search).get("focus") === "search") $("#search")?.focus();
  if (parts[0] === "lesson" && parts.length === 2 && S.user) {
    const id = Number(parts[1]);
    if (S.lessons.some((l) => l.id === id) && !S.progress.some((p) => p.lesson_id === id)) {
      try {
        await api(`lesson/${id}/progress`, "POST", { completed: false });
        const l = await api("library");
        S.progress = l.progress;
      } catch (e) {
        toast(e.message);
      }
    }
  }
}

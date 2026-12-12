import { S, esc } from "../core.js";
import { card } from "../lessons/cards.js";
import { recent } from "./home.js";

export function savedPage() {
  const ls = S.lessons.filter((l) => S.saved.includes(l.id));
  return (
    `<div class="layout"><div class="page-head"><h1>Your little library</h1>` +
    `<p>Good advice, kept close. Find your saved lessons here.</p>` +
    `</div>${
      !S.user
        ? authPrompt("Sign in to keep your saved lessons in one place.")
        : ls.length
          ? S.categories
              .map((c) => {
                const group = ls.filter((l) => l.category_id === c.id);
                return group.length
                  ? `<section class="section"><h2>${esc(c.name)}</h2>` +
                      `<div class="lesson-grid">${group.map(card).join("")}</div></section>`
                  : "";
              })
              .join("")
          : '<div class="empty"><h2>Nothing saved yet.</h2><p>Explore lessons and bookmark anything you want to revisit.</p><a class="button" href="/learn">Explore lessons</a></div>'
    }</div>`
  );
}

function authPrompt(msg) {
  return (
    `<div class="empty"><h2>Make your learning your own.</h2><p>${esc(msg)}</p>` +
    `<a class="button" href="/login">Log in / Sign up</a></div>`
  );
}

export function progressPage() {
  if (!S.user)
    return (
      `<div class="layout"><div class="page-head"><h1>My progress</h1>` +
      `</div>${authPrompt("Create a free account to track the steps you take.")}</div>`
    );
  const valid = S.progress.filter((p) => S.lessons.some((l) => l.id === p.lesson_id)),
    completed = valid.filter((p) => p.completed).length,
    cats = new Set(valid.map((p) => S.lessons.find((l) => l.id === p.lesson_id).category_id));
  let prefs = {};
  try {
    prefs = JSON.parse(S.user.preferences);
  } catch {}
  return (
    `<div class="layout"><div class="page-head"><span class="eyebrow">ONE STEP AT A TIME</span>` +
    `<h1>Look how far you're going, ${esc(S.user.name)}.</h1>` +
    `<p>Your pace. Your goals. Every small step counts.</p></div><div class="stats">` +
    `<div class="stat"><strong>${completed}</strong><span>Lessons completed</span></div>` +
    `<div class="stat"><strong>${valid.length - completed}</strong><span>In progress</span></div>` +
    `<div class="stat"><strong>${cats.size}</strong><span>Categories explored</span></div>` +
    `</div>${prefs.goal ? `<p class="example">Your goal: ${esc(prefs.goal)}</p>` : ""}${recent()}<section class="section">` +
    `<h2>Your learning paths</h2>` +
    `<p class="muted">A little structure for your next chapter.</p>${S.paths
      .map((p) => {
        const ids = JSON.parse(p.lessons).filter((id) => S.lessons.some((l) => l.id === id)),
          count = ids.filter((id) =>
            S.progress.some((x) => x.lesson_id === id && x.completed),
          ).length,
          state = S.userPaths.find((x) => x.path_id === p.id)?.state;
        return (
          `<article class="path"><div class="flex">` +
          `<h3>${esc(p.name)}</h3>${state ? `<span class="badge">${state === "paused" ? "Paused" : "Active"}</span>` : ""}</div>` +
          `<p class="muted">${esc(p.description)}</p>` +
          `<progress value="${count}" max="${Math.max(ids.length, 1)}" aria-label="${esc(p.name)} completion">` +
          `</progress><p class="muted">${count} of ${ids.length} lessons complete</p>` +
          `<ol>${ids
            .map((id) => {
              const l = S.lessons.find((l) => l.id === id);
              return (
                `<li>` +
                `<a href="/lesson/${id}">${esc(l.title)}</a> ${S.progress.some((x) => x.lesson_id === id && x.completed) ? "✓" : ""}</li>`
              );
            })
            .join("")}</ol>` +
          `<button class="secondary" data-path="${p.id}" data-state="${state === "active" ? "paused" : "active"}">${state === "active" ? "Pause path" : state === "paused" ? "Resume path" : "Start path"}</button>` +
          `</article>`
        );
      })
      .join(
        "",
      )}</section>${completed ? `<p class="example">${completed >= 5 ? "✦ Five lessons completed. A solid foundation!" : "✦ First steps taken. You completed your first lesson!"}</p>` : ""}<a class="text-link" href="/onboarding">Update my learning goals ↗</a>` +
    `<section class="section"><h2>Completed lessons</h2>` +
    `<div class="lesson-grid">${
      valid
        .filter((p) => p.completed)
        .map((p) => card(S.lessons.find((l) => l.id === p.lesson_id)))
        .join("") ||
      '<p class="muted">Your completed lessons will appear here when you mark them complete.</p>'
    }</div>` +
    `</section></div>`
  );
}

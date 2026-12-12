import { S, esc, icon, safeURL } from "../core.js";
import { card, catCards, searchForm } from "../lessons/cards.js";

export function home() {
  const f = Array.isArray(S.settings.featured) ? S.settings.featured : [];
  const lessons = f.map((id) => S.lessons.find((l) => l.id === Number(id))).filter(Boolean);
  return (
    `${S.settings.announcement ? `<div class="notice">${esc(S.settings.announcement)}</div>` : ""}<div class="layout">` +
    `<section class="hero"><div>` +
    `<div class="eyebrow">A little learning. A lot more living.</div>` +
    `<h1>${esc(S.settings.headline).replace("learn today?", "<em>learn today?</em>")}</h1>` +
    `<p>${esc(S.settings.description)}</p>${searchForm()}<div class="hero-note">${icon("check")} Real-life skills. At your pace. Always free to explore.</div>` +
    `</div>` +
    `<div class="illustration" role="img" aria-label="An illustrated guidebook to everyday life skills">${S.settings.image_url && safeURL(S.settings.image_url) ? `<img class="homepage-image" src="${esc(safeURL(S.settings.image_url))}" alt="${esc(S.settings.image_alt || "")}">` : '<div class="orb"></div>'}<span class="spark">✳</span>` +
    `<div class="book"><small>THE UNOFFICIAL GUIDE TO</small>` +
    `<strong>life,<br>figured<br>out.</strong><p>A little help from how2 ↗</p></div>` +
    `<div class="float-card one">${icon("wallet")}Money confidence</div>` +
    `<div class="float-card two">${icon("chef")}Your first real meal</div>` +
    `<span class="spark b">✧</span></div></section><section class="section">` +
    `<div class="section-head"><div><h2>Big life stuff. Small, simple steps.</h2>` +
    `<p>Pick a skill. Build your confidence. You've got this.</p></div>` +
    `<a href="/learn" class="text-link">Explore all categories ↗</a>` +
    `</div>${catCards()}</section><section class="section"><div class="section-head"><div>` +
    `<h2>Start with the essentials</h2><p>A few good places to begin your next chapter.</p>` +
    `</div>` +
    `<a href="${["/learn", "/tools", "/onboarding", "/progress"].includes(S.settings.button_destination) ? S.settings.button_destination : "/learn"}" class="text-link">${esc(S.settings.button_label || "View all lessons")} ↗</a>` +
    `</div><div class="lesson-grid">${lessons.map(card).join("")}</div></section>` +
    `<section class="journey"><div class="journey-icon">✳</div><div>` +
    `<span class="eyebrow">YOUR LIFE. YOUR LEARNING.</span>` +
    `<h2>${S.user ? "Continue your journey" : "Let's find out what you want to learn."}</h2>` +
    `<p>${S.user ? "Pick up where you left off, or take one small step toward a new goal." : "A first paycheck? A place of your own? Start with what matters to you."}</p>` +
    `</div>` +
    `<a class="button" href="${S.user ? "/progress" : "/onboarding"}">${S.user ? "My progress" : "Find my starting point"} ${icon("arrow")}</a>` +
    `</section>${S.user ? recent() : ""}${recommendedPaths()}</div>`
  );
}

export function recent() {
  const items = S.progress
    .filter((p) => !p.completed)
    .map((p) => S.lessons.find((l) => l.id === p.lesson_id))
    .filter(Boolean)
    .slice(0, 3);
  return items.length
    ? `<section class="section"><h2>Pick up where you left off</h2>` +
        `<div class="lesson-grid">${items.map(card).join("")}</div></section>`
    : "";
}

function recommendedPaths() {
  const selected = (S.settings.recommended_paths || [])
    .map((id) => S.paths.find((p) => p.id === id))
    .filter(Boolean);
  return selected.length
    ? `<section class="section">` +
        `<h2>A path to your next chapter</h2>${selected.map((p) => `<article class="path"><h3>${esc(p.name)}</h3><p class="muted">${esc(p.description)}</p>` + `<a href="/progress" class="text-link">Explore this learning path →</a></article>`).join("")}</section>`
    : "";
}

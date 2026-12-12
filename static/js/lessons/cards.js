import { S, category, esc, icon } from "../core.js";

export function catCards() {
  return `<div class="category-grid">${S.categories.map((c) => `<a href="/category/${c.id}" class="category">` + `<span class="cat-icon" style="background:${/^#[\da-f]{6}$/i.test(c.color) ? c.color : "#e8eee1"}">${icon(c.icon)}</span>` + `<div><h3>${esc(c.name)}</h3><p>${esc(c.description)}</p></div><span class="arrow">↗</span>` + `</a>`).join("")}</div>`;
}

export function card(l) {
  const c = category(l.category_id);
  return (
    `<article class="lesson-card">` +
    `<a href="/lesson/${l.id}" class="lesson-art" style="background:${/^#[\da-f]{6}$/i.test(c.color) ? c.color : "#e8eee1"}" aria-label="Read ${esc(l.title)}">` +
    `<span class="art-label">THE EVERYDAY ESSENTIALS</span>${icon(c.icon)}</a>` +
    `<div class="card-content"><span class="tag">${esc(c.name)}</span><h3>` +
    `<a href="/lesson/${l.id}">${esc(l.title)}</a></h3><p>${esc(l.description)}</p>` +
    `<div class="meta"><span>${icon("clock")}${l.minutes} min</span>` +
    `<span>◒ &nbsp;${esc(l.difficulty)}</span></div><div class="card-bottom">` +
    `<a href="/lesson/${l.id}">Start learning &nbsp; ↗</a>` +
    `<button class="icon-btn ${S.saved.includes(l.id) ? "saved" : ""}" data-save="${l.id}" aria-label="${S.saved.includes(l.id) ? "Unsave" : "Save"} ${esc(l.title)}" aria-pressed="${S.saved.includes(l.id)}">${icon("saved")}</button>` +
    `</div></div></article>`
  );
}

export function searchForm(value = "") {
  return (
    `<form id="search-form" class="search" role="search">${icon("search")}<input id="search" name="q" aria-label="Search lessons" placeholder="How do I budget, cook, fix something...?" value="${esc(value)}">` +
    `<button class="button" type="submit">Search ${icon("arrow")}</button></form>`
  );
}

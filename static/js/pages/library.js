import { $, S, category, esc, icon } from "../core.js";
import { card, searchForm } from "../lessons/cards.js";

export function libraryPage(catId) {
  const c = catId ? category(catId) : null;
  return (
    `<div class="layout"><div class="page-head">` +
    `<span class="eyebrow">A little know-how goes a long way</span>` +
    `<h1>${c ? esc(c.name) : "Explore life skills"}</h1>` +
    `<p>${c ? esc(c.description) : "Useful lessons for whatever life has in store."}</p>` +
    `</div>${searchForm(new URLSearchParams(location.search).get("q") || "")}<div class="filters">` +
    `<select id="category-filter" aria-label="Filter by category">` +
    `<option value="">All categories</option>${S.categories.map((x) => `<option value="${x.id}" ${x.id === catId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` +
    `<select id="difficulty-filter" aria-label="Filter by difficulty">` +
    `<option value="">All levels</option><option>Beginner</option><option>Intermediate</option>` +
    `<option>Advanced</option></select>` +
    `<select id="duration-filter" aria-label="Filter by duration">` +
    `<option value="">Any length</option><option value="10">10 minutes or less</option>` +
    `<option value="20">20 minutes or less</option></select>` +
    `<select id="sort-filter" aria-label="Sort lessons">` +
    `<option value="default">Essentials first</option>` +
    `<option value="recent">Recently added</option>` +
    `<option value="short">Shortest first</option></select></div>` +
    `<p id="result-count" class="muted"></p><div id="results" class="lesson-grid mb">` +
    `</div>${c ? `<section class="section"><h2>Put it into practice</h2>` + `<p>Turn what you've learned into a plan with a practical tool.</p>` + `<a class="button" href="/tools">Explore tools ${icon("arrow")}</a></section>` : ""}</div>`
  );
}

export function filterLessons() {
  let q = $("#search")?.value.toLowerCase().trim() || "",
    cat = $("#category-filter")?.value || "",
    dif = $("#difficulty-filter")?.value || "",
    dur = Number($("#duration-filter")?.value || 0);
  let ls = S.lessons.filter(
    (l) =>
      (!q ||
        `${l.title} ${l.description} ${l.keywords} ${category(l.category_id).name}`
          .toLowerCase()
          .includes(q)) &&
      (!cat || l.category_id === Number(cat)) &&
      (!dif || l.difficulty === dif) &&
      (!dur || l.minutes <= dur),
  );
  if ($("#sort-filter")?.value === "recent") ls.sort((a, b) => b.id - a.id);
  if ($("#sort-filter")?.value === "short") ls.sort((a, b) => a.minutes - b.minutes);
  $("#result-count").textContent = `${ls.length} lesson${ls.length === 1 ? "" : "s"}`;
  $("#results").innerHTML = ls.length
    ? ls.map(card).join("")
    : `<div class="empty wide"><h2>We couldn't find that lesson yet.</h2>` +
      `<p>Want to suggest it?</p><a class="button" href="/suggest">Suggest a lesson</a></div>`;
}

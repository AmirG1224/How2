import { $, S, icon } from "./core.js";

const navs = [
  ["/", "home", "Home"],
  ["/learn", "learn", "Learn"],
  ["/progress", "progress", "My Progress"],
  ["/saved", "saved", "Saved"],
  ["/tools", "tools", "Tools"],
];

export function chrome() {
  const path = location.pathname;
  const links = navs
    .map(
      ([url, ic, label]) => `<a href="${url}" class="${path === url ? "active" : ""}">${label}</a>`,
    )
    .join("");
  $("#header").innerHTML =
    `<a href="/" class="brand" aria-label="How2 home"><span>h₂</span>how<em>2</em></a>` +
    `<nav aria-label="Main navigation">${links}</nav><div class="header-actions">` +
    `<a href="/learn?focus=search" class="icon-btn search-action" aria-label="Search lessons">${icon("search")}</a>${S.user ? `<a class="icon-btn" href="/profile" aria-label="Your profile">${icon("user")}</a>${["owner", "content"].includes(S.user.role) ? '<a class="text-link" href="/admin">Admin</a>' : ""}` : '<a href="/login" class="button">Log in / Sign up ' + icon("arrow") + "</a>"}</div>`;
  $("#footer").innerHTML =
    `<div><a href="/" class="brand">how<em>2</em></a>` +
    `<p>Life doesn't come with instructions. Now it does.</p></div>` +
    `<div class="links">${[
      ["About How2", "about"],
      ["Contact", "contact"],
      ["Privacy", "privacy"],
      ["Terms", "terms"],
      ["Help Center", "help"],
    ]
      .map(([a, b]) => `<a href="/${b}">${a}</a>`)
      .join("")}<a href="/suggest">Suggest a Lesson</a>` +
    `<a href="/admin/login">Admin</a></div>` +
    `<div class="bottom-nav" aria-label="Mobile navigation">${navs.map(([u, i, l]) => `<a href="${u}" class="${path === u ? "active" : ""}">${icon(i)}${l}</a>`).join("")}</div>`;
}

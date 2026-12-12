import { render } from "./router.js";

export const $ = (s) => document.querySelector(s);

export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const shapes = {
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3z",
  learn: "M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15",
  progress: "M4 20V12m8 8V4m8 16V8",
  saved: "M6 3h12v18l-6-4-6 4z",
  tools: "m14 6 4 4M5 20l-2-2 9-9a6 6 0 0 1 8-7l-4 4 2 2 4-4a6 6 0 0 1-7 8z",
  wallet: "M3 6h17v14H3z M3 6l14-3v3 M15 11h6v5h-6z M17 13h1",
  chef: "M6 12C-1 11 2 3 7 5c1-5 9-5 10 0 5-2 8 6 1 7v9H6z M6 17h12",
  car: "m4 8 2-5h12l2 5 M3 8h18v10H3z M6 18v3m12-3v3 M6 12h2m8 0h2",
  shield: "M12 2 3 6v6c0 6 9 10 9 10s9-4 9-10V6z m-5 10 3 3 6-6",
  briefcase: "M3 7h18v14H3z M8 7V3h8v4 M3 12c6 4 12 4 18 0 M10 13h4v4h-4z",
  search: "m16 16 5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  clock: "M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  check: "m5 12 4 4L19 6",
  user: "M20 21v-3c0-5-16-5-16 0v3 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  sun: "M12 3v2m0 14v2M3 12h2m14 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
};

export const icon = (name, cls = "") =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">` +
  `<path d="${shapes[name] || shapes.learn}"/></svg>`;

export let S = {
  user: null,
  csrf: "",
  categories: [],
  lessons: [],
  paths: [],
  settings: {},
  saved: [],
  progress: [],
  userPaths: [],
  admin: null,
};

export async function api(url, method = "GET", body) {
  const r = await fetch("/api/" + url, {
    method,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": S.csrf },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let d;
  try {
    d = await r.json();
  } catch {
    throw Error("The server could not complete this request.");
  }
  if (!r.ok) throw Error(d.error || "Something went wrong. Please try again.");
  return d;
}

export function toast(t) {
  const el = $("#toast");
  el.textContent = t;
  el.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.style.display = "none"), 4500);
}

export async function refresh() {
  const c = await api("catalog");
  Object.assign(S, c);
  if (S.user) {
    const l = await api("library");
    S.saved = l.saved.map((x) => x.lesson_id);
    S.progress = l.progress;
    S.userPaths = l.paths;
  } else {
    S.saved = [];
    S.progress = [];
    S.userPaths = [];
  }
  document.documentElement.style.setProperty(
    "--primary",
    /^#[a-f\d]{6}$/i.test(S.settings.primary) ? S.settings.primary : "#4f46e5",
  );
}

export function go(path) {
  history.pushState({}, "", path);
  render();
  window.scrollTo(0, 0);
}

export function safeURL(value) {
  try {
    const u = new URL(value, location.origin);
    return u.protocol === "https:" || u.origin === location.origin ? u.href : null;
  } catch {
    return null;
  }
}

export const category = (id) =>
  S.categories.find((c) => c.id === id) || { name: "Life skills", color: "#e8eee1", icon: "learn" };

export const field = (label, name, type = "text", value = "", extra = "") =>
  `<label class="field">${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>` +
  `</label>`;

export function formData(form) {
  return Object.fromEntries(new FormData(form));
}

export function modal(content) {
  $("#modal").innerHTML =
    `<button class="icon-btn close" data-close aria-label="Close dialog">✕</button>${content}`;
  $("#modal").showModal();
}

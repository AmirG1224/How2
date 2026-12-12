import { esc, safeURL } from "../core.js";

function inlineContent(t) {
  const pattern = /!\[([^\]]*)\]\(([^\s)]+)\)|\[([^\]]+)\]\(([^\s)]+)\)|\*\*(.+?)\*\*/g;
  let out = "",
    end = 0;
  for (const m of t.matchAll(pattern)) {
    out += esc(t.slice(end, m.index));
    if (m[1] !== undefined) {
      const url = safeURL(m[2]);
      out += url
        ? `<img class="lesson-image" src="${esc(url)}" alt="${esc(m[1])}" loading="lazy">`
        : esc(m[0]);
    } else if (m[3] !== undefined) {
      const url = safeURL(m[4]);
      out += url
        ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(m[3])}</a>`
        : esc(m[0]);
    } else out += `<strong>${esc(m[5])}</strong>`;
    end = m.index + m[0].length;
  }
  return out + esc(t.slice(end));
}

export function formatContent(t) {
  return String(t)
    .split(/\n\s*\n/)
    .map((block) => {
      if (block.startsWith("## ")) return `<h2>${inlineContent(block.slice(3))}</h2>`;
      if (block.startsWith("### ")) return `<h3>${inlineContent(block.slice(4))}</h3>`;
      if (block.split("\n").every((line) => line.startsWith("- ")))
        return (
          "<ul>" +
          block
            .split("\n")
            .map((line) => `<li>${inlineContent(line.slice(2))}</li>`)
            .join("") +
          "</ul>"
        );
      if (block.startsWith("@video ")) {
        const url = safeURL(block.slice(7).trim());
        try {
          const parsed = new URL(url);
          if (
            parsed.hostname === "www.youtube-nocookie.com" &&
            /^\/embed\/[a-zA-Z0-9_-]+$/.test(parsed.pathname)
          )
            return (
              `<iframe class="lesson-video" src="${esc(url)}" title="Lesson video" loading="lazy" allowfullscreen>` +
              `</iframe>`
            );
        } catch {}
        return "<p>Video address is not supported. Use a reviewed youtube-nocookie.com/embed/ link.</p>";
      }
      return `<p>${inlineContent(block).replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

import { esc } from "../core.js";

// Hand-drawn SVG charts. The aria-label carries the numbers, so a screen reader gets the same facts.
const W = 340;

// rows: [{label, values: [n, n?]}]; series: names for each value.
export function barChart(rows, series, fmt, title) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values)),
    rowH = 22 + series.length * 12;
  const body = rows
    .map((r, i) => {
      const y = i * rowH;
      return (
        `<text x="0" y="${y + 13}">${esc(r.label)}</text>` +
        `<text x="${W}" y="${y + 13}" text-anchor="end">${esc(r.values.map(fmt).join(" / "))}</text>` +
        r.values
          .map(
            (v, j) =>
              `<rect class="s${j}" x="0" y="${y + 18 + j * 12}" height="9" rx="2" width="${Math.max(v > 0 ? 2 : 0, (v / max) * W).toFixed(1)}"/>`,
          )
          .join("")
      );
    })
    .join("");
  const label = `${title}. ${rows.map((r) => `${r.label}: ${r.values.map(fmt).join(", ")}`).join("; ")}.`;
  return (
    legend(series) +
    `<svg class="chart" viewBox="0 0 ${W} ${rows.length * rowH + 4}" role="img" aria-label="${esc(label)}">${body}</svg>`
  );
}

// series: [{name, points: [n...]}] sharing one x axis; xLabels: [first, last].
export function lineChart(series, xLabels, fmt, title) {
  const H = 170,
    L = 64,
    max = Math.max(1, ...series.flatMap((s) => s.points)),
    n = Math.max(2, ...series.map((s) => s.points.length)),
    x = (i) => (L + (i / (n - 1)) * (W - L - 4)).toFixed(1),
    y = (v) => (10 + (1 - v / max) * (H - 30)).toFixed(1);
  const lines = series
    .map(
      (s, j) =>
        `<polyline class="s${j}" fill="none" points="${s.points.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`,
    )
    .join("");
  const label = `${title}. ${series.map((s) => `${s.name}: from ${fmt(s.points[0])} to ${fmt(s.points.at(-1))}`).join("; ")}.`;
  return (
    legend(series.map((s) => s.name)) +
    `<svg class="chart" viewBox="0 0 ${W} ${H + 6}" role="img" aria-label="${esc(label)}">` +
    `<line class="axis" x1="${L}" y1="10" x2="${L}" y2="${H - 20}"/><line class="axis" x1="${L}" y1="${H - 20}" x2="${W}" y2="${H - 20}"/>` +
    `<text x="${L - 6}" y="16" text-anchor="end">${esc(fmt(max))}</text><text x="${L - 6}" y="${H - 20}" text-anchor="end">${esc(fmt(0))}</text>` +
    `<text x="${L}" y="${H}">${esc(xLabels[0])}</text><text x="${W}" y="${H}" text-anchor="end">${esc(xLabels[1])}</text>` +
    `${lines}</svg>`
  );
}

const legend = (names) =>
  names.length > 1
    ? `<p class="legend" aria-hidden="true">${names.map((n, j) => `<span><i class="s${j}"></i>${esc(n)}</span>`).join("")}</p>`
    : "";

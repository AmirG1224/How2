import { field } from "../core.js";
import { mealPlanner } from "./meal-planner.js";

// Browser-only money tools. A lesson's calculator step embeds one of these with example values.
export const TOOLS = {
  budget: {
    title: "Monthly budget",
    intro: "See where your money goes, and make room for what matters.",
    fields: [
      ["Monthly take-home income", "income"],
      ["Housing", "housing"],
      ["Food", "food"],
      ["Transportation", "transport"],
      ["Utilities", "utilities"],
      ["Other expenses", "other"],
      ["Savings goal per month", "savings"],
    ],
  },
  savings: {
    title: "Savings goal",
    intro: "Give your next big thing a realistic timeline. Interest is not included.",
    fields: [
      ["Savings goal", "goal"],
      ["Current savings", "current"],
      ["Monthly contribution", "monthly"],
    ],
  },
  apartment: {
    title: "First apartment budget",
    intro:
      "Estimate monthly costs. Deposits, moving costs, and other one-time expenses are additional.",
    fields: [
      ["Rent", "rent"],
      ["Utilities", "utilities"],
      ["Groceries", "groceries"],
      ["Transportation", "transport"],
      ["Internet", "internet"],
      ["Other recurring costs", "other"],
    ],
  },
};

export function calcForm(tool, values = {}, cls = "") {
  const t = TOOLS[tool];
  return (
    `<form class="panel calc${cls}" data-tool="${tool}"><h2>${t.title}</h2><p>${t.intro}</p>` +
    t.fields
      .map(([l, n]) =>
        field(l + " ($)", n, "number", values[n] ?? "0", 'min="0" step="0.01" required'),
      )
      .join("") +
    `<div class="result" aria-live="polite"></div></form>`
  );
}

export function toolsPage() {
  return (
    `<div class="layout"><div class="page-head">` +
    `<span class="eyebrow">LESS GUESSWORK. MORE GAME PLAN.</span>` +
    `<h1>A little help with the numbers.</h1>` +
    `<p>Simple tools for real-life decisions. No bank connection needed. Your entries stay in this page.</p>` +
    `</div><div class="tool-grid">${calcForm("budget")}` +
    `<div>${calcForm("savings", {}, " mb")}${calcForm("apartment")}</div></div>${mealPlanner()}</div>`
  );
}

export function calculate(form) {
  const v = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)])),
    out = form.querySelector(".result");
  if (Object.values(v).some((x) => !Number.isFinite(x) || x < 0)) {
    out.textContent = "Enter valid amounts of zero or more.";
    return;
  }
  const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  if (form.dataset.tool === "budget") {
    const exp = v.housing + v.food + v.transport + v.utilities + v.other,
      available = v.income - exp,
      remaining = available - v.savings;
    out.innerHTML = `Income: ${money(v.income)}<br>Expenses: ${money(exp)}<br>Available before savings: ${money(available)}<br>Planned savings: ${money(v.savings)}<strong>${money(remaining)}</strong>Remaining after your savings goal${remaining < 0 ? "<br>Your plan exceeds your income. Adjust expenses or the savings target." : ""}`;
  } else if (form.dataset.tool === "savings") {
    const left = Math.max(0, v.goal - v.current);
    out.innerHTML =
      left === 0
        ? "<strong>Goal reached!</strong>"
        : v.monthly === 0
          ? "Add a monthly contribution to estimate your timeline."
          : `<strong>${Math.ceil(left / v.monthly)} months</strong>to save the remaining ${money(left)} (without interest).`;
  } else
    out.innerHTML = `Estimated monthly cost<strong>${money(Object.values(v).reduce((a, b) => a + b, 0))}</strong>`;
}

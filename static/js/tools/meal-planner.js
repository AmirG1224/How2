import { $, S, esc, field, formData, safeURL } from "../core.js";
import { formatContent } from "../lessons/format.js";

export function mealPlanner() {
  return (
    `<form id="meal-planner" class="panel mb"><h2>Beginner meal planner</h2>` +
    `<p class="muted">Build a plan from recipes published as reviewed by your administrators. Your budget sets a spending allowance, not an estimate of grocery prices. Check local prices and food labels.</p>` +
    `<div class="form-grid">${field("Weekly food budget ($)", "budget", "number", "50", 'required min="0.01" step="0.01"')}${field("Number of meals", "meals", "number", "7", 'required min="1" max="21"')}<label class="field">Dietary preference<select name="dietary">` +
    `<option value="any">No restriction</option><option value="vegetarian">Vegetarian</option>` +
    `<option value="vegan">Vegan</option></select></label></div>` +
    `<button class="primary">Plan my meals</button><div id="meal-results" aria-live="polite">` +
    `</div></form>`
  );
}

export function bindMealPlannerEvents() {
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "meal-planner") return;
    e.preventDefault();
    const d = formData(e.target),
      n = Number(d.meals),
      budget = Number(d.budget);
    if (!Number.isInteger(n) || n < 1 || n > 21 || !Number.isFinite(budget) || budget <= 0) return;
    const recipes = (S.recipes || []).filter(
      (r) =>
        d.dietary === "any" ||
        r.dietary === d.dietary ||
        (d.dietary === "vegetarian" && r.dietary === "vegan"),
    );
    $("#meal-results").innerHTML = recipes.length
      ? `<p class="result">Spending allowance: <strong>${(budget / n).toLocaleString("en-US", { style: "currency", currency: "USD" })} per meal</strong>Actual ingredient costs may be higher or lower. Repeated meals are included when your plan is longer than the recipe collection.</p>${Array.from(
          { length: n },
          (_, i) => {
            const r = recipes[i % recipes.length];
            return (
              `<details class="path"><summary>Meal ${i + 1}: ${esc(r.name)}</summary>` +
              `<h3>Ingredients & notes</h3><p>${esc(r.ingredients).replace(/\n/g, "<br>")}</p>` +
              `<h3>Instructions</h3>${formatContent(r.instructions)}<p class="muted">Admin-reviewed: ${esc(r.review_date)} · ${esc(r.dietary)}<br>` +
              `<a href="${esc(safeURL(r.source) || "#")}" target="_blank" rel="noopener noreferrer">Recipe reference</a>` +
              `</p></details>`
            );
          },
        ).join("")}`
      : '<p class="empty">No reviewed recipes match this preference yet. Administrators can add and review recipes under Admin → Tools. In the meantime, explore the written cooking guide.</p>';
  });
}

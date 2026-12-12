import { $, S, api, esc, toast } from "../core.js";
import { barChart, lineChart } from "./charts.js";
import * as F from "./finance.js";
import { mealPlanner } from "./meal-planner.js";

// Browser-only money tools. Each tool is a spec: fields (and repeatable row groups) plus a run()
// that turns checked numbers into result HTML. A lesson's calculator step embeds one with example values.

const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const pct = (n) => `${F.round2(n)}%`;
const $o = { unit: "$" };
const P = { unit: "%", max: 100 };
const big = (value, caption) => `<strong>${value}</strong>${caption}`;
const kv = (pairs) =>
  `<dl class="kv">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const table = (head, body, caption = "") =>
  `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption || head.join(", "))}"><table>` +
  (caption ? `<caption>${esc(caption)}</caption>` : "") +
  `<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>` +
  `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const longTable = (summary, head, body) =>
  `<details class="mt"><summary>${summary}</summary>${table(head, body, summary)}</details>`;
const warn = (text) => `<p class="warn">${text}</p>`;
const span = (m) =>
  m < 12
    ? `${m} month${m === 1 ? "" : "s"}`
    : `${m} months (about ${+(m / 12).toFixed(1)} year${m === 12 ? "" : "s"})`;
const monthName = (n) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + n, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
};
const check = { type: "check" };

const CATS = [
  ["Housing", "need"],
  ["Utilities", "need"],
  ["Groceries", "need"],
  ["Eating out", "want"],
  ["Transportation", "need"],
  ["Phone", "need"],
  ["Insurance", "need"],
  ["Debt payments", "need"],
  ["Subscriptions", "want"],
  ["Personal", "want"],
  ["Giving", "want"],
  ["Savings", "save"],
];
const LEGACY = {
  housing: "Housing",
  food: "Groceries",
  transport: "Transportation",
  utilities: "Utilities",
  other: "Other",
  savings: "Savings",
};
const ESSENTIALS = [
  "Bed and mattress",
  "Sheets, blanket and pillow",
  "Towels",
  "Shower curtain and bath mat",
  "Pots, pan and cooking utensils",
  "Plates, bowls, cups and silverware",
  "Cleaning supplies",
  "Trash can and bags",
  "Toilet paper and toiletries",
  "Lamp and light bulbs",
  "Basic tool kit and flashlight",
  "First-aid kit",
  "Table and chair",
];

export const TOOLS = {
  budget: {
    title: "Budget planner",
    intro:
      "Plan every month: add your income, adjust the categories, and compare your plan with what you really spent.",
    explain:
      "Income is the total of your income rows (or, if it changes month to month, the lowest or the average of the months you enter). Each category is marked as a need, a want or savings, and the planner adds each group. Left over is income minus everything planned. Weekly and every-two-weeks views multiply the monthly numbers by 12 and divide by 52 or 26. The 50/30/20 comparison shows 50% of income for needs, 30% for wants and 20% for savings; it is one common guideline, not a rule. Zero-based budgeting means planning until left over is exactly $0.",
    csv: true,
    fields: [
      [
        "How should we count your income?",
        "incomeMode",
        {
          options: [
            ["add", "Add up all my jobs (each row is monthly take-home pay)"],
            ["lowest", "My income changes: use my lowest month"],
            ["average", "My income changes: use my average month"],
          ],
        },
      ],
      [
        "Budget style",
        "mode",
        {
          options: [
            ["free", "Free-form"],
            ["guide", "Compare with the 50/30/20 guideline"],
            ["zero", "Zero-based: give every dollar a job"],
          ],
        },
      ],
      [
        "Show",
        "tab",
        {
          options: [
            ["plan", "My plan"],
            ["actual", "Plan vs. actual"],
          ],
        },
      ],
      [
        "View amounts",
        "view",
        {
          options: [
            ["monthly", "Monthly"],
            ["biweekly", "Every two weeks"],
            ["weekly", "Weekly"],
          ],
        },
      ],
    ],
    rows: [
      {
        key: "incomes",
        label: "Monthly take-home income",
        item: "Income",
        add: "Add income or a month",
        cols: [
          ["Job or month", "label", { type: "text" }],
          ["Take-home amount", "amount", $o],
        ],
        def: [{ label: "Job 1", amount: 0 }],
      },
      {
        key: "categories",
        label: "Monthly spending plan",
        item: "Category",
        add: "Add a category",
        cols: [
          ["Category", "name", { type: "text" }],
          [
            "Type",
            "kind",
            {
              options: [
                ["need", "Need"],
                ["want", "Want"],
                ["save", "Savings"],
              ],
            },
          ],
          ["Planned", "amount", $o],
          ["Actually spent", "actual", { ...$o, if: "tab=actual" }],
        ],
        def: CATS.map(([name, kind]) => ({ name, kind, amount: 0, actual: 0 })),
      },
    ],
    prefill: [
      ["Monthly take-home income", "income", $o],
      ["Housing", "housing", $o],
      ["Food", "food", $o],
      ["Transportation", "transport", $o],
      ["Utilities", "utilities", $o],
      ["Other expenses", "other", $o],
      ["Savings goal per month", "savings", $o],
    ],
    // Lessons written for the old budget calculator pass flat values; turn them into rows.
    legacy(v) {
      if (v.categories || !Object.keys(v).length) return v;
      const cats = CATS.map(([name, kind]) => ({ name, kind, amount: 0, actual: 0 }));
      for (const [k, name] of Object.entries(LEGACY))
        if (v[k] !== undefined) {
          const c = cats.find((c) => c.name === name);
          if (c) c.amount = v[k];
          else cats.push({ name, kind: "need", amount: v[k], actual: 0 });
        }
      return { incomes: [{ label: "Take-home pay", amount: v.income ?? 0 }], categories: cats };
    },
    run(v) {
      const inc = F.income(
          v.incomes.map((r) => r.amount),
          v.incomeMode,
        ),
        cats = v.categories.map((c) => ({ ...c, name: c.name.trim() || "Unnamed" })),
        s = F.budgetSummary(cats, inc),
        k = { monthly: 1, biweekly: 12 / 26, weekly: 12 / 52 }[v.view],
        per = { monthly: "per month", biweekly: "per two weeks", weekly: "per week" }[v.view],
        m = (n) => money(F.round2(n * k));
      let live =
        kv([
          [`Income ${per}`, m(inc)],
          ["Needs", m(s.need)],
          ["Wants", m(s.want)],
          ["Savings", m(s.save)],
          ["Total planned", m(s.total)],
        ]) +
        big(m(Math.abs(s.left)), s.left < 0 ? ` over your income ${per}` : ` left over ${per}`);
      if (inc === 0) live += warn("Add your take-home income to see what is left over.");
      else if (s.left < 0)
        live += warn(
          `Your plan spends ${m(-s.left)} more than your income ${per}. Lower a category or plan for more income.`,
        );
      if (v.mode === "zero" && inc > 0 && s.left >= 0)
        live += `<p>${s.left === 0 ? "Every dollar has a job." : `${m(s.left)} still needs a job. Give it to a category; savings counts.`}</p>`;
      let more = "";
      if (v.mode === "guide")
        more += table(
          ["Group", "Your plan", "50/30/20 guideline", "Difference"],
          [
            ["Needs (50%)", s.need, s.guide.need],
            ["Wants (30%)", s.want, s.guide.want],
            ["Savings (20%)", s.save, s.guide.save],
          ].map(([g, a, b]) => [g, m(a), m(b), m(a - b)]),
          "Your plan compared with the 50/30/20 guideline, which is one common guideline, not a rule",
        );
      const used = cats.filter((c) => c.amount > 0 || (v.tab === "actual" && c.actual > 0));
      if (v.tab === "actual") {
        const diff = F.round2(s.actualTotal - s.total);
        live += `<p>You spent ${m(s.actualTotal)} of the ${m(s.total)} you planned: ${diff > 0 ? `${m(diff)} over` : diff < 0 ? `${m(-diff)} under` : "right on plan"}.</p>`;
        more += table(
          ["Category", "Planned", "Actual", "Difference"],
          cats.map((c) => {
            const d = F.round2(c.actual - c.amount);
            return [
              esc(c.name),
              m(c.amount),
              m(c.actual),
              d > 0 ? `${m(d)} over` : d < 0 ? `${m(-d)} under` : "On plan",
            ];
          }),
          "Plan vs. actual by category",
        );
        if (used.length)
          more += barChart(
            used.map((c) => ({ label: c.name, values: [c.amount * k, c.actual * k] })),
            ["Planned", "Actual"],
            money,
            "Planned and actual spending by category",
          );
      } else if (used.length)
        more += barChart(
          used.map((c) => ({ label: c.name, values: [c.amount * k] })),
          ["Planned"],
          money,
          `Planned spending by category ${per}`,
        );
      return {
        live,
        more,
        csv: [
          ["Category", "Type", "Planned (monthly)", "Actual (monthly)", "Difference"],
          ...cats.map((c) => [c.name, c.kind, c.amount, c.actual, F.round2(c.actual - c.amount)]),
          ["Income (monthly)", "", inc, "", ""],
        ],
      };
    },
  },

  paycheck: {
    title: "Paycheck estimator",
    intro: `Estimate take-home pay from gross pay and the withholding percentages you enter. Social Security and Medicare are pre-filled with the ${F.PAYROLL.year} employee rates.`,
    explain: `Gross pay per paycheck is your yearly pay (hourly rate × hours per week × 52, or your salary) divided by the number of paychecks in a year. Each withholding is that percentage of gross pay. Social Security (${F.PAYROLL.socialSecurity}%) and Medicare (${F.PAYROLL.medicare}%) are the ${F.PAYROLL.year} employee rates listed on the IRS page "Topic no. 751, Social Security and Medicare withholding rates" (${F.PAYROLL.source}). Social Security stops above a yearly wage limit and extra Medicare tax applies to high wages; this estimate leaves both out, along with retirement, health insurance and other deductions.`,
    csv: true,
    fields: [
      [
        "Pay type",
        "payType",
        {
          options: [
            ["hourly", "Hourly"],
            ["salary", "Yearly salary"],
          ],
        },
      ],
      ["Hourly rate", "rate", { ...$o, if: "payType=hourly" }],
      ["Hours per week", "hours", { unit: "hours", max: 168, def: 40, if: "payType=hourly" }],
      ["Yearly salary", "salary", { ...$o, if: "payType=salary" }],
      [
        "How often are you paid?",
        "freq",
        {
          options: [
            ["biweekly", "Every two weeks (26 paychecks)"],
            ["weekly", "Weekly (52)"],
            ["semimonthly", "Twice a month (24)"],
            ["monthly", "Monthly (12)"],
          ],
        },
      ],
      ["Federal income tax withholding (from your pay stub or a W-4 estimate)", "federal", P],
      ["State and local income tax withholding", "state", P],
      ["Social Security", "ss", { ...P, def: F.PAYROLL.socialSecurity }],
      ["Medicare", "medicare", { ...P, def: F.PAYROLL.medicare }],
    ],
    run(v) {
      const periods = F.PERIODS[v.freq],
        yearlyGross = v.payType === "hourly" ? v.rate * v.hours * 52 : v.salary,
        p = F.paycheck({
          yearlyGross,
          periods,
          federal: v.federal,
          state: v.state,
          ss: v.ss,
          medicare: v.medicare,
        }),
        items = [
          ["Gross pay", p.gross],
          ["Federal income tax", -p.federal],
          ["State and local tax", -p.state],
          ["Social Security", -p.socialSecurity],
          ["Medicare", -p.medicare],
          ["Estimated take-home", p.net],
        ];
      return {
        live:
          big(money(p.net), " estimated take-home per paycheck") +
          kv(items.slice(0, 5).map(([k, n]) => [k, money(n)])) +
          `<p>About ${money(F.round2(p.net * periods))} a year.</p>` +
          warn("This is an estimate; check your pay stub."),
        csv: [
          ["Item", "Per paycheck", "Per year"],
          ...items.map(([k, n]) => [k, n, F.round2(n * periods)]),
        ],
      };
    },
  },

  savings: {
    title: "Savings goal",
    intro:
      "Find out how long a goal will take, or how much to save each month to reach it by a date. Interest is optional.",
    explain:
      "Each month, the balance earns interest (the yearly rate divided by 12) and then your deposit is added. That is called monthly compounding. In date mode, the tool solves for the monthly deposit that reaches the goal by the month you pick. The interest rate is your assumption; leave it at 0 to plan without interest.",
    csv: true,
    fields: [
      [
        "What do you want to know?",
        "mode",
        {
          options: [
            ["time", "How long will it take?"],
            ["date", "How much per month to reach it by a date?"],
          ],
        },
      ],
      ["Savings goal", "goal", $o],
      ["Current savings", "current", $o],
      ["Monthly contribution", "monthly", { ...$o, if: "mode=time" }],
      ["Target date", "date", { type: "date", if: "mode=date" }],
      ["Yearly interest rate (optional, your assumption)", "rate", { ...P, max: 50 }],
    ],
    run(v) {
      if (v.goal <= v.current)
        return { live: big("Goal reached!", " You already have enough saved.") };
      let balances,
        live = "";
      if (v.mode === "date") {
        const [y, mo, d] = v.date.split("-").map(Number),
          months = F.monthsUntil(new Date(), new Date(y, mo - 1, d));
        if (!v.date || months < 1)
          return { live: warn("Pick a target date at least one month from now.") };
        const need = F.requiredMonthly({ goal: v.goal, current: v.current, rate: v.rate, months });
        balances = F.growth({ start: v.current, monthlyDeposit: need, rate: v.rate, months });
        live = big(`${money(need)} a month`, ` for ${span(months)} to reach ${money(v.goal)}.`);
      } else {
        const plan = F.savingsPlan({
          current: v.current,
          monthlyDeposit: v.monthly,
          rate: v.rate,
          goal: v.goal,
        });
        if (!plan.reached)
          return {
            live: warn(
              v.monthly === 0
                ? "Add a monthly contribution to estimate your timeline."
                : "At this pace the goal takes more than 100 years. Try a bigger monthly amount.",
            ),
          };
        balances = plan.balances;
        live = big(span(plan.months), ` to reach ${money(v.goal)}.`);
        if (v.rate > 0) live += `<p>Interest earned (estimate): ${money(plan.interest)}.</p>`;
      }
      return {
        live,
        more: lineChart(
          [{ name: "Balance", points: balances }],
          ["Now", `Month ${balances.length - 1}`],
          money,
          "Savings balance over time",
        ),
        csv: [["Month", "Balance"], ...balances.map((b, i) => [i, b])],
      };
    },
  },

  emergency: {
    title: "Emergency fund",
    intro:
      "Set a goal based on your essential monthly costs, and see how long it will take to get there.",
    explain:
      "Your goal is your essential monthly costs times the number of months you choose. Still to save is the goal minus what you have now. Time to goal is that gap divided by what you can set aside each month, rounded up to whole months. Interest is not included.",
    fields: [
      [
        "Essential monthly costs (rent, food, utilities, transportation, minimum payments)",
        "costs",
        $o,
      ],
      [
        "Months of costs to cover",
        "months",
        { unit: "months", def: 3, min: 1, max: 24, int: true },
      ],
      ["Current emergency savings", "current", $o],
      ["Amount you can save each month", "monthly", $o],
    ],
    run(v) {
      const e = F.emergencyFund({
        costs: v.costs,
        months: v.months,
        current: v.current,
        monthlyDeposit: v.monthly,
      });
      return {
        live:
          big(money(e.goal), ` goal (${v.months} months × ${money(v.costs)})`) +
          kv([
            ["You have", money(v.current)],
            ["Still to save", money(e.gap)],
          ]) +
          `<p>${e.monthsToGoal === 0 ? "You have reached this goal." : e.monthsToGoal === null ? "Add a monthly amount to see how long it takes." : `About ${span(e.monthsToGoal)} at ${money(v.monthly)} a month.`}</p>`,
      };
    },
  },

  debt: {
    title: "Debt payoff planner",
    intro:
      "List your debts and compare two payoff orders: highest interest first (avalanche) or smallest balance first (snowball).",
    explain:
      "Each month, every debt grows by its interest (APR ÷ 12), then every minimum is paid. Your extra amount goes to one target debt: the highest APR for avalanche, or the smallest balance for snowball. When a debt is paid off, its minimum rolls into the extra for the next target. Avalanche usually costs less interest; snowball gives earlier wins. Real card minimums can change as balances fall; this plan keeps your minimums fixed.",
    csv: true,
    fields: [
      ["Extra amount per month on top of the minimums", "extra", $o],
      [
        "Month-by-month table for",
        "show",
        {
          options: [
            ["avalanche", "Avalanche (highest APR first)"],
            ["snowball", "Snowball (smallest balance first)"],
          ],
        },
      ],
    ],
    rows: [
      {
        key: "debts",
        label: "Your debts",
        item: "Debt",
        add: "Add a debt",
        cols: [
          ["Name", "name", { type: "text" }],
          ["Balance", "balance", $o],
          ["APR", "apr", { ...P, max: 100 }],
          ["Minimum payment", "min", $o],
        ],
        def: [
          { name: "Debt 1", balance: 0, apr: 0, min: 0 },
          { name: "Debt 2", balance: 0, apr: 0, min: 0 },
        ],
      },
    ],
    run(v) {
      const debts = v.debts
        .filter((d) => d.balance > 0)
        .map((d, i) => ({ ...d, name: d.name.trim() || `Debt ${i + 1}` }));
      if (!debts.length) return { live: warn("Add at least one debt with a balance.") };
      const plans = {
          avalanche: F.payoff(debts, v.extra, "avalanche"),
          snowball: F.payoff(debts, v.extra, "snowball"),
        },
        { avalanche: a, snowball: s } = plans;
      if (!a.done)
        return {
          live: warn(
            "With these payments, the debt never gets paid off: the interest is more than you pay. Raise the minimums or the extra amount.",
          ),
        };
      const row = (n, p) => [
          n,
          span(p.months),
          monthName(p.months),
          money(p.totalInterest),
          esc(p.order.join(", ")),
        ],
        saved = F.round2(s.totalInterest - a.totalInterest),
        show = plans[v.show];
      return {
        live:
          table(
            ["Method", "Debt-free in", "Payoff month", "Total interest", "Paid off in this order"],
            [row("Avalanche", a), row("Snowball", s)],
            "Avalanche and snowball compared",
          ) +
          `<p>${saved > 0 ? `Avalanche saves ${money(saved)} in interest.` : "Both orders cost the same interest with these numbers."} Monthly payment: ${money(F.round2(debts.reduce((t, d) => t + d.min, 0) + v.extra))}.</p>`,
        more: longTable(
          `Month-by-month table (${v.show})`,
          ["Month", ...debts.map((d) => esc(d.name)), "Interest", "Paid"],
          show.schedule.map((r) => [
            r.month,
            ...r.balances.map(money),
            money(r.interest),
            money(r.paid),
          ]),
        ),
        csv: [
          ["Month", ...debts.map((d) => d.name), "Interest", "Paid"],
          ...show.schedule.map((r) => [r.month, ...r.balances, r.interest, r.paid]),
        ],
      };
    },
  },

  card: {
    title: "Credit card interest",
    intro:
      "See how long a balance takes to pay off with minimum payments only, compared with a fixed monthly payment. Use the numbers on your statement.",
    explain:
      "Each month, interest is the balance times APR ÷ 12. The minimum payment is the percentage of the balance you enter, but never less than the minimum dollar amount. Card issuers figure minimums in different ways, so check your statement. The fixed plan pays the same amount every month. No new purchases are included.",
    csv: true,
    fields: [
      ["Card balance", "balance", $o],
      ["APR", "apr", { ...P, max: 100 }],
      [
        "Minimum payment: percent of balance (example; check your statement)",
        "minPct",
        { ...P, def: 2 },
      ],
      [
        "Minimum payment: never less than (example; check your statement)",
        "minFloor",
        { ...$o, def: 25 },
      ],
      ["Fixed monthly payment to compare", "fixed", $o],
    ],
    run(v) {
      if (v.balance <= 0) return { live: warn("Enter your card balance.") };
      const c = F.cardPayoff(v),
        row = (n, r, never) => [
          n,
          r.done ? span(r.months) : never,
          r.done ? money(r.interest) : "—",
          r.done ? money(F.round2(v.balance + r.interest)) : "—",
        ];
      let live = table(
        ["Plan", "Time to pay off", "Interest", "Total paid"],
        [
          row("Minimum payments only", c.minimum, "Never: the payment does not cover the interest"),
          row(
            `Fixed ${money(v.fixed)} a month`,
            c.fixed,
            v.fixed > 0
              ? "Never: the payment does not cover the interest"
              : "Enter a fixed payment",
          ),
        ],
        "Minimum-only compared with a fixed payment",
      );
      if (c.minimum.done && c.fixed.done)
        live += `<p>The fixed payment saves ${money(F.round2(c.minimum.interest - c.fixed.interest))} in interest and ${span(c.minimum.months - c.fixed.months)}.</p>`;
      const n = Math.max(c.minimum.balances.length, c.fixed.balances.length);
      return {
        live,
        more: lineChart(
          [
            { name: "Minimum only", points: c.minimum.balances },
            { name: "Fixed payment", points: c.fixed.balances },
          ],
          ["Now", `Month ${n - 1}`],
          money,
          "Card balance over time",
        ),
        csv: [
          ["Month", "Balance (minimum only)", "Balance (fixed payment)"],
          ...Array.from({ length: n }, (_, i) => [
            i,
            c.minimum.balances[i] ?? "",
            c.fixed.balances[i] ?? "",
          ]),
        ],
      };
    },
  },

  loan: {
    title: "Loan and car payment",
    intro:
      "Find the monthly payment and total interest on a loan, and optionally the full monthly cost of owning a car.",
    explain:
      "The monthly payment uses the standard loan formula: payment = principal × r ÷ (1 − (1 + r)^−n), where r is APR ÷ 12 and n is the number of months. Each month, interest is the remaining balance × r, and the rest of the payment lowers the balance. The cost of owning adds the insurance, gas, maintenance and registration amounts you enter (registration is spread over 12 months).",
    csv: true,
    fields: [
      ["Amount borrowed", "principal", $o],
      ["APR", "apr", { ...P, max: 100 }],
      ["Term", "term", { unit: "months", def: 60, min: 1, max: 480, int: true }],
      [
        "Add the cost of owning a car?",
        "own",
        {
          options: [
            ["no", "No"],
            ["yes", "Yes"],
          ],
        },
      ],
      ["Insurance per month", "insurance", { ...$o, if: "own=yes" }],
      ["Gas per month", "gas", { ...$o, if: "own=yes" }],
      ["Maintenance per month", "maintenance", { ...$o, if: "own=yes" }],
      ["Registration per year", "registration", { ...$o, if: "own=yes" }],
    ],
    run(v) {
      if (v.principal <= 0) return { live: warn("Enter the amount you will borrow.") };
      const a = F.amortize(v.principal, v.apr, v.term);
      let live =
        big(`${money(a.payment)} a month`, ` for ${span(v.term)}`) +
        kv([
          ["Total interest", money(a.totalInterest)],
          ["Total paid", money(a.totalPaid)],
        ]);
      if (v.own === "yes") {
        const monthly = F.round2(
          a.payment + v.insurance + v.gas + v.maintenance + v.registration / 12,
        );
        live += kv([
          [
            "Monthly cost of owning (loan, insurance, gas, maintenance, registration)",
            money(monthly),
          ],
          [`Total over ${v.term} months`, money(F.round2(monthly * v.term))],
        ]);
      }
      return {
        live,
        more: longTable(
          "Amortization table",
          ["Month", "Payment", "Interest", "Principal", "Balance"],
          a.schedule.map((r) => [
            r.month,
            money(r.payment),
            money(r.interest),
            money(r.principal),
            money(r.balance),
          ]),
        ),
        csv: [
          ["Month", "Payment", "Interest", "Principal", "Balance"],
          ...a.schedule.map((r) => [r.month, r.payment, r.interest, r.principal, r.balance]),
        ],
      };
    },
  },

  rent: {
    title: "Rent affordability",
    intro:
      "Turn your income into a rent range using a percentage you choose, and add up the cash you need to move in.",
    explain:
      "Rent range = monthly income × the percentage you choose, shown at 5 points below and above it too. 30% is a common guideline, not a rule; your other costs and debts matter. Move-in cash adds the first month's rent, deposit, fees, moving costs and anything else you enter.",
    fields: [
      ["Monthly income", "income", $o],
      [
        "That income is",
        "incomeType",
        {
          options: [
            ["take-home", "Take-home (after taxes)"],
            ["gross", "Gross (before taxes)"],
          ],
        },
      ],
      [
        "Percentage of income for rent (30% is a common guideline)",
        "pct",
        { ...P, def: 30, min: 1 },
      ],
      ["First month's rent", "first", $o],
      ["Security deposit", "deposit", $o],
      ["Application and other fees", "fees", $o],
      ["Moving costs", "moving", $o],
      ["Other move-in costs", "other", $o],
    ],
    run(v) {
      const r = F.rentRange(v.income, v.pct),
        cash = F.round2(v.first + v.deposit + v.fees + v.moving + v.other),
        mine = r.find((x) => x.pct === v.pct);
      return {
        live:
          big(
            `Up to ${money(mine.rent)} a month`,
            ` at ${pct(v.pct)} of your ${v.incomeType} income`,
          ) +
          table(
            ["Share of income", "Rent per month"],
            r.map((x) => [pct(x.pct), money(x.rent)]),
            "Rent at nearby percentages",
          ) +
          kv([["Cash needed to move in", money(cash)]]),
      };
    },
  },

  apartment: {
    title: "First apartment budget",
    intro:
      "Add up monthly costs, one-time move-in costs, and the furniture and essentials you still need. Enter your own prices.",
    explain:
      "Monthly cost is the sum of the monthly rows. Move-in costs are paid once. Essentials to buy adds the cost of every item you have not checked as already owned. Cash to move in is move-in costs plus essentials to buy.",
    csv: true,
    fields: [
      ["Rent", "rent", $o],
      ["Utilities", "utilities", $o],
      ["Groceries", "groceries", $o],
      ["Transportation", "transport", $o],
      ["Internet", "internet", $o],
      ["Other recurring costs", "other", $o],
    ],
    rows: [
      {
        key: "onetime",
        label: "One-time move-in costs",
        item: "Cost",
        add: "Add a move-in cost",
        cols: [
          ["Item", "name", { type: "text" }],
          ["Cost", "cost", $o],
        ],
        def: [
          "Security deposit",
          "First month's rent",
          "Application fees",
          "Moving costs",
          "Utility setup fees",
        ].map((name) => ({ name, cost: 0 })),
      },
      {
        key: "items",
        label: "Furniture and essentials checklist",
        item: "Item",
        add: "Add an item",
        cols: [
          ["Item", "name", { type: "text" }],
          ["Cost", "cost", $o],
          ["I already have it", "have", check],
        ],
        def: ESSENTIALS.map((name) => ({ name, cost: 0, have: false })),
      },
    ],
    run(v) {
      const monthly = F.round2(
          v.rent + v.utilities + v.groceries + v.transport + v.internet + v.other,
        ),
        once = F.round2(v.onetime.reduce((t, r) => t + r.cost, 0)),
        need = v.items.filter((r) => !r.have),
        buy = F.round2(need.reduce((t, r) => t + r.cost, 0));
      return {
        live:
          big(money(monthly), " estimated monthly cost") +
          kv([
            ["One-time move-in costs", money(once)],
            [`Essentials to buy (${need.length} items)`, money(buy)],
            ["Cash to move in", money(F.round2(once + buy))],
          ]),
        csv: [
          ["Section", "Item", "Cost", "Already have"],
          ...["rent", "utilities", "groceries", "transport", "internet", "other"].map((k) => [
            "Monthly",
            k,
            v[k],
            "",
          ]),
          ...v.onetime.map((r) => ["Move-in", r.name, r.cost, ""]),
          ...v.items.map((r) => ["Essentials", r.name, r.cost, r.have ? "yes" : "no"]),
        ],
      };
    },
  },

  hourly: {
    title: "Hourly ↔ salary converter",
    intro: "Compare an hourly wage with a yearly salary, counting weeks off without pay.",
    explain:
      "Yearly pay = hourly rate × hours per week × weeks worked, where weeks worked is 52 minus your unpaid weeks off. Going the other way, hourly rate = salary ÷ (hours per week × weeks worked). Monthly is yearly ÷ 12 and weekly is yearly ÷ 52. These are amounts before taxes.",
    fields: [
      [
        "Convert",
        "dir",
        {
          options: [
            ["toYearly", "Hourly to yearly"],
            ["toHourly", "Yearly to hourly"],
          ],
        },
      ],
      ["Hourly rate", "hourly", { ...$o, if: "dir=toYearly" }],
      ["Yearly salary", "yearly", { ...$o, if: "dir=toHourly" }],
      ["Hours per week", "hours", { unit: "hours", def: 40, max: 168 }],
      ["Weeks off without pay", "unpaid", { unit: "weeks", max: 51 }],
    ],
    run(v) {
      const yearly =
          v.dir === "toYearly" ? F.hourlyToYearly(v.hourly, v.hours, v.unpaid) : v.yearly,
        hourly = v.dir === "toYearly" ? v.hourly : F.yearlyToHourly(v.yearly, v.hours, v.unpaid);
      return {
        live:
          big(
            v.dir === "toYearly" ? `${money(yearly)} a year` : `${money(hourly)} an hour`,
            ` before taxes, working ${52 - v.unpaid} weeks`,
          ) +
          kv([
            ["Hourly", money(hourly)],
            ["Weekly (average)", money(F.round2(yearly / 52))],
            ["Monthly (average)", money(F.round2(yearly / 12))],
            ["Yearly", money(yearly)],
          ]),
      };
    },
  },

  compound: {
    title: "Start early: compound growth",
    intro:
      "Compare saving the same monthly amount starting at two different ages. The growth rate is an assumption, not a promise.",
    explain:
      "Each month, the balance grows by the yearly rate ÷ 12, then your deposit is added. Starting earlier means more deposits and more months of growth on growth. The rate you enter is an assumption: real investments go up and down, can lose money, and past returns do not predict future ones.",
    csv: true,
    fields: [
      ["Monthly amount", "monthly", { ...$o, def: 50 }],
      ["Yearly growth rate (an assumption)", "rate", { ...P, def: 5, max: 30 }],
      ["First starting age", "startA", { unit: "age", def: 18, min: 10, max: 99, int: true }],
      ["Second starting age", "startB", { unit: "age", def: 28, min: 10, max: 99, int: true }],
      ["Age at the end", "endAge", { unit: "age", def: 65, min: 11, max: 100, int: true }],
    ],
    run(v) {
      if (v.startA >= v.endAge || v.startB >= v.endAge)
        return { live: warn("Both starting ages must be younger than the age at the end.") };
      const s = F.startEarly({
          monthlyDeposit: v.monthly,
          rate: v.rate,
          startA: v.startA,
          startB: v.startB,
          endAge: v.endAge,
        }),
        lo = Math.min(v.startA, v.startB),
        row = (age, r) => [`Age ${age}`, money(r.contributed), money(r.growth), money(r.total)],
        diff = F.round2(Math.abs(s.a.total - s.b.total));
      return {
        live:
          table(
            ["Start", "You put in", "Growth (assumed)", `Total at ${v.endAge}`],
            [row(v.startA, s.a), row(v.startB, s.b)],
            "Two starting ages compared",
          ) +
          `<p>Starting at ${Math.min(v.startA, v.startB)} instead of ${Math.max(v.startA, v.startB)} ends with ${money(diff)} more, using the same ${money(v.monthly)} a month at an assumed ${pct(v.rate)} a year.</p>`,
        more: lineChart(
          [
            { name: `Start at ${v.startA}`, points: s.a.byAge },
            { name: `Start at ${v.startB}`, points: s.b.byAge },
          ],
          [`Age ${lo}`, `Age ${v.endAge}`],
          money,
          "Balance by age",
        ),
        csv: [
          ["Age", `Start at ${v.startA}`, `Start at ${v.startB}`],
          ...s.a.byAge.map((b, i) => [lo + i, b, s.b.byAge[i]]),
        ],
      };
    },
  },

  unit: {
    title: "Grocery unit-price comparer",
    intro: "Compare 2 to 4 items by price per ounce, gram or count to find the better deal.",
    explain:
      "Price per unit = price ÷ amount, after converting the amount to the unit you compare by (1 pound = 16 ounces, 1 ounce ≈ 28.35 grams, 1 kilogram = 1,000 grams). Weights can only be compared with weights, and counts with counts.",
    csv: true,
    fields: [
      [
        "Compare price per",
        "per",
        {
          options: [
            ["oz", "Ounce"],
            ["g", "Gram"],
            ["count", "Item (count)"],
          ],
        },
      ],
    ],
    rows: [
      {
        key: "items",
        label: "Items",
        item: "Item",
        add: "Add an item",
        min: 2,
        max: 4,
        cols: [
          ["Name", "name", { type: "text" }],
          ["Price", "price", $o],
          ["Amount", "qty", { unit: "" }],
          [
            "Unit",
            "unit",
            {
              options: [
                ["oz", "oz"],
                ["lb", "lb"],
                ["g", "g"],
                ["kg", "kg"],
                ["count", "count"],
              ],
            },
          ],
        ],
        def: [
          { name: "Item A", price: 0, qty: 0, unit: "oz" },
          { name: "Item B", price: 0, qty: 0, unit: "oz" },
        ],
      },
    ],
    run(v) {
      const label = { oz: "ounce", g: "gram", count: "item" }[v.per],
        items = v.items.map((r, i) => ({
          ...r,
          name: r.name.trim() || `Item ${i + 1}`,
          each: r.price > 0 ? F.unitPrice(r.price, r.qty, r.unit, v.per) : null,
        })),
        ok = items.filter((r) => r.each !== null);
      if (ok.length < 2)
        return {
          live: warn(
            `Enter a price and amount for at least two items that can be measured per ${label}. Weights compare with weights, counts with counts.`,
          ),
        };
      const best = Math.min(...ok.map((r) => r.each)),
        fmt = (n) => `$${n < 0.1 ? n.toFixed(4) : n.toFixed(3)}`;
      return {
        live:
          table(
            ["Item", `Price per ${label}`],
            items.map((r) => [
              esc(r.name),
              r.each === null
                ? "Can't compare"
                : fmt(r.each) + (r.each === best ? " (lowest)" : ""),
            ]),
            `Price per ${label}`,
          ) +
          `<p>Lowest price per ${label}: ${esc(
            ok
              .filter((r) => r.each === best)
              .map((r) => r.name)
              .join(", "),
          )}.</p>`,
        csv: [
          ["Item", "Price", "Amount", "Unit", `Price per ${label}`],
          ...items.map((r) => [r.name, r.price, r.qty, r.unit, r.each === null ? "" : r.each]),
        ],
      };
    },
  },

  tip: {
    title: "Tip and bill splitter",
    intro: "Add a tip and split the bill evenly.",
    explain:
      "Tip = bill × tip percentage. Total = bill + tip. Each person's share is the total ÷ the number of people, rounded up to the next cent so the bill is covered; any extra cents are shown.",
    fields: [
      ["Bill amount", "bill", $o],
      ["Tip", "tipPct", { ...P, def: 15 }],
      ["Number of people", "people", { unit: "people", def: 1, min: 1, max: 100, int: true }],
    ],
    run(v) {
      const t = F.tipSplit(v);
      return {
        live:
          big(money(t.each), v.people > 1 ? " per person" : " total") +
          kv([
            ["Tip", money(t.tip)],
            ["Total with tip", money(t.total)],
          ]) +
          (t.extra > 0 ? `<p>Rounding up leaves ${money(t.extra)} extra.</p>` : ""),
      };
    },
  },
};

// Fields a lesson's calculator block may pre-fill. Must match TOOL_FIELDS in blocks.py.
export const prefill = (tool) =>
  TOOLS[tool].prefill || TOOLS[tool].fields.filter(([, , o = {}]) => !o.options && !o.type);

function input([label, key, o = {}], value, inRow) {
  const v =
      value ??
      o.def ??
      (o.options ? o.options[0][0] : o.type === "text" ? "" : o.type === "check" ? false : 0),
    name = inRow ? `data-col="${key}"` : `name="${key}"`,
    cond = o.if ? ` data-if="${o.if}"` : "",
    unit = o.unit ? ` (${o.unit})` : "";
  if (o.type === "check")
    return `<label class="check"${cond}><input type="checkbox" ${name}${v ? " checked" : ""}> ${esc(label)}</label>`;
  const control = o.options
    ? `<select ${name}>${o.options.map(([val, l]) => `<option value="${val}"${String(v) === val ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`
    : o.type
      ? `<input type="${o.type}" ${name} value="${esc(v)}"${o.type === "text" ? ' maxlength="60"' : ""}>`
      : `<input type="number" inputmode="decimal" ${name} value="${esc(v)}" min="${o.min ?? 0}"${o.max !== undefined ? ` max="${o.max}"` : ""} step="${o.int ? 1 : "any"}">`;
  return `<label class="field"${cond}>${esc(label + unit)}${control}</label>`;
}

const rowHTML = (g, r = {}) =>
  `<div class="trow" role="group" aria-label="${esc(g.item)}">${g.cols.map((c) => input(c, r[c[1]], true)).join("")}` +
  `<button type="button" class="text-link" data-row-del>Remove<span class="sr-only"> this ${esc(g.item.toLowerCase())}</span></button></div>`;

export function calcForm(tool, values = {}, cls = "", resetTo = values) {
  const t = TOOLS[tool];
  if (!t) return "";
  const v = t.legacy ? t.legacy(values) : values;
  return (
    `<form class="panel calc${cls}" data-tool="${tool}" data-values="${esc(JSON.stringify(resetTo))}" data-cls="${esc(cls)}" novalidate>` +
    `<h2>${esc(t.title)}</h2><p>${esc(t.intro)}</p>` +
    `<div class="form-grid">${t.fields.map((f) => input(f, v[f[1]])).join("")}</div>` +
    (t.rows || [])
      .map(
        (g) =>
          `<fieldset class="rows" data-rows="${g.key}"><legend>${esc(g.label)}</legend><div class="row-list">` +
          (Array.isArray(v[g.key]) ? v[g.key] : g.def).map((r) => rowHTML(g, r)).join("") +
          `</div><button type="button" class="secondary" data-row-add="${g.key}">${esc(g.add)}</button></fieldset>`,
      )
      .join("") +
    `<div class="result" aria-live="polite"></div><div class="result-more"></div>` +
    `<details class="explain"><summary>How the math works</summary><p>${esc(t.explain)}</p></details>` +
    `<div class="tool-actions no-print"><button type="button" class="secondary" data-tool-reset>Reset</button>` +
    `<button type="button" class="secondary" data-tool-print>Print / Save as PDF</button>` +
    (t.csv ? `<button type="button" class="secondary" data-tool-csv>Export CSV</button>` : "") +
    `</div></form>`
  );
}

// Reads every visible input. Returns checked numbers (v), the raw entries for saving, and friendly errors.
function read(form) {
  const t = TOOLS[form.dataset.tool],
    v = {},
    raw = {},
    errors = [];
  form.querySelectorAll("[data-if]").forEach((el) => {
    const [k, vals] = el.dataset.if.split("=");
    el.hidden = !vals.split("|").includes(form.elements[k]?.value);
  });
  const parse = (el, [label, , o = {}], where) => {
    if (o.type === "check") return el.checked;
    if (o.options) return o.options.some(([x]) => x === el.value) ? el.value : o.options[0][0];
    if (o.type) return el.value.trim();
    if (el.closest("[hidden]")) return 0;
    const n = Number(el.value),
      min = o.min ?? 0;
    let msg = "";
    if (el.value.trim() === "" || el.validity.badInput || !Number.isFinite(n))
      msg = "needs a number";
    else if (n < min) msg = `must be ${min} or more`;
    else if (o.max !== undefined && n > o.max) msg = `must be ${o.max} or less`;
    else if (o.int && !Number.isInteger(n)) msg = "must be a whole number";
    if (msg) errors.push(`${where}“${label}” ${msg}.`);
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    return n;
  };
  for (const f of t.fields) {
    const el = form.elements[f[1]];
    v[f[1]] = parse(el, f, "");
    raw[f[1]] = el.value;
  }
  for (const g of t.rows || []) {
    const rows = [...form.querySelectorAll(`[data-rows="${g.key}"] .trow`)];
    v[g.key] = rows.map((row, i) =>
      Object.fromEntries(
        g.cols.map((c) => [
          c[1],
          parse(row.querySelector(`[data-col="${c[1]}"]`), c, `${g.item} ${i + 1}: `),
        ]),
      ),
    );
    raw[g.key] = rows.map((row) =>
      Object.fromEntries(
        g.cols.map((c) => {
          const el = row.querySelector(`[data-col="${c[1]}"]`);
          return [c[1], c[2]?.type === "check" ? el.checked : el.value];
        }),
      ),
    );
  }
  return { v, raw, errors };
}

export function calculate(form) {
  const t = TOOLS[form.dataset.tool];
  if (!t) return;
  const { v, errors } = read(form),
    live = form.querySelector(".result"),
    more = form.querySelector(".result-more"),
    open = [...more.querySelectorAll("details")].map((d) => d.open);
  if (errors.length) {
    live.innerHTML = warn(errors.slice(0, 4).map(esc).join("<br>"));
    more.innerHTML = "";
    return;
  }
  const r = t.run(v);
  live.innerHTML = r.live;
  more.innerHTML = r.more || "";
  more.querySelectorAll("details").forEach((d, i) => (d.open = open[i] || false));
}

const PRIVACY =
  `<p class="notice">These tools run in your browser. Nothing you type is sent to How2 unless you are signed in and press “Save to my account.” ` +
  `Never enter bank logins, account numbers or Social Security numbers. Results are estimates for learning, not financial advice.</p>`;

export function toolsPage(key) {
  if (key === "meals")
    return `<div class="layout"><p><a class="text-link" href="/tools">← All tools</a></p>${mealPlanner()}</div>`;
  if (key && !TOOLS[key])
    return `<div class="layout"><h1>Tool not found</h1><p><a href="/tools">See all tools</a></p></div>`;
  if (key)
    return (
      `<div class="layout"><p class="no-print"><a class="text-link" href="/tools">← All tools</a></p>${PRIVACY}` +
      calcForm(key, {}, " tool-page", {}) +
      `<section class="panel tool-save no-print" aria-labelledby="save-h"><h2 id="save-h">Save to my account</h2>` +
      (S.user
        ? `<p>Saving sends these entries to How2 so you can open them later. You can keep up to 20 and delete them any time.</p>` +
          `<label class="field">Name for these entries<input id="save-name" maxlength="60" required></label>` +
          `<button type="button" class="primary" data-tool-save>Save to my account</button><div id="saved-list" aria-live="polite"></div>`
        : `<p><a href="/login">Sign in</a> if you want to save these entries to your account. You can use every tool without signing in.</p>`) +
      `</section></div>`
    );
  return (
    `<div class="layout"><div class="page-head">` +
    `<span class="eyebrow">LESS GUESSWORK. MORE GAME PLAN.</span>` +
    `<h1>A little help with the numbers.</h1>` +
    `<p>Simple tools for real-life decisions. No bank connection needed.</p></div>${PRIVACY}` +
    `<ul class="tool-cards">${Object.entries(TOOLS)
      .map(
        ([k, t]) =>
          `<li><a class="tool-card" href="/tools/${k}"><h2>${esc(t.title)}</h2><p>${esc(t.intro)}</p></a></li>`,
      )
      .join(
        "",
      )}<li><a class="tool-card" href="/tools/meals"><h2>Beginner meal planner</h2><p>Build a simple meal plan from reviewed recipes and a weekly food budget.</p></a></li></ul></div>`
  );
}

export async function loadSaved() {
  const box = $("#saved-list"),
    form = $(".calc.tool-page");
  if (!box || !form || !S.user) return;
  try {
    const list = (await api("tools/saved")).saved.filter((x) => x.tool === form.dataset.tool);
    box.innerHTML = list.length
      ? `<h3>Your saved entries</h3><ul class="saved-tools">${list
          .map(
            (x) =>
              `<li><span>${esc(x.name)} <span class="muted">(${esc(x.updated.slice(0, 10))})</span></span>` +
              `<button type="button" class="secondary" data-tool-load="${x.id}">Open<span class="sr-only"> ${esc(x.name)}</span></button>` +
              `<button type="button" class="text-link" data-tool-del="${x.id}">Delete<span class="sr-only"> ${esc(x.name)}</span></button></li>`,
          )
          .join("")}</ul>`
      : `<p class="muted">Nothing saved for this tool yet.</p>`;
    box._list = list;
  } catch (e) {
    box.textContent = e.message;
  }
}

function replaceForm(form, values, resetTo) {
  form.insertAdjacentHTML(
    "afterend",
    calcForm(form.dataset.tool, values, form.dataset.cls, resetTo),
  );
  const fresh = form.nextElementSibling;
  form.remove();
  calculate(fresh);
  return fresh;
}

function download(form) {
  const r = TOOLS[form.dataset.tool].run(read(form).v);
  if (!r.csv) return toast("Fix the highlighted entries first.");
  // Quote every text cell and defuse spreadsheet formulas in user-typed names.
  const cell = (x) =>
      typeof x === "number"
        ? String(x)
        : `"${String(x)
            .replace(/^([=+\-@\t\r])/, "'$1")
            .replace(/"/g, '""')}"`,
    a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([r.csv.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv" }),
  );
  a.download = `how2-${form.dataset.tool}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function bindToolEvents() {
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const form = b.closest(".calc") || $(".calc.tool-page");
    if (!form) return;
    try {
      if (b.dataset.rowAdd) {
        const g = TOOLS[form.dataset.tool].rows.find((g) => g.key === b.dataset.rowAdd),
          list = b.previousElementSibling;
        if (list.children.length >= (g.max || 20))
          return toast(`You can add up to ${g.max || 20}.`);
        list.insertAdjacentHTML(
          "beforeend",
          rowHTML(
            g,
            Object.fromEntries(g.cols.filter((c) => c[2]?.type === "text").map((c) => [c[1], ""])),
          ),
        );
        list.lastElementChild.querySelector("input,select").focus();
        calculate(form);
      } else if (b.hasAttribute("data-row-del")) {
        const set = b.closest(".rows"),
          g = TOOLS[form.dataset.tool].rows.find((g) => g.key === set.dataset.rows);
        if (set.querySelectorAll(".trow").length <= (g.min || 1))
          return toast(`Keep at least ${g.min || 1}.`);
        b.closest(".trow").remove();
        set.querySelector("[data-row-add]").focus();
        calculate(form);
      } else if (b.hasAttribute("data-tool-reset")) {
        replaceForm(form, JSON.parse(form.dataset.values)).querySelector("input,select").focus();
        toast("Entries reset.");
      } else if (b.hasAttribute("data-tool-print")) {
        form.classList.add("printing");
        document.body.classList.add("print-one");
        addEventListener(
          "afterprint",
          () => {
            form.classList.remove("printing");
            document.body.classList.remove("print-one");
          },
          { once: true },
        );
        window.print();
      } else if (b.hasAttribute("data-tool-csv")) download(form);
      else if (b.hasAttribute("data-tool-save")) {
        const name = $("#save-name").value.trim(),
          { raw, errors } = read(form);
        if (!name) return toast("Give these entries a name first.");
        if (errors.length) return toast("Fix the highlighted entries first.");
        const id = Number(form.dataset.savedId) || undefined;
        const r = await api("tools/saved", "POST", {
          id,
          tool: form.dataset.tool,
          name,
          inputs: raw,
        });
        form.dataset.savedId = r.id;
        toast("Saved to your account.");
        await loadSaved();
      } else if (b.dataset.toolLoad) {
        const x = $("#saved-list")._list.find((x) => x.id === Number(b.dataset.toolLoad));
        replaceForm(form, x.inputs, {}).dataset.savedId = x.id;
        $("#save-name").value = x.name;
        toast(`Opened “${x.name}”.`);
      } else if (b.dataset.toolDel) {
        if (!confirm("Delete these saved entries?")) return;
        await api(`tools/saved/${b.dataset.toolDel}`, "DELETE");
        if (form.dataset.savedId === b.dataset.toolDel) delete form.dataset.savedId;
        toast("Deleted.");
        await loadSaved();
        $("#save-name").focus();
      }
    } catch (err) {
      toast(err.message);
    }
  });
}

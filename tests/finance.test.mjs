// Run with: node tests/finance.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as f from "../static/js/tools/finance.js";

test("rounds to cents, including half cents and negatives", () => {
  assert.equal(f.round2(1.005), 1.01);
  assert.equal(f.round2(0.1 + 0.2), 0.3);
  assert.equal(f.round2(-2.675), -2.68);
  assert.equal(f.round2(0), 0);
});

test("amortization matches the standard payment and pays the loan to zero", () => {
  const a = f.amortize(20000, 6, 60);
  assert.equal(a.payment, 386.66);
  assert.equal(a.schedule.length, 60);
  assert.equal(a.schedule.at(-1).balance, 0);
  assert.equal(a.totalInterest, f.round2(a.schedule.reduce((s, r) => s + r.payment, 0) - 20000));
  assert.ok(Math.abs(a.totalInterest - 3199.36) < 1);
  const zero = f.amortize(1200, 0, 12);
  assert.equal(zero.payment, 100);
  assert.equal(zero.totalInterest, 0);
  assert.deepEqual(f.amortize(0, 5, 12).schedule, []);
  assert.deepEqual(f.amortize(1000, 5, 0).schedule, []);
});

test("monthly compounding grows savings and solves the required deposit", () => {
  assert.equal(f.growth({ start: 1000, monthlyDeposit: 0, rate: 12, months: 12 }).at(-1), 1126.83);
  const plan = f.savingsPlan({ current: 0, monthlyDeposit: 100, rate: 0, goal: 1000 });
  assert.equal(plan.months, 10);
  assert.equal(plan.interest, 0);
  const need = f.requiredMonthly({ goal: 1000, current: 0, rate: 0, months: 10 });
  assert.equal(need, 100);
  const withRate = f.requiredMonthly({ goal: 5000, current: 500, rate: 4, months: 24 });
  const end = f.growth({ start: 500, monthlyDeposit: withRate, rate: 4, months: 24 }).at(-1);
  assert.ok(Math.abs(end - 5000) < 1);
  assert.equal(f.requiredMonthly({ goal: 100, current: 200, months: 5 }), 0);
  assert.equal(f.requiredMonthly({ goal: 100, current: 0, months: 0 }), null);
  const stuck = f.savingsPlan({ current: 0, monthlyDeposit: 0, rate: 0, goal: 100 });
  assert.equal(stuck.reached, false);
});

test("avalanche pays the highest APR first; snowball pays the smallest balance first", () => {
  const debts = [
    { name: "Small", balance: 500, apr: 10, min: 25 },
    { name: "Costly", balance: 3000, apr: 25, min: 75 },
  ];
  const av = f.payoff(debts, 200, "avalanche"),
    sn = f.payoff(debts, 200, "snowball");
  assert.ok(av.done && sn.done);
  assert.deepEqual(sn.order, ["Small", "Costly"]);
  assert.equal(av.order[av.order.length - 1], "Small");
  assert.ok(av.totalInterest <= sn.totalInterest);
  assert.ok(av.payoffMonths[1] < sn.payoffMonths[1]);
  const never = f.payoff([{ name: "A", balance: 10000, apr: 30, min: 50 }], 0);
  assert.equal(never.done, false);
  assert.equal(never.months, null);
  assert.equal(f.payoff([], 100).done, true);
});

test("credit card minimum-only takes longer and costs more than a fixed payment", () => {
  const c = f.cardPayoff({ balance: 2000, apr: 22, minPct: 2, minFloor: 25, fixed: 150 });
  assert.ok(c.minimum.done && c.fixed.done);
  assert.ok(c.minimum.months > c.fixed.months);
  assert.ok(c.minimum.interest > c.fixed.interest);
  const low = f.cardPayoff({ balance: 2000, apr: 22, minPct: 1, minFloor: 0, fixed: 10 });
  assert.equal(low.fixed.done, false);
});

test("paycheck, income, budget and small tools", () => {
  const p = f.paycheck({ yearlyGross: 52000, periods: 26, federal: 10, state: 5 });
  assert.equal(p.gross, 2000);
  assert.equal(p.socialSecurity, 124);
  assert.equal(p.medicare, 29);
  assert.equal(p.net, 2000 - 200 - 100 - 124 - 29);
  assert.equal(f.income([1000, 1500, 0], "add"), 2500);
  assert.equal(f.income([1000, 1500], "lowest"), 1000);
  assert.equal(f.income([1000, 1500], "average"), 1250);
  assert.equal(f.income([], "average"), 0);
  const b = f.budgetSummary(
    [
      { kind: "need", amount: 1000 },
      { kind: "want", amount: 300 },
      { kind: "save", amount: 200 },
    ],
    2000,
  );
  assert.deepEqual([b.need, b.want, b.save, b.left], [1000, 300, 200, 500]);
  assert.equal(b.guide.need, 1000);
  assert.deepEqual(
    f.emergencyFund({ costs: 1000, months: 3, current: 1000, monthlyDeposit: 300 }),
    {
      goal: 3000,
      gap: 2000,
      monthsToGoal: 7,
    },
  );
  assert.equal(
    f.emergencyFund({ costs: 1000, months: 3, current: 0, monthlyDeposit: 0 }).monthsToGoal,
    null,
  );
  assert.equal(f.hourlyToYearly(20, 40, 2), 40000);
  assert.equal(f.yearlyToHourly(40000, 40, 2), 20);
  assert.equal(f.yearlyToHourly(40000, 0), 0);
  assert.deepEqual(
    f.rentRange(3000, 30).map((r) => r.rent),
    [750, 900, 1050],
  );
  assert.ok(Math.abs(f.unitPrice(4, 1, "lb", "oz") - 0.25) < 1e-9);
  assert.equal(f.unitPrice(4, 2, "count", "oz"), null);
  assert.equal(f.unitPrice(4, 0, "oz", "oz"), null);
  assert.deepEqual(f.tipSplit({ bill: 100, tipPct: 18, people: 3 }), {
    tip: 18,
    total: 118,
    each: 39.34,
    extra: 0.02,
  });
  const s = f.startEarly({ monthlyDeposit: 100, rate: 5, startA: 18, startB: 28, endAge: 65 });
  assert.ok(s.a.total > s.b.total);
  assert.equal(s.a.contributed, 100 * 12 * 47);
  assert.equal(s.b.byAge[0], 0);
  assert.equal(f.monthsUntil(new Date(2026, 0, 15), new Date(2027, 2, 1)), 14);
});

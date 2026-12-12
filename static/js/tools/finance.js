// Pure money math for the browser tools. No DOM code here, so `node tests/finance.test.mjs` can test it.
// Rates are percentages (5 means 5%) and money is in dollars, unless a name says otherwise.

export const round2 = (n) => (Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-8)) / 100 || 0;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const monthly = (aprPct) => aprPct / 100 / 12;
const LIMIT = 1200; // months; longer than 100 years counts as "never"

// Employee payroll tax rates, dated and sourced. Update the year and rates together.
export const PAYROLL = {
  year: 2026,
  socialSecurity: 6.2,
  medicare: 1.45,
  source: "https://www.irs.gov/taxtopics/tc751",
};

export const PERIODS = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };

export function income(amounts, mode = "add") {
  const xs = amounts.filter((x) => x > 0);
  if (!xs.length) return 0;
  if (mode === "lowest") return Math.min(...xs);
  if (mode === "average") return round2(sum(xs) / xs.length);
  return round2(sum(xs));
}

// categories: [{name, kind: "need"|"want"|"save", amount, actual}]
export function budgetSummary(categories, monthlyIncome) {
  const by = (k) => round2(sum(categories.filter((c) => c.kind === k).map((c) => c.amount)));
  const need = by("need"),
    want = by("want"),
    save = by("save"),
    total = round2(need + want + save);
  return {
    need,
    want,
    save,
    total,
    left: round2(monthlyIncome - total),
    guide: {
      need: round2(monthlyIncome * 0.5),
      want: round2(monthlyIncome * 0.3),
      save: round2(monthlyIncome * 0.2),
    },
    actualTotal: round2(sum(categories.map((c) => c.actual || 0))),
  };
}

export function paycheck({ yearlyGross, periods, federal = 0, state = 0, ss, medicare }) {
  const gross = round2(yearlyGross / periods),
    part = (pct) => round2((gross * pct) / 100),
    taxes = {
      federal: part(federal),
      state: part(state),
      socialSecurity: part(ss ?? PAYROLL.socialSecurity),
      medicare: part(medicare ?? PAYROLL.medicare),
    };
  return { gross, ...taxes, net: round2(gross - sum(Object.values(taxes))) };
}

// Monthly compounding: each month earns interest, then the deposit is added.
export function savingsPlan({ current, monthlyDeposit, rate = 0, goal }) {
  const r = monthly(rate),
    balances = [round2(current)];
  let b = current;
  while (b < goal && balances.length <= LIMIT) {
    b = b * (1 + r) + monthlyDeposit;
    balances.push(round2(b));
    if (r === 0 && monthlyDeposit <= 0) break;
  }
  const months = balances.length - 1,
    reached = b >= goal;
  return {
    months,
    reached,
    balances,
    interest: round2(b - current - monthlyDeposit * months),
  };
}

export function requiredMonthly({ goal, current, rate = 0, months }) {
  if (months <= 0) return null;
  const r = monthly(rate),
    grown = current * (1 + r) ** months,
    left = goal - grown;
  if (left <= 0) return 0;
  return round2(r === 0 ? left / months : (left * r) / ((1 + r) ** months - 1));
}

export function growth({ start = 0, monthlyDeposit, rate = 0, months }) {
  const r = monthly(rate),
    balances = [round2(start)];
  let b = start;
  for (let m = 0; m < months; m++) {
    b = b * (1 + r) + monthlyDeposit;
    balances.push(round2(b));
  }
  return balances;
}

export function monthsUntil(from, to) {
  return (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
}

export function emergencyFund({ costs, months, current, monthlyDeposit }) {
  const goal = round2(costs * months),
    gap = round2(Math.max(0, goal - current));
  return {
    goal,
    gap,
    monthsToGoal: gap === 0 ? 0 : monthlyDeposit > 0 ? Math.ceil(gap / monthlyDeposit) : null,
  };
}

// Fixed-payment loan. Interest is rounded to cents each month; the last payment clears the rest.
export function amortize(principal, apr, months) {
  if (principal <= 0 || months <= 0)
    return { payment: 0, schedule: [], totalInterest: 0, totalPaid: 0 };
  const r = monthly(apr),
    payment = round2(r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months)),
    schedule = [];
  let balance = principal;
  for (let m = 1; m <= months && balance > 0; m++) {
    const interest = round2(balance * r),
      pay = m === months || payment > balance + interest ? round2(balance + interest) : payment;
    balance = round2(balance + interest - pay);
    schedule.push({ month: m, payment: pay, interest, principal: round2(pay - interest), balance });
  }
  const totalInterest = round2(sum(schedule.map((s) => s.interest)));
  return { payment, schedule, totalInterest, totalPaid: round2(principal + totalInterest) };
}

// Pays every minimum, then puts the extra (plus minimums freed by paid-off debts) on the target debt.
// avalanche: highest APR first. snowball: smallest balance first.
export function payoff(debts, extra = 0, method = "avalanche") {
  const ds = debts
      .filter((d) => d.balance > 0)
      .map((d, i) => ({ ...d, i, left: d.balance, paidOff: null })),
    budget = sum(ds.map((d) => d.min)) + extra,
    schedule = [],
    order = [];
  let month = 0,
    totalInterest = 0;
  const rank = (a, b) =>
    method === "snowball" ? a.left - b.left || b.apr - a.apr : b.apr - a.apr || a.left - b.left;
  while (ds.some((d) => d.left > 0) && month < LIMIT) {
    month++;
    let cash = budget,
      interest = 0;
    for (const d of ds.filter((d) => d.left > 0)) {
      const i = round2(d.left * monthly(d.apr));
      d.left = round2(d.left + i);
      interest += i;
    }
    for (const d of ds.filter((d) => d.left > 0)) {
      const pay = Math.min(d.min, d.left, cash);
      d.left = round2(d.left - pay);
      cash = round2(cash - pay);
    }
    for (const d of ds.filter((d) => d.left > 0).sort(rank)) {
      const pay = Math.min(d.left, cash);
      d.left = round2(d.left - pay);
      cash = round2(cash - pay);
    }
    for (const d of ds)
      if (d.left === 0 && d.paidOff === null) {
        d.paidOff = month;
        order.push(d.name);
      }
    totalInterest = round2(totalInterest + interest);
    schedule.push({
      month,
      interest: round2(interest),
      paid: round2(budget - cash),
      balances: ds.map((d) => d.left),
    });
    if (month === 1 && sum(ds.map((d) => d.left)) >= sum(ds.map((d) => d.balance))) break;
  }
  const done = ds.every((d) => d.left === 0);
  return {
    done,
    months: done ? month : null,
    totalInterest,
    order,
    payoffMonths: ds.map((d) => d.paidOff),
    schedule,
  };
}

// paymentFor(balance) gives the payment due each month.
function cardSim(balance, apr, paymentFor) {
  const r = monthly(apr),
    balances = [round2(balance)];
  let b = balance,
    interest = 0,
    month = 0;
  while (b > 0 && month < LIMIT) {
    month++;
    const i = round2(b * r),
      pay = Math.min(paymentFor(b), round2(b + i));
    if (pay <= i) return { done: false, months: null, interest: null, balances };
    b = round2(b + i - pay);
    interest = round2(interest + i);
    balances.push(b);
  }
  return { done: b === 0, months: b === 0 ? month : null, interest, balances };
}

export function cardPayoff({ balance, apr, minPct, minFloor, fixed }) {
  return {
    minimum: cardSim(balance, apr, (b) => Math.max(minFloor, round2((b * minPct) / 100))),
    fixed: cardSim(balance, apr, () => fixed),
  };
}

export function rentRange(monthlyIncome, pct) {
  return [pct - 5, pct, pct + 5]
    .filter((p) => p > 0 && p <= 100)
    .map((p) => ({ pct: p, rent: round2((monthlyIncome * p) / 100) }));
}

// Hourly workers are paid only for weeks they work, so unpaid weeks lower the yearly total.
export function hourlyToYearly(hourly, hoursPerWeek, unpaidWeeks = 0) {
  return round2(hourly * hoursPerWeek * (52 - unpaidWeeks));
}

export function yearlyToHourly(yearly, hoursPerWeek, unpaidWeeks = 0) {
  const hours = hoursPerWeek * (52 - unpaidWeeks);
  return hours > 0 ? round2(yearly / hours) : 0;
}

// Same monthly deposit and rate, starting at two different ages; balances by age at the end of each year.
export function startEarly({ monthlyDeposit, rate, startA, startB, endAge }) {
  const run = (age) => {
    const months = Math.max(0, (endAge - age) * 12),
      balances = growth({ monthlyDeposit, rate, months }),
      byAge = [];
    for (let a = Math.min(startA, startB); a <= endAge; a++)
      byAge.push(a <= age ? 0 : balances[(a - age) * 12]);
    const total = balances[months],
      contributed = round2(monthlyDeposit * months);
    return { total, contributed, growth: round2(total - contributed), byAge };
  };
  return { a: run(startA), b: run(startB) };
}

const TO = {
  oz: ["w", 28.349523125],
  lb: ["w", 453.59237],
  g: ["w", 1],
  kg: ["w", 1000],
  count: ["c", 1],
};

// Price per one `per` unit (oz, g or count). null when the units cannot be compared.
export function unitPrice(price, qty, unit, per) {
  if (!TO[unit] || !TO[per] || TO[unit][0] !== TO[per][0] || qty <= 0) return null;
  return price / ((qty * TO[unit][1]) / TO[per][1]);
}

export function tipSplit({ bill, tipPct, people }) {
  const tip = round2((bill * tipPct) / 100),
    total = round2(bill + tip),
    each = people > 0 ? Math.ceil(round2((total * 100) / people)) / 100 : 0;
  return { tip, total, each, extra: round2(each * people - total) };
}

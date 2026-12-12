// Browser grading must agree with blocks.py. Run: node tests/grade.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { grade, score } from "../static/js/lessons/grade.js";

const mc = { type: "multiple_choice", options: [{ correct: true }, { correct: false }, { correct: true }] };

test("multiple choice needs exactly the correct set", () => {
  assert.equal(grade(mc, [2, 0]), true);
  assert.equal(grade(mc, [0]), false);
  assert.equal(grade(mc, [0, 1, 2]), false);
});

test("true/false, ordering and matching", () => {
  assert.equal(grade({ type: "true_false", answer: false }, false), true);
  assert.equal(grade({ type: "ordering" }, [0, 1, 2]), true);
  assert.equal(grade({ type: "ordering" }, [1, 0, 2]), false);
  assert.equal(grade({ type: "matching" }, [0, 1]), true);
});

test("fill in the blank: numbers with tolerance, text ignoring case and spaces", () => {
  const num = { type: "fill_blank", kind: "number", answer: 500, tolerance: 0.5 };
  assert.equal(grade(num, "$500.25"), true);
  assert.equal(grade(num, "1,000"), false);
  assert.equal(grade(num, ""), false); // Number("") is 0, which must not count as an answer
  assert.equal(grade(num, "five hundred"), false);
  const text = { type: "fill_blank", kind: "text", accepted: ["Net  Pay"] };
  assert.equal(grade(text, "  net pay "), true);
});

test("score is the share right on the first try", () => {
  const blocks = [{ id: "a", type: "true_false" }, { id: "b", type: "ordering" }, { id: "t", type: "text" }];
  assert.equal(score(blocks, { a: { first: true }, b: { first: false } }), 0.5);
  assert.equal(score([{ id: "t", type: "text" }], {}), null);
});

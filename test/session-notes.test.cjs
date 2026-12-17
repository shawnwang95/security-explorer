const test = require("node:test");
const assert = require("node:assert/strict");
const evaluate = require("../docs/learn/session-notes.js");

test("the idle deadline rejects a quiet session even with a valid browser cookie", () => {
  assert.equal(evaluate(9, "quiet").reason, "valid");
  assert.equal(evaluate(10, "quiet").reason, "idle");
  assert.equal(evaluate(30, "quiet").reason, "idle");
});

test("activity moves the idle deadline but cannot extend the absolute lifetime", () => {
  assert.deepEqual(evaluate(12, "active"), {lastSeen:10, idleUntil:20, revoked:false, reason:"valid"});
  assert.equal(evaluate(29, "active").reason, "valid");
  assert.equal(evaluate(30, "active").reason, "absolute");
  assert.equal(evaluate(35, "active").lastSeen, 25);
});

test("revocation ends the session immediately without waiting for a deadline", () => {
  assert.equal(evaluate(7, "revoke").reason, "valid");
  assert.equal(evaluate(8, "revoke").reason, "revoked");
  assert.equal(evaluate(31, "revoke").reason, "revoked");
});

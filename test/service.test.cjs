const test = require("node:test");
const assert = require("node:assert/strict");
const evaluate = require("../docs/learn/service.js");

test("the caller stops before presenting its certificate to an unexpected server", () => {
  for (const caller of ["valid", "expired"]) {
    for (const read of ["granted", "denied"]) {
      assert.deepEqual(evaluate({server:"mismatch", caller, read}), ["fail", "skip", "skip"]);
    }
  }
});

test("an expired caller certificate prevents business authorization", () => {
  for (const read of ["granted", "denied"]) {
    assert.deepEqual(evaluate({server:"valid", caller:"expired", read}), ["pass", "fail", "skip"]);
  }
});

test("valid service identities still require a separate read grant", () => {
  const peers = {server:"valid", caller:"valid"};
  assert.deepEqual(evaluate({...peers, read:"denied"}), ["pass", "pass", "fail"]);
  assert.deepEqual(evaluate({...peers, read:"granted"}), ["pass", "pass", "pass"]);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const {decision, revocation} = require("../docs/learn/access.js");

test("read permission and matching attributes are independently required in the example", () => {
  for (const role of [true,false]) for (const match of [true,false]) {
    assert.deepEqual(decision({role,match}), {rbac:role, abac:match, allowed:role && match});
  }
});

test("revocation separates delivery to the application from replica lag", () => {
  assert.deepEqual([0,1,2,3].map(phase=>revocation({phase,authority:true}).result),
    ["allow","pending","fresh","deny"]);
  assert.deepEqual([0,1,2,3].map(phase=>revocation({phase,authority:false}).result),
    ["allow","pending","retry","deny"]);
  assert.equal(revocation({phase:2}).stale,true);
  assert.equal(revocation({phase:3}).stale,false);
});

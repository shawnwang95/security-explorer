const test = require("node:test");
const assert = require("node:assert/strict");
const evaluate = require("../docs/learn/token-notes.js");

function at(minute, refresh = "valid", target = "api") {
  return evaluate({minute, refresh, target});
}

test("ID token expiry leaves the app session and original API access intact", () => {
  assert.equal(at(4).id, true);
  assert.deepEqual(at(5), {id:false, access:true, session:true, action:"reuse"});
  assert.equal(at(14, "revoked").action, "reuse");
});

test("the first file request at access expiry depends on the refresh grant", () => {
  assert.deepEqual(at(15), {id:false, access:false, session:true, action:"refresh"});
  assert.equal(at(15, "absent").action, "authorize");
  assert.equal(at(15, "revoked").action, "rejected");
});

test("local reads never refresh, and a refresh grant cannot restore this app session", () => {
  for (const grant of ["valid", "absent", "revoked"]) {
    assert.equal(at(29, grant, "local").action, "local");
    for (const target of ["local", "api"]) {
      assert.equal(at(30, grant, target).action, "sign-in");
    }
  }
});

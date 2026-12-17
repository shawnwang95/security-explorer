const { test } = require("node:test");
const assert = require("node:assert/strict");
const sequence = require("../docs/learn/cookies.js");

function snapshots(ending) {
  const zh = sequence(ending, (a,b)=>a);
  const en = sequence(ending, (a,b)=>b);
  assert.equal(zh.length, 8);
  const states = rows => rows.map(row => row.slice(0,3));
  assert.deepEqual(states(zh), states(en));
  for (const [, , , label, explanation] of [...zh, ...en]) assert.ok(label && explanation);
  return states(zh);
}

test("the server creates a session before the browser saves the cookie", () => {
  for (const ending of ["logout", "timeout", "cleared"]) {
    assert.deepEqual(snapshots(ending).slice(0,5), [
      ["response", "empty", "none"],
      ["request", "empty", "valid"],
      ["response", "saved", "valid"],
      ["request", "saved", "valid"],
      ["response", "saved", "valid"]
    ]);
  }
});

test("logout revokes the server session and clears the browser cookie in the response", () => {
  assert.deepEqual(snapshots("logout").slice(5), [
    ["request", "saved", "revoked"],
    ["response", "deleted", "revoked"],
    ["request", "empty", "revoked"]
  ]);
});

test("the browser can send an old ID after a server timeout", () => {
  assert.deepEqual(snapshots("timeout").slice(5), [
    ["server", "saved", "expired"],
    ["request", "saved", "expired"],
    ["response", "deleted", "expired"]
  ]);
});

test("clearing a cookie locally leaves the server session intact", () => {
  assert.deepEqual(snapshots("cleared").slice(5), [
    ["browser", "deleted", "valid"],
    ["request", "empty", "valid"],
    ["response", "empty", "valid"]
  ]);
});

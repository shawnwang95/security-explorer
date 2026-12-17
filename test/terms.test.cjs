const { test } = require("node:test");
const assert = require("node:assert/strict");

global.window = {};
require("../docs/learn/terms.js");
require("../docs/learn/syllabus.js");
require("../docs/learn/questions.js");

const { termMap: { nodes, edges }, syllabus, lessonCatalog, interviewQuestions } = window;
const ids = new Set(nodes.map(node => node.id));

function checkPair(pair, label) {
  assert.ok(Array.isArray(pair) && pair.length === 2, label);
  for (const text of pair) assert.ok(typeof text === "string" && text.trim(), label);
}

test("PKCE follows lesson 2 without changing the eight main lesson numbers", () => {
  assert.equal(syllabus.length, 8);
  assert.deepEqual([...lessonCatalog.keys()], [1, 2, 2.1, 3, 4, 5, 6, 7, 8]);
  syllabus.forEach((lesson, index) => assert.equal(lessonCatalog.get(index + 1), lesson));
  assert.equal(lessonCatalog.get(2.1), syllabus[1].sublessons[0]);
  assert.equal(lessonCatalog.get(2.1).terms[0], "pkce");
});

test("terms have stable IDs, names, expansions and bilingual definitions", () => {
  assert.equal(ids.size, nodes.length, "duplicate term ID");
  for (const node of nodes) {
    assert.match(node.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(lessonCatalog.has(node.lesson), node.id);
    checkPair([node.zh, node.en], node.id);
    assert.match(node.full, /\S/, node.id);
    checkPair(node.desc, node.id);
  }
});

test("each relationship is bilingual, distinct and reachable from IAM", () => {
  const neighbors = new Map(nodes.map(node => [node.id, new Set()]));
  for (const { from, to, verb } of edges) {
    const label = from + " → " + to;
    assert.ok(ids.has(from) && ids.has(to) && from !== to, label);
    checkPair(verb, label);
    assert.ok(!neighbors.get(from).has(to), "duplicate pair " + label);
    neighbors.get(from).add(to);
    neighbors.get(to).add(from);
  }
  // A learner can follow a relationship in either direction.
  const visited = new Set(["iam"]);
  for (const id of visited) {
    for (const neighbor of neighbors.get(id)) visited.add(neighbor);
  }
  assert.deepEqual(visited, ids);
});

test("key learning paths preserve relationship direction", () => {
  for (const path of [
    ["authn", "authz", "data"],
    ["scim", "group", "role", "privilege", "authz"],
    ["oidc", "oauth", "delegation"],
    ["oauth", "pkce", "code-verifier", "code-challenge", "authorization-code", "token"],
    ["token", "bearer", "scope"],
    ["abac", "attribute"],
    ["replica", "revocation", "privilege"],
    ["authn", "user-identity", "delegation"],
    ["zero-trust", "least-privilege", "service"],
    ["forward-proxy", "reverse-proxy", "service"],
    ["https", "http", "cookie", "session"],
    ["https", "tls", "certificate"],
    ["mtls", "tls"],
    ["ca", "certificate"],
    ["kms", "kek", "dek", "data"],
    ["trust-center", "scanner", "finding"]
  ]) {
    for (let i = 1; i < path.length; i++) {
      const from = path[i - 1], to = path[i];
      assert.ok(edges.some(edge => edge.from === from && edge.to === to), from + " → " + to);
    }
  }
});

test("new identity and transport terms are linked from their own lessons", () => {
  for (const [lesson, terms] of [
    [2, ["bearer", "oauth"]],
    [2.1, ["pkce", "authorization-code", "code-verifier", "code-challenge"]],
    [3, ["attribute", "replica"]],
    [4, ["user-identity", "least-privilege", "forward-proxy", "reverse-proxy",
      "http", "https", "cookie", "tls", "ca", "certificate"]]
  ]) {
    for (const id of terms) {
      assert.equal(nodes.find(node => node.id === id)?.lesson, lesson, id);
      assert.ok(lessonCatalog.get(lesson).terms.includes(id), id);
    }
  }
});

test("each lesson has bilingual prompts and links to existing terms", () => {
  for (const lesson of lessonCatalog.values()) {
    for (const pair of [lesson.title, lesson.question, lesson.experiment, ...lesson.topics]) {
      checkPair(pair, lesson.title[1]);
    }
    assert.ok(lesson.terms.length > 0);
    assert.equal(new Set(lesson.terms).size, lesson.terms.length);
    for (const id of lesson.terms) assert.ok(ids.has(id), lesson.title[1] + " → " + id);
  }
});

test("interview questions and answers cover every lesson in both languages", () => {
  const covered = new Set();
  for (const { lesson, question, answer } of interviewQuestions) {
    covered.add(lesson);
    for (const pair of [question, answer]) {
      checkPair(pair, "lesson " + lesson);
      assert.match(pair[0], /\p{Script=Han}/u);
      assert.match(pair[1], /[A-Za-z]/);
    }
  }
  assert.deepEqual(covered, new Set(lessonCatalog.keys()));
});

test("each lesson path connects related terms and visits its own topic", () => {
  for (const [number, { path, title }] of lessonCatalog) {
    assert.ok(Array.isArray(path) && path.length >= 2, title[1]);
    assert.ok(nodes.some(node => node.lesson === number && path.includes(node.id)), title[1]);
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1], b = path[j];
      assert.ok(edges.some(({ from, to }) => (from === a && to === b) || (from === b && to === a)),
        title[1] + ": " + a + " ↔ " + b);
    }
  }
});

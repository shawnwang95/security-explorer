const { test } = require("node:test");
const assert = require("node:assert/strict");

global.window = {};
const ids = ["identity", "agent", "keys", "posture"];
for (const id of ids) require("../docs/labs/" + id + ".js");
require("../docs/diagrams/identity-agent.js");
require("../docs/diagrams/keys-posture.js");

const { securityLabs, labDiagrams, labArchitectures } = window;
const tones = new Set(["active", "blocked", "warning", "idle"]);
const ports = new Set(["top", "right", "bottom", "left"]);

function checkText(pair) {
  assert.ok(Array.isArray(pair) && pair.length === 2);
  for (const text of pair) assert.ok(typeof text === "string" && text.trim().length > 0);
}

function checkGraph(graph, controls, architecture) {
  checkText(graph.title);
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  assert.equal(nodes.size, graph.nodes.length, "node IDs must be unique");
  assert.ok(nodes.has(graph.initial));
  const occupied = new Set();
  for (const node of nodes.values()) {
    for (const pair of [node.label, node.value, node.detail]) checkText(pair);
    assert.ok(tones.has(node.tone));
    assert.ok(Number.isInteger(node.x) && node.x >= 0 && node.x <= 4);
    assert.ok(Number.isInteger(node.y) && node.y >= 0 && node.y <= 2);
    for (const col of [node.x, node.x + 1]) {
      const cell = node.y + "/" + col;
      assert.ok(!occupied.has(cell), "nodes overlap at " + cell);
      occupied.add(cell);
    }
  }
  const linkedControls = graph.nodes.flatMap(node => node.control ? [node.control] : []).sort();
  assert.deepEqual(linkedControls, controls.map(c => c.id).sort());
  for (const edge of graph.edges) {
    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    assert.ok(from && to && from !== to);
    assert.ok(tones.has(edge.tone));
    for (const side of [edge.fromSide, edge.toSide]) assert.ok(side === undefined || ports.has(side));
    if (architecture) checkText(edge.label);
    if (from.y === to.y && ![edge.fromSide, edge.toSide].some(side => side === "top" || side === "bottom")) {
      for (const node of nodes.values()) {
        assert.ok(node.y !== from.y || node.x <= Math.min(from.x, to.x) || node.x >= Math.max(from.x, to.x),
          edge.from + " → " + edge.to + " crosses " + node.id);
      }
    }
  }
}

for (const id of ids) {
  test(id + " diagrams have usable controls, bilingual text and unobstructed grid positions", () => {
    const lab = securityLabs[id];
    const scenarios = lab.controls.reduce((rows, control) =>
      rows.flatMap(row => control.options.map(option => ({ ...row, [control.id]: option.value }))), [{}]);
    for (const values of scenarios) {
      checkGraph(labDiagrams[id](values, lab.evaluate(values)), lab.controls, false);
    }
    checkGraph(labArchitectures[id], [], true);
  });
}

function diagram(id, changes) {
  const lab = securityLabs[id];
  const values = { ...lab.defaults, ...changes };
  const graph = labDiagrams[id](values, lab.evaluate(values));
  return {
    node: id => graph.nodes.find(n => n.id === id),
    edge: (from, to) => graph.edges.find(e => e.from === from && e.to === to),
  };
}

test("identity reads the primary only if the session is valid and the replica is behind", () => {
  const retry = diagram("identity", { primary: "down" });
  assert.equal(retry.edge("replica", "primary").tone, "blocked");
  assert.equal(retry.edge("primary", "grants").tone, "idle");
  assert.equal(retry.node("decision").tone, "warning");
  const caughtUp = diagram("identity", { replica: "current", primary: "down" });
  assert.equal(caughtUp.edge("replica", "grants").tone, "active");
  assert.equal(caughtUp.edge("replica", "primary").tone, "idle");
  assert.equal(diagram("identity", { session: "expired" }).edge("session", "replica").tone, "idle");
});

test("agent approval matches the version and is skipped after a missing delegation", () => {
  assert.equal(diagram("agent", { approval: "monthly" }).edge("approval", "decision").tone, "active");
  assert.equal(diagram("agent", { approval: "previous" }).edge("approval", "decision").tone, "blocked");
  assert.equal(diagram("agent", { delegation: "preview", approval: "monthly" }).node("approval").tone, "idle");
});

test("retirement distinguishes missing evidence from a known dependency", () => {
  const unknown = diagram("keys", { inventory: "unknown" });
  assert.equal(unknown.edge("inventory", "unwrap").tone, "warning");
  assert.equal(unknown.node("unwrap").tone, "blocked");
  assert.equal(diagram("keys", { recovery: "legacy" }).edge("recovery", "unwrap").tone, "blocked");
  assert.equal(diagram("keys", { inventory: "clear" }).node("unwrap").tone, "active");
});

test("posture keeps old evidence, active exceptions and healthy accounts distinct", () => {
  const stale = diagram("posture", { observation: "stale", exception: "active" });
  assert.equal(stale.edge("freshness", "assessment").tone, "warning");
  assert.equal(stale.node("exception").tone, "idle");
  const muted = diagram("posture", { observation: "boundary", exception: "active" });
  assert.equal(muted.node("assessment").tone, "warning");
  assert.equal(muted.node("publication").value[1], "Deferred");
  assert.equal(diagram("posture", { exception: "expired" }).node("publication").value[1], "Published");
  assert.equal(diagram("posture", { observation: "on" }).node("assessment").tone, "active");
  assert.equal(diagram("posture", { account: "foreign" }).node("freshness").tone, "idle");
});

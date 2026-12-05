const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const labsDir = path.join(__dirname, "../docs/labs");
for (const filename of fs.readdirSync(labsDir).filter(name => name.endsWith(".js"))) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(labsDir, filename), "utf8"), context, { filename });
  const id = path.basename(filename, ".js");
  const lab = context.window.securityLabs[id];
  for (const sample of lab.cases) {
    test(id + " / " + sample.label[1], () => {
      for (const control of lab.controls) {
        assert.ok(control.options.some(option => option.value === sample.values[control.id]));
      }
      const result = lab.evaluate(sample.values);
      assert.equal(result.allow, sample.allow);
      if (sample.outcome !== undefined) assert.equal(result.outcome, sample.outcome);
      assert.equal(result.steps.every(step => step.status === "pass"), sample.allow);
      assert.ok(sample.allow || result.steps.some(step => step.status === "fail"));
    });
  }
}

const { test } = require("node:test");
const assert = require("node:assert/strict");
const browserState = require("../docs/learn/identity-flow.js");
const { inspectCookie } = browserState;

const modes = ["fresh", "active", "expired", "outage"];
const steps = [1, 2, 3, 4, 5, 6, 7, 8];
const timeline = mode => steps.map(step => browserState(step, mode));

test("each browser request sends only the cookie for its destination", () => {
  for (const mode of modes) {
    assert.deepEqual(timeline(mode).map(s => s.sent),
      [null, mode === "fresh" ? null : "idp", null, null, null, "app", null, null], mode);
  }
});

test("first sign-in sets the IdP cookie on redirect and the app cookie after token validation", () => {
  const flow = timeline("fresh");
  assert.ok(flow.slice(0, 2).every(s => s.idp === "absent" && s.idpSession === "none"));
  assert.ok(flow.slice(2).every(s => s.idp === "new" && s.idpSession === "active"));
  assert.deepEqual(flow.map(s => s.written), [null, null, "idp", null, "app", null, null, null]);
});

test("an active IdP session is reused, and the app sets its own cookie in step 5", () => {
  const flow = timeline("active");
  assert.ok(flow.every(s => s.idp === "original" && s.idpSession === "active"));
  assert.deepEqual(flow.map(s => s.written), [null, null, null, null, "app", null, null, null]);
  for (const mode of ["fresh", "active", "expired"]) {
    const online = timeline(mode);
    assert.ok(online.every(s => s.blocked === false && s.existing === false));
    assert.ok(online.slice(0, 4).every(s => s.app === "absent" && s.appSession === "none"));
    assert.ok(online.slice(4).every(s => s.app === "new" && s.appSession === "active"));
  }
});

test("the original cookie survives IdP session expiry until the sign-in response replaces it", () => {
  const flow = timeline("expired");
  assert.ok(flow.slice(0, 2).every(s => s.idp === "original" && s.idpSession === "expired"));
  assert.ok(flow.slice(2).every(s => s.idp === "renewed" && s.idpSession === "active"));
  assert.deepEqual(flow.map(s => s.written), [null, null, "idp", null, "app", null, null, null]);
});

test("an outage blocks new sign-in and refresh, but an existing app session can be used", () => {
  const flow = timeline("outage");
  assert.deepEqual(flow.map(s => s.blocked), [false, true, true, true, true, false, false, true]);
  assert.ok(flow.every(s => s.idp === "original" && s.idpSession === "unknown" && s.written === null));
  assert.ok(flow.slice(0, 5).every(s => s.existing === false && s.app === "absent" && s.appSession === "none"));
  assert.ok(flow.slice(5).every(s => s.existing === true && s.app === "existing" && s.appSession === "active"));
});

test("backend token exchange, API access and refresh leave browser cookies untouched", () => {
  for (const mode of modes) {
    for (const step of [4, 7, 8]) {
      const before = browserState(step - 1, mode);
      const after = browserState(step, mode);
      assert.deepEqual([after.idp, after.app, after.sent, after.written],
        [before.idp, before.app, null, null], mode + " step " + step);
    }
  }
});

test("jumping backward restores the selected step, including its cookie events", () => {
  const snapshot = (step, mode) => {
    const { idp, app, idpSession, appSession, sent, written, blocked, existing } = browserState(step, mode);
    return { idp, app, idpSession, appSession, sent, written, blocked, existing };
  };
  for (const mode of modes) {
    const forward = steps.map(step => snapshot(step, mode));
    for (const step of [5, 2, 7, 3, 1]) {
      assert.deepEqual(snapshot(step, mode), forward[step - 1], mode + " step " + step);
    }
  }
});

test("the inspector separates the two teaching hosts and starts a fresh login without cookies", () => {
  const idp = inspectCookie(1, "fresh", "idp");
  const app = inspectCookie(1, "fresh", "app");
  assert.notEqual(idp.host, app.host);
  for (const cookie of [idp, app]) {
    assert.match(cookie.host, /\.test$/);
    assert.match(cookie.name, /^__Host-.+/);
    assert.equal(cookie.value, null);
    assert.equal(cookie.sent, false);
    assert.equal(cookie.written, false);
  }
});

test("the inspected cookie follows the selected host's send and write events", () => {
  for (const mode of modes) {
    for (const key of ["idp", "app"]) {
      for (const step of steps) {
        const state = browserState(step, mode);
        const cookie = inspectCookie(step, mode, key);
        const label = mode + " " + key + " step " + step;
        assert.equal(cookie.sent, state.sent === key, label);
        assert.equal(cookie.written, state.written === key, label);
        if (state[key] === "absent") assert.equal(cookie.value, null, label);
        else assert.match(cookie.value, /\S/, label);
        if (step > 1 && cookie.value !== null && !cookie.written) {
          const before = inspectCookie(step - 1, mode, key);
          // Outage step 6 switches to a separate, already signed-in user.
          if (before.value !== null) assert.equal(cookie.value, before.value, label);
        }
      }
    }
  }
});

test("only the replacement of an expired IdP session shows a previous cookie value", () => {
  for (const mode of modes) {
    for (const key of ["idp", "app"]) {
      for (const step of steps) {
        const cookie = inspectCookie(step, mode, key);
        if (mode === "expired" && key === "idp" && step === 3) {
          assert.equal(cookie.previous, inspectCookie(2, mode, key).value);
          assert.notEqual(cookie.previous, cookie.value);
        } else {
          assert.equal(cookie.previous, null, mode + " " + key + " step " + step);
        }
      }
    }
  }
});

test("token refresh preserves both cookie values and rewinding restores earlier values", () => {
  for (const mode of modes) {
    for (const key of ["idp", "app"]) {
      const value = step => inspectCookie(step, mode, key).value;
      const first = value(1);
      const redirect = value(3);
      const sent = value(6);
      assert.equal(value(8), sent);
      assert.equal(value(3), redirect);
      assert.equal(value(1), first);
    }
  }
});

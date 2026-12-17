const {test} = require("node:test");
const assert = require("node:assert/strict");
const inspect = require("../docs/learn/inspector-state.js");
const {inspectCookie} = require("../docs/learn/identity-flow.js");
const {traceFor} = require("../docs/learn/network.js");
const pkce = require("../docs/learn/pkce.js");

const online = ["fresh", "active", "expired"];
const modes = [...online, "outage"];
const steps = [1, 2, 3, 4, 5, 6, 7, 8];
const seconds = time => time.split(":").reduce((n, digit) => 60 * n + Number(digit), 0);

test("browser and both session stores use the inspector's exact synthetic cookie keys", () => {
  for (const mode of modes) {
    for (const step of steps) {
      const {nodes, appStore, idpStore} = inspect(step, mode);
      assert.equal(nodes.store, appStore);
      assert.equal(nodes.sso, idpStore);
      const expected = {};
      for (const key of ["idp", "app"]) {
        const cookie = inspectCookie(step, mode, key);
        if (cookie.value) expected[cookie.name] = cookie.value;
        const store = key === "idp" ? idpStore : appStore;
        if (cookie.session === "unknown") assert.equal(store, null);
        else if (cookie.value) {
          assert.deepEqual(Object.keys(store), [cookie.value]);
          assert.equal(store[cookie.value].status, cookie.session);
        } else assert.deepEqual(store, {});
      }
      assert.deepEqual(nodes.browser, expected);
    }
  }
});

test("the app session is written once, read at step 6 and unaffected by token refresh", () => {
  for (const mode of online) {
    const flow = steps.map(step => inspect(step, mode));
    assert.deepEqual(flow.map(s => s.op), ["IDLE","IDLE","IDLE","IDLE","WRITE","READ","IDLE","IDLE"]);
    const app = inspectCookie(5, mode, "app");
    const idp = inspectCookie(5, mode, "idp");
    const record = flow[4].appStore[app.value];
    assert.equal(record.user_id, "user_123");
    assert.equal(record.issuer, "https://" + idp.host);
    assert.equal(record.authenticated_at, flow[4].idpStore[idp.value].authenticated_at);
    assert.equal(record.authenticated_at, mode === "active" ? "09:30:00" : "10:00:00");
    assert.equal(record.created_at, "10:00:00");
    assert.equal(seconds(record.expires_at) - seconds(record.created_at), app.maxAge);
    for (const later of flow.slice(5)) assert.deepEqual(later.appStore, flow[4].appStore);
  }
});

test("SSO skips the prompt, while initial login and expired sessions await authentication", () => {
  for (const mode of online) {
    const [login, , callback] = traceFor(mode);
    const {scope, state, nonce} = login.params;
    assert.deepEqual(inspect(1, mode).nodes.idp, {});
    for (const step of [1, 2, 3]) {
      const {app, token} = inspect(step, mode).nodes;
      assert.deepEqual([app.state, app.nonce, app.code_verifier], [state, nonce, pkce.original]);
      assert.ok(!app.access_token && !app.refresh_token);
      assert.deepEqual(token, {});
    }
    const waiting = inspect(2, mode).nodes.idp;
    assert.equal(waiting.requested_scope, scope);
    assert.equal(waiting.granted_scope, mode === "active" ? scope : null);
    assert.equal(waiting.code, mode === "active" ? callback.params.code : undefined);
    const {app, idp} = inspect(3, mode).nodes;
    assert.equal(app.state_match, true);
    assert.equal(app.code, callback.params.code);
    assert.equal(idp.granted_scope, scope);
    assert.equal(idp.code, app.code);
    assert.equal(idp.code_challenge, pkce.challenge);
    assert.equal(idp.code_challenge_method, "S256");
  }
});

test("the token endpoint, API and app all reflect the simulated HTTP exchange", () => {
  for (const mode of online) {
    const [, , , exchange, , , api, refresh] = traceFor(mode);
    const nodes = inspect(4, mode).nodes;
    assert.equal(nodes.idp.code_status, "redeemed");
    assert.equal(nodes.token.code, exchange.form.code);
    assert.equal(nodes.token.code_verifier, pkce.original);
    assert.equal(nodes.token.code_match, true);
    assert.equal(nodes.token.redirect_uri_match, true);
    assert.equal(nodes.token.pkce_match, true);
    for (const step of [4, 5, 6, 7]) {
      const {app} = inspect(step, mode).nodes;
      assert.ok(!app.code && !app.code_verifier && !app.state);
      for (const key of ["id_token", "access_token", "refresh_token"]) {
        assert.equal(app[key], exchange.json[key]);
        assert.ok(exchange.response.includes(app[key]));
      }
    }
    const renewed = inspect(8, mode).nodes;
    assert.equal(renewed.token.refresh_match, true);
    assert.equal(renewed.token.refresh_token, exchange.json.refresh_token);
    assert.equal(renewed.app.access_token, refresh.json.access_token);
    assert.notEqual(renewed.app.access_token, api.bearer);
    assert.equal(renewed.app.refresh_token, exchange.json.refresh_token);
  }
});

test("the resource request and its result only appear during the API call", () => {
  for (const mode of modes) {
    const call = traceFor(mode)[6];
    for (const step of steps) {
      const {api, app, resource} = inspect(step, mode).nodes;
      if (step === 7) {
        assert.ok(call.request.startsWith(api.request));
        assert.equal(api.access_token, app.access_token);
        assert.equal(api.access_token, call.bearer);
        assert.equal(api.status, call.status);
        assert.deepEqual(resource, call.json);
      } else {
        assert.deepEqual(api, {});
        assert.deepEqual(resource, {});
      }
    }
  }
});

test("an outage cannot create a grant, write a session, or return fresh tokens", () => {
  const flow = steps.map(step => inspect(step, "outage"));
  for (const {nodes, op} of flow) {
    assert.equal(nodes.idp, null);
    assert.equal(nodes.token, null);
    assert.equal(nodes.sso, null);
    assert.notEqual(op, "WRITE");
    assert.ok(!nodes.app.code && !nodes.app.id_token);
  }
  for (const {appStore, nodes} of flow.slice(0, 5)) {
    assert.deepEqual(appStore, {});
    assert.ok(!nodes.app.access_token && !nodes.app.refresh_token);
  }
  const app = inspectCookie(6, "outage", "app");
  const previous = flow[5].appStore[app.value];
  assert.equal(flow[5].op, "READ");
  assert.ok(previous.created_at < "10:00:00");
  assert.equal(seconds(previous.expires_at) - seconds(previous.created_at), app.maxAge);
  const [, , , , , , call, refresh] = traceFor("outage");
  for (const {appStore, nodes} of flow.slice(5)) {
    assert.deepEqual(appStore, flow[5].appStore);
    assert.equal(nodes.app.access_token, call.bearer);
    assert.equal(nodes.app.refresh_token, refresh.form.refresh_token);
  }
  assert.equal(flow[7].nodes.app.access_status, "expired");
  assert.equal(flow[7].nodes.app.refresh_status, 503);
});

test("all snapshots are standalone JSON and reversible across modes and out-of-order jumps", () => {
  for (const mode of modes) {
    const forward = steps.map(step => JSON.parse(JSON.stringify(inspect(step, mode))));
    for (const step of [8, 3, 7, 1, 4, 6, 2, 5]) {
      assert.deepEqual(inspect(step, mode), forward[step - 1]);
    }
  }
});

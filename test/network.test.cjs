const { test } = require("node:test");
const assert = require("node:assert/strict");
const { traceFor } = require("../docs/learn/network.js");
const { inspectCookie } = require("../docs/learn/identity-flow.js");
const { original, challenge } = require("../docs/learn/pkce.js");

const online = ["fresh", "active", "expired"];
const modes = [...online, "outage"];

// Check the displayed wire messages, independently of any parsed fields used by the UI.
function header(message, name) {
  const lines = message.split(/\r?\n\r?\n/)[0].split(/\r?\n/);
  const line = lines.find(s => s.toLowerCase().startsWith(name.toLowerCase() + ":"));
  return line?.slice(name.length + 1).trim();
}

function body(message) {
  const parts = message.split(/\r?\n\r?\n/);
  assert.ok(parts.length > 1, "missing blank line before HTTP body");
  return parts.slice(1).join("\n").trim();
}

function requestURL(request, method, path) {
  const [verb, target] = request.split(/\s+/);
  assert.equal(verb, method);
  const host = header(request, "Host");
  assert.ok(host, "missing Host header");
  const url = new URL(target, "https://" + host);
  assert.equal(url.host, host);
  assert.equal(url.pathname, path);
  return url;
}

function tokenForm(request) {
  requestURL(request, "POST", "/token");
  assert.match(header(request, "Content-Type"), /^application\/x-www-form-urlencoded\b/i);
  return new URLSearchParams(body(request));
}

test("the eight steps distinguish browser messages, backend calls and blocked work", () => {
  for (const mode of modes) {
    const trace = traceFor(mode);
    assert.deepEqual(trace.map(s => s.step), [1, 2, 3, 4, 5, 6, 7, 8], mode);
    assert.deepEqual(trace.map(s => s.side), mode === "outage"
      ? ["browser", "browser", "blocked", "blocked", "blocked", "browser", "server", "server"]
      : ["browser", "browser", "browser", "server", "browser", "browser", "server", "server"], mode);
    assert.deepEqual(trace.map(s => s.status), mode === "outage"
      ? [302, 503, null, null, null, null, 200, 503]
      : [302, mode === "active" ? 302 : 200, null, 200, 302, null, 200, 200], mode);
    for (const s of trace) {
      if (s.status === null) assert.equal(s.response, "");
      else assert.match(s.response, new RegExp("^HTTP/\\S+ " + s.status + "\\b"));
    }
  }
});

test("the browser follows the authorization URL with the original OIDC and PKCE parameters", () => {
  for (const mode of modes) {
    const [login, authorize] = traceFor(mode);
    const app = inspectCookie(1, mode, "app");
    assert.equal(requestURL(login.request, "GET", "/login").host, app.host);
    const url = new URL(header(login.response, "Location"));
    assert.equal(url.origin, "https://" + inspectCookie(2, mode, "idp").host);
    assert.equal(requestURL(authorize.request, "GET", "/authorize").href, url.href);
    const params = url.searchParams;
    for (const key of ["client_id", "nonce", "state"]) assert.ok(params.get(key), key);
    assert.equal(params.get("redirect_uri"), "https://" + app.host + "/callback");
    assert.equal(params.get("response_type"), "code");
    assert.match(params.get("scope"), /(?:^| )openid(?: |$)/);
    assert.equal(params.get("code_challenge_method"), "S256");
    assert.equal(params.get("code_challenge"), challenge);
  }
});

test("the callback returns state and binds the same code, redirect URI and verifier to one exchange", () => {
  for (const mode of online) {
    const [login, authorize, callback, exchange, completion] = traceFor(mode);
    const params = new URL(header(login.response, "Location")).searchParams;
    const redirect = callback.redirect;
    assert.match(redirect, /^HTTP\/\S+ 302\b/);
    const url = requestURL(callback.request, "GET", "/callback");
    assert.equal(header(redirect, "Location"), url.href);
    if (mode === "active") assert.equal(header(authorize.response, "Location"), url.href);
    assert.equal(url.origin + url.pathname, params.get("redirect_uri"));
    assert.equal(url.searchParams.get("state"), params.get("state"));
    assert.ok(url.searchParams.get("code"));
    assert.equal(completion.request, callback.request);
    assert.equal(header(exchange.request, "Authorization"), "Basic <redacted>");
    const form = tokenForm(exchange.request);
    assert.equal(form.get("grant_type"), "authorization_code");
    assert.equal(form.get("code"), url.searchParams.get("code"));
    assert.equal(form.get("redirect_uri"), params.get("redirect_uri"));
    assert.equal(form.get("code_verifier"), original);
  }
});

test("the IdP and application exchange only their own cookies at the inspector's steps", () => {
  const pair = cookie => cookie.name + "=" + cookie.value;
  for (const mode of modes) {
    const [login, authorize, callback, , completion, data] = traceFor(mode);
    const idp = inspectCookie(2, mode, "idp");
    const app = inspectCookie(6, mode, "app");
    assert.equal(header(login.request, "Cookie"), undefined);
    assert.equal(header(authorize.request, "Cookie"), idp.sent ? pair(idp) : undefined);
    assert.equal(header(callback.request, "Cookie"), undefined);
    const nextIdp = inspectCookie(3, mode, "idp");
    assert.equal(header(callback.redirect || "", "Set-Cookie")?.split(";")[0],
      nextIdp.written ? pair(nextIdp) : undefined);
    const created = inspectCookie(5, mode, "app");
    assert.equal(header(completion.response, "Set-Cookie")?.split(";")[0],
      created.written ? pair(created) : undefined);
    assert.equal(requestURL(data.request, "GET", "/data").host, app.host);
    assert.equal(header(data.request, "Cookie"), pair(app));
  }
});

test("backend tokens and private verifier never appear in browser messages", () => {
  for (const mode of modes) {
    const trace = traceFor(mode);
    const browser = trace.flatMap(s => s.side === "browser"
      ? [s.request, s.response, s.redirect] : [s.browserResponse]).join("\n");
    assert.doesNotMatch(browser, /code_verifier|Authorization: *(?:Basic|Bearer)|\b(?:access|refresh|id)_token\b/i);
    assert.ok(!browser.includes(original));
    for (const s of trace.filter(s => s.side === "server")) {
      assert.equal(header(s.request, "Cookie"), undefined);
      assert.equal(header(s.response, "Set-Cookie"), undefined);
    }
    const [, , , , , data, api, refresh] = trace;
    assert.equal(data.completesAt, api.step);
    assert.deepEqual(JSON.parse(body(api.browserResponse)), JSON.parse(body(api.response)));
    assert.equal(header(refresh.request, "Authorization"), "Basic <redacted>");
    assert.ok(!browser.includes(header(api.request, "Authorization").slice("Bearer ".length)));
    assert.ok(!browser.includes(tokenForm(refresh.request).get("refresh_token")));
    if (mode !== "outage") {
      const tokens = JSON.parse(body(trace[3].response));
      for (const key of ["id_token", "access_token", "refresh_token"]) {
        assert.match(tokens[key], /\S/);
        assert.ok(!browser.includes(tokens[key]), key);
      }
    }
  }
});

test("API access and renewal use the matching tokens from the code exchange", () => {
  for (const mode of online) {
    const [, , , exchange, , , api, refresh] = traceFor(mode);
    const tokens = JSON.parse(body(exchange.response));
    assert.notEqual(tokens.access_token, tokens.refresh_token);
    assert.notEqual(tokens.access_token, tokens.id_token);
    requestURL(api.request, "GET", "/data");
    assert.equal(header(api.request, "Authorization"), "Bearer " + tokens.access_token);
    const form = tokenForm(refresh.request);
    assert.equal(form.get("grant_type"), "refresh_token");
    assert.equal(form.get("refresh_token"), tokens.refresh_token);
    assert.ok(!form.has("code") && !form.has("code_verifier"));
    const renewed = JSON.parse(body(refresh.response));
    assert.match(renewed.access_token, /\S/);
    assert.notEqual(renewed.access_token, tokens.access_token);
  }
});

test("an outage produces no callback, code exchange or new session; earlier access can work until refresh", () => {
  const trace = traceFor("outage");
  assert.equal(header(trace[1].response, "Location"), undefined);
  for (const blocked of trace.slice(2, 5)) {
    assert.equal(blocked.request, "");
    assert.equal(blocked.response, "");
    assert.ok(!blocked.redirect);
  }
  const [, , , , , , api, refresh] = trace;
  requestURL(api.request, "GET", "/data");
  assert.match(header(api.request, "Authorization"), /^Bearer .+/);
  const form = tokenForm(refresh.request);
  assert.equal(form.get("grant_type"), "refresh_token");
  assert.ok(form.get("refresh_token"));
  assert.doesNotMatch(refresh.response, /"access_token"\s*:/);
});

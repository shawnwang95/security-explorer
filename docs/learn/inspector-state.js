(() => {
  // Rebuild each fictional snapshot from the same fixtures used by the lesson.
  const node = typeof module !== "undefined" && module.exports;
  const inspect = node ? require("./identity-flow.js").inspectCookie : window.inspectLessonCookie;
  const pkce = node ? require("./pkce.js") : window.pkceExample;
  const traceFor = node ? require("./network.js").traceFor : window.lessonNetworkTrace;

  // Seconds since midnight on the lesson clock. The app starts its own timer
  // when it creates a session, even if the user authenticated at the IdP earlier.
  const now = 10 * 3600;
  const earlier = now - 30 * 60;
  const time = seconds => new Date(seconds * 1000).toISOString().slice(11, 19);
  const user = "user_123";

  function sessions(step, mode, app, idp) {
    const authenticated = mode === "fresh" || (mode === "expired" && step >= 3) ? now : earlier;
    const created = mode === "outage" ? now - 5 * 60 : now;
    const appStore = {};
    if (app.value) {
      appStore[app.value] = {
        user_id: user, issuer: "https://" + idp.host,
        authenticated_at: time(authenticated), created_at: time(created),
        expires_at: time(created + app.maxAge), status: app.session
      };
    }
    const idpStore = idp.session === "unknown" ? null : {};
    if (idpStore && idp.value) {
      // The expired branch models a server timeout before the cookie expires.
      const expires = idp.session === "expired" ? now - 60 : authenticated + idp.maxAge;
      idpStore[idp.value] = {
        user_id: user, authenticated_at: time(authenticated),
        expires_at: time(expires), status: idp.session
      };
    }
    const op = app.written ? "WRITE" : app.sent ? "READ" : "IDLE";
    return {appStore, idpStore, op};
  }

  function backend(step, trace) {
    const [login, , callback, exchange, , , api, refresh] = trace;
    const {state, nonce} = login.params;
    if (step < 4 || (!exchange.json && step < 6)) {
      const pending = {state, nonce, code_verifier: pkce.original};
      if (step === 3 && callback.params) {
        pending.code = callback.params.code;
        pending.state_match = callback.params.state === state;
      }
      return pending;
    }
    // During an outage the final three steps switch to an older app session.
    if (!exchange.json) {
      const previous = {access_token: api.bearer, refresh_token: refresh.form.refresh_token};
      if (step === 8) {
        previous.access_status = "expired";
        previous.refresh_status = refresh.status;
      }
      return previous;
    }
    const {id_token, access_token, refresh_token} = exchange.json;
    return {
      ...(step === 4 ? {nonce} : {user_id: user}),
      id_token, access_token: step === 8 ? refresh.json.access_token : access_token, refresh_token
    };
  }

  function authorization(step, trace) {
    const [, authorize, callback] = trace;
    if (step < 2) return {};
    const {client_id, scope, code_challenge, code_challenge_method} = authorize.params;
    const issued = authorize.issued || (step >= 3 && callback.params);
    // The successful teaching flow grants the entire requested scope.
    const grant = {client_id, requested_scope: scope, granted_scope: issued ? scope : null};
    if (step >= 4) return {...grant, code_status: "redeemed"};
    if (issued) grant.code = issued.code;
    return {...grant, code_challenge, code_challenge_method};
  }

  function tokenEndpoint(step, trace) {
    const [login, , callback, exchange, , , , refresh] = trace;
    if (step === 4) {
      const {grant_type, code, code_verifier, redirect_uri} = exchange.form;
      // A synchronous comparison against the public S256 example, not a validator.
      return {
        grant_type, code, code_verifier,
        code_match: code === callback.params.code,
        redirect_uri_match: redirect_uri === login.params.redirect_uri,
        pkce_match: code_verifier === pkce.original && login.params.code_challenge === pkce.challenge,
        status: exchange.status
      };
    }
    if (step === 8) return {
      ...refresh.form, refresh_match: refresh.form.refresh_token === exchange.json.refresh_token,
      access_token: refresh.json.access_token, status: refresh.status
    };
    return {};
  }

  function inspectFlowState(step, mode) {
    const trace = traceFor(mode);
    const app = inspect(step, mode, "app");
    const idp = inspect(step, mode, "idp");
    const stores = sessions(step, mode, app, idp);
    const offline = stores.idpStore === null;
    const browser = {};
    for (const cookie of [idp, app]) {
      if (cookie.value) browser[cookie.name] = cookie.value;
    }
    const api = trace[6];
    const nodes = {
      app: backend(step, trace),
      idp: offline ? null : authorization(step, trace),
      token: offline ? null : tokenEndpoint(step, trace),
      sso: stores.idpStore, store: stores.appStore, browser,
      api: step === 7 ? {
        request: api.method + " " + api.path, access_token: api.bearer,
        decision: "allow", status: api.status
      } : {},
      resource: step === 7 ? api.json : {}
    };
    return {...stores, nodes};
  }

  if (node) module.exports = inspectFlowState;
  else window.inspectFlowState = inspectFlowState;
})();

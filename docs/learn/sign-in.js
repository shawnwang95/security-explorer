(() => {
  // Only the two explicitly shown conditions vary. No credentials are collected.
  let signedIn = true;
  let credential = "access";
  const icons = {
    provider: '<path d="M12 2 3.5 5.5V12c0 5 5 8.5 8.5 10 3.5-1.5 8.5-5 8.5-10V5.5Z"/><path d="m8 12 3 3 5-6"/>',
    app: '<rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 9h20M6 6h.2M9 6h.2"/>',
    api: '<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.1M6 17.5h.1m4-11H18m-8 11H18"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;

  window.renderSignIn = (main,t,step) => {
    // Keep independent folds across language changes and section links.
    const expanded = [...main.querySelectorAll(".signin-questions details[open]")].map(el=>el.id);
    main.innerHTML = `
      <div class="eyebrow">${t("第 02 课","Lesson 02")}　/　SSO · OAuth 2.0 · OIDC</div>
      <h1>${t("为什么登录一次，<span>多个应用都能认出你？</span>","How can one sign-in work across multiple apps?")}</h1>
      <p class="lead">${t("<b><a href='#graph/sso'>SSO</a>（Single Sign-On，单点登录）</b>让多个应用复用一次 Authentication。关键在于它们都信任同一个 <b><a href='#graph/idp'>IdP</a>（Identity Provider，身份提供方）</b>，由它来验证用户身份。","<b>Single Sign-On (<a href='#graph/sso'>SSO</a>)</b> lets several apps reuse one authentication. They trust the same <b>Identity Provider (<a href='#graph/idp'>IdP</a>)</b> to verify the user’s identity.")}</p>

      <div class="if-layout"></div>
      <div class="signin-questions">
        <details id="providers-section">
          <summary><h2>${t("常见的 IdP 有哪些？","Which identity providers are common?")}</h2></summary>
          <p>${t("应用信任 IdP，由它确认谁完成了登录。以下按常见用途分组，同一产品可以用于多个场景。","An IdP is the service an app trusts to confirm who signed in. These examples are grouped by common use. Some products fit more than one group.")}</p>
          <dl>
            <div>
              <dt>${t("企业员工 SSO","Workforce SSO")}</dt>
              <dd>
                <a href="https://developer.okta.com/docs/concepts/oauth-openid/">Okta</a>
                <a href="https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on">Microsoft Entra ID</a>
                <a href="https://docs.pingidentity.com/pingone/introduction_to_pingone/p1_introduction.html">PingOne</a>
                <a href="https://developers.onelogin.com/docs/saml/app-catalog/">OneLogin</a>
                <a href="https://docs.cloud.google.com/docs/authentication/use-cases">Google Workspace / Cloud Identity</a>
              </dd>
            </div>
            <div>
              <dt>${t("客户账号登录","Customer sign-in")}</dt>
              <dd>
                <a href="https://auth0.com/docs/get-started/auth0-overview">Auth0</a>
                <a href="https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html">Amazon Cognito user pools</a>
              </dd>
            </div>
            <div>
              <dt>${t("用个人账号登录","Social sign-in")}</dt>
              <dd>
                <a href="https://developers.google.com/identity/gsi/web/guides/overview">Sign in with Google</a>
                <a href="https://developer.apple.com/documentation/signinwithapple/authenticating-users-with-sign-in-with-apple">Sign in with Apple</a>
              </dd>
            </div>
            <div>
              <dt>${t("自行部署的 IdP","Self-hosted options")}</dt>
              <dd>
                <a href="https://www.keycloak.org/securing-apps/oidc-layers">Keycloak</a>
                <a href="https://docs.pingidentity.com/solution-guides/workforce_use_cases/htg_config_saml_app.html">PingFederate</a>
                <a href="https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/ad-fs-overview" title="Active Directory Federation Services">Active Directory Federation Services (AD FS)</a>
              </dd>
            </div>
          </dl>
        </details>
        <details class="protocols" id="signin-protocols">
          <summary><h2>${t("OIDC、OAuth、SAML、JWT 有什么关系？","How do OIDC, OAuth, SAML and JWT fit together?")}</h2></summary>
          <p>${t("<a href='#graph/oidc/oauth'>OIDC</a> 在 OAuth 2.0 上增加身份验证，用 ID Token 传递登录结果。<a href='#graph/oauth/token'>OAuth 2.0</a> 定义 Client 如何获得 Access Token 来访问资源。","<a href='#graph/oidc/oauth'>OIDC</a> adds authentication to OAuth 2.0 and communicates the result through an ID token. <a href='#graph/oauth/token'>OAuth 2.0</a> defines how clients obtain access tokens to use resources.")}</p>
          <p>${t("<a href='#graph/saml/sso'>SAML</a> 是另一种实现 SSO 的协议。IdP 可以用带签名的 Assertion（身份声明）传递认证结果。","<a href='#graph/saml/sso'>SAML</a> can also enable SSO. The IdP can communicate authentication using a signed assertion.")}</p>
          <p>${t("<a href='#graph/jwt'>JWT</a> 是一种 Token 格式。ID Token 使用 JWT，Access Token 也可以采用其他格式。仅看到 JWT 格式无法判断它的用途。","<a href='#graph/jwt'>JWT</a> is a token format. ID tokens use JWT. Access tokens can also use other formats. The format alone does not tell you a token’s purpose.")}</p>
        </details>
        <details id="outage-section">
          <summary><h2>${t("IdP 不可用时，哪些请求还能工作？","What can keep working during an IdP outage?")}</h2></summary>
          <p>${t("新登录和刷新 Token 依赖 IdP。已有应用 Session 或可离线校验的 Access Token 在仍然有效时可能继续工作。无法确认身份或权限时，敏感操作应该暂停。","New sign-ins and token refresh depend on the IdP. Existing app sessions and locally verifiable tokens may keep working until they expire. Pause sensitive operations when identity or permission cannot be established.")}</p>
        </details>
        <details id="two-cookies-section">
          <summary><h2>${t("为什么浏览器里有 IdP Cookie 和 App Cookie？","Why does the browser hold an IdP cookie and an app cookie?")}</h2></summary>
          <p>${t("图中 IdP 和应用各自维护一份 Session。浏览器只把每枚 <a href='https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie'>Cookie</a> 发给设置它的主机。OIDC 没有规定 Cookie 的数量。","The IdP and the app each manage a session. In this example the browser sends each <a href='https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie'>cookie</a> only to its issuing host. OIDC does not prescribe a cookie count.")}</p>
          <div class="sn-notes" data-reading>
            <div class="sn-map">
              <div class="sn-client">
                <strong>IdP Session Cookie</strong>
                <small>${t("浏览器保存一个随机的 Session ID。单看这个 ID 无法知道用户是谁。","The browser stores an opaque session ID. The random value does not encode the user’s identity.")}</small>
              </div>
              <span class="sn-wire"><span>${t("用 ID 查找","Look up by ID")}</span></span>
              <div class="sn-record">
                <strong>IdP Session</strong>
                <small>${t("IdP 服务端保存的登录记录，包含用户、登录时间和到期时间。","The IdP stores the session record on its server, including the user, sign-in time and expiry.")}</small>
              </div>
            </div>
          </div>
          <p>${t("<b>过期的是哪一个？</b> Cookie 到期后，浏览器就不再发送它。图中选「Session 已过期」时，<a href='#lesson/2/flow/2'>第 2 步</a>浏览器仍会发送 Cookie，但 IdP 查到登录记录已失效。<a href='#lesson/2/flow/3'>第 3 步</a>重新登录成功后，IdP 创建新 Session，通过 Set-Cookie 写入新 ID。","<b>Which one expired?</b> The browser stops sending an expired cookie. With “Expired session” selected, the browser still sends the cookie in <a href='#lesson/2/flow/2'>step 2</a>, but the IdP finds an expired record. After you sign in again, the IdP creates a new session and sends its ID via Set-Cookie in <a href='#lesson/2/flow/3'>step 3</a>.")}</p>
          <p>${t("<b>IdP 不可用时</b>，浏览器仍保留尚未到期的 Cookie。此时无法查询服务端记录，Session 是否有效仍然未知。","<b>During an IdP outage</b>, the browser keeps the unexpired cookie. The session’s status is unknown because the server cannot check the record.")}</p>
          <p>${t("<b>App Cookie</b> 由应用在<a href='#lesson/2/flow/5'>第 5 步</a>建立自己的 Session 时设置。第 6 步应用用它认出你，无需再问 IdP。新应用能否通过 SSO 免去重复登录，取决于 IdP Session 和登录策略。","<b>The app sets its own cookie</b> when it creates a session in <a href='#lesson/2/flow/5'>step 5</a>. In step 6, it uses that cookie without contacting the IdP. A new app can use SSO to skip another sign-in if the IdP session is valid and policy permits.")}</p>
          <section class="surface signin">
            <b>${t("两个应用可以复用哪些登录状态？","Which sign-in state can two apps reuse?")}</b>
            <div class="signin-board">
              <div class="signin-origin">
                ${icon("provider")}<strong>Identity Provider</strong>
                <label><span>IdP Session</span>
                  <select id="idp-session">
                    <option value="active">${t("有效","Active")}</option>
                    <option value="expired">${t("已过期","Expired")}</option>
                  </select>
                </label>
              </div>
              <div class="signin-branch past"><span>${t("已验证身份","Verified earlier")}</span></div>
              <div class="signin-app existing">${icon("app")}<div>
                <strong>${t("已登录的应用","Signed-in app")}</strong>
                <span>${t("本地 Session 仍然有效","Local session remains active")}</span>
              </div></div>
              <div class="signin-branch fresh"><span></span></div>
              <div class="signin-app next">${icon("app")}<div>
                <strong>${t("新打开的应用","Newly opened app")}</strong>
                <span id="new-session"></span>
              </div></div>
            </div>
            <div id="session-result" class="signin-result" role="status"></div>
            <p class="note">${t("图中假设两个应用信任同一个 IdP，已有的本地 Session 独立有效，新应用无需额外验证。箭头表示身份信任关系，省略了浏览器跳转。","Both apps trust one IdP. The existing local session is independently valid and the new app requires no extra checks. Arrows show identity relationships, omitting browser redirects.")}</p>
          </section>
        </details>
        <div id="session-notes"></div>
        <details class="signin tokens" id="tokens-section">
          <summary><h2>${t("ID Token 和 Access Token 分别给谁？","Who should receive each token?")}</h2></summary>
          <p>${t("<b>Auth Token</b> 是对身份验证或访问凭据的笼统称呼。只听到这个名字，还得问它的用途和 <b>Audience</b>（预期接收方）。","<b>Auth token</b> is an informal term for an authentication or access credential. Ask about its purpose and its <b>audience</b>, the intended recipient.")}</p>
          <dl>
            <div><dt><a href="#graph/idtoken">ID Token</a></dt><dd>${t("给 <b>Client（发起登录的应用）</b>。应用验证它，确认谁完成了 Authentication。","For the <b>client</b>, the app that started sign-in. The app validates it to identify who authenticated.")}</dd></div>
            <div><dt><a href="#graph/token">Access Token</a></dt><dd>${t("给 <b>API（提供资源的服务接口）</b>。Client 随请求出示它，API 验证后还要判断这次操作是否被允许。","For the <b>API</b> that serves a resource. The client presents it with a request. The API validates it and checks authorization for the action.")}</dd></div>
          </dl>
          <p class="token-bearer" data-reading>${t("<a href='#graph/bearer'>Bearer Token</a> 描述的是使用方式。谁持有有效的 Token，谁就能在它许可的范围内使用它，无需另外证明持有某把私钥。一个 Access Token 可以同时是 Bearer Token。","<a href='#graph/bearer'>Bearer token</a> describes how a token is used. Anyone holding a valid bearer token can present it within its permitted scope without separately proving possession of a private key. An access token can also be a bearer token.")}</p>
          <div class="surface token-lab">
            <h3>${t("概念实验 · 只改变发给 API 的 Token","Experiment · Change only the token sent to the API")}</h3>
            <div class="token-route">
              <div>${icon("app")} <strong>Client</strong></div>
              <div class="token-wire"><select id="token-type" aria-label="${t("发给 API 的 Token","Token sent to the API")}"><option value="access">Access Token</option><option value="id">ID Token</option></select></div>
              <div>${icon("api")} <strong>API</strong></div>
            </div>
            <div id="token-result" class="signin-result" role="status"></div>
            <p class="note">${t("只比较用途和接收方。假设两个 Token 都由受信任的系统签发、仍在有效期内，Access Token 专门签发给这个 API。","This isolates purpose and audience. Both tokens are current and from a trusted issuer. The access token targets this API.")}</p>
          </div>
        </details>
        <div id="token-notes"></div>
        <details id="observe-section"></details>
      </div>
      <footer>
        <a href="https://openid.net/specs/openid-connect-core-1_0.html#AuthorizationEndpoint">OIDC · Authorization Endpoint ↗</a>
        <a href="https://openid.net/specs/openid-connect-core-1_0.html#CodeFlowAuth">OIDC · Authorization Code ↗</a>
        <a href="https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on">Microsoft · SSO ↗</a>
        <a href="https://openid.net/specs/openid-connect-core-1_0.html#IDToken">OpenID Connect · ID Token ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc6749#section-1.4">OAuth 2.0 · Access Token ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc6750#section-1.2">Bearer Token ↗</a>
      </footer>`;
    const get = selector => main.querySelector(selector);
    window.renderIdentityFlow(get(".if-layout"), t, step);
    window.renderSessionNotes(get("#session-notes"), t);
    window.renderTokenNotes(get("#token-notes"), t);
    window.renderObserve(get("#observe-section"), t);
    for (const id of expanded) get("#"+id).open = true;
    function updateSession() {
      get(".signin-board").classList.toggle("paused", !signedIn);
      get(".fresh span").textContent = signedIn ? t("复用登录状态","Reuse sign-in") : t("需重新登录","Sign in again");
      get("#new-session").textContent = signedIn ? t("验证身份后，建立自己的 Session","Verifies identity and starts its own session") : t("等待用户重新完成 Authentication","Waiting for authentication");
      const result = get("#session-result");
      result.textContent = signedIn
        ? t("IdP 还能确认你的身份，所以新应用可以免去重复登录。两个应用仍要分别做 Authorization。","The IdP can still confirm your identity, so the new app can skip another sign-in. Each app still makes its own authorization decisions.")
        : t("IdP 的 Session 已过期，新应用需要你重新登录。已登录的应用仍然可以沿用自己的 Session。","The IdP session expired, so the new app needs a fresh sign-in. The existing app can still use its own session.");
      window.annotateTerms(result);
    }
    function updateToken() {
      const valid = credential==="access";
      get(".token-route").classList.toggle("paused", !valid);
      const result = get("#token-result");
      result.dataset.denied = String(!valid);
      result.textContent = valid
        ? t("用途和 Audience 匹配。API 还要检查具体操作的权限，才能决定是否允许访问。","The purpose and audience match. The API must still authorize the specific action before granting access.")
        : t("拒绝。ID Token 的接收方是 Client。它能向 Client 证明登录结果，不能用来调用这个 API。","Rejected. The ID token is meant for the client. It establishes the sign-in result for that client and cannot authorize this API call.");
      window.annotateTerms(result);
    }
    get("#idp-session").value = signedIn ? "active" : "expired";
    get("#idp-session").onchange = e => { signedIn = e.target.value==="active"; updateSession(); };
    get("#token-type").value = credential;
    get("#token-type").onchange = e => { credential=e.target.value; updateToken(); };
    updateSession();
    updateToken();
  };
})();

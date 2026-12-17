(() => {
  // Each slider position is an independent first request after sign-in.
  const expiry = { id: 5, access: 15, session: 30 };
  const horizon = 35;
  const state = { minute: 18, target: "api", refresh: "valid" };

  function evaluate({minute, target, refresh}) {
    const id = minute < expiry.id;
    const access = minute < expiry.access;
    const session = minute < expiry.session;
    let action;
    if (!session) action = "sign-in";
    else if (target === "local") action = "local";
    else if (access) action = "reuse";
    else if (refresh === "absent") action = "authorize";
    else if (refresh === "revoked") action = "rejected";
    else action = "refresh";
    return {id, access, session, action};
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = evaluate;
    return;
  }

  window.renderTokenNotes = (root, t) => {
    const minutes = n => t(n + " 分钟", n + " min");
    const tracks = [["id", "ID Token"], ["access", "Access Token"], ["session", t("应用 Session", "App session")]];
    const outcomes = {
      "sign-in": [
        t("先恢复应用 Session", "Start a new app session"),
        t("这个 Client 要求先完成登录流程。若 IdP 的 Session 仍有效，用户可能无需再次输入密码。刷新 Access Token 不会自动恢复本地 Session。", "This client requires a new sign-in flow. An active IdP session may save the user from re-entering credentials. Refreshing an access token does not restore the app session.")
      ],
      local: [
        t("只检查本地 Session", "Check the local session only"),
        t("页面需要的数据已在应用里，没有文件 API 请求。即使 Access Token 已过期，Client 也可以等到真正需要读取文件时再处理。", "The app already has the page data. No file request is needed, so even an expired access token can wait until the next API call.")
      ],
      reuse: [
        t("沿用原 Access Token", "Reuse the original access token"),
        t("文件 API 验证 Access Token 并检查读取权限。即使最初的 ID Token 过期，本地 Session 仍有效，这次也不需要刷新。", "The files API validates the access token and checks read permission. While the app session remains active, expiry of the original ID token alone does not trigger a refresh.")
      ],
      authorize: [
        t("重新发起授权", "Start a new authorization flow"),
        t("登录时没有拿到 Refresh Token，Client 无法直接换取新的 Access Token。它需要重新发起授权，是否要求用户参与取决于已有登录状态和授权策略。", "The client received no refresh token. It must start a new authorization flow. Existing sign-in state and policy determine whether the user needs to interact.")
      ],
      rejected: [
        t("刷新被拒绝，重新发起授权", "Refresh denied. Start a new authorization flow."),
        t("授权服务器已撤销 Refresh Token，不能再用它换取新的 Access Token。Client 停止使用失效凭据，本次不调用文件 API。", "The authorization server has revoked the refresh token. The client stops using that credential and does not call the files API on this attempt.")
      ],
      refresh: [
        t("先换取新 Access Token，再读取文件", "Obtain a new access token, then read the file"),
        t("授权服务器验证 Client 和 Refresh Token，本次只签发新的 Access Token。文件 API 验证它并检查读取权限。用户沿用原来的应用 Session。", "The authorization server verifies the client and refresh token. Here it issues only a new access token. The files API validates it and checks read permission. The same app session continues.")
      ]
    };

    root.innerHTML = `
      <div class="tn-notes">
        <details id="expiry-section" class="tn-copy">
          <summary><h2>${t("ID Token 到期，应用还认得我吗？","Will the app still recognize me after my ID token expires?")}</h2></summary>
          <p>${t("登录时，<b>Client 用 ID Token 确认谁完成了登录。</b>它检查签名、Issuer（签发方）、有效期等，还要确认 Audience（<code title='Audience'>aud</code>）包含自己的 <code title='Client Identifier'>client_id</code>。这样它才知道这份登录结果确实发给了自己。","At sign-in, <b>the client uses the ID token to identify who authenticated.</b> It checks the signature, issuer, expiration and other requirements. The audience (<code title='Audience'>aud</code>) must include its own <code title='Client Identifier'>client_id</code>, so it knows the sign-in result was meant for this app.")}</p>
          <p>${t("Client 可以用签发方（<code title='Issuer'>iss</code>）和用户标识（<code title='Subject Identifier'>sub</code>）一起定位应用账号，再建立自己的 <a href='#graph/session'>Session</a>。到了 <code title='Expiration Time'>exp</code> 指定的时间，旧 ID Token 不能再通过有效期检查。已经建立的 Session 何时结束，由应用另行决定。","The client can use the issuer (<code title='Issuer'>iss</code>) and subject identifier (<code title='Subject Identifier'>sub</code>) together to find the local account and start a <a href='#graph/session'>session</a>. Once the ID token reaches its expiry (<code title='Expiration Time'>exp</code>), it can no longer pass the time check. The app sets its own lifetime for the session it already created.")}</p>
        </details>

        <details id="refresh-section" class="tn-copy">
          <summary><h2>${t("什么时候需要更新 Token？","When should the client renew a token?")}</h2></summary>
          <p>${t("要继续调用 API，Client 需要有效的 <a href='#graph/token'>Access Token</a>。临近或到达过期时间时，如果拿到了 <b>Refresh Token</b>，Client 可以把它交给授权服务器的 <b>Token endpoint</b>（签发凭据的接口），换取新的 Access Token。资源 API 不接收 Refresh Token。","To keep calling an API, the client needs a valid <a href='#graph/token'>access token</a>. Near or after expiry, a client with a <b>refresh token</b> can exchange it at the authorization server’s <b>token endpoint</b> for a new access token. The refresh token stays away from the resource API.")}</p>
          <p>${t("OIDC 刷新成功时，服务器<b>可以不返回新的 ID Token</b>。即使返回了，Client 仍需验证它，签发时间也不能证明用户刚刚重新登录。若服务器同时轮换了 Refresh Token，Client 应替换掉旧的那一份。","A successful OIDC refresh <b>may omit the ID token</b>. If a new one is returned, the client must validate it. Its issue time does not prove the user just signed in again. If the server rotates the refresh token, the client replaces the old one.")}</p>
          <section class="surface tn-lab" aria-labelledby="tn-title">
            <div data-reading="tn-case">
              <h3 id="tn-title">${t("实验 · 登录云盘后，什么时候要刷新？","Experiment · When does a cloud drive need to refresh?")}</h3>
              <p>${t("假设登录云盘时，应用收到了两个签名有效的 JWT。ID Token 的 <code title='Audience'>aud</code> 是应用的注册标识 <code>drive-web</code>，Access Token 的 <code title='Audience'>aud</code> 是文件服务 <code>files-api</code>，且用户有读取权限。","Assume the drive app received two signed tokens in JWT format at sign-in. The ID token’s <code title='Audience'>aud</code> is the app’s registered identifier <code>drive-web</code>. The access token’s <code title='Audience'>aud</code> is <code>files-api</code>, and the user has read permission.")}</p>
              <p class="note">${t("拖动时间轴，比较第 6、18、30 分钟。每次都是登录后的第一次操作。这里假设应用按需刷新，只在本地 Session 有效时处理请求。图中时长仅用于实验。","Try minutes 6, 18 and 30. Each setting simulates the first action since sign-in. This app refreshes on demand and requires an active local session. Lifetimes are illustrative.")}</p>
            </div>

            <div class="tn-clock" data-reading="tn-time">
              <label for="tn-minute">${t("登录后","Elapsed")}</label>
              <input type="range" id="tn-minute" min="0" max="${horizon}" step="1" value="${state.minute}">
              <output for="tn-minute"></output>
              ${tracks.map(([id,label])=>`
                <span class="tn-lifetime">${label} <small>${minutes(expiry[id])}</small></span>
                <div class="tn-track" data-track="${id}" style="--until:${expiry[id]*100/horizon}%" aria-hidden="true"></div>
                <span data-validity="${id}"></span>`).join("")}
            </div>

            <div class="tn-settings" data-reading="tn-controls">
              <label>${t("本次操作","Current action")}
                <select id="tn-target">
                  <option value="api">${t("从文件 API 读取文件","Read a file from the API")}</option>
                  <option value="local">${t("查看已缓存的个人资料","View a cached profile")}</option>
                </select>
              </label>
              <label>Refresh Token
                <select id="tn-refresh">
                  <option value="valid">${t("有效，可用于刷新","Valid")}</option>
                  <option value="absent">${t("登录时未签发","Never issued")}</option>
                  <option value="revoked">${t("只撤销 Refresh Token","Only the refresh token revoked")}</option>
                </select>
              </label>
            </div>

            <figure class="tn-flow" data-reading="tn-flow" aria-label="${t("Client 刷新和读取文件的消息顺序","Message sequence for token refresh and file access")}">
              <div class="tn-actors">
                <div><b>Token endpoint</b><span>${t("授权服务器","Authorization server")}</span></div>
                <div><b>Client</b><span>drive-web</span></div>
                <div><b>${t("文件 API","Files API")}</b><span>files-api</span></div>
              </div>
              <div class="tn-messages">
                <div class="tn-leg tn-exchange">
                  <span class="tn-send">Refresh Token</span>
                  <span class="tn-reply"></span>
                  <small>${t("未请求刷新","No refresh request")}</small>
                </div>
                <div class="tn-leg tn-resource">
                  <span class="tn-send"></span>
                  <span class="tn-reply">${t("返回文件","File returned")}</span>
                  <small>${t("未调用 API","No API call")}</small>
                </div>
              </div>
            </figure>
            <div class="tn-verdict" data-reading="tn-decision" role="status" aria-atomic="true"></div>
          </section>
          <div class="tn-sources">
            <a href="https://openid.net/specs/openid-connect-core-1_0.html#RefreshTokenResponse">OIDC §12.2 ↗</a>
            <a href="https://www.rfc-editor.org/rfc/rfc6749#section-6">OAuth 2.0 §6 ↗</a>
          </div>
        </details>

        <details id="replay-section" class="tn-copy">
          <summary><h2>${t("别人拿到了我的 Access Token，能冒充我吗？","Can someone impersonate me with my access token?")}</h2></summary>
          <p>${t("如果泄露的是仍然有效的 <a href='#graph/bearer'>Bearer Token</a>，持有者可能在你的授权范围内调用目标 API。这叫 <b>Replay（重放）</b>。Audience 限制哪些服务可以接受它，却无法确认出示者就是最初拿到它的人。","If a valid <a href='#graph/bearer'>bearer token</a> leaks, the holder may use your existing permissions at the intended API. This is <b>replay</b>. Audience limits which services may accept the token. It cannot establish that the presenter is the original recipient.")}</p>
          <p>${t("持有一份 Token 不会赋予签发能力。篡改已签名 JWT 中的用户或权限会使签名校验失败。API 还应验证签发方、有效期、Audience，以及这次操作的 Scope 和资源权限。","Possession does not grant the ability to mint tokens. Changing the user or permissions in a signed JWT invalidates its signature. The API must also check the issuer, expiry, audience, scope and permissions for the resource.")}</p>
          <p>${t("要降低泄露风险，可以缩短有效期，并把 Access Token 绑定到 Client 的密钥。采用这种 <b>Sender-constrained Token</b> 时，API 还要验证调用方持有对应私钥的证明。只泄露 Token 时，这项检查会阻止重放。","Short lifetimes reduce the exposure window. A <b>sender-constrained token</b> can also be bound to the client’s key. The API verifies proof that the caller holds the corresponding private key, which prevents replay when only the token leaks.")}</p>
          <div class="tn-sources">
            <a href="https://www.rfc-editor.org/rfc/rfc9700#section-4.10">RFC 9700 §4.10 ↗</a>
          </div>
        </details>
      </div>`;

    const get = selector => root.querySelector(selector);
    const clock = get(".tn-clock");
    const slider = get("#tn-minute");
    const exchange = get(".tn-exchange");
    const resource = get(".tn-resource");
    const verdict = get(".tn-verdict");
    let lastAction;

    function update() {
      const result = evaluate(state);
      const {action} = result;
      clock.style.setProperty("--now", (state.minute*100/horizon)+"%");
      get("output").textContent = minutes(state.minute);
      slider.setAttribute("aria-valuetext", minutes(state.minute));
      for (const [id] of tracks) {
        get(`[data-track="${id}"]`).classList.toggle("tn-expired",!result[id]);
        get(`[data-validity="${id}"]`).textContent = result[id] ? t("有效","Valid") : t("已过期","Expired");
      }
      if (lastAction === action) return;
      lastAction = action;
      exchange.classList.toggle("tn-active", action==="refresh" || action==="rejected");
      exchange.classList.toggle("tn-denied", action==="rejected");
      exchange.querySelector(".tn-reply").textContent = action==="rejected" ? t("拒绝刷新","Denied") : t("新 Access Token","New access token");
      resource.classList.toggle("tn-active", action==="refresh" || action==="reuse");
      resource.querySelector(".tn-send").textContent = action==="refresh" ? t("新 Access Token","New access token") : t("原 Access Token","Original access token");
      const [title,reason] = outcomes[action];
      verdict.classList.toggle("tn-denied", ["authorize","rejected","sign-in"].includes(action));
      verdict.innerHTML = `<strong>${title}</strong><p>${reason}</p>`;
      window.annotateTerms(verdict);
    }
    slider.oninput = () => { state.minute = slider.valueAsNumber; update(); };
    for (const key of ["target","refresh"]) {
      const select = get("#tn-"+key);
      select.value = state[key];
      select.onchange = () => { state[key] = select.value; update(); };
    }
    update();
  };
})();

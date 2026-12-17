(() => {
  // Snapshots describe both stores immediately after each event. No browser cookies are touched.
  const state = { ending: "logout", step: 0, attributes: false };

  function sequence(ending, t) {
    const common = [
      ["response", "empty", "none", t("返回登录页", "Sign-in page"),
        t("首次访问时，浏览器还没有登录 Cookie。服务端返回登录页，尚未创建已登录的 Session。", "On the first visit there is no sign-in cookie. The server returns the sign-in page without creating an authenticated session.")],
      ["request", "empty", "valid", t("提交登录请求", "Sign in"),
        t("身份验证成功后，服务端创建 Session 并分配新的 Session ID。此时浏览器还没收到它。", "After verifying the user, the server creates a session and assigns a fresh session ID. The browser has not received it yet.")],
      ["response", "saved", "valid", "Set-Cookie",
        t("服务端在响应的 Set-Cookie 头里发回 Session ID。浏览器把它存进 Cookie，Session 记录仍在服务端。", "The server returns the session ID in a Set-Cookie response header. The browser stores the ID in a cookie. The session record stays on the server.")],
      ["request", "saved", "valid", t("请求带上 Cookie", "Send Cookie"),
        t("下次向同一网站发起符合条件的请求时，浏览器自动在 Cookie 请求头里带上 Session ID。", "On the next matching request to this site, the browser automatically sends the session ID in the Cookie request header.")],
      ["response", "saved", "valid", t("确认登录状态", "Session valid"),
        t("服务端用这个 ID 找到有效的 Session，确认了用户身份。是否允许某个操作，还要看 Authorization。", "The server finds a valid session using that ID and recognizes the user. Authorization still determines which actions are allowed.")]
    ];
    const forks = {
      logout: [
        ["request", "saved", "revoked", t("请求退出", "Sign out"),
          t("浏览器带着 Cookie 发出退出请求。服务端撤销 Session。此时浏览器还持有旧 ID。", "The browser sends its cookie with the sign-out request. The server revokes the session. The browser still holds the old ID.")],
        ["response", "deleted", "revoked", t("Set-Cookie 清除", "Clear via Set-Cookie"),
          t("服务端发回 Set-Cookie，把同名、同作用域的 Cookie 的 Max-Age 设为 0。浏览器立即删除它。", "The server sends Set-Cookie with Max-Age set to 0 for the same name and scope. The browser deletes the cookie immediately.")],
        ["request", "empty", "revoked", t("再次访问", "Visit again"),
          t("新的请求已不带登录 Cookie。服务端原来的 Session 也已失效，再访问受保护的资源需要登录。", "The new request carries no sign-in cookie. The original server session is also invalid. Access to a protected resource requires sign-in.")]
      ],
      timeout: [
        ["server", "saved", "expired", t("服务端超时", "Server timeout"),
          t("服务端的 Session 已超时。此刻没有网络请求，浏览器里的 Cookie 仍在有效期内。", "The server session times out. No message crosses the network. The browser cookie has not reached its own expiry.")],
        ["request", "saved", "expired", t("仍带 Cookie", "Send old Cookie"),
          t("浏览器仍会发送这个 Cookie。服务端查到 Session 已过期，因此不能再用这个 ID 确认身份。", "The browser still sends the cookie. The server finds that the session has expired and can no longer use this ID to establish identity.")],
        ["response", "deleted", "expired", t("要求登录并清除", "Clear and sign in"),
          t("这里假设服务端要求重新登录，顺便用 Set-Cookie 清除旧 Cookie。即使不清除它，过期的 Session 也无法恢复登录。", "In this model the server requests a new sign-in and clears the stale cookie via Set-Cookie. Keeping the cookie would not restore the expired session.")]
      ],
      cleared: [
        ["browser", "deleted", "valid", t("本地删除", "Delete locally"),
          t("浏览器只删除本地 Cookie。这个动作没有向服务端发送退出请求，服务端的 Session 仍有效。", "Deleting the browser cookie locally sends no sign-out request. The session on the server remains valid.")],
        ["request", "empty", "valid", t("不带 Cookie", "No Cookie"),
          t("浏览器没有 Session ID 可发。服务端虽保留原记录，但无法把这次请求关联到它。", "There is no session ID to send. The server still holds the record but cannot associate this request with it.")],
        ["response", "empty", "valid", t("要求重新登录", "Sign-in required"),
          t("浏览器需要重新登录。原来的 Session 可能一直有效到超时或被撤销，因此只清本地 Cookie 无法保证服务端退出。", "The browser needs a new sign-in. The old session can stay active until expiry or revocation, so local deletion alone cannot guarantee server-side logout.")]
      ]
    };
    return common.concat(forks[ending]);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = sequence;
    return;
  }

  window.renderCookies = (root, t) => {
    const labels = {
      empty:t("无","None"), saved:t("已保存","Saved"), deleted:t("已删除","Deleted"),
      none:t("未创建","None"), valid:t("有效","Valid"), revoked:t("已撤销","Revoked"), expired:t("已过期","Expired")
    };
    const actions = {
      request:t("浏览器发送请求","Browser sends a request"),
      response:t("服务端返回响应","Server sends a response"),
      server:t("仅服务端变化","Server only"), browser:t("仅浏览器变化","Browser only")
    };
    const endings = [
      ["logout", t("正常退出","Sign out")],
      ["timeout", t("服务端 Session 先过期","Server session expires first")],
      ["cleared", t("浏览器先删除 Cookie","Browser deletes cookie first")]
    ];
    root.innerHTML = `
      <div class="ck-section">
        <h2>${t("Cookie 和 Session 怎样维持登录状态？","How do cookies and sessions keep you signed in?")}</h2>
        <p class="ck-intro">${t(
          "<a href='#graph/cookie'>Cookie</a> 是浏览器保存的一小段数据。在服务端管理登录状态的模式下，<a href='#graph/session'>Session</a> 是服务端保存的登录记录。<strong>Session ID</strong> 是这条记录的标识，浏览器可以把它放在 Cookie 里。",
          "A <a href='#graph/cookie'>cookie</a> is a small piece of data stored by the browser. With server-side sessions, a <a href='#graph/session'>session</a> is the server’s sign-in record. A <strong>session ID</strong> identifies that record. The browser can store this ID in a cookie."
        )}</p>
        <div class="surface ck-model" data-reading>
          <div class="ck-heading">
            <h3>${t("时序图 · 从登录到退出","Sequence · From sign-in to sign-out")}</h3>
            <label><span>${t("第 6 步","Step 6")}</span>
              <select id="ck-ending" class="ck-ending">${endings.map(([key,name])=>`<option value="${key}">${name}</option>`).join("")}</select>
            </label>
          </div>
          <p class="note">${t(
            "假设所有请求都通过 HTTPS 访问同一网站，只跟踪登录 Cookie。点选任一步，查看这一步结束后两端的状态。",
            "All requests use HTTPS on the same site. Only the sign-in cookie is shown. Select any step to inspect both sides after that event."
          )}</p>
          <div class="ck-chart">
            <div class="ck-head" aria-hidden="true">
              <span><b>Browser</b>Cookie</span>
              <span class="ck-time">${t("时间 ↓","Time ↓")}</span>
              <span><b>Server</b>Session</span>
            </div>
            <div class="ck-steps" role="radiogroup" aria-label="${t("登录状态变化","Sign-in timeline")}"></div>
          </div>
          <div class="ck-detail" role="status" aria-atomic="true"></div>
        </div>
        <details id="ck-attributes" data-reading>
          <summary>${t("Secure、HttpOnly 和 SameSite 各管什么？","What do Secure, HttpOnly and SameSite control?")}</summary>
          <ul>
            <li><b>Secure</b> ${t("限制浏览器仅通过安全连接发送此 Cookie，通常是 HTTPS。","restricts the cookie to secure connections, typically HTTPS.")}</li>
            <li><b>HttpOnly</b> ${t("阻止网页脚本直接读取此 Cookie。浏览器仍会在符合条件的请求中发送它。","prevents page scripts from reading the cookie directly. The browser still sends it on matching requests.")}</li>
            <li><b>SameSite</b> ${t("规定跨站请求在什么条件下可以携带此 Cookie。","controls when the browser includes the cookie on cross-site requests.")}</li>
          </ul>
          <div class="ck-sources"><a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies">MDN · Cookies ↗</a>
            <a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie">MDN · Set-Cookie ↗</a>
            <a href="https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html">OWASP · Session Management ↗</a></div>
        </details>
      </div>`;

    const ending = root.querySelector(".ck-ending");
    const steps = root.querySelector(".ck-steps");
    const detail = root.querySelector(".ck-detail");
    const attributes = root.querySelector("details");
    let rows;
    function explain() {
      const [event,,,name,body] = rows[state.step];
      detail.innerHTML = `<strong>${state.step+1} / ${rows.length}　${name} · ${actions[event]}</strong><p>${body}</p>`;
      window.annotateTerms(detail);
    }
    function draw() {
      rows = sequence(state.ending,t);
      steps.innerHTML = rows.map(([event,browser,server,name],index) => `
        <label class="ck-step">
          <input type="radio" name="ck-phase" value="${index}" ${index===state.step?"checked":""}
            aria-label="${index+1}. ${name}. ${actions[event]}. Cookie · ${labels[browser]}. Session · ${labels[server]}.">
          <span class="ck-index">${String(index+1).padStart(2,"0")}</span>
          <span class="ck-store" data-store="${browser}">${labels[browser]}</span>
          <span class="ck-event" data-event="${event}"><span>${name}</span></span>
          <span class="ck-store" data-store="${server}">${labels[server]}</span>
        </label>`).join("");
      explain();
    }
    steps.onchange = e => { state.step = Number(e.target.value); explain(); };
    ending.value = state.ending;
    ending.onchange = () => { state.ending = ending.value; state.step = 5; draw(); };
    attributes.open = state.attributes;
    attributes.ontoggle = () => { if (attributes.isConnected) state.attributes = attributes.open; };
    draw();
    window.annotateTerms(root);
  };
})();

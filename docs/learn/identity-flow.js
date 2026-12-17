(() => {
  // Step 2 pauses at the login prompt if needed. Step 3 assumes authentication and
  // consent succeeded before the redirect. Neither simulated cookie is read from the browser.
  function browserState(step, status) {
    const down = status === "outage";
    const fresh = status === "fresh";
    const expired = status === "expired";
    const interactive = fresh || expired;
    const signedIn = interactive && step >= 3;
    const idpSession = down ? "unknown" : signedIn || !interactive ? "active" : fresh ? "none" : "expired";
    // During an outage, steps 6–8 follow a separate, already signed-in user.
    const existing = down && step >= 6;
    const app = existing ? "existing" : !down && step >= 5 ? "new" : "absent";
    return {
      idp: signedIn ? (fresh ? "new" : "renewed") : fresh ? "absent" : "original",
      app,
      idpSession,
      appSession: app === "absent" ? "none" : "active",
      sent: step === 2 && !fresh ? "idp" : step === 6 ? "app" : null,
      written: step === 3 && interactive ? "idp" : step === 5 && !down ? "app" : null,
      blocked: down && [2,3,4,5,8].includes(step),
      existing
    };
  }
  // Fixed, fictional values make it possible to compare any two steps in either order.
  const examples = {
    idp: {
      host:"idp.example.test", name:"__Host-idp_session", maxAge:28800,
      original:"8fM3vk6uNw7pZ0yabnHQ1A", new:"Rj5wH0cZp3FqL7sUa2XK4w", renewed:"pA14zU3xv8GY6k0sbWTK8g"
    },
    app: {
      host:"app.example.test", name:"__Host-app_session", maxAge:1800,
      new:"6YwE91qWrt0jm3SxgJvF2g", existing:"BBk2RDv1HtaCb0em6ny5Gw"
    }
  };
  function inspectCookie(step, status, key) {
    const snapshot=browserState(step,status);
    const sample=examples[key];
    const written=snapshot.written===key;
    return {
      name:sample.name, host:sample.host, maxAge:sample.maxAge,
      value:sample[snapshot[key]] ?? null,
      previous:written && snapshot[key]==="renewed" ? sample.original : null,
      sent:snapshot.sent===key, written,
      session:snapshot[key+"Session"]
    };
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = browserState;
    module.exports.inspectCookie = inspectCookie;
    return;
  }

  window.inspectLessonCookie = inspectCookie;
  function browserEvent(n, snapshot, t) {
    if (n===8 && snapshot.blocked) {
      return t("后端无法刷新 Access Token。浏览器仍保留两个 Cookie。","Token refresh failed on the backend. The browser keeps both cookies.");
    }
    if (snapshot.blocked) {
      return n===2
        ? t("已发送原有的 IdP Session Cookie。IdP 不可用，Browser 保留旧值，未收到新的 IdP Session Cookie。服务端 Session 是否有效仍未知。","The browser sends the existing IdP session cookie. The IdP is unavailable, so the browser keeps the old cookie. No replacement arrives and the server session cannot be verified.")
        : t("新登录已中断。应用没有发回 Set-Cookie。","Sign-in is blocked. The app has not sent Set-Cookie.");
    }
    if (snapshot.written==="idp") {
      return snapshot.idp==="renewed"
        ? t("IdP 重新建立 Session，通过 Set-Cookie 替换旧的 IdP Session Cookie。浏览器把 Code 单独带回应用。","The IdP replaces its cookie with Set-Cookie on the redirect. The browser carries the code separately to the app.")
        : t("登录成功。IdP 建立 Session，通过 Set-Cookie 写入 IdP Session Cookie。应用只收到 Code 等回调参数。","The IdP sets its own cookie on the sign-in redirect. The app receives callback parameters such as the code.");
    }
    if (snapshot.written==="app") return t("应用通过 Set-Cookie 写入 App Cookie。IdP Cookie 仍然保留。","The app sets its own cookie with Set-Cookie. The IdP cookie stays in place.");
    if (snapshot.sent==="app") return snapshot.existing
      ? t("这里切换到故障前已登录的应用。浏览器发出已有的 App Cookie，保留两个 Cookie。","Now consider an app signed in before the outage. The browser sends its existing app cookie and keeps both cookies.")
      : t("只向应用发送 App Cookie。发送后浏览器仍保留两个 Cookie。","Only the app cookie goes to the app. Both cookies remain stored.");
    if (snapshot.sent==="idp") return snapshot.idpSession==="expired"
      ? t("发出仍在浏览器里的 IdP Cookie。IdP 查到对应的 Session 已过期，需要重新登录。","The browser sends the stored IdP cookie. Its server session has expired, so a new sign-in is required.")
      : t("只向 IdP 发送 IdP Cookie。浏览器保留原值。","Only the IdP receives the IdP cookie. The stored value stays the same.");
    if (n===1) return snapshot.idp==="absent"
      ? t("首次访问，两个登录 Cookie 都没有。","First visit. Neither sign-in cookie is present.")
      : t("访问应用时没有 App Cookie。已有的 IdP Cookie 不会发给应用。","No app cookie yet. The existing IdP cookie stays out of the request to the app.");
    if (n===2) return t("首次到达 IdP，没有 IdP Cookie 可发送。","First visit to the IdP. There is no IdP cookie to send.");
    if (n===3) return t("浏览器把 Code 带回应用。Code 是回调参数，两个 Cookie 都没有变化。","The browser returns the code as a callback parameter. Neither cookie changes.");
    return t("这一步只在服务端之间通信。浏览器没有收发 Cookie，存储的值不变。","Only servers communicate in this step. The browser sends and receives no cookies. Stored values stay the same.");
  }

  const state = {step:1, reached:1, field:null, status:"active", panelOpen:window.matchMedia("(min-width:1190px)").matches};
  const link = (id,label) => `<a href="#graph/${id}">${label}</a>`;
  // Shared wires are drawn once. Each route lists hops in message order.
  const paths = {
    request:"M185 249 H346", redirect:"M349 281 H188",
    authorize:"M76 234 V72 H320", check:"M553 86 H596",
    code:"M321 114 H140 V233", callback:"M185 306 H346",
    exchange:"M419 234 V162 H838 V124", tokens:"M914 124 V201 H479 V233",
    save:"M387 316 V383", cookie:"M356 316 V331 H267 V369 H87 V317",
    lookup:"M474 385 V317", access:"M526 261 H729",
    read:"M825 316 V382", response:"M731 304 H528"
  };
  const hops = [
    [], ["request","redirect"], ["authorize","check"], ["code","callback"],
    ["exchange","tokens"], ["save","cookie"], ["request","save","lookup"],
    ["access","read","response"], ["exchange","tokens"]
  ];
  function trace(svg, step, blocked) {
    const route = hops[step];
    for (const path of svg.querySelectorAll("[data-path]")) {
      const lit = route.includes(path.dataset.path) ? (blocked ? "err" : "lit") : "idle";
      path.dataset.lit = lit;
      path.setAttribute("marker-end","url(#if-"+lit+")");
    }
    const stop = svg.querySelector(".if-stop");
    stop.style.display = blocked ? "" : "none";
    if (blocked) {
      const wire = svg.querySelector('[data-path="' + route[0] + '"]');
      const {x,y} = wire.getPointAtLength(wire.getTotalLength() * .7);
      stop.setAttribute("transform",`translate(${x} ${y})`);
    }
  }
  const coords = {
    browser:[99,275,172], app:[437,275,178], api:[823,275,184],
    idp:[437,89,232], sso:[678,89,156], token:[882,89,168],
    store:[437,419,200], resource:[823,419,184]
  };
  const active = [
    [],["browser","app"],["browser","idp","sso"],["idp","browser","app"],
    ["app","token"],["app","store","browser"],["browser","app","store"],
    ["app","api","resource"],["app","token"]
  ];
  window.renderIdentityFlow = (root,t,step) => {
    if (Number.isInteger(step) && step>0 && step<hops.length) { state.step=state.reached=step; state.field=null; }
    const steps = [
      [t("请求登录","Start sign-in"),t("应用后端准备登录请求，Scope 中的 openid 表示要确认用户身份。为保护这次授权码交换，后端使用 PKCE，生成并保留随机的 code_verifier，用它算出 code_challenge。后端用 HTTP 302 响应把带有 code_challenge 的跳转地址交给浏览器。第 2 步浏览器再按这个地址访问 IdP。","The app backend requests authentication with the openid scope. To protect the code exchange with PKCE, it generates a random code_verifier, keeps it private and returns an HTTP 302 redirect with the derived code_challenge in the URL. In step 2 the browser follows that URL to the IdP.")],
      [t("确认身份与授权范围","Identity and scope"),""],
      [t("返回授权码","Return a code"),t("IdP 让浏览器带着一次性的 Authorization Code 跳转回应用。后端核对回调是否对应刚才的登录请求，下一步再用 Code 换取 Token。","The IdP redirects the browser back with a one-time authorization code. The backend checks that the callback belongs to the original sign-in before exchanging the code for tokens.")],
      [t("后端换取 Token","Exchange the code"),t("后端通过 HTTPS 向 Token Endpoint 验明身份，提交 Authorization Code 和第 1 步保留的 code_verifier。服务器重新计算 code_challenge，与之前收到的值比对。这项检查叫 PKCE。\n通过所有检查后，后端收到 ID Token 和 Access Token，有时还会收到第 8 步用的 Refresh Token。","The backend authenticates to the token endpoint over HTTPS and sends the authorization code and the code_verifier from step 1. The server recomputes the code_challenge and compares it with the original. This is the PKCE check.\nAfter all checks pass, the backend receives an ID token, an access token and sometimes a refresh token for step 8.")],
      [t("建立应用 Session","Create a session"),t("应用验证 ID Token 的签名、Issuer、Audience、有效期和本次登录绑定信息。随后把登录状态保存在 Session Store，通过 Set-Cookie 给浏览器一个新的 Session ID。","The app validates the ID token’s signature, issuer, audience, expiry and binding to this sign-in. It stores the session and returns a fresh session ID to the browser via Set-Cookie.")],
      [t("已有 Session 的请求","Reuse an existing session"),t("浏览器把应用自己的 Cookie 发给应用。应用后端用其中的 Session ID 查自己的 Session Store。只要记录仍有效，处理本地请求就不必再访问 IdP。","The browser sends the app’s cookie. The backend looks up the session ID in its own store. A valid record can support local requests without contacting the IdP.")],
      [t("调用 API","Call the API"),t("第 2 步决定应用能获得哪些 Scope。第 7 步的 AuthZ 判断能否对这个资源执行本次操作。\n这里假设 Access Token 是签名的 JWT。API 验证签名、有效期和 Audience，再检查 Scope 和资源本身的权限。即使 Token 有效，API 也可能拒绝请求。","Step 2 determined which scopes the app could get. At step 7, the API makes a separate authorization decision. Is this action allowed on this particular resource?\nHere the access token is a signed JWT. The API verifies its signature, expiry and audience, then checks the scopes and resource permissions. Even a valid token can lead to a denial.")],
      [t("更新 Access Token","Renew access"),t("Access Token 即将或已经过期，后端仍需调用 API。若第 4 步拿到了 Refresh Token，后端可以用它向 Token Endpoint 申请新的 Access Token。这次无需再提交 Authorization Code 或 PKCE 的 code_verifier。若无法刷新，就要重新发起授权。","The app still needs the API as the access token expires. If it received a refresh token in step 4, it can present that credential at the token endpoint for a new access token. This grant does not use the authorization code or the PKCE code_verifier. Without refresh, the app needs a new authorization flow.")]
    ];
    const nodes = {
      browser:["Browser"],
      idp:["Authorization Endpoint",t("AuthN · 确认用户身份","AuthN · Verify the user"),t("AuthZ · 决定授权范围","AuthZ · Decide scopes")],
      sso:["IdP Session",t("登录状态","Sign-in state")],
      token:["Token Endpoint",t("发放与更新 Token","Issues tokens")],
      app:["App Backend",t("应用后端 · Client","OIDC client"),""],
      api:["Resource API",t("验证 Access Token","Validate access token"),t("AuthZ · 检查本次操作","AuthZ · Check this action")],
      store:["Session Store",t("应用登录记录","App sessions")],
      resource:["Data Store",t("受保护数据","Protected data")]
    };
    const abs = (x,y,w) => `left:${x/10}%;top:${y/4.7}%;${w?"width:"+w/10+"%;":""}`;
    const route = [
      [1,265,234,t("登录","Sign in"),6,"App Cookie"],[1,265,265,"code_challenge"],
      [2,202,57,t("跳转 · code_challenge","Redirect · code_challenge")],
      [3,240,99,"Code"],[4,578,149,"Code + code_verifier"],[4,633,187,"ID Token + Access Token",8,t("新 Access Token","New access token")],
      [5,196,355,"Set-Cookie"],[5,323,350,t("保存","Save"),6,t("查询","Query")],[6,510,350,t("查找","Lookup")],
      [7,628,247,"Access Token"],[7,628,289,t("响应","Response")],[8,768,149,"Refresh Token"]
    ];
    const cookieRows = ["idp","app"].map(key =>
      `<button type="button" class="if-cookie" data-cookie="${key}" aria-controls="if-inspector"><span>${key==="idp" ? "IdP" : "App"} Cookie</span><strong></strong></button>`
    ).join("");
    const sessionLabels = {
      none:t("未建立","None"), active:t("已登录","Signed in"), expired:t("已过期","Expired"), unknown:t("无法查询","Unavailable")
    };
    const idpText = t("身份提供方","Identity provider");
    root.innerHTML = `
      <aside id="if-inspector" aria-label="${t("Cookie 详情","Cookie details")}" hidden>
        <div class="if-inspector-head">
          <b>Browser Cookies</b>
          <span class="if-count"></span>
          <button type="button" class="if-close" aria-label="${t("关闭 Cookie 详情","Close cookie details")}">×</button>
        </div>
        <div class="if-inspector-body" aria-live="polite" aria-atomic="true"></div>
        <div class="if-foot">
          ${t("Browser 只保存 Session ID。用户身份、登录时间和过期时间都在对应服务端的 Session 中。","The browser holds only a session ID. Each server stores the user, sign-in time and expiry in its session.")}<br>
          <b>${t("教学样本","Teaching example")}</b> · Path=/ · SameSite=Lax<br>
          Secure · HttpOnly · ${t("仅限各自主机","Host only")}<br>
          <a href="#lesson/2/two-cookies">${t("为什么有两枚 Cookie？","Why two cookies?")}</a>
        </div>
      </aside>
      <section id="flow-section" class="surface" data-reading>
        <div class="if-head" data-reading>
          <h2>${t("OAuth 2.0 和 OIDC 在一次登录中如何配合？","How do OAuth 2.0 and OIDC work together?")}</h2>
          <label><span>${t("IdP 初始状态","Initial IdP state")}</span><select id="if-mode">
            <option value="fresh">${t("首次登录","First sign-in")}</option>
            <option value="active">${t("已有有效 Session","Active session")}</option>
            <option value="expired">${t("Session 已过期","Expired session")}</option>
            <option value="outage">${t("服务不可用","Service unavailable")}</option>
          </select></label>
        </div>
        <p>${t(link("oauth","OAuth 2.0")+" 是授权框架。应用取得 <b>Access Token</b>，在授权范围内访问 API。<br>"+link("oidc","OIDC")+"（OpenID Connect）在 OAuth 2.0 的授权流程中加入身份验证。应用通过验证 <b>ID Token</b> 确认谁完成了登录。",link("oauth","OAuth 2.0")+" is an authorization framework. An app obtains an <b>access token</b> to call an API within the granted scope.<br>"+link("oidc","OIDC")+" (OpenID Connect) adds authentication to the OAuth 2.0 authorization flow. The app validates an <b>ID token</b> to identify who signed in.")}</p>
        <p class="note">${t("图中采用 Authorization Code Flow。IdP 同时是 Authorization Server，应用后端保管 Token。这里只跟踪两个登录 Cookie，各自只发给设置它的主机。","In this authorization code flow, the IdP acts as the authorization server and the backend holds the tokens. We track only two sign-in cookies, each sent only to the host that set it.")}</p>
        <div class="if-window" data-reading data-pan="login">
          <div class="if-map">
            <span class="if-zone"><b>${idpText} · IdP</b></span>
            <svg viewBox="0 0 1000 470" aria-hidden="true">
              <defs>${["idle","lit","err"].map((key,i)=>`<marker id="if-${key}" markerWidth="7" markerHeight="7" viewBox="0 0 8 8" refX="8" refY="4" orient="auto"><path d="M0 0 8 4 0 8z" fill="${["#89a098","#17664d","#ae431f"][i]}"/></marker>`).join("")}</defs>
              ${Object.entries(paths).map(([id,d])=>`<path data-path="${id}" d="${d}" fill="none"/>`).join("")}
              <g class="if-stop" style="display:none">
                <circle r="9" fill="#ae431f" stroke="white" stroke-width="2"/>
                <path d="M-3 -3L3 3M-3 3L3 -3" stroke="white" stroke-width="2"/>
              </g>
            </svg>
            ${Object.entries(nodes).map(([key,[label,...lines]])=>`<div data-place="${key}" style="${abs(...coords[key])}">
              <b>${label}</b>${key==="browser" ? cookieRows : ""}${lines.map(line=>`<small>${line}</small>`).join("")}</div>`).join("")}
            ${route.map(([,x,y])=>`<button type="button" data-jump style="${abs(x,y)}"></button>`).join("")}
          </div>
        </div>
        <div class="if-detail" data-reading>
          <div class="if-step">
            <strong></strong>
            <input type="range" id="if-step" min="1" max="${steps.length}" value="${state.step}" aria-label="${t("选择登录流程步骤","Sign-in step")}">
            <div class="if-controls">
              <button type="button" data-prev><span aria-hidden="true">‹</span> ${t("上一步","Previous")}</button>
              <button type="button" data-next>${t("下一步","Next")} <span aria-hidden="true">›</span></button>
            </div>
          </div>
          <div class="if-browser" role="status">
            <b>Browser</b><span class="if-compact">${cookieRows}</span><span class="if-event"></span>
          </div>
          <p role="status"></p>
        </div>
        <section id="network-section" data-reading></section>
      </section>`;

    const mode = root.querySelector("#if-mode");
    const range = root.querySelector(".if-step input");
    const prev = root.querySelector("[data-prev]");
    const next = root.querySelector("[data-next]");
    const zone = root.querySelector(".if-zone");
    const board = root.querySelector(".if-window");
    const labels = root.querySelectorAll("[data-jump]");
    const panel=root.querySelector("#if-inspector");
    const rows=root.querySelectorAll("[data-cookie]");
    const content=panel.querySelector(".if-inspector-body");
    const network=window.createNetworkPanel(root.querySelector("#network-section"),state,t,selectStep);
    let opener;
    function cookieCard(key) {
      const {name,host,maxAge,value,previous,written,sent,session}=inspectCookie(state.step,state.status,key);
      const owner=key==="idp" ? "IdP" : "App";
      const event=written ? (previous ? t("已替换","Replaced") : t("新写入","Set-Cookie"))
        : sent ? (state.status==="outage" && key==="idp" ? t("尝试发送","Send attempted") : t("已发送 · 值不变","Sent · unchanged"))
        : value ? t("保留","Stored") : t("未设置","Not set");
      return `<section class="if-record" data-record="${key}" tabindex="-1" data-event="${written ? "write" : sent ? "send" : "idle"}">
        <div class="if-record-head"><b>${owner} Session Cookie</b><span>${event}</span></div>
        <dl>
          <div><dt>Host</dt><dd><code>${host}</code></dd></div>
          <div><dt>Name</dt><dd><code>${name}</code></dd></div>
          ${previous ? `<div class="if-old"><dt>${t("旧值","Old")}</dt><dd><s><code>${previous}</code></s></dd></div>` : ""}
          <div class="if-value" data-empty="${!value}"><dt>Value</dt><dd>${value ? `<code>${value}</code>` : "—"}</dd></div>
          <div><dt>Max-Age</dt><dd>${value ? maxAge+t(" 秒"," s") : "—"}</dd></div>
          <div><dt>${owner} Session · ${t("服务端","Server")}</dt><dd data-session="${session}">${sessionLabels[session]}</dd></div>
        </dl>
      </section>`;
    }
    function showCookies() {
      panel.hidden=!state.panelOpen;
      for (const row of rows) row.setAttribute("aria-expanded",String(state.panelOpen));
      if (!state.panelOpen) return;
      panel.querySelector(".if-count").textContent=state.step+" / "+steps.length;
      content.innerHTML=cookieCard("idp")+cookieCard("app");
      window.annotateTerms(content);
    }
    function closeCookies() {
      state.panelOpen=false;
      showCookies();
      if (opener?.getClientRects().length) opener.focus({preventScroll:true});
    }
    for (const row of rows) row.onclick=()=>{
      opener=row;
      state.panelOpen=true;
      showCookies();
      const record=panel.querySelector('[data-record="'+row.dataset.cookie+'"]');
      record.focus({preventScroll:true});
      if (record.getBoundingClientRect().bottom>innerHeight || record.getBoundingClientRect().top<70) {
        record.scrollIntoView({block:"center"});
      }
    };
    panel.querySelector(".if-close").onclick=closeCookies;
    root.onkeydown=e=>{
      if (e.key==="Escape" && !panel.hidden) closeCookies();
    };
    panel.restoreOpen=open=>{ state.panelOpen=open; showCookies(); };
    mode.value=state.status;
    function draw() {
      const n=state.step;
      const down=state.status==="outage";
      const snapshot=browserState(n,state.status);
      const {blocked}=snapshot;
      zone.classList.toggle("if-down",down);
      zone.querySelector("b").textContent=down?t("IdP · 不可用","IdP · offline"):idpText+" · IdP";
      const idpSessionNode=root.querySelector("[data-place=sso] small");
      const loginCompleted=snapshot.written==="idp";
      const needsSignIn=n===2 && ["none","expired"].includes(snapshot.idpSession);
      idpSessionNode.textContent=needsSignIn
        ? (snapshot.idpSession==="expired" ? t("已过期 · 待登录","Expired · sign in") : t("等待登录","Sign-in required"))
        : loginCompleted && snapshot.idp==="renewed" ? t("已重新登录","Signed in again")
        : sessionLabels[snapshot.idpSession];
      idpSessionNode.dataset.state=needsSignIn ? "pending" : snapshot.idpSession;
      const verifier=root.querySelector("[data-place=app] small:last-child");
      verifier.hidden=n>4;
      verifier.textContent=n>4 ? "" : n===1 ? t("生成并保留 code_verifier","Create & keep code_verifier")
        : n===4 && !blocked ? t("提交 code_verifier","Send code_verifier") : t("保留 code_verifier","Keep code_verifier");
      const store=root.querySelector("[data-place=store] small");
      store.textContent="App Session · "+sessionLabels[snapshot.appSession];
      showCookies();
      for (const row of rows) {
        const key=row.dataset.cookie;
        const absent=snapshot[key]==="absent";
        const written=snapshot.written===key;
        row.dataset.event=absent ? "empty" : written ? "write" : snapshot.sent===key ? "send" : "keep";
        row.querySelector("strong").textContent=absent ? t("无","None")
          : written ? (snapshot[key]==="renewed" ? t("已替换","Replaced") : t("新写入","New"))
          : t("已保存","Stored");
      }
      const event=root.querySelector(".if-event");
      event.textContent=browserEvent(n,snapshot,t);
      window.annotateTerms(event);
      root.querySelectorAll("[data-place]").forEach(el=>{
        const key=el.dataset.place;
        const highlight=active[n].includes(key) || (key==="sso" && loginCompleted);
        el.dataset.lit=down && ["idp","sso","token"].includes(key) ? "err" : highlight ? "lit" : "idle";
      });
      trace(root.querySelector(".if-map svg"),n,blocked);
      labels.forEach((b,i)=>{
        const [primary,,,text,alternate,altText]=route[i];
        const jump=n===alternate ? alternate : primary;
        const label = jump===3 && loginCompleted ? "Code + Set-Cookie" : n===alternate ? altText : text;
        if (Number(b.dataset.jump)!==jump || b.dataset.label!==label) {
          b.dataset.jump=jump;
          b.dataset.label=label;
          b.innerHTML=`<b>${jump}</b> ${label}`;
          b.setAttribute("aria-label",jump+". "+steps[jump-1][0]+" · "+label);
          window.annotateTerms(b);
        }
        b.setAttribute("aria-pressed",String(jump===n));
      });
      const title=n+" / "+steps.length+"　"+steps[n-1][0];
      prev.disabled=n===1;
      next.disabled=n===steps.length;
      range.value=n;
      range.setAttribute("aria-valuetext",title);
      root.querySelector(".if-step strong").textContent=title;
      const desc=root.querySelector(".if-detail p");
      desc.textContent=blocked ? {
        2:t("新登录被阻断。即使之前在 IdP 登录过，当前也无法让它为新应用确认身份。切到第 6 步，对比已登录应用。","New sign-in is blocked. Even a previous IdP session cannot produce a new sign-in result during the outage. Compare step 6 for an existing app session."),
        3:t("IdP 无法完成登录，浏览器拿不到新的 Authorization Code。","The unavailable IdP cannot return a new authorization code."),
        4:t("第 2 步已经中断，后端没有拿到 Code，也没有发出换取 Token 的请求。","The flow stopped at step 2. There is no code, so the backend sends no token request."),
        5:t("本次登录未能完成，应用不会写入新的 Session Cookie。已建立的本地 Session 仍由应用维护，不会因为 IdP 宕机而自动消失。","Sign-in stopped before an app session could be created. Existing sessions maintained by the app do not automatically disappear."),
        8:t("无法续期。过期的 Access Token 必须停止使用。应用可以保留本地 Session，等服务恢复后再重试。","Refresh is unavailable. An expired access token must no longer be used. The application can retain a valid local session and retry later.")
      }[n] : n===2 ? (state.status==="fresh"
          ? t("AuthN · 你是谁？首次登录时，IdP 需要先验证你的身份。","AuthN · Who are you? The IdP must authenticate you on this first visit.")
          : state.status==="active"
          ? t("AuthN · 你是谁？IdP 可以通过有效的 SSO Session 确认你的身份。","AuthN · Who are you? The IdP can use your active SSO session to identify you.")
          : t("AuthN · 你是谁？IdP 的 Session 已过期，需要你重新验证身份。","AuthN · Who are you? The IdP session has expired, so you need to authenticate again.")) +
          "\n" + t("AuthZ · 应用能获得哪些权限？授权服务器根据策略和已有授权决定允许哪些 Scope，必要时会请你确认。如果拒绝授权，即使已登录也拿不到 Code。","AuthZ · What access can the app get? The authorization server checks policy and existing grants to decide which scopes to allow. It asks for consent if needed. If authorization is denied, the app gets no code even after a successful sign-in.") :
        loginCompleted ? t("假设你已完成登录并获得授权。IdP 先建立了新的 Session，才返回 Authorization Code。应用要等到第 5 步才建立自己的 Session。","Assume sign-in and authorization succeeded. The IdP established a new session before returning the authorization code. The app creates its own session in step 5.") :
        n===7 && down ? t("这里假设 API 已缓存可信公钥，可以在本地验证 JWT 的签名、有效期和 Audience。它仍要做 AuthZ，检查 Scope 和具体资源权限。若需要实时向 IdP 查询，就可能无法完成检查。","Here the API can use cached trusted keys to verify the JWT signature, expiry and audience locally. It still checks scope and resource permissions for this action. A required live lookup at the IdP could prevent that decision.") :
        steps[n-1][1];
      if (!blocked && [1,2,4].includes(n)) {
        const comparison=document.createElement("a");
        comparison.href="#lesson/2.1";
        comparison.textContent=t("2.1 · PKCE 原理与实验 ↗","2.1 · Explore PKCE ↗");
        desc.append(" ",comparison);
      }
      root.querySelector(".if-detail").classList.toggle("if-down",blocked);
      window.annotateTerms(zone);
      window.annotateTerms(desc);
      network.update();
    }
    function selectStep(n) {
      if (n!==state.step) state.field=null;
      state.step=n;
      state.reached=Math.max(state.reached,n);
      draw();
      const node = n===2 ? root.querySelector("[data-place=idp]") : labels[route.findIndex(([id])=>id===n)];
      if (board.scrollWidth>board.clientWidth) board.scrollLeft=node.offsetLeft-board.clientWidth/2;
    }
    mode.onchange=e=>{state.status=e.target.value;state.reached=1;state.field=null;selectStep(1);};
    range.oninput=e=>selectStep(Number(e.target.value));
    prev.onclick=()=>selectStep(state.step-1);
    next.onclick=()=>selectStep(state.step+1);
    for (const btn of labels) btn.onclick=()=>selectStep(Number(btn.dataset.jump));
    if (state.step===1) draw();
    else selectStep(state.step);
  };
})();

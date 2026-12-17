(() => {
  const escape=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const alias={"__Host-app_session":"app_cookie","__Host-idp_session":"idp_cookie",Bearer:"access_token"};
  const names={app_cookie:"App Session Cookie",idp_cookie:"IdP Session Cookie"};
  // Only the lesson's synthetic HTTP messages pass through this formatter.
  const fieldPattern=/(__Host-(?:idp|app)_session|[a-z_]+)=([^;\s&]+)|"(id_token|access_token|refresh_token)": "([^"]+)"|(Bearer) ([\w.-]+)/g;
  function format(raw) {
    return raw.split(/\r?\n/).map(line=>{
      const chunks=[];
      let pos=0;
      for(const m of line.matchAll(fieldPattern)) {
        const key=m[1]||m[3]||m[5];
        if (!window.networkFieldInfo(alias[key]||key,"active",a=>a)) continue;
        const before=line.slice(pos,m.index);
        const wrap=before.endsWith("?")||line[m.index-1]==="&";
        chunks.push(escape(before),wrap ? "<br>" : "");
        const value=m[2]||m[4]||m[6];
        const prefix=m[3] ? '"'+key+'": "' : m[5] ? "Bearer " : key+"=";
        const amp=line[m.index+m[0].length]==="&";
        chunks.push(`<button type="button" data-nt-field="${alias[key]||key}" data-value="${escape(value)}"><span>${prefix}</span><wbr>${escape(value)}${m[3]?'"':''}${amp?"&amp;":""}</button>`);
        pos=m.index+m[0].length+Number(amp);
      }
      chunks.push(escape(line.slice(pos)));
      return chunks.join("").replace(/^(GET|POST|HTTP\/1\.1 \d+|[\w-]+:)/,'<b>$1</b>');
    }).join("\n");
  }
  function notes(n,mode,t) {
    const down=mode==="outage";
    if (down && n>=3 && n<=5) return [
      t("第 2 步返回 503，Browser 没拿到 Authorization Code，无法访问回调地址。","Step 2 returned 503. Without an authorization code the browser never follows a callback."),
      t("没有 Authorization Code，App Backend 不会向 Token Endpoint 发出兑换请求。","The backend has no authorization code to present to the token endpoint."),
      t("没有来自 /callback 的请求，也就没有写入 App Session Cookie 的响应。","There was no callback request and no response setting an app session cookie.")
    ][n-3];
    switch(n) {
      case 1: return t("App Backend 用 302 指示 Browser 跳转。code_challenge 在 Location 里的 URL 中，code_verifier 留在后端。","The backend redirects the browser with a 302. The challenge travels in the Location URL. The verifier stays on the backend.");
      case 2: return down ? t("IdP 入口返回 503。旧的 IdP Session Cookie 仍在 Browser 中，服务端 Session 状态未知。","The IdP returns 503. The browser keeps the old IdP session cookie. Server session status is unknown.")
        : mode==="active" ? t("Browser 跟随第 1 步的 Location。IdP 通过 Cookie 找到有效的 Session，假设无需再次确认授权，直接返回 302。","The browser follows step 1’s Location. The IdP finds a valid session from the cookie and redirects without another prompt in this example.")
        : mode==="fresh" ? t("Browser 还没有 IdP Session Cookie。IdP 返回登录页，等用户完成 Authentication。","There is no IdP session cookie. The IdP returns a sign-in page and waits for authentication.")
        : t("Browser 发出了旧 Cookie。IdP 找到的 Session 已过期，返回登录页要求重新验证。","The browser sends its old cookie. The IdP finds an expired session and returns a sign-in page.");
      case 3: return mode==="active"
        ? t("沿用第 2 步的 302。Browser 把一次性授权码和 state 带回应用。/callback 的响应要等到第 5 步。","Following step 2’s redirect, the browser takes the code and state back to the app. Step 5 completes this callback.")
        : t("这里省略提交登录表单的过程。登录成功后，IdP 用 Set-Cookie 写入 Session ID，用 Location 返回授权码。Browser 只把 code 和 state 带回应用。","The form submission is omitted. After sign-in the IdP sets its session cookie and redirects. Only code and state go to the app.");
      case 4: return t("后端用第 3 步的 Code 和第 1 步保留的 verifier 换 Token。Basic 代表 Client Authentication，示例隐藏了凭据。","The backend exchanges the code from step 3 and the verifier kept in step 1. Basic authenticates the client. Credentials are redacted.");
      case 5: return t("这是第 3 步 /callback 的响应。后端保存 Token，只把 App Session ID 写入 Browser 的 Cookie。","This completes step 3’s callback. The backend retains the tokens and sets the app session ID in a browser cookie.");
      case 6: return (down?t("切换到故障前已登录的应用。","Switch to a session established before the outage. "):"")+t("Browser 只发送 App Session Cookie。后端查到有效的 Session，再发起第 7 步的 API 请求。","The browser sends only the app session cookie. The backend finds a valid session before calling the API in step 7.");
      case 7: return t("后端向 Resource API 出示 Access Token。假设 API 能在本地验签。Browser 只看到第 6 步请求返回的数据。","The backend presents the access token to the API, which can verify it locally here. The browser sees the data returned to step 6.");
      case 8: return down ? t("Access Token 已到期。IdP 返回 503，后端拿不到新 Token。Browser 的 App Session Cookie 仍保留。","The access token has expired. The IdP returns 503 and no new token. The browser keeps its app session cookie.")
        : t("后端用 Refresh Token 续期。这里省略了可选的 Token 轮换，续期请求无需 Code 或 code_verifier。","The backend renews access using a refresh token. This example omits optional rotation. No code or verifier is needed.");
    }
  }
  window.createNetworkPanel=(root,state,t,selectStep)=>{
    root.innerHTML=`<div class="nt-heading"><h2>Network</h2><span>${t("模拟 HTTP · 仅展示关键字段","Simulated HTTP · selected fields")}</span></div>
      <div class="nt-layout">
        <div class="nt-list" aria-label="${t("请求历史","Request history")}"></div>
        <div class="nt-view">
          <div class="nt-current"></div>
          <div class="nt-messages" data-reading></div>
          <div class="nt-inspect" data-reading></div>
        </div>
      </div>`;
    const $=selector=>root.querySelector(selector);
    const list=$(".nt-list"),messages=$(".nt-messages"),inspect=$(".nt-inspect"),current=$(".nt-current");
    const info=k=>window.networkFieldInfo(k,state.status,t,state.step);
    let trace,mode;
    const fieldName=key=>names[key]||key;
    const fieldDefaults=["code_challenge","code_challenge","code","code_verifier","app_cookie","app_cookie","access_token","refresh_token"];
    function highlight(btn) {
      const key=btn.dataset.ntField, value=btn.dataset.value;
      if(state.field===key && inspect.dataset.active===key) return;
      state.field=key;
      const meta=info(key);
      inspect.dataset.active=key;
      for (const control of messages.querySelectorAll("[data-nt-field]")) {
        const same=control.dataset.ntField===key && control.dataset.value===value;
        control.setAttribute("aria-pressed",String(same));
      }
      for(const row of list.querySelectorAll("button")) {
        row.classList.toggle("nt-linked",meta.steps.includes(+row.dataset.ntStep));
      }
      // Show matching values as a pair without opening a second network record.
      const seen=[];
      for(const item of trace.slice(0,state.reached)) {
        if (!meta.steps.includes(item.step)) continue;
        if (item.request.includes(value)) seen.push([item.step,"Request"]);
        if (item.response.includes(value)) seen.push([item.step,"Response"]);
      }
      const match=seen.filter(([step])=>step!==state.step)
        .sort(([a],[b])=>Math.abs(a-state.step)-Math.abs(b-state.step))[0];
      const paired=match ? `<div class="nt-match"><span>${t("相同值","Same value")} · ${match[0]} ${match[1]}</span><code>${escape(value)}</code></div>` : "";

      inspect.innerHTML=`<div class="nt-path"><strong>${fieldName(key)}</strong><span>${meta.origin}</span></div>
        <div class="nt-via">${meta.via}　·　${t("接收方","Recipient")} ${meta.destination}</div><p>${meta.purpose}</p>${paired}`;
      window.annotateTerms(inspect);
    }
    function rowLabel(item) {
      const blocked=item.side==="blocked";
      const desc=blocked?t("未执行","Skipped"):item.side==="server"?t("仅服务端","Server only"):t("浏览器可见","Browser visible");
      const done=item.completesAt<=state.reached ? trace[item.completesAt-1] : null;
      const status=blocked?"—":item.status||done?.status||t("等待","Pending");
      return `<button type="button" data-nt-step="${item.step}" data-side="${item.side}" aria-current="${item.step===state.step?"step":"false"}" aria-label="${item.step} · ${item.method} ${item.path} · ${status} · ${desc}">
        <span class="nt-num">${item.step}</span><span class="nt-endpoint"><b>${item.method} ${item.path}</b><small>${item.from} → ${item.to}</small></span>
        <span class="nt-status" data-code="${status}">${status}</span></button>`;
    }
    const pane=(title,raw)=>`<div class="nt-wire"><div>${title}</div><pre>${format(raw)}</pre></div>`;
    function update() {
      if(mode!==state.status){mode=state.status;trace=window.lessonNetworkTrace(mode);}
      const n=state.step, item=trace[n-1], blocked=item.side==="blocked";
      const side=blocked?t("未执行","Skipped"):item.side==="server"?t("仅服务端 · Chrome 不可见","Server only · hidden from Chrome"):t("Chrome Network 可见","Visible in Chrome Network");
      const active=list.contains(document.activeElement);
      list.innerHTML=trace.slice(0,state.reached).map(rowLabel).join("");
      const selected=list.querySelector('[aria-current="step"]');
      if(active) selected.focus({preventScroll:true});
      if(list.scrollWidth>list.clientWidth) list.scrollLeft=selected.offsetLeft-(list.clientWidth-selected.offsetWidth)/2;
      current.innerHTML=`<div><b>${n}　${item.from} → ${item.to}</b><span data-side="${item.side}">${side}</span></div><p>${notes(n,mode,t)}</p>`;
      window.annotateTerms(current);
      messages.hidden=inspect.hidden=blocked;
      inspect.dataset.active="";
      if(blocked) {
        messages.replaceChildren();
        inspect.replaceChildren();
        return;
      }
      if(n===3) {
        messages.innerHTML=pane(t("IdP → Browser · 跳转响应","IdP → Browser · redirect"),item.redirect)+pane("Browser → App · Request",item.request);
      } else {
        const completed=item.completesAt<=state.reached && trace[item.completesAt-1].browserResponse;
        const reply=item.response ? pane("Response",item.response) :
          completed ? pane(t("第 7 步返回的 Response","Response after step 7"),completed) :
          `<div class="nt-wait">${t("等待后端处理，响应见第 "+item.completesAt+" 步。","Waiting for the backend. Response in step "+item.completesAt+".")}</div>`;
        messages.innerHTML=pane(item.replyTo ? t("第 3 步的 Request","Request from step 3") : "Request",item.request)+reply;
      }
      window.annotateTerms(messages);
      const buttons=[...messages.querySelectorAll("[data-nt-field]")];
      for(const btn of buttons) {
        btn.onpointerenter=e=>{if(e.pointerType==="mouse") highlight(btn);};
        btn.onfocus=btn.onclick=()=>highlight(btn);
        const meta=info(btn.dataset.ntField);
        btn.title=meta.origin+"\n"+meta.via+" · "+t("接收方 ","Recipient ")+meta.destination+"\n"+meta.purpose;
        btn.setAttribute("aria-label",fieldName(btn.dataset.ntField)+" · "+btn.dataset.value);
      }
      const initial=buttons.find(b=>b.dataset.ntField===(state.field||fieldDefaults[n-1]))||buttons[0];
      inspect.hidden=!initial;
      if(initial) highlight(initial);
    }
    list.onclick=e=>{
      const btn=e.target.closest("[data-nt-step]");
      if(btn) selectStep(+btn.dataset.ntStep);
    };
    root.snapshot=()=>({reached:state.reached,field:state.field});
    root.restore=saved=>{
      if(Number.isInteger(saved.reached) && saved.reached>=state.step && saved.reached<=8) state.reached=saved.reached;
      if(typeof saved.field==="string" && info(saved.field)) state.field=saved.field;
      update();
    };
    return {update};
  };
})();

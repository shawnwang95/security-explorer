(() => {
  const icon = kind => `<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
    ${kind==="browser" ? '<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M2 7h16M5 5h.1M8 5h.1"/>' :
    '<ellipse cx="10" cy="4.5" rx="7" ry="2.7"/><path d="M3 4.5v11a7 2.7 0 0 0 14 0v-11M3 10a7 2.7 0 0 0 14 0"/>'}</svg>`;

  // Color the dictionary key and the matching cookie with the very same value.
  function jsonView(record,id) {
    const pre=document.createElement("pre");
    pre.className="si-json";
    const text=JSON.stringify(record,null,1);
    let last=0;
    for (const match of text.matchAll(/"[^"]*"/g)) {
      pre.append(text.slice(last,match.index));
      const value=match[0];
      const isKey=text[match.index+value.length]===":";
      const el=document.createElement(isKey && value.slice(1,-1)===id ? "mark" : "span");
      el.className=isKey?"si-key":"si-literal";
      el.textContent=value;
      pre.append(el);
      last=match.index+value.length;
    }
    pre.append(text.slice(last));
    return pre.outerHTML;
  }

  window.createFlowInspector=(root,state,t,nodes,labels)=>{
    const panel=root.querySelector("#if-inspector");
    const targets=[...root.querySelectorAll("[data-inspect]")];
    const cookies=[...root.querySelectorAll("[data-cookie]")];
    const reopen=root.querySelector(".si-open");
    const where=key=>nodes[key][0];
    let opener;
    panel.innerHTML=`<div class="si-head">
      <button class="si-back" type="button" hidden>‹ ${t("概览","Overview")}</button>
      <strong>State Inspector</strong><span class="si-count"></span>
      <button type="button" class="si-close" aria-label="${t("关闭状态面板","Close state inspector")}">×</button>
    </div><div class="si-body" aria-live="polite" aria-atomic="true"></div>`;
    const body=panel.querySelector(".si-body"),back=panel.querySelector(".si-back");
    const storeLabel=root.querySelector("[data-place=store] small");
    const getCookie=key=>window.inspectLessonCookie(state.step,state.status,key);

    function cookieCard(key,expanded,paired) {
      const c=getCookie(key);
      const actor=key==="idp"?"IdP":"App";
      const event=c.written ? c.previous?t("已替换","Replaced"):t("新写入","Set-Cookie")
        : c.sent ? t("已发送","Sent") : c.value ? t("保留","Stored"):t("未设置","Not set");
      const mark=c.value && paired ? `<mark>${c.value}</mark>` : c.value||"—";
      return `<section class="si-cookie" data-record="${key}" data-event="${c.written?"write":c.sent?"send":"idle"}" tabindex="-1">
        <div class="si-line"><b>${actor} Session Cookie</b><span>${event}</span></div>
        ${c.previous ? `<div class="si-old"><samp>${c.previous}</samp></div>` : ""}
        <div class="si-value"><span>Value</span><samp>${mark}</samp></div>
        ${expanded ? `<dl>
          <div><dt>Host</dt><dd>${c.host}</dd></div>
          <div><dt>Name</dt><dd>${c.name}</dd></div>
          <div><dt>Max-Age</dt><dd>${c.value ? c.maxAge+" s":"—"}</dd></div>
          <div><dt>${actor} Session</dt><dd>${labels[c.session]}</dd></div>
        </dl>`:""}
      </section>`;
    }
    function browserView(expanded,hasKey) {
      return `<div class="si-part">
        <div class="si-title">${icon("browser")}Browser Cookies</div>
        ${cookieCard("idp",expanded,false)}${cookieCard("app",expanded,hasKey)}
        ${expanded ? `<div class="si-note">Path=/ · SameSite=Lax · Secure · HttpOnly<br>${t("两枚 Cookie 分属不同主机，各自指向一份服务端 Session。","Each cookie belongs to a separate host and references its own server session.")}
          <a href="#lesson/2/two-cookies">${t("为什么有两枚 Cookie？","Why two cookies?")} ↗</a></div>` : ""}
      </div>`;
    }
    function storeView(snapshot,idp=false) {
      const record=idp?snapshot.idpStore:snapshot.appStore;
      const key=idp?"idp":"app",c=getCookie(key);
      const op=idp ? c.written?"WRITE":c.sent && record?"READ":"IDLE" : snapshot.op;
      const available=record!==null, hasKey=available && !!record[c.value];
      const status=!available?t("未知","Unknown"):op!=="IDLE"?op:
        hasKey? t("1 条记录","1 record"):t("空","Empty");
      let note;
      if(idp) {
        note=!available ? t("IdP 不可用。Browser 仍有 Cookie，服务端 Session 无法确认。","The IdP is offline. The browser still has a cookie but the server session cannot be checked.")
          : !hasKey ? t("首次登录成功后，IdP 才会创建 Session。","The IdP creates a session after successful sign-in.")
          : c.session==="expired" ? t("Cookie 尚在，但它指向的 Session 已过期。","The cookie remains, but the session it references has expired.")
          : c.written ? t("IdP 新建 Session，把 Session ID 写入 Browser。","The IdP creates a session and sets its ID in the browser.")
          : t("IdP 用自己的 Cookie 查找登录记录。应用的 Session 由应用后端单独维护。","The IdP looks up this record using its cookie. The app maintains its own separate session.");
      } else {
        note=op==="WRITE" ? t("后端创建记录，把高亮的 Key 作为 Session ID 写入 App Cookie。","The backend creates the record and sends its highlighted key as the app session ID.")
          : op==="READ" ? t("后端用 App Cookie 的 Value 查找同名 Key。记录有效，本次读取不改值。","The backend uses the app cookie value as the lookup key. The record is valid and unchanged.")
          : hasKey && state.step===8 ? state.status==="outage"
            ? t("Token 续期失败，这份已有的 App Session 仍有效。","Token renewal failed. The existing app session is still valid.")
            : t("Access Token 已更新。Session ID、登录记录和到期时间保持不变。","The access token changed. The session ID, record and expiry stay the same.")
          : hasKey ? t("调用 API 使用 Access Token，App Session 没有变化。","The API call uses an access token. The app session is unchanged.")
          : state.status==="outage" && state.step>=2 ? t("登录已中断，没有写入新的 App Session。","Sign-in stopped. No new app session was written.")
          : state.step===4 ? t("后端已收到 Token。下一步验证 ID Token 后才建立 App Session。","Tokens received. The app creates its session after validating the ID token in step 5.")
          : t("这次登录还没有 App Session。第 5 步才写入记录。","No app session yet for this sign-in. Step 5 creates it.");
      }
      return `<div class="si-part" data-op="${op}">
        <div class="si-title">${icon("db")}${idp?"IdP Session":"App Session Store"}<span class="si-op">${status}</span></div>
        ${available ? jsonView(record,c.value) : ""}
        <p class="si-note">${note}</p>
        ${state.inspected==="store" && hasKey ? `<p class="si-note">${t("示例中，authenticated_at 是 IdP 验证身份的时间，created_at 是应用建立 Session 的时间。复用已有登录时，前者会更早。","In this example, authenticated_at records when the IdP verified the user. The app sets created_at when it creates its session. With an existing sign-in, authentication happened earlier.")}</p>` : ""}
      </div>`;
    }
    function nodeNote(key,record) {
      const n=state.step;
      if(record===null) return t("IdP 服务不可用，无法查看内部状态。","The IdP is unavailable. Its internal state is unknown.");
      if(key==="app") {
        if (state.status==="outage" && n>=6) return n===8 ?
          t("旧 Token 到期，续期返回 503。已有 Session 仍可用于本地请求。","The old token expired. Refresh returned 503. The existing session still supports local requests.") :
          t("这里查看的是故障前已登录的应用。","This app signed in before the outage.");
        if (state.status==="outage" && n>=2) return t("登录被中断。这里只留下待处理的请求参数，没有拿到 Code 或 Token。","The sign-in was interrupted. Only pending request parameters remain. No code or token arrived.");
        if(n<3) return t("后端保留 verifier、state 和 nonce。浏览器跳转时只携带由 verifier 算出的 challenge 及其他公开参数。","The backend keeps the verifier, state and nonce. The redirect carries the derived challenge and public parameters.");
        if(n===3) return t("回调中的 state 匹配。下一步提交 Code 和最初的 verifier。","The returned state matches. Next the backend submits the code and original verifier.");
        if(n===4) return t("Code 已兑换。后端接下来验证 ID Token，包括其中的 nonce。","The code was redeemed. The backend now validates the ID token, including its nonce.");
        if(n===8) return t("后端换到了新 Access Token，App Session ID 没有改变。","The backend obtained a new access token. The app session ID is unchanged.");
        return t("Token 留在后端。Browser 用 App Session Cookie 关联到这次登录。","Tokens stay on the backend. The app session cookie links the browser to this sign-in.");
      }
      if(key==="idp") return n===1 ? t("第 2 步，Browser 才将授权请求发给 IdP。","The browser sends the request to the IdP in step 2.")
        : !record.granted_scope ? t("应用已提出请求。IdP 等待用户完成 Authentication，尚未授予 Scope。","The app has requested scopes. The IdP is waiting for authentication before granting access.")
        : t("requested_scope 由应用申请，granted_scope 由 IdP 决定。这里假设全部获批，data.read 是教学 API 自定义的 Scope。","The app requests scopes and the IdP decides which to grant. Here all are granted. The demo API defines data.read.");
      if(key==="token") return n===4 ? t("兑换时核对 Code、回调地址和 PKCE。本例假设 Client Authentication 成功。","Code, redirect URI and PKCE checks at exchange. Client authentication is assumed to succeed.")
        : n===8 ? t("本次凭 Refresh Token 续期，无需再次提交授权码。","This exchange uses a refresh token and needs no new authorization code.")
        : t("当前没有 Token 请求。第 4 步兑换，第 8 步续期。","No token request at this step. Exchange occurs in step 4 and renewal in step 8.");
      if(n!==7) return t("第 7 步才读取受保护的数据。这里只展示当前请求涉及的状态。","The protected data is read in step 7. Only this step’s activity is shown.");
      return key==="api" ? t("API 验证 Access Token 并检查读取权限，本次允许访问。","The API validates the access token and permits this read after checking access.")
        : t("这里展示本次查询的返回值。空列表表示查询成功，结果为零条。","This is the query result. An empty list means the query succeeded and returned no items.");
    }

    function draw() {
      const key=state.inspected;
      const snapshot=window.inspectFlowState(state.step,state.status);
      const hasKey=!!getCookie("app").value;
      const op=snapshot.op;
      storeLabel.textContent=(op==="IDLE"?"":op+" · ")+(hasKey?t("1 条记录","1 record"):t("0 条记录","0 records"));
      panel.hidden=!state.panelOpen;
      reopen.hidden=state.panelOpen;
      for (const button of targets) {
        const selected=state.panelOpen && key===button.dataset.inspect;
        button.setAttribute("aria-pressed",String(selected));
        button.closest("[data-place]").classList.toggle("si-selected",selected);
      }
      for(const button of cookies) button.setAttribute("aria-expanded",String(state.panelOpen && key==="browser"));
      if(!state.panelOpen) return;
      back.hidden=!key;
      panel.dataset.view=key || "overview";
      panel.querySelector(".si-count").textContent=state.step+" / 8";
      let html;
      if(!key) html=browserView(false,hasKey)+storeView(snapshot);
      else if(key==="browser") html=browserView(true,hasKey);
      else if(key==="store" || key==="sso") {
        const idp=key==="sso";
        html=cookieCard(idp?"idp":"app",false,idp ? !!snapshot.idpStore:hasKey)+storeView(snapshot,idp);
      } else {
        const record=snapshot.nodes[key];
        html=`<div class="si-part"><div class="si-title">${where(key)}</div>
          ${record===null?"":jsonView(record)}
          <p class="si-note">${nodeNote(key,record)}</p></div>`;
      }
      body.innerHTML=html;
      window.annotateTerms(body);
    }
    function open(key,trigger) {
      opener=trigger;
      state.panelOpen=true;
      state.inspected=key;
      draw();
      panel.scrollTop=0;
      const record=trigger.dataset.cookie ? body.querySelector('[data-record="'+trigger.dataset.cookie+'"]') : null;
      const target=record||panel;
      const rect=target.getBoundingClientRect();
      if(trigger.matches(":focus-visible") || record) target.focus({preventScroll:true});
      if(rect.top<document.querySelector("header").offsetHeight || rect.bottom>innerHeight)
        target.scrollIntoView({block:"nearest"});
    }
    function dismiss(close) {
      state.inspected="";
      state.panelOpen=!close;
      draw();
      panel.scrollTop=0;
      if (opener?.getClientRects().length) opener.focus({preventScroll:true});
      else if(close) reopen.focus({preventScroll:true});
    }
    panel.querySelector(".si-close").onclick=()=>dismiss(true);
    back.onclick=()=>dismiss(false);
    for(const btn of targets) btn.onclick=()=>open(state.panelOpen && state.inspected===btn.dataset.inspect ? "" : btn.dataset.inspect,btn);
    for(const btn of cookies) btn.onclick=()=>open("browser",btn);
    reopen.onclick=()=>open("",reopen);
    root.onkeydown=e=>{
      if(e.key==="Escape" && !panel.hidden) dismiss(!state.inspected);
    };
    panel.restoreOpen=(show,key)=>{
      state.panelOpen=show;
      state.inspected=show && Object.hasOwn(nodes,key) ? key:"";
      draw();
    };
    return {draw};
  };
})();

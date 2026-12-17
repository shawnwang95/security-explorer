(() => {
  // All values in this comparison are public teaching fixtures. There is no token endpoint.
  const original = "FjtlFqm6sZN74RXZfhDaeEKNIv-44-zTfSHBufrcwXs";
  const challenge = "5TXDOsdhX2aP9M_Sygr64iGsNyQq0oliVy4RxVtp6Dk";
  const changed = original.slice(0,-1)+"t";
  async function s256(verifier) {
    const bytes = new TextEncoder().encode(verifier);
    const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  }
  // The first three digest bytes of the fixed, unmodified teaching verifier.
  const prefixBytes=[0xe5,0x35,0xc3].map(n=>n.toString(2).padStart(8,"0"));
  const prefixGroups=prefixBytes.join("").match(/.{6}/g).map(bits=>{
    const index=parseInt(bits,2);
    return {bits,index,char:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[index]};
  });
  // Independent runs of a public-client flow, with all ordinary code checks passing.
  function outcome(pkce, caller) {
    if (!pkce) return caller==="client" ? "issued" : "exposed";
    if (caller==="client") return "issued";
    return caller==="other" ? "mismatch" : "missing";
  }
  if (typeof module!=="undefined" && module.exports) {
    module.exports={original,challenge,changed,s256,outcome,prefixBytes,prefixGroups};
    return;
  }
  window.pkceExample = {original,challenge};
  const state={step:1,caller:"holder",modified:false};
  const link=(id,text)=>`<a href="#graph/${id}">${text}</a>`;

  // Matching geometry on both sides keeps the exchange and its extra check comparable.
  function diagram(pkce,t) {
    const id=pkce ? "bound" : "legacy";
    const callerLabel=t("谁先用 Code 换 Token？两张图同步切换。","Who presents the code first? Changes both diagrams.");
    const node=(key,x,y,title,subtitle)=>`
      <div class="pc-node" data-node="${key}" style="left:${x}%;top:${y}%">
        <b>${title}</b><small>${subtitle}</small>
      </div>`;
    const wire=(step,d)=>`<path d="${d}" data-phase="${step}"/>`;
    const point=(n,x,y,text,tag="")=>`<button type="button" data-point="${n}" style="left:${x}%;top:${y}%">
      <b>${n}</b> <span class="${tag}">${text}</span></button>`;
    return `<figure class="pc-panel" data-kind="${id}" data-reading>
      <figcaption>
        <h2>${pkce ? t("启用 PKCE","With PKCE") : t("没有 PKCE","Without PKCE")}</h2>
        <span class="pc-outcome"></span>
      </figcaption>
      <div class="pc-map">
        <div class="pc-zone"><span>Authorization Server</span></div>
        <svg viewBox="0 0 500 360" preserveAspectRatio="none" aria-hidden="true">
          <defs>${["#8da59a","#17664d","#973d1d"].map((color,i)=>`<marker id="pc-${id}-${i}" markerWidth="6" markerHeight="6" viewBox="0 0 8 8" refX="8" refY="4" orient="auto">
            <path fill="${color}" d="M0 0 8 4 0 8z"/>
          </marker>`).join("")}</defs>
          ${wire(1,"M164 63 H330")}
          ${wire(2,"M352 94 V121 H88 V147")}
          ${wire(2,"M421 94 V147")}
          ${wire(3,"M88 210 V263")}
          ${wire(3,"M164 279 H330")}
          ${wire(4,"M410 263 V210")}
          ${wire(4,"M330 314 H164")}
        </svg>
        ${node("client",17.6,17.5,"Public Client",pkce?t("保留 verifier","Keeps verifier"):t("发起授权","Starts request"))}
        ${node("auth",81.4,17.5,"Authorization","Endpoint")}
        ${node("browser",17.6,49.6,"Browser",t("接收跳转","Redirect"))}
        ${node("record",81.4,49.6,t("授权码记录","Code record"),pkce?"Code + challenge":t("无 challenge","No challenge"))}
        <div class="pc-node" data-node="caller" style="left:17.6%;top:82%">
          <b aria-hidden="true"></b><small aria-hidden="true"></small>
          <select ${pkce ? "" : 'id="pc-caller"'} aria-label="${callerLabel}" title="${callerLabel}">
            <option value="holder">${t("第三方 · 只有 Code","Third party · Code only")}</option>
            <option value="client">${t("原应用 · 持有原 verifier","Original client · Original verifier")}</option>
            <option value="other">${t("第三方 · 其他 verifier","Third party · Different verifier")}</option>
          </select>
        </div>
        ${node("token",81.4,82,"Token Endpoint","")}
        ${point(1,49.4,12.6,pkce?"+ challenge":t("授权请求","Request"))}
        <span class="pc-via">${t("经 Browser","via browser")}</span>
        ${point(2,46.5,30,'<span class="pc-code-prefix">Authorization </span>Code')}
        <span class="pc-handoff"></span>
        ${point(3,49.4,72.6,"Code","pc-request")}
        ${point(4,49.4,92.2,"","pc-response")}
      </div>
      <p class="pc-reason"></p>
    </figure>`;
  }

  window.renderPKCE = (main,t,step)=>{
    if (Number.isInteger(step) && step>=1 && step<=4) state.step=step;
    const saved=[...main.querySelectorAll(".pc-lesson details[open]")].map(el=>el.id);
    const steps=[
      [t("发起授权","Start authorization"),t("启用 PKCE 后，Client 为本次授权生成随机的 code_verifier，并保留原值。它把计算出的 code_challenge 和方法 S256 放进授权请求，交给浏览器转发。","With PKCE, the client generates a random code_verifier for this request, keeps the original private and sends the derived code_challenge and the S256 method in the authorization request.")],
      [t("签发授权码","Issue the code"),t("用户登录并授权后，IdP 通过 Browser 回调向 Client 签发 Authorization Code（授权码）。这是短期有效的一次性字符串，Client 随后用它换 Token。仅在 PKCE 流程中，Client 在第 1 步生成 verifier 和 challenge，IdP 在第 2 步把 challenge 和 S256 方法绑定到 Code。",
        "After the user signs in and grants access, the IdP sends the client an Authorization Code via the browser callback. The client exchanges this short-lived, single-use string for tokens. In the PKCE flow only, the client creates a verifier and challenge in step 1, and the IdP binds the challenge and S256 method to the code in step 2.")],
      [t("提交兑换请求","Present the code"),""],
      [t("检查并回应","Check and respond"),""]
    ];
    main.innerHTML=`<article class="pc-lesson">
      <div class="eyebrow">${t("第 2.1 课","Lesson 2.1")}　/　<a href="#lesson/2/flow/4">${t("第 2 课 · 授权码交换","Lesson 2 · Code exchange")} ↗</a></div>
      <h1>${t("只有 Authorization Code，就能换到 Token 吗？","Is an authorization code enough to get a token?")}</h1>
      <p class="lead">${t(
        link("pkce","PKCE")+"（Proof Key for Code Exchange）把兑换授权码的请求和最初发起授权的 Client 关联起来。Client 先提交校验值 <code>code_challenge</code>，换 Token 时再出示原始随机值 <code>code_verifier</code>。",
        link("pkce","PKCE")+" (Proof Key for Code Exchange) ties code redemption to the client that started authorization. It sends a <code>code_challenge</code> up front and presents the original random <code>code_verifier</code> at the token endpoint."
      )}</p>
      <section id="flow-section" class="pc-comparison">
        <p class="note pc-setup" data-reading>${t("这里的 Public Client 无法安全保管 Client Secret。两次实验独立进行，假设 Code 有效且未使用，其他检查都通过。","This public client cannot keep a client secret. Each independent run assumes a valid, unused code and all other checks passing.")}</p>
        <div class="pc-pair">${diagram(false,t)}${diagram(true,t)}</div>
        <div class="if-detail pc-reader" data-reading>
          <div class="if-step">
            <strong></strong>
            <input type="range" min="1" max="4" id="pc-step" aria-label="${t("对照两个流程","Compare the two flows")}">
            <div class="if-controls">
              <button type="button" data-prev><span aria-hidden="true">‹</span> ${t("上一步","Previous")}</button>
              <button type="button" data-next>${t("下一步","Next")} <span aria-hidden="true">›</span></button>
            </div>
          </div>
          <p role="status"></p>
        </div>
        <p class="note pc-boundary">${t("未启用 PKCE 的流程仅用于解释风险。当前 OAuth 安全规范要求 Public Client 使用 PKCE，也推荐能验证自身身份的 Confidential Client 使用 PKCE。","The flow without PKCE illustrates the risk. Current OAuth security guidance requires PKCE for public clients and recommends it for confidential clients.")} <a href="https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1">RFC 9700 §2.1.1 ↗</a></p>
      </section>
      <section id="s256-section" class="pc-lab surface" data-reading>
        <h2>${t("服务器怎样知道 verifier 是原来那一个？","How does the server recognize the original verifier?")}</h2>
        <p>${t("这个实验单独演示启用 PKCE 后的第 4 步。先让原应用提交正确的 verifier，再改动一个字符。浏览器用固定的教学样本在本地执行 S256 计算。","This separate experiment isolates step 4 with PKCE. Start with the original verifier, then change one character. The browser runs the S256 check locally on a fixed teaching pair.")}</p>
        <div class="pc-formula"><code>code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))</code></div>
        <p class="note">${t("先把 verifier 转成 ASCII 字节，计算 SHA-256 哈希，再用 Base64url 编码并去掉末尾的填充符。","Convert the verifier to ASCII bytes, hash them with SHA-256 and encode the result with Base64url without padding.")}</p>
        <label class="pc-edit"><input type="checkbox" id="pc-edit">${t("把提交的 verifier 最后一个字符从 s 改成 t","Change the last character of the submitted verifier from s to t")}</label>
        <div class="pc-values">
          <div><b>${t("Client · 发起授权时","Client · At authorization")}</b>
            <div>${link("code-verifier","code_verifier")} · ${t("自己保留","kept private")}</div><samp>${original}</samp>
            <div>${link("code-challenge","code_challenge")} · ${t("服务器已记录","stored by server")}</div><samp>${challenge}</samp>
          </div>
          <div><b>Token Endpoint · ${t("兑换时","At redemption")}</b>
            <div>code_verifier · ${t("本次收到","received")}</div><samp class="pc-submitted"></samp>
            <div>${t("重新计算得到的校验值","Recomputed challenge")}</div><samp class="pc-calculated"></samp>
          </div>
        </div>
        <p class="pc-result" role="status"></p>
        <details id="math-section" class="pc-math" data-reading>
          <summary>${t("算个例子 · challenge 开头的 5TXD 是怎么算出来的？","Worked example · Why does the challenge start with 5TXD?")}</summary>
          <p>${t("用原始 verifier 计算 SHA-256。取结果的前 3 个字节，把同样的 24 位从每 8 位一组改成每 6 位一组。","Hash the original verifier with SHA-256. Take the first 3 bytes and regroup the same 24 bits from three groups of 8 into four groups of 6.")}</p>
          <div class="pc-bits">
            <div>${prefixBytes.map(byte=>`<samp>${byte}</samp>`).join("")}</div>
            <div>${prefixGroups.map(({bits,index,char})=>`<samp>${bits}<br>${index} → <b>${char}</b></samp>`).join("")}</div>
          </div>
          <p>${t("第一组 111001₂ = 32 + 16 + 8 + 1 = 57。Base64url 用索引 0–51 表示 A–Z 和 a–z，数字从 52 开始，所以 57 对应字符 5。完整的 32 字节编码后去掉填充，得到 43 个字符。","The first group is 111001₂ = 32 + 16 + 8 + 1 = 57. Base64url assigns indices 0–51 to A–Z and a–z. Digits start at 52, so 57 gives the character 5. All 32 bytes encode to 43 characters without padding.")}</p>
        </details>
      </section>
      <div class="signin-questions">
        <details id="pc-terms"><summary><h2>${t("Code、code_verifier 和 code_challenge 分别由谁生成？","Who creates the code, verifier and challenge?")}</h2></summary>
          <p>${t("Client 每次发起授权时生成全新的高熵随机字符串 code_verifier，再由它算出 code_challenge。Authorization Server 在用户授权后签发一次性的 Authorization Code，并把它与 challenge 关联。","The client generates a fresh, high-entropy code_verifier for each request and derives the code_challenge. After authorization, the authorization server issues a one-time code bound to that challenge.")}</p>
        </details>
        <details id="pc-scope"><summary><h2>${t("攻击者连 challenge 也看到了，为什么还是换不到 Token？","What if the third party also sees the challenge?")}</h2></summary>
          <p>${t("在 S256 下，服务器对收到的 verifier 重新做哈希和编码。直接交出 challenge 不会得到相同结果。若 verifier 足够随机，很难由 challenge 反推出它。若 Code 和 verifier 同时泄露，PKCE 这项检查就无法区分两方。","With S256 the server hashes and encodes the verifier it receives. Submitting the challenge itself does not reproduce the stored value. Recovering a high-entropy verifier from the challenge is infeasible. If the code and verifier both leak, the PKCE check alone cannot distinguish the parties.")}</p>
        </details>
        <details id="pc-refresh"><summary><h2>${t("PKCE 和 Refresh Token 有什么关系？","How does PKCE relate to a refresh token?")}</h2></summary>
          <p>${t("PKCE 保护授权码交换。Refresh Token 是服务器可能另外签发的续期凭据。PKCE 无法阻止已泄露的 Bearer Access Token 被重放。","PKCE protects the code exchange. A refresh token is a separate credential the server may issue to renew access. PKCE cannot prevent replay of an already leaked bearer access token.")} <a href="#lesson/2/flow/8">${t("回到第 2 课第 8 步","Lesson 2, step 8")} ↗</a></p>
        </details>
      </div>
      <footer><a href="#graph/pkce">${t("PKCE 知识图谱","PKCE knowledge graph")} ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc7636.html#section-1">RFC 7636 · ${t("威胁模型","Threat model")} ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6">RFC 7636 · ${t("校验过程","Verification")} ↗</a>
      </footer>
    </article>`;
    const $=s=>main.querySelector(s);
    for(const id of saved) $("#"+id).open=true;
    const slider=$("#pc-step"), callers=main.querySelectorAll("[data-node=caller] select"), edit=$("#pc-edit");
    const prev=$("[data-prev]"), next=$("[data-next]");
    const charts=main.querySelectorAll(".pc-panel");
    for (const button of main.querySelectorAll('[data-point="2"]')) {
      button.title=t("Authorization Code（授权码）","Authorization Code");
      button.setAttribute("aria-label","2 · "+button.title);
    }
    function draw() {
      const {step:n,caller:who}=state;
      const correct=who==="client", missing=who==="holder";
      const cases={
        exposed:[t("第三方拿到 Token","Issued to third party"), t("服务器只看到有效、未使用的 Code。第三方先提交，便可能先拿到 Access Token。","The code is valid and unused. The server could issue the access token to the third party that presented it first.")],
        issued:[t("发给原应用","Issued to client"),t("原应用先提交 Code，满足兑换条件。服务器签发 Access Token。","The original client presents the code first and meets the requirements. The server issues the access token.")],
        missing:[t("拒绝兑换","Rejected"),t("这个 Code 已绑定 challenge。第三方交不出 code_verifier，服务器拒绝发放 Token。","The code is bound to a challenge. The third party cannot present the verifier, so the server refuses to issue a token.")],
        mismatch:[t("拒绝兑换","Rejected"),t("另一个 verifier 算出的值与 Code 绑定的 challenge 不匹配。服务器拒绝兑换。","The other verifier produces a different challenge. The server rejects the exchange.")]
      };
      for(const caller of callers) caller.value=who;
      for(const chart of charts) {
        const pkce=chart.dataset.kind==="bound";
        const result=outcome(pkce,who);
        const rejected=result==="missing" || result==="mismatch";
        chart.dataset.result=result;
        const set=(s,v)=>{const el=chart.querySelector(s);el.textContent=v;window.annotateTerms(el);};
        set(".pc-outcome",cases[result][0]);
        set(".pc-reason",pkce && correct ? t("服务器用原应用提交的 verifier 算出了同一个 challenge。检查通过，签发 Access Token。","The original verifier reproduces the stored challenge. The check passes and the server issues the access token.") : cases[result][1]);
        set("[data-node=caller] b",correct ? t("原应用","Original client") : t("第三方","Third party"));
        set("[data-node=caller] small",!pkce || missing ? t("持有 Code","Has code") : correct ? t("有原 verifier","Right verifier") : t("其他 verifier","Wrong verifier"));
        set(".pc-handoff",correct?t("回调","Callback"):t("假设 Code 泄露","Assume code leak"));
        set(".pc-request",!pkce || missing ? "Code" : "Code + verifier");
        set(".pc-response",rejected?t("拒绝","Rejected"):"Access Token");
        set("[data-node=token] small",pkce ? t("核对 verifier","Check verifier") : t("常规校验","Standard checks"));
        chart.querySelectorAll("[data-phase]").forEach(p=>{
          const live=+p.dataset.phase===n;
          p.classList.toggle("pc-live",live);
          const color=!live ? 0 : result==="exposed" && n>=3 ? 2 : 1;
          p.setAttribute("marker-end",`url(#pc-${chart.dataset.kind}-${color})`);
        });
        chart.querySelectorAll("[data-point]").forEach(p=>p.setAttribute("aria-pressed",String(+p.dataset.point===n)));
      }
      slider.value=n;
      const title=n+" / 4　"+steps[n-1][0];
      $(".pc-reader strong").textContent=title;
      slider.setAttribute("aria-valuetext",title);
      prev.disabled=n===1;
      next.disabled=n===4;
      const explanation=$(".pc-reader p");
      explanation.textContent=n===3 ? (correct ? t("原应用收到了 Code。启用 PKCE 后，它还会把最初保留的 code_verifier 通过 HTTPS 发给 Token Endpoint。","The original client receives the code. With PKCE it also sends the original verifier to the token endpoint over HTTPS.") :
        missing ? t("假设 Code 已经泄露。第三方先提交这个 Code。即使它看过公开的 challenge，也缺少原应用保留的 verifier。","Assume the code leaked. A third party presents it first. Even seeing the public challenge would not give it the original verifier.") :
        t("第三方拿到 Code 后，在启用 PKCE 的流程中提交另一个 verifier。原应用保留的随机值仍然没有泄露。","The third party has the code but supplies a different verifier in the PKCE flow. The original random value has not leaked.")) :
        n===4 ? (correct ? t("两次兑换都成功了。PKCE 还确认了兑换方持有这次授权对应的 verifier。","Both exchanges succeed. PKCE also verifies possession of this request’s original verifier.") :
        t("Code 只能用一次，但谁先拿它来兑换？启用 PKCE 后，服务器要求兑换方提交 verifier，并核对由它算出的 challenge。缺少 verifier 或计算结果不匹配，都会被拒绝。","A one-time code prevents reuse but cannot determine who gets there first. With PKCE the server also requires a matching verifier. It rejects a missing or mismatched one.")) : steps[n-1][1];
      if (n===2) {
        const sample=document.createElement("samp");
        sample.textContent="/callback?code=ac_Z3pQ9s7V&state=st_U7mE2pXi";
        explanation.append(t(" 回调示例 "," Example callback "),sample);
      }
      window.annotateTerms(explanation);
    }
    function select(n) {state.step=n; draw();}
    for(const caller of callers) caller.onchange=()=>{
      if (state.caller===caller.value) return;
      state.caller=caller.value;
      select(1);
    };
    slider.oninput=()=>select(slider.valueAsNumber);
    prev.onclick=()=>select(state.step-1);
    next.onclick=()=>select(state.step+1);
    for(const point of main.querySelectorAll("[data-point]")) point.onclick=()=>select(+point.dataset.point);
    let request=0;
    async function calculate() {
      const current=++request;
      const submitted=state.modified?changed:original;
      const verdict=$(".pc-result"), computed=$(".pc-calculated");
      $(".pc-submitted").innerHTML=submitted.slice(0,-1)+"<mark>"+submitted.at(-1)+"</mark>";
      computed.textContent="…";
      verdict.textContent=t("正在计算…","Computing…");
      try {
        const value=await s256(submitted);
        if(current!==request || !verdict.isConnected) return;
        computed.textContent=value;
        verdict.dataset.match=String(value===challenge);
        verdict.textContent=value===challenge ? t("匹配。服务器计算的值和之前保存的 challenge 相同，PKCE 检查通过。","Match. The recomputed value equals the stored challenge. The PKCE check passes.") : t("不匹配。改动一个字符后，计算结果已经不同，服务器拒绝兑换。","Mismatch. A single character changed the result. The server rejects the exchange.");
        window.annotateTerms(verdict);
      } catch {
        if(current!==request) return;
        computed.textContent="—";
        verdict.dataset.match="false";
        verdict.textContent=t("无法计算，请用支持 Web Crypto 的浏览器通过 HTTPS 或 localhost 访问。","Use HTTPS or localhost in a browser with Web Crypto support.");
      }
    }
    edit.checked=state.modified;
    edit.onchange=()=>{state.modified=edit.checked;calculate();};
    draw();
    calculate();
  };
})();

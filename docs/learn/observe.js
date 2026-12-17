(() => {
  // This decoder only handles the fixed, expired teaching fixture. It is not an OIDC client.
  function decode(segment) {
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4, "=")), c=>c.charCodeAt(0));
  }

  async function inspect(sample, key) {
    const parts = sample.id_token.split(".");
    if (parts.length!==3 || sample.access_token!=="NOT_A_REAL_ACCESS_TOKEN") throw Error("Not a demo response");
    const json = value => JSON.parse(new TextDecoder().decode(decode(value)));
    const header = json(parts[0]);
    const claims = json(parts[1]);
    if (header.alg!=="ES256" || claims.iss!=="https://issuer.invalid" || claims.aud!=="https://client.invalid"
      || claims.sub!=="fictional-subject" || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp)) {
      throw Error("Unexpected sample");
    }
    let signature = null;
    if (globalThis.crypto?.subtle && key) {
      try {
        const pub = await crypto.subtle.importKey("jwk",key,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
        const message = new TextEncoder().encode(parts[0]+"."+parts[1]);
        signature = await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,decode(parts[2]),message);
      } catch {
        // Browsers without compatible Web Crypto can still display the response and expiry.
      }
    }
    return {sample, claims, signature, expired:Date.now()>=claims.exp*1000};
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = inspect;
    return;
  }

  let result, busy = false, failed = false, paint;
  const time = seconds => new Date(seconds*1000).toISOString().slice(0,19).replace("T"," ")+" UTC";
  async function request() {
    if (busy) return;
    busy = true;
    failed = false;
    result = undefined;
    paint();
    const read = async path => {
      const r = await fetch(path,{cache:"no-store",credentials:"omit",mode:"same-origin",redirect:"error"});
      if (!r.ok) throw Error("Missing local file");
      return r.json();
    };
    try {
      const response = await read("token-response.json");
      const key = await read("demo-public-key.json").catch(()=>null);
      result = await inspect(response,key);
    } catch {
      failed = true;
    } finally {
      busy = false;
      paint();
    }
  }

  window.renderObserve = (root,t) => {
    root.innerHTML = `
      <summary><h2>${t("如何在 Chrome DevTools 里查看 Token？","How can I inspect a token in Chrome DevTools?")}</h2></summary>
      <div class="ob-lesson">
        <p>${t("这是一次向本站发送的真实 HTTP 请求。返回的是预先签名、已经过期的教学样本。无需登录，也不会读取你的账号或 Cookie。","This makes a real HTTP request to this site for a pre-signed, expired teaching sample. No sign-in is needed. Your account and cookies are not read.")}</p>
        <div class="surface ob-lab" data-reading>
          <ol>
            <li>${t("在 Chrome 按 <kbd>⌘⌥I</kbd>（Mac）或 <kbd>Ctrl + Shift + I</kbd>（Windows），打开 <b>Network</b>，选 <b>Fetch/XHR</b>。","In Chrome, press <kbd>⌘⌥I</kbd> (Mac) or <kbd>Ctrl + Shift + I</kbd> (Windows). Open <b>Network</b> and select <b>Fetch/XHR</b>.")}</li>
            <li>${t("点击下方按钮。在 <b>Name</b> 列选 <code>token-response.json</code> → <b>Response</b>，找到 <code>id_token</code> 和 <code>access_token</code>。","Click the button below. Under <b>Name</b>, select <code>token-response.json</code> → <b>Response</b>. Find <code>id_token</code> and <code>access_token</code>.")}</li>
            <li>${t("对照页面解码出的 <code>aud</code> 和 <code>exp</code>，看看签给谁、何时过期。另一条请求 <code>demo-public-key.json</code> 提供验签用的公钥。","Compare <code>aud</code> and <code>exp</code> below to see the intended recipient and expiry. The other request, <code>demo-public-key.json</code>, supplies the public key for signature verification.")}</li>
          </ol>
          <div class="ob-actions">
            <button type="button" class="ob-request"></button>
            <span class="ob-status" role="status"></span>
          </div>
          <div class="ob-output" data-reading hidden></div>
        </div>
        <p class="note">${t("<b>为什么有的网站看不到 Token？</b> 实验让浏览器直接 GET 一份静态 JSON。在<a href='#lesson/2/flow/4'>登录图第 4 步</a>，应用后端与 IdP 直接交换 Code 和 Token。Chrome 只能看到浏览器参与的请求，例如第 5 步返回的 Set-Cookie。","<b>Why do some sites show no tokens?</b> Here the browser fetches static JSON with GET. In <a href='#lesson/2/flow/4'>step 4 of the sign-in diagram</a>, the backend exchanges the code for tokens directly with the IdP. Chrome sees browser traffic, such as the Set-Cookie header in step 5.")}</p>
        <div class="ob-links">
          <a href="https://developers.google.com/identity/openid-connect/openid-connect">Google · OpenID Connect ↗</a>
          <a href="https://learn.microsoft.com/en-us/entra/identity-platform/id-tokens">Microsoft · ID Token ↗</a>
          <a href="https://developer.chrome.com/docs/devtools/network">Chrome DevTools · Network ↗</a>
        </div>
      </div>`;
    const button = root.querySelector(".ob-request");
    const status = root.querySelector(".ob-status");
    const output = root.querySelector(".ob-output");
    button.onclick = request;
    root.restoreSample = request;
    paint = () => {
      button.disabled = busy;
      button.textContent = busy ? t("请求中…","Requesting…")
        : result ? t("再次请求样本","Request sample again") : t("请求 Token 教学样本","Request demo token sample");
      status.textContent = failed ? t("无法读取教学样本，请检查页面和网络连接。","Sample unavailable. Check the page and connection.")
        : result ? t("已收到样本响应","Sample received") : "";
      output.hidden = !result;
      if (!result) return;
      const {claims, signature, expired, sample} = result;
      const fields = [
        ["iss","Issuer", t("谁签发","Who issued it")],
        ["sub","Subject",t("标识哪个用户","Which user")],
        ["aud","Audience",t("签给哪个 Client","Intended client")],
        ["iat","Issued At",t("何时签发","Issued at")],
        ["exp","Expiration Time",t("何时失效","Expires at")]
      ];
      output.innerHTML = `
        <div class="ob-compare">
          <div><h3>Response · JSON</h3><pre></pre>
            <p class="note">JWT　Header . <mark>Payload</mark> . Signature</p></div>
          <div><h3>${t("ID Token · 解码后的 Claims","ID token · Decoded claims")}</h3>
            ${fields.map(([key,label,meaning])=>`<div class="ob-claim"><code>${key}</code><div><b>${label}</b> <span>${meaning}</span><samp></samp></div></div>`).join("")}
          </div>
        </div>
        <div class="ob-verdict">
          <b>${signature===null ? t("未能验签","Verification unavailable") : signature ? t("签名通过","Signature verified") : t("签名无效","Invalid signature")} · ${expired ? t("已过期，拒绝","Expired, reject") : t("教学样本，不可使用","Teaching sample only")}</b>
          <p>${signature===null ? t("请在支持 Web Crypto 的 HTTPS 或 localhost 页面确认教学公钥文件可用。","Check the demo public key and Web Crypto support on HTTPS or localhost.")
          : signature ? t("浏览器用 demo-public-key.json 中的公钥验证了 ES256 签名。它证明样本与签名匹配，使用前仍要单独检查 exp。","The browser verified the ES256 signature with the public key in demo-public-key.json. This checks integrity against that key. Expiry is a separate check.")
          : t("样本和教学公钥不匹配，不能信任其中的内容。","The sample does not verify with the teaching key. Its contents cannot be trusted.")}</p>
        </div>
        <p class="note">${t("五个字段来自 id_token 高亮的中间段。access_token 是无效占位符。本实验只演示解码、验签和过期检查。","The five fields come from the highlighted middle segment of id_token. The access_token is an invalid placeholder. This illustrates decoding, signature verification and expiry checks only.")}</p>`;
      const json = JSON.stringify(sample,null,2);
      const payload = sample.id_token.split(".")[1];
      const start = json.indexOf(sample.id_token) + sample.id_token.indexOf(".") + 1;
      const highlight = document.createElement("mark");
      highlight.textContent = payload;
      output.querySelector("pre").append(json.slice(0,start),highlight,json.slice(start+payload.length));
      output.querySelectorAll("samp").forEach((node,i)=>{
        const value = claims[fields[i][0]];
        node.textContent = typeof value==="number" ? time(value) : value;
      });
      window.annotateTerms(output);
    };
    paint();
    window.annotateTerms(root);
  };
})();

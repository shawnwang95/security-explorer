(() => {
  let protocol = "https", certificate = "valid";

  window.renderTransport = (main,t) => {
    const root = main.querySelector("#web-intro");
    const links = [
      ["tls",t("HTTPS 与证书","HTTPS and certificates")],
      ["cookies",t("Cookie 与 Session","Cookies and sessions")],
      ["services",t("mTLS 与 Zero Trust","mTLS and zero trust")],
      ["proxy",t("两类 Proxy","Proxy types")]
    ];
    const errors = {
      mismatch:t("Certificate 上的域名与浏览器要访问的域名不匹配。","The certificate does not cover the requested hostname."),
      expired:t("Certificate 已过期，当前时间超出了有效期。","The certificate is past its validity period."),
      untrusted:t("浏览器无法把 Certificate 的签名链追溯到本地信任的根 CA。","The browser cannot trace the certificate chain to a trusted root CA.")
    };
    root.innerHTML = `
      <div data-reading="web-top">
        <div class="eyebrow">${t("第 04 课","Lesson 04")}　/　Web &amp; Service Security</div>
        <h1>${t("从浏览器到后端，谁在验证谁？","From browser to backend, who verifies whom?")}</h1>
        <p class="lead">${t("访问 HTTPS 网站时，浏览器先确认网站身份。用户登录后，网站还要认出用户。请求继续传给后端时，接收方也要判断哪个服务正在调用它。","With HTTPS, the browser first verifies the site’s identity. After sign-in, the site needs to recognize the user. Further downstream, each receiving service needs to identify its caller.")}</p>
        <nav class="tr-links" aria-label="${t("本课章节","Lesson sections")}">
          ${links.map(([key,label])=>`<a href="#lesson/4/${key}">${label}</a>`).join("")}
        </nav>
      </div>
      <section id="tls-section" class="tr-section" data-reading="tls-section" aria-labelledby="tr-heading">
        <h2 id="tr-heading">${t("HTTPS 如何保护一次 HTTP 请求？","How does HTTPS protect an HTTP request?")}</h2>
        <p>${t("<a href='#graph/http'>HTTP</a> 规定浏览器怎样发送请求、服务器怎样返回响应。直接使用 HTTP 时，内容以明文传输。<a href='#graph/https'>HTTPS</a> 用 <a href='#graph/tls'>TLS</a> 保护这段连接，验证网站身份、加密内容，并检测传输中的篡改。","<a href='#graph/http'>HTTP</a> defines how browsers send requests and servers return responses. Plain HTTP exposes the contents in transit. <a href='#graph/https'>HTTPS</a> uses <a href='#graph/tls'>TLS</a> to authenticate the website, encrypt messages and detect tampering.")}</p>
        <p>${t("<a href='#graph/certificate'>Certificate</a> 把网站域名和公钥绑定在一起。<a href='#graph/ca'>CA</a>（证书颁发机构）验证域名控制权并签发 Certificate。浏览器用本地信任的根证书验证签名链，再核对有效期和目标域名。网站在 TLS 握手时还要用签名证明自己持有对应的私钥。","A <a href='#graph/certificate'>certificate</a> binds a site’s domain name to a public key. A <a href='#graph/ca'>certificate authority (CA)</a> checks control of the domain and signs the certificate. The browser validates the chain against trusted roots and checks the dates and hostname. During the TLS handshake the site also signs data to prove it holds the matching private key.")}</p>
        <div class="tr-lab surface" data-reading="tls-diagram">
          <div class="tr-controls">
            <h3>${t("连接实验","Connection experiment")}</h3>
            <label>${t("协议","Protocol")}<select id="tr-protocol"><option value="https">HTTPS</option><option value="http">HTTP</option></select></label>
            <label>Server Certificate<select id="tr-cert">
              <option value="valid">${t("有效且域名匹配","Valid, hostname matches")}</option>
              <option value="mismatch">${t("域名不匹配","Hostname mismatch")}</option>
              <option value="expired">${t("已过期","Expired")}</option>
              <option value="untrusted">${t("签名链不受信任","Untrusted chain")}</option>
            </select></label>
          </div>
          <p class="note">${t("实验假设浏览器直连网站，每次新建连接。HTTPS 使用完整的 TLS 1.3 证书握手，校验失败就停止。HTTP 不自动升级。","Assume a new direct connection. HTTPS uses a full TLS 1.3 certificate handshake and stops on verification failure. HTTP stays on HTTP.")}</p>
          <div class="tr-diagram">
            <div class="tr-prep">${t("浏览器信任的根证书","Trusted root certificates")}</div>
            <div class="tr-prep tr-issuer">${t("CA 预先签发 →","CA issues in advance →")}</div>
            <div class="tr-prep">Server Certificate</div>
            <div class="tr-host">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 9h20M6 6h.2M9 6h.2"/></svg>
              <strong>Browser</strong><span id="tr-browser"></span>
            </div>
            <div class="tr-exchange">
              <div class="tr-tls">
                <div class="tr-arrow">${t("发起 TLS 握手","Start TLS handshake")}</div>
                <div class="tr-arrow tr-return">${t("证书链与签名","Certificate chain and signature")}</div>
                <b id="tr-connection"></b>
              </div>
              <div id="tr-request" class="tr-arrow"></div>
              <div id="tr-response" class="tr-arrow tr-return"></div>
            </div>
            <div class="tr-host">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.1M6 17.5h.1m4-11H18m-8 11H18"/></svg>
              <strong>Web Server</strong><span id="tr-server"></span>
            </div>
          </div>
          <div class="tr-output" role="status" aria-atomic="true"></div>
        </div>
        <div class="tr-sources">
          <a href="https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security">MDN · TLS ↗</a>
          <a href="https://www.rfc-editor.org/rfc/rfc9525.html">RFC 9525 · Service Identity in TLS ↗</a>
        </div>
      </section>
      <section id="cookie-section" data-reading></section>`;
    const find = id => root.querySelector("#tr-"+id);
    const mode = find("protocol"), cert = find("cert");
    const lab = root.querySelector(".tr-lab"), output = root.querySelector(".tr-output");
    mode.value = protocol;
    cert.value = certificate;
    function update() {
      const plain = protocol === "http";
      const failed = !plain && certificate !== "valid";
      cert.disabled = plain;
      lab.dataset.mode = plain ? "plain" : failed ? "failed" : "secure";
      find("browser").textContent = plain ? t("未验证网站身份","Site unverified") : failed ? t("拒绝连接","Aborted") : t("已验证网站身份","Site verified");
      find("server").textContent = failed ? t("未收到请求","No request") : t("处理请求","Handles request");
      find("connection").textContent = plain ? t("跳过 TLS 握手","No TLS handshake") : failed ? t("证书验证失败","Certificate rejected") : t("双方导出会话密钥","Both sides derive session keys");
      find("request").textContent = plain ? t("明文请求","Plaintext request") : failed ? t("请求未发送","Request withheld") : t("加密请求","Encrypted request");
      find("response").textContent = plain ? t("明文响应","Plaintext response") : failed ? t("无 HTTP 响应","No HTTP response") : t("加密响应","Encrypted response");
      output.textContent = plain
        ? t("网络路径上的人可以读取或修改请求和响应。浏览器没有用 Certificate 验证网站身份。","An observer on the network path can read or alter the request and response. The browser has not verified the site’s identity.")
        : failed ? errors[certificate]+t("浏览器在握手阶段停止，未发送 HTTP 请求。"," The browser stops during the handshake before sending an HTTP request.")
        : t("浏览器和网站用协商出的密钥保护 HTTP 内容。网络上的观察者仍能看到目标 IP 和流量大小。网站验证用户身份是后续步骤。","The browser and site protect HTTP messages with the negotiated keys. Network observers can still see the destination IP and traffic volume. The site identifies the user separately.");
      window.annotateTerms(lab);
    }
    mode.onchange = () => { protocol = mode.value; update(); };
    cert.onchange = () => { certificate = cert.value; update(); };
    update();
    window.renderCookies(main.querySelector("#cookie-section"), t);
  };
})();

(() => {
  const settings = { server: "valid", caller: "valid", read: "denied" };
  let upstream = "https";

  // A fresh certificate-based handshake followed by the file service's policy check.
  function evaluate({ server, caller, read }) {
    const checks = [server === "valid", caller === "valid", read === "granted"];
    const failure = checks.indexOf(false);
    return checks.map((ok, i) => failure >= 0 && i > failure ? "skip" : ok ? "pass" : "fail");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = evaluate;
    return;
  }

  const icons = {
    user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
    caller: '<rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 9h20M6 6h.2M9 6h.2"/>',
    server: '<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.1M6 17.5h.1m4-11H18m-8 11H18"/>',
    proxy: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M2 12h20m-4-4 4 4-4 4"/>'
  };
  const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6">${icons[id]}</svg>`;

  function renderProxies(main, t) {
    const section = main.querySelector("#proxy-section");
    const path = reverse => `
      <div class="sv-path">
        <div class="sv-node">${icon("caller")}<b>Browser</b></div>
        <span class="sv-hop" aria-hidden="true"></span>
        <div class="sv-node sv-middle">${icon("proxy")}<b>${reverse ? "Reverse" : "Forward"} Proxy</b></div>
        <span class="sv-hop" aria-hidden="true"></span>
        <div class="sv-node">${icon("server")}<b>${reverse ? "Backend" : "Server"}</b></div>
        ${reverse
          ? `<span class="sv-span sv-first">${t("HTTPS · 加密","HTTPS · Encrypted")}</span><span class="sv-span sv-second"></span>`
          : `<span class="sv-span sv-tunnel">${t("同一条 TLS 连接穿过隧道","One TLS connection through the tunnel")}</span>`}
      </div>`;
    section.innerHTML = `
      <h2 id="sv-proxy-title">${t("Forward Proxy 和 Reverse Proxy 分别代表谁？","Who does each proxy represent?")}</h2>
      <p>${t("Proxy 在浏览器和服务器之间转发流量。两张图的箭头都表示浏览器发起请求的方向，响应沿原路返回。","A proxy relays traffic between browser and server. Both diagrams follow the request from the browser. The response travels back along the same path.")}</p>
      <p class="note">${t("图示假设浏览器访问 HTTPS 网站。这里比较两种常见部署，TLS 在哪里终止取决于具体配置。","Both examples assume an HTTPS website. These are two common deployments. Where TLS ends depends on the configuration.")}</p>
      <div class="sv-proxy-row" data-reading="sv-forward">
        <h3><a href="#graph/forward-proxy">Forward Proxy</a> · ${t("代表客户端","Acts for the client")}</h3>
        ${path(false)}
        <p>${t("浏览器先连接配置好的 Proxy，用 HTTP CONNECT 请求它建立通往目标网站的隧道。浏览器通过隧道直接验证网站的 Certificate。在这种部署下，Proxy 知道目标主机和端口，只转发密文，看不到隧道内的 HTTP 请求内容。","The browser connects to its configured proxy and uses HTTP CONNECT to open a tunnel to the site. It verifies the site’s certificate through that tunnel. The proxy knows the destination host and port and relays ciphertext without reading the HTTP request inside.")}</p>
      </div>
      <div class="sv-proxy-row" data-reading="sv-reverse">
        <div class="sv-proxy-head">
          <h3><a href="#graph/reverse-proxy">Reverse Proxy</a> · ${t("代表服务端","Acts for the server")}</h3>
          <label>${t("Proxy 到 Backend","Proxy to backend")}
            <select id="sv-upstream"><option value="https">HTTPS</option><option value="http">HTTP</option></select>
          </label>
        </div>
        ${path(true)}
        <p>${t("浏览器访问网站时，先连到网站入口的 Reverse Proxy。这里假设 Proxy 出示网站的 Certificate，在此终止 TLS 并解密请求，再用另一条连接转给 Backend。","The browser reaches the site through its reverse proxy. Here the proxy presents the site’s certificate, terminates TLS, decrypts the request and forwards it over a separate connection to the backend.")}</p>
        <div class="sv-result" role="status" aria-atomic="true"></div>
      </div>`;
    const select = section.querySelector("#sv-upstream");
    const span = section.querySelector(".sv-second");
    const result = section.querySelector(".sv-result");
    function update() {
      const encrypted = upstream === "https";
      section.dataset.upstream = upstream;
      span.textContent = encrypted ? t("HTTPS · 加密","HTTPS · Encrypted") : t("HTTP · 明文","HTTP · Plaintext");
      result.dataset.state = encrypted ? "pass" : "fail";
      result.textContent = encrypted
        ? t("两段都加密。Proxy 与 Backend 单独建立 TLS 连接，Proxy 仍能看到解密后的请求。","Both hops are encrypted. The proxy sets up a second TLS connection to the backend and can still read the decrypted request.")
        : t("只有第一段加密。浏览器仍显示 HTTPS，但 Proxy 到 Backend 之间的 HTTP 请求以明文传输。","Only the first hop is encrypted. The browser still shows HTTPS while the HTTP request travels in plaintext from the proxy to the backend.");
      window.annotateTerms(span);
      window.annotateTerms(result);
    }
    select.value = upstream;
    select.onchange = () => { upstream = select.value; update(); };
    update();
  }

  window.renderService = (main,t) => {
    const stages = [
      ["server",t("调用方验证服务端","Caller verifies server"),"Server Certificate",
        [["valid", t("有效且身份匹配","Valid, identity matches")],["mismatch", t("服务端身份不符","Wrong server identity")]]],
      ["caller",t("服务端验证调用方","Server verifies caller"),"Client Certificate",
        [["valid", t("有效且身份匹配","Valid, identity matches")],["expired", t("已过期","Expired")]]],
      ["read",t("文件服务检查权限","File service checks access"),t("调用方的 Read Permission","Caller’s read permission"),
        [["granted", t("仅授予读取","Read only")],["denied", t("未授予读取","No read access")]]]
    ];
    const explanations = [
      t("调用方发现 Server Certificate 上的身份与预期的文件服务不符，终止连接。对方还没有验证调用方的 Certificate，业务权限也没有检查。","The server certificate identifies a different service. The caller stops the connection before the server checks the caller’s certificate or evaluates permissions."),
      t("调用方已确认文件服务的身份。文件服务发现 Client Certificate 已过期，mTLS 连接未建立，AuthZ 未执行。","The caller verified the file service. The file service rejected the expired client certificate. The mTLS connection failed before authorization."),
      t("mTLS 已确认两个服务的身份。用户有权读取，但调用方缺少 Read Permission，文件服务在 AuthZ 阶段拒绝读取。","mTLS verified both services. The user may read the file, but the calling service lacks read permission. The file service denies the read during authorization."),
      t("mTLS 验证通过，用户和调用方都有权读取该文件。调用方仍然不能修改文件。","Both services passed mTLS verification. The user and calling service may read this file. The calling service still cannot modify it.")
    ];
    const outcomes = [
      t("服务端身份验证失败","Server verification failed"),
      t("调用方身份验证失败","Caller verification failed"),
      t("拒绝读取","Read denied"),
      t("允许读取","Read allowed")
    ];

    main.innerHTML = `
      <div id="web-intro"></div>
      <section class="sv-lesson" id="services-section" aria-labelledby="sv-heading">
      <div class="sv-intro" data-reading="sv-intro">
        <h2 id="sv-heading">${t("Zero Trust 为什么要分别验证 User Identity 和 Service Identity？","Why does zero trust distinguish between user and service identities?")}</h2>
        <p class="lead">${t("当服务代用户发起请求时，<b>User Identity</b> 标识提出请求的人，<a href='#graph/service'>Service Identity</a> 标识实际发起调用的服务。两者的权限可能不同。","When a service acts for a person, the <b>user identity</b> identifies the person requesting the action. The <a href='#graph/service'>service identity</a> identifies the software making the call. Their permissions can differ.")}</p>
      </div>
      <section class="surface sv-model" data-reading="sv-model" aria-labelledby="sv-title">
        <h3 id="sv-title">${t("服务之间如何确认对方是谁？","How do two services verify each other?")}</h3>
        <p>${t("<a href='#graph/zero-trust'>Zero Trust</a> 要求依据身份、资源和请求条件做访问决定。即使调用来自内网，服务也要验证身份并检查权限。","<a href='#graph/zero-trust'>Zero trust</a> bases access on verified identities, the resource and request context. Internal network location alone grants no access.")}</p>
        <div class="sv-diagram">
          <div class="sv-node">${icon("user")}<strong>User</strong><small>${t("提出请求的人","Person requesting access")}</small></div>
          <div class="sv-request">${t("请求","Request")}</div>
          <div class="sv-node">${icon("caller")}<strong>Calling Service</strong><small>${t("发起调用的服务","Acts for the user")}</small></div>
          <div class="sv-channel">
            <span class="sv-back">Server Certificate</span>
            <b>mTLS</b>
            <span class="sv-forward">Client Certificate</span>
          </div>
          <div class="sv-node">${icon("server")}<strong>Receiving Service</strong><small>${t("接收调用，执行 AuthZ","Enforces authorization")}</small></div>
        </div>
        <p>${t("<a href='#graph/certificate'>Certificate</a> 把身份与公钥绑定。使用 <a href='#graph/mtls'>mTLS</a> 建立连接时，双方互相验证对方的 Certificate，包括签发方是否可信、证书是否仍有效、身份是否符合预期。双方还要各自证明持有对应的私钥。","A <a href='#graph/certificate'>certificate</a> binds an identity to a public key. In a certificate-based <a href='#graph/mtls'>mTLS</a> handshake, each side checks the peer’s certificate for a trusted issuer, validity and the expected identity. Each also proves it holds the corresponding private key.")}</p>
        <p>${t("这条连接确认的是两个服务的身份。接收方还要单独验证 User Identity，并通过 <a href='#graph/authz'>Authorization</a> 判断是否允许本次操作。<a href='#graph/least-privilege'>Least Privilege</a> 要求只授予完成任务所需的最小权限。","This connection identifies the two services. The receiver separately verifies the user and applies <a href='#graph/authz'>authorization</a> to the requested action. <a href='#graph/least-privilege'>Least privilege</a> means granting only the access needed for the task.")}</p>
      </section>
      <section class="sv-lab" data-reading="sv-lab" aria-labelledby="sv-lab-title">
        <div class="eyebrow">${t("动手实验","Experiment")}</div>
        <h3 id="sv-lab-title">${t("读取文件的请求停在哪一步？","Where does a file read stop?")}</h3>
        <p><b>${t("实验假设","Assumptions")}</b>　${t("用户已登录，有权读取目标文件。每次尝试都新建 mTLS 连接。文件服务仅在双方验证通过后接收请求，核实用户身份和权限，再检查调用方的读取权限。","The user is signed in and allowed to read this file. Each attempt opens a new mTLS connection. Only after both peers authenticate does the file service accept the request, verify the user and their access, then check the caller’s own read permission.")}</p>
        <ol class="sv-stages">
          ${stages.map(([id,heading,label,options],i)=>`
            <li>
              <div class="sv-step">0${i+1} · ${i<2?"mTLS":"AuthZ"}</div>
              <strong>${heading}</strong>
              <label>${label}
                <select id="sv-${id}" name="${id}">
                  ${options.map(([value,text])=>`<option value="${value}" ${settings[id]===value?"selected":""}>${text}</option>`).join("")}
                </select>
              </label>
              <span class="sv-status"></span>
            </li>`).join("")}
        </ol>
        <div class="sv-result" role="status" aria-atomic="true"></div>
      </section>
      </section>
      <section id="proxy-section" class="surface sv-proxies" data-reading="sv-proxies" aria-labelledby="sv-proxy-title"></section>
      <footer data-reading="sv-sources">
        <a href="https://csrc.nist.gov/pubs/sp/800/207/final">NIST SP 800-207 · Zero Trust Architecture ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4">RFC 8446 §4.4 · Authentication ↗</a>
        <a href="https://csrc.nist.gov/glossary/term/least_privilege">NIST · Least Privilege ↗</a>
        <a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Proxy_servers_and_tunneling">MDN · Proxy servers and tunneling ↗</a>
      </footer>`;

    const items = main.querySelectorAll(".sv-stages li");
    const result = main.querySelector(".sv-result");
    function update() {
      const states = evaluate(settings);
      const labels = {pass:t("通过","Passed"),fail:t("未通过","Failed"),skip:t("未执行","Skipped")};
      states.forEach((state,i) => {
        items[i].dataset.state = state;
        items[i].querySelector(".sv-status").textContent = labels[state];
      });
      const stop = states.indexOf("fail");
      const outcome = stop < 0 ? states.length : stop;
      result.dataset.state = stop < 0 ? "pass" : "fail";
      result.innerHTML = `<strong>${outcomes[outcome]}</strong><span>${explanations[outcome]}</span>`;
      window.annotateTerms(result);
    }
    for (const select of main.querySelectorAll(".sv-stages select")) {
      select.onchange = () => {
        settings[select.name] = select.value;
        update();
      };
    }
    update();
    renderProxies(main,t);
    window.renderTransport(main,t);
  };
})();

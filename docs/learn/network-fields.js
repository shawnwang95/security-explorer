(() => {
  function networkFieldInfo(key, mode, t, step) {
    const outage = mode === "outage";
    const app = "App Backend";
    const authorize = "IdP · Authorization Endpoint";
    const token = "IdP · Token Endpoint";
    const start = t("第 1 步 · App Backend", "Step 1 · App Backend");
    const prior = t("之前的 Session · IdP", "Earlier session · IdP");
    const issued = outage ? prior : t("第 4 步 · IdP", "Step 4 · IdP");
    const redirect = "302 Location → GET /authorize";
    const form = t("POST /token · 表单", "POST /token · form");
    const field = (origin, via, destination, purpose, steps) => ({
      origin, via, destination, purpose, steps
    });

    switch (key) {
      case "client_id":
        return field(start, redirect, authorize,
          t("标识向 IdP 注册的 Client。这个公开值本身无法证明 Client 身份。",
            "Identifies the registered client. This public value alone cannot authenticate it."), [1, 2]);
      case "redirect_uri":
        return field(start, outage ? redirect : "302 → /authorize → /callback → /token", "IdP",
          t("指定已注册的回调地址。换 Token 时，IdP 会核对地址是否与授权请求一致。",
            "Names the registered callback. At exchange, the IdP checks it matches the authorization request."),
          outage ? [1, 2] : [1, 2, 3, 4]);
      case "response_type":
        return field(start, redirect, authorize,
          t("code 表示请 IdP 在授权成功后通过回调返回 Authorization Code。",
            "The value code asks the IdP to return an authorization code through the callback."), [1, 2]);
      case "scope":
        return field(start, redirect, authorize,
          t("openid 启用 OIDC。其他 Scope 列出 Client 请求的访问范围，实际权限取决于授权结果。",
            "openid requests OIDC sign-in. Other scopes request access that the server may limit."), [1, 2]);
      case "state":
        return field(start, outage ? redirect : redirect + " → GET /callback", outage ? authorize : "IdP → App Backend",
          t("App Backend 将回调中的 state 与当前 Browser 发起登录时保存的值比对，防止回调串到另一笔请求。",
            "The backend matches the returned state to the login it saved for this browser, guarding against unrelated callbacks."),
          outage ? [1, 2] : [1, 2, 3]);
      case "nonce":
        return field(start, outage ? redirect : redirect + " → ID Token", outage ? authorize : "IdP → App Backend",
          t("App Backend 检查 ID Token 内的 nonce 是否与本次登录一致，防止旧 ID Token 被重放。",
            "The backend checks the nonce inside the ID token against this login to detect replay of an older token."),
          outage ? [1, 2] : [1, 2, 4]);
      case "code_challenge":
        return field(start, redirect, authorize,
          t("IdP 把 S256 算出的值绑定到 Code，用它检查换 Token 的一方是否持有 code_verifier。它无法识别用户。",
            "The IdP binds this S256 value to the code to check possession of the verifier. It cannot identify the user."), [1, 2]);
      case "code_challenge_method":
        return field(start, redirect, authorize,
          t("S256 指定计算方式。对 code_verifier 做 SHA-256，再对结果做无填充的 Base64url 编码。",
            "S256 means hashing the verifier with SHA-256, then encoding the digest as unpadded Base64url."), [1, 2]);
      case "code_verifier":
        return field(start, outage ? t("保留在 App Backend", "Kept on the backend") : form, token,
          t("App Backend 为这次授权生成的随机秘密值。IdP 用它重算 code_challenge，核对是否与 Code 绑定的值一致。",
            "A fresh secret for this request. The IdP derives a challenge from it and compares that with the one bound to the code."),
          outage ? [1] : [1, 4]);
      case "code":
        return field(outage ? t("第 3 步 · IdP 未签发", "Step 3 · IdP did not issue a code") : t("第 3 步 · IdP", "Step 3 · IdP"),
          outage ? t("未发送", "Not sent") : "302 → GET /callback → POST /token", "App Backend → IdP",
          t("一次性 Authorization Code。App Backend 带上 code_verifier 并完成 Client Authentication 后才能换 Token。",
            "A single-use authorization code. The backend presents the verifier and authenticates as the client to exchange it for tokens."),
          outage ? [] : mode==="active" ? [2, 3, 4] : [3, 4]);
      case "idp_cookie":
        if (mode === "fresh" || mode === "expired") {
          const expired = mode === "expired";
          return field(expired ? t("之前的 Session 和第 3 步 · IdP", "Earlier session and step 3 · IdP") : t("第 3 步 · IdP", "Step 3 · IdP"),
            expired ? "Cookie → Set-Cookie" : "Set-Cookie", expired ? "IdP → Browser" : "Browser",
            expired
              ? t("旧 Cookie 对应的 IdP Session 已过期。重新登录成功后，IdP 设置新的 Cookie。",
                  "The old cookie points to an expired IdP session. Signing in again sets a new cookie.")
              : t("首次登录成功后，Browser 保存 IdP Cookie，之后访问 IdP 时可用它查找 SSO Session。",
                  "After sign-in, the browser stores this cookie for the IdP to find the SSO session on later visits."),
            expired ? [2, 3] : [3]);
        }
        return field(prior, "GET /authorize · Cookie", "IdP", outage
          ? t("Browser 仍会发送已有 Cookie。IdP 离线，无法检查 SSO Session。",
              "The browser still sends its cookie. The unavailable IdP cannot check the SSO session.")
          : t("IdP 用它查找已有 SSO Session，按策略决定能否免登录。Browser 只把它发给 IdP。",
              "The IdP looks up the SSO session to decide whether to skip sign-in. Only the IdP receives this cookie."), [2]);
      case "app_cookie":
        return field(outage ? t("之前的 Session · App Backend", "Earlier session · App Backend") : t("第 5 步 · App Backend", "Step 5 · App Backend"),
          outage ? "Cookie" : "Set-Cookie → Cookie", outage ? app : "Browser → App Backend",
          t("App Backend 用它查找自己的 App Session。只要 Session 仍有效，就能在本地确认登录状态。",
            "The backend looks up its own app session. A valid session lets it check sign-in locally."),
          outage ? [6] : [5, 6]);
      case "grant_type":
        return field(outage ? t("第 8 步 · App Backend", "Step 8 · App Backend") : t("第 4、8 步 · App Backend", "Steps 4 and 8 · App Backend"),
          form, token, t("authorization_code 表示用 Code 换 Token，refresh_token 表示用 Refresh Token 申请新的 Access Token。",
            "authorization_code selects code exchange. refresh_token requests a new access token using a refresh token."),
          outage ? [8] : [4, 8]);
      case "access_token":
        if(step===8 && !outage) return field(t("第 8 步 · IdP","Step 8 · IdP"),"POST /token → App Backend","App Backend",
          t("这是新签发的 Access Token，值与第 7 步不同。下次访问 API 时后端可以用它。","This is a new access token, distinct from the one used in step 7. The backend can present it on the next API call."),[8]);
        return field(issued, outage ? "Authorization: Bearer" : "/token → Authorization: Bearer", "Resource API",
          t("App Backend 代表用户调用 API。API 验证 Access Token 并检查权限，确认能否执行本次操作。",
            "The backend calls the API on the user’s behalf. The API validates the token and checks permission for this operation."),
          outage ? [7] : [4, 7]);
      case "id_token":
        return field(outage ? t("第 4 步 · IdP 未签发", "Step 4 · IdP did not issue a token") : issued,
          outage ? t("未发送", "Not sent") : t("POST /token · 响应", "POST /token · response"), app,
          t("App Backend 验证签名、Issuer、Audience、有效期和 nonce，确认本次登录的用户。",
            "The backend verifies the signature, issuer, audience, expiry and nonce to identify who signed in."),
          outage ? [] : [4]);
      case "refresh_token":
        return field(issued, outage ? form : t("/token 响应 → POST /token", "/token response → POST /token"), "App Backend → "+token,
          t("App Backend 保存它，之后只交给 Token Endpoint 申请新的 Access Token。IdP 离线时无法刷新。",
            "The backend stores it and sends it only to the token endpoint to renew access. Refresh requires the IdP to be available."),
          outage ? [8] : [4, 8]);
    }
  }

  if (typeof window !== "undefined") window.networkFieldInfo = networkFieldInfo;
  if (typeof module !== "undefined") module.exports = networkFieldInfo;
})();

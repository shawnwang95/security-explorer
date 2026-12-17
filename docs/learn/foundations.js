(() => {
  // Keep the two independent inputs when the lesson or its language changes.
  const state = { session: true, permission: false };
  const icons = {
    client: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
    authn: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
    authz: '<circle cx="8" cy="16" r="5"/><path d="M11.5 12.5 21 3m-3 3 3 3m-6 0 2 2"/>',
    resource: '<path d="M6 2h8l5 5v15H5V2zM14 2v6h5M9 12h6m-6 4h6"/>'
  };

  window.renderFoundations = function(main, t) {
    const node = (key, name, meaning) => `
      <div class="f-node f-${key}">
        <svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>
        <strong>${name}</strong>
        <small>${meaning}</small>
        ${key==="client" ? "" : '<span class="f-state"></span>'}
      </div>`;
    const control = (key, name, meaning) => `
      <span class="f-wire f-input f-${key}-wire" aria-hidden="true"></span>
      <label class="f-switch f-${key}">
        <strong>${name}</strong>
        <small>${meaning}</small>
        <span class="f-setting">
          <input type="checkbox" role="switch" name="${key}" aria-label="${name} ${meaning}" ${state[key] ? "checked" : ""}>
          <span aria-hidden="true"></span>
        </span>
      </label>`;

    main.innerHTML = `
      <div class="eyebrow">${t("第 01 课","Lesson 01")}</div>
      <h1 class="f-title">${t("Authentication 和 Authorization 有什么区别？","What’s the difference between authentication and authorization?")}</h1>
      <div class="lead f-definitions">
        <p><strong>Authentication (AuthN)</strong> ${t("验证发起请求的人是谁。","Verifies who is making the request.")}</p>
        <p><strong>Authorization (AuthZ)</strong> ${t("判断这个人能否对目标资源执行这次操作。","Determines whether that person can perform this action on the resource.")}</p>
      </div>
      <section class="surface f-model" aria-labelledby="f-heading">
        <div class="f-heading">
          <h2 id="f-heading">${t("一次请求如何通过两道检查？","How does a request pass both checks?")}</h2>
          <small>${t("这个简化模型只适用于需要登录的资源。","This simplified model covers resources that require sign-in.")}</small>
        </div>
        <div class="f-flow">
          <div class="f-boundary"><span>${t("Service 服务端","Service")}</span></div>
          ${node("client","Client",t("发起请求","Sends request"))}
          <span class="f-wire f-request" aria-hidden="true"></span>
          ${node("authn","AuthN",t("验证身份","Verify identity"))}
          <span class="f-wire f-identity" aria-hidden="true"></span>
          ${node("authz","AuthZ",t("检查权限","Check permission"))}
          <span class="f-wire f-access" aria-hidden="true"></span>
          ${node("resource","Resource",t("目标资源","Protected target"))}
          ${control("session","Session",t("登录状态","Sign-in status"))}
          ${control("permission","Permission",t("本次操作的权限","Right to act"))}
        </div>
        <div class="f-result" role="status" aria-atomic="true"></div>
      </section>`;

    const find = key => main.querySelector(".f-"+key);
    function update() {
      const {session,permission} = state;
      const allowed = session && permission;
      const authn = session ? "pass" : "fail";
      const authz = !session ? "skip" : permission ? "pass" : "fail";
      const labels = {pass:t("通过","Passed"), fail:t("未通过","Failed"), skip:t("未检查","Skipped")};
      const setNode = (key,tone,text) => {
        find(key).dataset.state = tone;
        find(key).querySelector(".f-state").textContent = text;
      };
      setNode("authn",authn,labels[authn]);
      setNode("authz",authz,labels[authz]);
      setNode("resource",allowed ? "pass" : "skip",allowed ? t("已访问","Reached") : t("未访问","Not reached"));
      find("session-wire").dataset.state = authn;
      find("permission-wire").dataset.state = authz;
      find("identity").dataset.state = authn;
      find("access").dataset.state = authz;
      find("session").querySelector(".f-setting span").textContent = session ? t("有效","Valid") : t("过期","Expired");
      find("permission").querySelector(".f-setting span").textContent = permission ? t("已授予","Granted") : t("未授予","Missing");
      const result = find("result");
      const verdict = !session ? t("需要登录","Sign-in required") : allowed ? t("允许访问","Access allowed") : t("拒绝访问","Access denied");
      const reason = !session
        ? t("Session 已过期，AuthN 无法确认身份，服务跳过 AuthZ。","The session has expired. AuthN cannot verify identity, so the service skips AuthZ.")
        : allowed
          ? t("AuthN 已确认身份，AuthZ 也确认了本次操作所需的 Permission。","AuthN verified the identity and AuthZ confirmed permission for this action.")
          : t("Session 有效，AuthN 已通过。由于缺少本次操作的 Permission，AuthZ 拒绝了请求。","The session is valid, so AuthN passed. AuthZ denied the request because the required permission is missing.");
      result.dataset.state = allowed ? "pass" : "fail";
      result.innerHTML = `<strong>${verdict}</strong><span>${reason}</span>`;
      window.annotateTerms(result);
    }

    for (const input of main.querySelectorAll(".f-switch input")) {
      input.onchange = () => {
        state[input.name] = input.checked;
        update();
      };
    }
    update();
  };
})();

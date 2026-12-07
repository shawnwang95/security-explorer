(() => {
  const byId = id => document.getElementById(id);
  const sidebar = byId("sidebar");
  const shell = byId("content-shell");
  const toggle = byId("open-nav");
  const close = byId("close-nav");
  const scrim = byId("scrim");
  const mobile = matchMedia("(max-width: 900px)");
  const copy = {
    "skip-content": ["跳至当前内容", "Skip to content"],
    "core-title": ["核心实验", "Core labs"],
    "brief-link": ["技术 HR 初筛", "Technical HR screen"],
    "guide-heading": ["为什么是这四类？", "Why these four topics?"],
    "guide-intro": [
      "以下四个实验各取 Snowflake「Identity, Data Security and Trust」岗位的一项公开职责，用具体案例练习工程判断。",
      "Each lab takes a responsibility from Snowflake’s Identity, Data Security and Trust role and turns it into a concrete design decision."
    ],
    "guide-identity-title": ["身份与访问管理", "Identity and access"],
    "guide-identity": [
      "岗位涵盖 SSO、SCIM 和细粒度 RBAC。实验追踪一次组成员撤权怎样传到查询服务。",
      "The role covers SSO, SCIM and fine-grained RBAC. Follow a group revocation from the identity provider to a query service."
    ],
    "guide-agent-title": ["代理与 MCP 安全", "Agent and MCP security"],
    "guide-agent": [
      "岗位要求保护 MCP 调用并审计代理工作流。实验判断用户委托、工具权限和审批能否覆盖本次发布。",
      "The role covers MCP security and audited agent workflows. Check whether delegation, tool access and approval cover a specific report release."
    ],
    "guide-keys-title": ["多云密钥基础设施", "Multi-cloud key management"],
    "guide-keys": [
      "岗位涉及密钥管理与端到端加密。实验用旧备份和跨区域副本检验旧密钥何时可以退役。",
      "The role covers key management and end-to-end encryption. Use backups and regional replicas to decide when an old key can retire."
    ],
    "guide-posture-title": ["Trust Center 与安全态势", "Trust Center and posture"],
    "guide-posture": [
      "岗位涉及可扩展检测器与安全态势评估。实验让 MFA 检测器检查证据时效和例外，再决定是否发布风险发现。",
      "The role covers extensible detectors and posture assessment. An MFA detector checks evidence freshness and exceptions before publishing a finding."
    ],
    "role-link": ["查看 Snowflake 原始职位说明 ↗", "Read the original Snowflake job description ↗"]
  };

  function localize() {
    const lang = document.documentElement.lang.startsWith("en") ? 1 : 0;
    for (const [id, pair] of Object.entries(copy)) byId(id).textContent = pair[lang];
    sidebar.setAttribute("aria-label", ["学习导航", "Learning navigation"][lang]);
    toggle.setAttribute("aria-label", ["打开学习导航", "Open learning navigation"][lang]);
    close.setAttribute("aria-label", ["关闭导航", "Close navigation"][lang]);
    byId("lab-diagram").setAttribute("aria-label", ["交互图解", "Interactive diagram"][lang]);

    const active = sidebar.querySelector("a[aria-current='page']") || byId("brief-link");
    const isBrief = active === byId("brief-link");
    const group = active.closest(".nav-group");
    byId("location-group").textContent = group?.querySelector("h2")?.textContent || ["面试准备", "Interview prep"][lang];
    byId("location-lab").textContent = isBrief ? copy["brief-link"][lang] : active.textContent;
  }

  function focusContent() {
    const heading = shell.querySelector("main > section:not([hidden]) h1") || byId("question");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function openDrawer() {
    if (!mobile.matches) return;
    document.body.classList.add("drawer-open");
    sidebar.setAttribute("role", "dialog");
    sidebar.setAttribute("aria-modal", "true");
    scrim.hidden = false;
    byId("skip-content").hidden = true;
    shell.inert = true;
    toggle.setAttribute("aria-expanded", "true");
    close.focus();
  }

  function closeDrawer(restoreFocus = true) {
    if (!document.body.classList.contains("drawer-open")) return;
    document.body.classList.remove("drawer-open");
    sidebar.removeAttribute("role");
    sidebar.removeAttribute("aria-modal");
    scrim.hidden = true;
    byId("skip-content").hidden = false;
    shell.inert = false;
    toggle.setAttribute("aria-expanded", "false");
    if (restoreFocus) toggle.focus();
  }

  toggle.addEventListener("click", openDrawer);
  close.addEventListener("click", () => closeDrawer());
  scrim.addEventListener("click", () => closeDrawer());
  byId("skip-content").addEventListener("click", () => {
    focusContent();
    document.activeElement.scrollIntoView({ block: "start" });
  });
  sidebar.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !mobile.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closeDrawer(false);
    if (link.hash === location.hash) focusContent();
  });
  window.addEventListener("hashchange", () => {
    closeDrawer(false);
    localize();
  });
  document.addEventListener("keydown", event => {
    if (scrim.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeDrawer();
    } else if (event.key === "Tab") {
      const links = sidebar.querySelectorAll("a[href], button");
      const first = links[0];
      const last = links[links.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  mobile.addEventListener("change", () => closeDrawer(false));
  new MutationObserver(localize).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  localize();
})();

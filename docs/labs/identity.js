(() => {
  const defaults = { session: "valid", change: "removed", replica: "behind", primary: "up" };
  const skipped = ["需要先通过上一步检查。", "An earlier check must succeed first."];

  function evaluate({ session, change, replica, primary }) {
    // The gateway gets the minimum revision from a trusted, up-to-date control plane.
    const requiredRevision = 42;
    const localRevision = replica === "current" ? 42 : 41;
    const authenticated = session === "valid";
    const source = localRevision >= requiredRevision ? "replica" : primary === "up" ? "primary" : null;
    const steps = [];
    const record = { tenant: "orion", account: "sam", operation: "SELECT", object: "sales.monthly" };
    function step(label, status, detail) { steps.push({ label, status, detail }); }
    step(["验证登录会话", "Validate the session"], authenticated ? "pass" : "fail", authenticated
      ? ["身份提供方已完成 MFA，网关验证了 SSO 会话。", "The identity provider completed MFA and the gateway validated the SSO session."]
      : ["会话已经过期，需要重新认证。", "The session expired. A new sign-in is required."]);
    const fresh = authenticated && source !== null;
    let revisionDetail = skipped;
    if (authenticated) {
      record.required_revision = requiredRevision;
      record.replica_revision = localRevision;
      record.authorization_source = source;
      if (source === "replica") revisionDetail = ["本地副本已应用版本 42，可以在本地判断。", "The local replica has applied revision 42 and can answer."];
      else if (source === "primary") revisionDetail = ["本地副本只有版本 41，已向主库读到版本 42。", "The replica is at revision 41. The primary returned revision 42."];
      else revisionDetail = ["副本只有版本 41，主库不可读。暂缓查询，记录可重试错误。", "The replica is at revision 41 and the primary is unavailable. Defer the query and return a retryable error."];
    }
    step(["取得足够新的授权快照", "Read a fresh authorization snapshot"], !authenticated ? "skip" : fresh ? "pass" : "fail", revisionDetail);
    const active = fresh && change !== "disabled";
    step(["检查账号状态", "Check account status"], !fresh ? "skip" : active ? "pass" : "fail",
      !fresh ? skipped : active
        ? ["版本 42 中账号仍然启用。", "The account is active at revision 42."]
        : ["版本 42 已停用账号。", "The account is disabled at revision 42."]);
    const member = change === "retained";
    step(["检查表的读取权限", "Check the table privilege"], !active ? "skip" : member ? "pass" : "fail",
      !active ? skipped : member
        ? ["Sam 保留分析组成员身份，REPORT_READER 角色授予该表的 SELECT。", "Sam still belongs to Analytics. Its REPORT_READER role grants SELECT on this table."]
        : ["Sam 已移出分析组，此次查询没有其他角色授予 SELECT。", "Sam left Analytics. No other role in this query grants SELECT."]);
    const allow = active && member;
    const outcome = !authenticated ? "reauthenticate" : !fresh ? "retry" : allow ? "allow" : "deny";
    const verdicts = {
      allow: ["允许读取", "Read allowed"], deny: ["拒绝读取", "Read denied"],
      retry: ["暂缓 · 稍后重试", "Deferred · retry later"], reauthenticate: ["需要重新登录", "Sign-in required"]
    };
    record.decision = outcome;
    return { steps, allow, outcome, verdict: verdicts[outcome], evidence: JSON.stringify(record, null, 2) };
  }

  (window.securityLabs = window.securityLabs || {}).identity = {
    title: ["身份同步与撤权", "Identity and revocation"],
    question: ["刚撤掉的角色，还能在另一个区域读表吗？", "Can a user read a table in another region after losing a role?"],
    context: [
      "Sam 已经登录，正在查询销售月报。实验中的网关从控制面得知账号授权至少要读到版本 42。区域副本可能只同步到了 41，当时 Sam 还在分析组。版本号和回源策略由这个示例服务定义。",
      "Sam signed in and requests the monthly sales table. Our gateway learns from the control plane that it needs account revision 42 or later. A regional replica may still be at 41, when Sam belonged to Analytics. The revision scheme and fallback policy belong to this example service."
    ],
    exercise: [
      "保留「移出分析组」，先让主库不可用，再让副本追平。两次查询都没返回数据。值班人员应该在哪一次查复制延迟？展开判定记录，找出依据。",
      "Keep Sam removed from Analytics. Take the primary offline, then bring the replica up to date. Neither query returns data. Which decision should send the on-call engineer to the replication metrics? Inspect the record."
    ],
    controls: [
      { id: "session", label: ["SSO 会话", "SSO session"], options: [
        { value: "valid", label: ["有效 · 已完成 MFA", "Valid · MFA complete"] }, { value: "expired", label: ["已过期", "Expired"] }
      ] },
      { id: "change", label: ["SCIM 同步后的账号状态（版本 42）", "Account after SCIM sync (revision 42)"], options: [
        { value: "removed", label: ["移出分析组", "Removed from Analytics"] },
        { value: "retained", label: ["仍在分析组", "Still in Analytics"] },
        { value: "disabled", label: ["账号已停用", "Account disabled"] }
      ] },
      { id: "replica", label: ["区域授权副本", "Regional authorization replica"], options: [
        { value: "behind", label: ["落后 · 版本 41", "Behind · revision 41"] }, { value: "current", label: ["已追平 · 版本 42", "Current · revision 42"] }
      ] },
      { id: "primary", label: ["主库回源读取", "Primary read fallback"], options: [
        { value: "up", label: ["可用", "Available"] }, { value: "down", label: ["不可用", "Unavailable"] }
      ] }
    ],
    defaults, evaluate,
    cases: [
      { label: ["回源确认撤权", "Primary confirms removal"], values: { ...defaults }, allow: false, outcome: "deny" },
      { label: ["缺少新快照", "Fresh snapshot unavailable"], values: { ...defaults, primary: "down" }, allow: false, outcome: "retry" },
      { label: ["副本已同步撤权", "Replica confirms removal"], values: { ...defaults, replica: "current", primary: "down" }, allow: false, outcome: "deny" },
      { label: ["主库不可用但副本已追平", "Current replica during outage"], values: { ...defaults, change: "retained", replica: "current", primary: "down" }, allow: true, outcome: "allow" },
      { label: ["登录后停用账号", "Disabled after sign-in"], values: { ...defaults, change: "disabled" }, allow: false, outcome: "deny" },
      { label: ["会话过期", "Expired session"], values: { ...defaults, session: "expired", change: "retained" }, allow: false, outcome: "reauthenticate" }
    ],
    source: { label: "Snowflake · SCIM support", url: "https://docs.snowflake.com/en/user-guide/scim-intro" }
  };
})();

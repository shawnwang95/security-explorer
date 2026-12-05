(() => {
  const rule = "privileged-human-mfa";
  const scannedAt = "2026-01-12T12:00:00Z";
  const scanTime = Date.parse(scannedAt);
  const day = 24 * 60 * 60 * 1000;
  const defaults = { account: "admin", observation: "off", exception: "none" };
  const observations = {
    off: { enrolled: false, at: "2026-01-12T11:00:00Z" },
    on: { enrolled: true, at: "2026-01-12T11:00:00Z" },
    stale: { enrolled: false, at: "2026-01-11T11:59:59Z" },
    boundary: { enrolled: false, at: "2026-01-11T12:00:00Z" }
  };
  const exceptionEnds = {
    active: "2026-01-13T12:00:00Z",
    expired: scannedAt
  };

  (window.securityLabs = window.securityLabs || {}).posture = {
    title: ["账号安全态势", "Account posture"],
    question: ["哪些管理员需要补开 MFA？", "Which administrators need to enroll in MFA?"],
    context: [
      "平台给检测器传入租户 A 和扫描时刻。MFA 检测器读取在用人工管理员最近 24 小时的观测，返回账号级判定。发布环节再检查限时例外。",
      "The platform passes tenant A and a scan time to a detector. The MFA detector assesses active human administrators using evidence up to 24 hours old. The publishing step then checks for time-limited exceptions."
    ],
    exercise: [
      "比较恰好满 24 小时和多一秒的观测，再给刚确认的风险加上限时例外。查看判定记录中的 assessment 和 publish_finding。",
      "Compare an observation exactly 24 hours old with one a second older. Then apply a temporary exception to a confirmed gap. Inspect assessment and publish_finding in the record."
    ],
    controls: [
      { id: "account", label: ["账号范围", "Account scope"], options: [
        { value: "admin", label: ["A · 在用人工管理员", "A · Active human admin"] },
        { value: "service", label: ["A · 服务账号", "A · Service account"] },
        { value: "disabled", label: ["A · 已停用管理员", "A · Disabled admin"] },
        { value: "member", label: ["A · 普通成员", "A · Standard member"] },
        { value: "foreign", label: ["B · 另一租户", "B · Different tenant"] }
      ] },
      { id: "observation", label: ["MFA 观测", "MFA observation"], options: [
        { value: "off", label: ["1 小时前 · 未注册", "1h ago · Unenrolled"] },
        { value: "on", label: ["1 小时前 · 已注册", "1h ago · Enrolled"] },
        { value: "boundary", label: ["24 小时前 · 未注册", "24h ago · Unenrolled"] },
        { value: "stale", label: ["24 小时零 1 秒前 · 未注册", "24h 1s ago · Unenrolled"] },
        { value: "missing", label: ["缺少观测", "No observation"] }
      ] },
      { id: "exception", label: ["已批准的规则例外", "Approved rule exception"], options: [
        { value: "none", label: ["无例外", "None"] },
        { value: "active", label: ["明天到期", "Expires tomorrow"] },
        { value: "expired", label: ["扫描时刻到期", "Expires at scan time"] }
      ] }
    ],
    defaults,
    evaluate({ account, observation, exception }) {
      const steps = [];
      const record = { detector: rule, tenant_id: "A", scanned_at: scannedAt };
      const step = (label, detail, status) => steps.push({ label, detail, status });
      const finish = (assessment, publish, verdict) => ({
        allow: publish, outcome: assessment, verdict, steps,
        evidence: JSON.stringify({ ...record, assessment, publish_finding: publish }, null, 2)
      });
      const scopeLabel = ["限定扫描范围", "Select eligible accounts"];
      if (account !== "admin") {
        const detail = account === "foreign"
          ? ["租户过滤在读取账号证据之前生效。", "The tenant filter runs before any account evidence is read."]
          : ["此规则只检查在用的人工管理员。", "This rule only inspects active human administrators."];
        step(scopeLabel, detail, "fail");
        return finish("out_of_scope", false, ["不在扫描范围", "Outside scan scope"]);
      }
      step(scopeLabel, ["账号属于租户 A，是在用的人工管理员。", "The account is an active human admin in tenant A."], "pass");
      record.account_id = "demo-admin";
      const sample = observations[observation];
      const freshLabel = ["核实证据时间", "Check evidence freshness"];
      record.observed_at = sample?.at ?? null;
      if (!sample || scanTime - Date.parse(sample.at) > day) {
        const detail = sample
          ? ["上次观测已超过 24 小时，请重新采集。", "The last observation is over 24 hours old. Collect a new one."]
          : ["没有该账号的 MFA 观测，请检查采集覆盖率。", "No MFA observation exists for this account. Check collector coverage."];
        step(freshLabel, detail, "fail");
        return finish("unknown", false, ["状态未知 · 需要采集", "Unknown · collect evidence"]);
      }
      step(freshLabel, ["观测时间落在扫描前 24 小时的闭区间内。", "The observation falls within the inclusive 24-hour window."], "pass");
      record.mfa_enrolled = sample.enrolled;
      const mfaLabel = ["判断是否缺少 MFA", "Detect missing MFA"];
      if (sample.enrolled) {
        step(mfaLabel, ["观测确认此账号已注册 MFA。", "The observation confirms MFA enrollment."], "fail");
        return finish("healthy", false, ["已注册 MFA", "Healthy · MFA enrolled"]);
      }
      step(mfaLabel, ["观测确认此账号尚未注册 MFA。", "The observation confirms that MFA enrollment is missing."], "pass");
      const ends = exceptionEnds[exception] ?? null;
      record.exception_expires_at = ends;
      const excepted = ends !== null && Date.parse(ends) > scanTime;
      const exceptionLabel = ["检查是否应发布", "Decide whether to publish"];
      if (excepted) {
        step(exceptionLabel, ["同一账号、同一规则的例外仍有效。保留判定，暂缓发布。", "An exception for this account and rule is active. Retain the assessment and defer publication."], "fail");
        return finish("finding", false, ["存在风险 · 例外有效", "Finding · exception active"]);
      }
      step(exceptionLabel, ["没有有效例外，按租户、规则和账号生成稳定的发现标识。", "No active exception applies. The tenant, detector and account form a stable finding key."], "pass");
      record.finding_key = [record.tenant_id, rule, record.account_id].join("/");
      return finish("finding", true, ["发布 MFA 风险发现", "Publish MFA finding"]);
    },
    cases: [
      { label: ["确认风险", "Confirmed gap"], values: { ...defaults }, allow: true, outcome: "finding" },
      { label: ["已注册 MFA", "MFA enrolled"], values: { ...defaults, observation: "on" }, allow: false, outcome: "healthy" },
      { label: ["缺少证据", "Missing evidence"], values: { ...defaults, observation: "missing" }, allow: false, outcome: "unknown" },
      { label: ["恰好 24 小时", "Exactly 24h"], values: { ...defaults, observation: "boundary" }, allow: true, outcome: "finding" },
      { label: ["证据超时", "Stale evidence"], values: { ...defaults, observation: "stale" }, allow: false, outcome: "unknown" },
      { label: ["限时例外", "Active exception"], values: { ...defaults, exception: "active" }, allow: false, outcome: "finding" },
      { label: ["例外刚到期", "Just-expired exception"], values: { ...defaults, exception: "expired" }, allow: true, outcome: "finding" },
      { label: ["另一租户", "Other tenant"], values: { ...defaults, account: "foreign" }, allow: false, outcome: "out_of_scope" }
    ],
    source: {
      label: "Snowflake · Trust Center extensions",
      url: "https://docs.snowflake.com/en/user-guide/trust-center/trust-center-extensions"
    }
  };
})();

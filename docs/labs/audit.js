(() => {
  const defaults = { actor: "reference", outcome: "applied", request: "request_id" };
  const outcomeDetails = {
    applied: ["applied 表示编辑权限已授予。", "The applied outcome records that editor access was granted."],
    denied: ["denied 表示授权请求被拒，审计系统同样需要记录。", "The denied outcome records a rejected grant request, which still belongs in the audit log."]
  };

  (window.securityLabs = window.securityLabs || {}).audit = {
    title: ["审计日志", "Audit logging"],
    question: ["谁给了谁编辑权限？", "Who granted editor access to whom?"],
    context: [
      "成员服务向审计系统提交一条角色变更记录。值班同事需要查出谁发起了变更、涉及哪个成员，以及变更是否生效。",
      "The membership service submits a role-change event. On call, you need to identify who requested the change, which member it affected, and whether it took effect."
    ],
    exercise: [
      "先把变更结果改为「已拒绝」，再加入认证请求头。两次操作中，哪一次会让审计系统拒收记录？",
      "First change the role-change outcome to Denied. Then include the authorization header. Which change makes the audit sink reject the record?"
    ],
    controls: [
      { id: "actor", label: ["操作人", "Actor"], options: [
        { value: "reference", label: ["内部账号 ID", "Internal account ID"] },
        { value: "missing", label: ["省略操作人", "Omit actor"] }
      ] },
      { id: "outcome", label: ["变更结果", "Change outcome"], options: [
        { value: "applied", label: ["已生效", "Applied"] },
        { value: "denied", label: ["已拒绝", "Denied"] },
        { value: "missing", label: ["省略结果", "Omit outcome"] }
      ] },
      { id: "request", label: ["请求上下文", "Request context"], options: [
        { value: "request_id", label: ["请求 ID", "Request ID"] },
        { value: "with_header", label: ["请求 ID 和认证头", "Request ID and auth header"] }
      ] }
    ],
    defaults,
    evaluate({ actor, outcome, request }) {
      const hasActor = actor === "reference";
      const hasOutcome = outcome === "applied" || outcome === "denied";
      const safeContext = request === "request_id";
      const allow = hasActor && hasOutcome && safeContext;
      const steps = [
        { label: ["关联操作人", "Identify the actor"], status: hasActor ? "pass" : "fail",
          detail: hasActor
            ? ["内部账号 ID 可用于核对操作人。", "The internal ID can be matched to the actor."]
            : ["缺少 actor_id，无法确定是谁发起的变更。", "The missing actor_id leaves the requester unknown."] },
        { label: ["核对变更结果", "Check the outcome"], status: hasOutcome ? "pass" : "fail",
          detail: hasOutcome
            ? outcomeDetails[outcome]
            : ["缺少 outcome，无法判断权限是否改变。", "Without an outcome, the record cannot establish whether access changed."] },
        { label: ["筛选请求字段", "Filter request fields"], status: safeContext ? "pass" : "fail",
          detail: safeContext
            ? ["请求 ID 可关联服务日志，符合本系统的审计字段清单。", "The request ID links service logs and is on this sink’s field allowlist."]
            : ["认证头可能含访问凭据。移除该字段后重新提交事件。", "An authorization header can carry a credential. Remove that field and resubmit the event."] }
      ];

      const eventId = "demo-event-07";
      const missing = [];
      if (!hasActor) missing.push("actor_id");
      if (!hasOutcome) missing.push("outcome");
      const evidence = allow
        ? { event: "member.role_change", id: eventId, at: "2026-01-12T09:00:00Z",
            actor_id: "demo-account-3", member_id: "demo-member-8", project_id: "demo-project-2",
            requested_role: "editor", outcome, request_id: "demo-request-41" }
        : { event: "audit.validation_failed", source_event_id: eventId, missing_fields: missing,
            forbidden_fields: safeContext ? [] : ["authorization"] };

      return {
        allow,
        verdict: allow ? ["接收审计记录", "Accept record"] : ["拒收并记录原因", "Reject and record why"],
        steps,
        evidence: JSON.stringify(evidence, null, 2)
      };
    },
    cases: [
      { label: ["授权成功", "Grant applied"], values: { ...defaults }, allow: true },
      { label: ["授权被拒", "Grant denied"], values: { ...defaults, outcome: "denied" }, allow: true },
      { label: ["缺少操作人", "Missing actor"], values: { ...defaults, actor: "missing" }, allow: false },
      { label: ["缺少变更结果", "Missing outcome"], values: { ...defaults, outcome: "missing" }, allow: false },
      { label: ["附带认证头", "Auth header included"], values: { ...defaults, request: "with_header" }, allow: false }
    ],
    source: {
      label: "OWASP Logging Cheat Sheet",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude"
    }
  };
})();

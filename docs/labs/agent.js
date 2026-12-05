(() => {
  const approved = { audience: "reports", delegation: "publish", capability: "publish", approval: "monthly" };

  function evaluate({ audience, delegation, capability, approval }) {
    const checks = [
      {
        label: ["核对令牌接收方", "Check the token audience"],
        ok: audience === "reports",
        pass: ["令牌签发给当前报表 MCP 服务。", "The token is intended for this reports MCP server."],
        fail: ["报表服务只接受签发给自己的令牌。", "The reports server requires a token issued for this server."],
        reason: "audience_mismatch"
      },
      {
        label: ["检查用户委托范围", "Check the user's delegation"],
        ok: delegation === "publish",
        pass: ["林有权发布这份月报，也把发布权限委托给了助手。", "Lin may publish this report and has delegated that permission to the assistant."],
        fail: ["林只委托了预览权限。发布超出了这次委托的范围。", "Lin delegated preview access only. Publishing exceeds that grant."],
        reason: "outside_user_grant"
      },
      {
        label: ["核对代理的工具权限", "Check the agent's tool permissions"],
        ok: capability === "publish",
        pass: ["管理员允许这个助手调用发布工具。", "An administrator enabled the publish tool for this assistant."],
        fail: ["管理员只为这个助手启用了预览工具。", "The administrator enabled only the preview tool for this assistant."],
        reason: "tool_not_enabled"
      },
      {
        label: ["匹配本次审批", "Match the approval to this request"],
        ok: approval === "monthly",
        pass: ["审批单匹配当前代理、发布操作和月报 v4。", "The approval matches this agent, the publish operation and monthly report v4."],
        fail: approval === "previous"
          ? ["审批单仅适用于 v3。本次发布的是 v4。", "The approval covers v3. This request would publish v4."]
          : ["这次发布还没有对应的管理员审批。", "There is no admin approval for this release."],
        reason: "approval_not_matched"
      }
    ];
    const failed = checks.findIndex(check => !check.ok);
    const allow = failed === -1;
    const steps = checks.map((check, index) => {
      if (!allow && index > failed) {
        return {
          label: check.label, status: "skip",
          detail: ["前一步已拒绝请求。", "An earlier check denied the request."]
        };
      }
      return { label: check.label, status: check.ok ? "pass" : "fail", detail: check.ok ? check.pass : check.fail };
    });

    const record = {
      request_id: "report-request-41",
      server: "reports-mcp",
      operation: "report.publish",
      resource: "sales.monthly/v4",
      decision: allow ? "allow" : "deny",
      reason: allow ? "all_checks_passed" : checks[failed].reason
    };
    if (audience === "reports") {
      record.user_id = "user-lin";
      record.agent_id = "report-assistant";
    }
    return {
      allow, steps,
      verdict: allow ? ["允许发布月报", "Publish allowed"] : ["拒绝发布月报", "Publish denied"],
      evidence: JSON.stringify(record, null, 2)
    };
  }

  (window.securityLabs = window.securityLabs || {}).agent = {
    title: ["MCP 代理授权", "MCP agent authorization"],
    question: ["助手能代替林发布这份月报吗？", "Can the assistant publish Lin's monthly report?"],
    context: [
      "林有权发布销售月报。报表助手代表林向报表 MCP 服务请求发布 v4。这里假设令牌来自受信任的签发方，签名和有效期已验证。团队要求管理员按版本审批发布。",
      "Lin can publish the monthly sales report. A reporting assistant asks the reports MCP server to publish v4 on Lin's behalf. Assume the token issuer, signature and expiry have been verified. Team policy requires an admin approval for each version."
    ],
    exercise: [
      "先载入「批准发布 v4」，再把林的委托改为仅预览。重新载入同一用例，分别试试收紧助手的工具权限、换用 v3 的审批单。判定记录中的拒绝原因有什么不同？",
      "Load “Approved for v4.” From that case, try limiting Lin's grant to preview, limiting the assistant to preview, then using a v3 approval. Find each denial reason in the decision record."
    ],
    controls: [
      { id: "audience", label: ["令牌的接收服务", "Token audience"], options: [
        { value: "reports", label: ["报表 MCP 服务", "Reports MCP server"] },
        { value: "catalog", label: ["目录 MCP 服务", "Catalog MCP server"] }
      ] },
      { id: "delegation", label: ["林委托给助手的权限", "Permission delegated by Lin"], options: [
        { value: "publish", label: ["发布月报", "Publish monthly report"] },
        { value: "preview", label: ["仅预览月报", "Preview monthly report only"] }
      ] },
      { id: "capability", label: ["允许助手调用的工具", "Tools enabled for the assistant"], options: [
        { value: "publish", label: ["预览和发布", "Preview and publish"] },
        { value: "preview", label: ["仅预览", "Preview only"] }
      ] },
      { id: "approval", label: ["管理员的发布审批", "Admin release approval"], options: [
        { value: "monthly", label: ["已批准月报 v4", "Approved for v4"] },
        { value: "previous", label: ["仅批准月报 v3", "Approved for v3 only"] },
        { value: "pending", label: ["等待审批", "Pending"] }
      ] }
    ],
    defaults: { ...approved, approval: "pending" },
    evaluate,
    cases: [
      { label: ["批准发布 v4", "Approved for v4"], values: { ...approved }, allow: true },
      { label: ["令牌签发给目录服务", "Token for the catalog server"], values: { ...approved, audience: "catalog" }, allow: false },
      { label: ["林只委托预览", "Lin delegates preview only"], values: { ...approved, delegation: "preview" }, allow: false },
      { label: ["助手只能预览", "Preview-only assistant"], values: { ...approved, capability: "preview" }, allow: false },
      { label: ["仅批准旧版本", "Previous version approved"], values: { ...approved, approval: "previous" }, allow: false },
      { label: ["等待管理员审批", "Approval pending"], values: { ...approved, approval: "pending" }, allow: false }
    ],
    source: {
      label: "MCP · Token Audience Binding and Validation",
      url: "https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization#token-audience-binding-and-validation"
    }
  };
})();

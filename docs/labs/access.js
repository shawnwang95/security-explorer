(() => {
  const skipped = ["前一步已拒绝请求。", "The previous check denied this request."];

  function evaluate({ tenant, role, action }) {
    const inTenant = tenant === "atlas";
    const member = role === "reader" || role === "editor";
    const permitted = action === "read" || (action === "edit" && role === "editor");
    const allow = inTenant && member && permitted;

    const tenantStep = {
      label: ["核对文档租户", "Match the document tenant"],
      status: inTenant ? "pass" : "fail",
      detail: inTenant
        ? ["当前会话和文档都属于 Atlas。", "The active session and document both belong to Atlas."]
        : ["当前会话的租户与文档所属的 Atlas 不匹配。", "The session tenant does not match the document tenant, Atlas."]
    };
    const memberStep = {
      label: ["查询项目成员", "Look up project membership"],
      status: "skip",
      detail: skipped
    };
    const actionStep = {
      label: ["检查操作权限", "Check the requested action"],
      status: "skip",
      detail: skipped
    };
    if (inTenant) {
      memberStep.status = member ? "pass" : "fail";
      memberStep.detail = member
        ? ["Orion 的成员记录中有这位用户。", "Orion lists this user as a project member."]
        : ["Orion 的成员记录中没有这位用户。", "Orion has no project membership record for this user."];
    }
    if (inTenant && member) {
      actionStep.status = permitted ? "pass" : "fail";
      if (action === "read") {
        actionStep.detail = ["阅读者和编辑者都可以读取项目文档。", "Both readers and editors can read project documents."];
      } else if (action === "edit") {
        actionStep.detail = role === "editor"
          ? ["项目编辑者可以保存文档修改。", "Project editors may save document changes."]
          : ["保存文档修改需要编辑者权限，当前角色是阅读者。", "Saving changes requires the editor role. This member is a reader."];
      } else {
        actionStep.detail = ["策略没有授予这项操作。", "The policy grants no permission for this action."];
      }
    }

    const steps = [tenantStep, memberStep, actionStep];
    const reasons = ["tenant_mismatch", "no_membership", "action_not_granted"];
    const failedStep = steps.findIndex(step => step.status === "fail");
    return {
      allow,
      verdict: allow ? ["允许访问", "Access granted"] : ["拒绝访问", "Access denied"],
      steps,
      evidence: [
        "resource=atlas/orion/design-review",
        `active_tenant=${tenant} project_role=${role} action=${action}`,
        `decision=${allow ? "allow" : "deny"} reason=${allow ? "role_grants_action" : reasons[failedStep]}`
      ].join("\n")
    };
  }

  (window.securityLabs = window.securityLabs || {}).access = {
    title: ["文档访问控制", "Document access"],
    question: ["谁可以修改这份设计文档？", "Who can edit this design document?"],
    context: [
      "设计文档属于 Atlas 租户下的 Orion 项目。服务端从会话读取当前租户，再按文档所属项目查询成员角色。",
      "The design document belongs to project Orion in tenant Atlas. The server reads the active tenant from the session and looks up the user's role in the document's project."
    ],
    exercise: [
      "从阅读者读取文档开始。先把操作改为修改，再把角色改为编辑者。哪一步让决定发生了变化？切换租户后再试一次。",
      "Start with a reader opening the document. Change the action to edit, then the role to editor. Which check changes the decision each time? Try switching tenants."
    ],
    controls: [
      {
        id: "tenant",
        label: ["会话的当前租户", "Active session tenant"],
        options: [
          { value: "atlas", label: ["Atlas", "Atlas"] },
          { value: "birch", label: ["Birch", "Birch"] }
        ]
      },
      {
        id: "role",
        label: ["Orion 项目角色", "Role in Orion"],
        options: [
          { value: "reader", label: ["阅读者", "Reader"] },
          { value: "editor", label: ["编辑者", "Editor"] },
          { value: "none", label: ["非成员", "Nonmember"] }
        ]
      },
      {
        id: "action",
        label: ["文档操作", "Document action"],
        options: [
          { value: "read", label: ["读取", "Read"] },
          { value: "edit", label: ["修改", "Edit"] }
        ]
      }
    ],
    defaults: { tenant: "atlas", role: "reader", action: "read" },
    evaluate,
    cases: [
      { label: ["阅读者读取", "Reader opens document"], values: { tenant: "atlas", role: "reader", action: "read" }, allow: true },
      { label: ["阅读者修改", "Reader edits document"], values: { tenant: "atlas", role: "reader", action: "edit" }, allow: false },
      { label: ["编辑者修改", "Editor edits document"], values: { tenant: "atlas", role: "editor", action: "edit" }, allow: true },
      { label: ["编辑者切换租户", "Editor switches tenants"], values: { tenant: "birch", role: "editor", action: "edit" }, allow: false },
      { label: ["同租户的非成员读取", "Nonmember in the same tenant"], values: { tenant: "atlas", role: "none", action: "read" }, allow: false }
    ],
    source: { label: "OWASP Authorization Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html" }
  };
})();

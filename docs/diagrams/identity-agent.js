(() => {
  const diagrams = window.labDiagrams ||= {};
  const architectures = window.labArchitectures ||= {};
  const tone = { pass: "active", fail: "blocked", skip: "idle" };
  const skipped = ["未检查", "Not checked"];

  diagrams.identity = (values, result) => {
    const [session, snapshot, account, grant] = result.steps;
    const record = JSON.parse(result.evidence);
    const readLocal = snapshot.status !== "skip";
    const fromReplica = record.authorization_source === "replica";
    const fromPrimary = record.authorization_source === "primary";
    const usedFallback = readLocal && !fromReplica;
    const localTone = !readLocal ? "idle" : fromReplica ? "active" : "warning";
    const primaryTone = !usedFallback ? "idle" : fromPrimary ? "active" : "blocked";
    const grantTone = account.status === "fail" ? "blocked" : tone[grant.status];
    const fresh = snapshot.status === "pass";
    const decisionTone = result.outcome === "retry" ? "warning" : result.allow ? "active" : "blocked";
    const grantValue = !fresh ? skipped : account.status === "fail" ? ["账号已停用", "Account disabled"]
      : grant.status === "pass" ? ["保有读取角色", "Reader role held"] : ["读取角色已撤销", "Reader role revoked"];
    const decisionDetail = { reauthenticate: session.detail, retry: snapshot.detail,
      deny: account.status === "fail" ? account.detail : grant.detail, allow: grant.detail };

    return {
      title: ["Sam 的读取请求", "Sam’s read request"],
      initial: readLocal ? "replica" : "session",
      nodes: [
        { id: "session", x: 0, y: 0, label: ["SSO 会话", "SSO session"], control: "session",
          tone: tone[session.status], value: session.status === "pass" ? ["已验证", "Verified"] : ["已过期", "Expired"], detail: session.detail },
        { id: "replica", x: 2, y: 0, label: ["区域副本", "Regional replica"], control: "replica", tone: localTone,
          value: readLocal ? [`版本 ${record.replica_revision} / 需要 ${record.required_revision}`, `Rev ${record.replica_revision} / need ${record.required_revision}`] : skipped,
          detail: !readLocal ? ["会话验证失败，网关尚未读取本地授权副本。", "Session validation stopped the gateway before it read the local replica."] : snapshot.detail },
        { id: "primary", x: 4, y: 0, label: ["主库回源", "Primary fallback"], control: "primary", tone: primaryTone,
          value: !usedFallback ? ["未回源", "Not queried"] : fromPrimary ? ["读到版本 42", "Returned rev 42"] : ["不可读", "Unavailable"],
          detail: usedFallback ? snapshot.detail : fromReplica
            ? ["区域副本已达到要求的版本，本次请求直接使用本地快照。", "The replica meets the revision requirement, so this request uses the local snapshot."]
            : ["网关只在会话有效且副本版本不足时向主库读取授权。", "The gateway consults the primary only after validating the session and finding a stale replica."] },
        { id: "grants", x: 2, y: 1, label: ["账号与角色", "Account and role"], control: "change", tone: grantTone,
          value: grantValue, detail: !fresh
            ? ["网关需要足够新的快照才能核实账号状态和读表角色。", "The gateway needs a fresh snapshot to evaluate account status and the table role."]
            : account.status === "fail" ? account.detail : grant.detail },
        { id: "decision", x: 0, y: 1, label: ["读表判定", "Query decision"],
          tone: decisionTone, value: result.verdict, detail: decisionDetail[result.outcome] }
      ],
      edges: [
        { from: "session", to: "replica", tone: readLocal ? "active" : "idle" },
        { from: "replica", to: "primary", tone: usedFallback ? primaryTone : "idle" },
        { from: "replica", to: "grants", tone: fromReplica ? "active" : "idle", fromSide: "bottom", toSide: "top" },
        { from: "primary", to: "grants", tone: fromPrimary ? "active" : "idle", fromSide: "bottom", toSide: "right" },
        { from: "grants", to: "decision", tone: fresh ? decisionTone : "idle", fromSide: "left", toSide: "right" }
      ]
    };
  };

  diagrams.agent = (values, result) => {
    const [audience, delegation, capability, approval] = result.steps;
    const failure = result.steps.findIndex(step => step.status === "fail");
    const ids = ["audience", "delegation", "capability", "approval"];
    const approvalValues = { monthly: ["月报 v4", "Report v4"], previous: ["仅月报 v3", "Report v3 only"], pending: ["等待审批", "Pending"] };
    const bothGrants = approval.status !== "skip";
    function checkNode(id, x, y, label, step, value, explanation) {
      return { id, x, y, label, control: id, tone: tone[step.status], value: step.status === "skip" ? skipped : value,
        detail: step.status === "skip" ? explanation : step.detail };
    }
    return {
      title: ["月报发布的授权范围", "Authority to publish the report"],
      initial: failure === -1 ? "decision" : ids[failure],
      nodes: [
        checkNode("audience", 2, 0, ["令牌接收方", "Token audience"], audience,
          values.audience === "reports" ? ["报表服务", "Reports server"] : ["目录服务", "Catalog server"], audience.detail),
        checkNode("delegation", 0, 1, ["用户委托", "User delegation"], delegation,
          values.delegation === "publish" ? ["可发布", "May publish"] : ["仅预览", "Preview only"],
          ["令牌必须先通过报表服务的接收方检查，服务才会读取用户委托。", "The reports server checks the token audience before considering Lin’s delegation."]),
        checkNode("capability", 4, 1, ["助手工具权限", "Agent tools"], capability,
          values.capability === "publish" ? ["可发布", "May publish"] : ["仅预览", "Preview only"],
          ["服务先核对用户委托，再查管理员为该助手启用的工具。", "The server checks the user’s grant before looking up the tools enabled for this assistant."]),
        checkNode("approval", 2, 2, ["版本审批", "Version approval"], approval, approvalValues[values.approval],
          ["用户委托和助手工具权限均须涵盖发布操作，才会核对这个版本的审批单。", "Both the user grant and the agent tool policy must cover publishing before the server checks the version approval."]),
        { id: "decision", x: 4, y: 2, label: ["发布判定", "Publish decision"], value: result.verdict,
          tone: result.allow ? "active" : "blocked", detail: result.allow
            ? ["报表服务允许助手代表林发布 sales.monthly/v4，并记录这次判定。", "The reports server allows the assistant to publish sales.monthly/v4 for Lin and records the decision."]
            : result.steps[failure].detail }
      ],
      edges: [
        { from: "audience", to: "delegation", tone: tone[delegation.status], fromSide: "bottom", toSide: "top" },
        { from: "audience", to: "capability", tone: tone[capability.status], fromSide: "bottom", toSide: "top" },
        { from: "delegation", to: "approval", tone: bothGrants ? "active" : "idle", fromSide: "bottom", toSide: "top" },
        { from: "capability", to: "approval", tone: bothGrants ? "active" : "idle", fromSide: "bottom", toSide: "top" },
        { from: "approval", to: "decision", tone: tone[approval.status], fromSide: "right", toSide: "left" }
      ]
    };
  };

  const component = (id, x, y, label, value, detail) => ({ id, x, y, label, value, detail, tone: "active" });
  const flow = (from, to, label, fromSide, toSide) => ({ from, to, label, fromSide, toSide, tone: "active" });

  architectures.identity = {
    title: ["跨区域身份与授权架构", "Cross-region identity and access"],
    initial: "pdp",
    nodes: [
      component("idp", 0, 0, ["企业身份源", "Identity provider"], ["登录与目录", "SSO and directory"],
        ["身份源完成登录与 MFA，并通过 SCIM 下发账号和组变更。两条路径的延迟可能不同。", "The identity provider authenticates users with MFA and provisions accounts and groups via SCIM. The two paths can have different delays."]),
      component("sync", 2, 0, ["目录同步器", "SCIM adapter"], ["账号与组快照", "Account snapshots"],
        ["同步器按租户和账号应用变更。重复投递应当幂等，旧版本不得覆盖新快照。", "The adapter applies changes per tenant and account. Repeated deliveries must be idempotent, and an older revision must never overwrite a newer snapshot."]),
      component("store", 4, 0, ["授权主库", "Grant store"], ["授权版本", "Grant revisions"],
        ["主库存储账号、组和角色关系，并复制带版本的快照。回源可以取得新数据，但会增加跨区延迟。", "The primary stores account, group and role relationships and replicates versioned snapshots. Primary reads can provide fresh data at the cost of cross-region latency."]),
      component("gateway", 0, 1, ["查询网关", "Query gateway"], ["策略执行点", "Enforcement point"],
        ["网关验证会话，将租户、主体、表和操作发送给授权服务，再执行返回的判定。", "The gateway validates the session and sends tenant, subject, table and operation to the authorization service, then enforces its decision."]),
      component("pdp", 2, 1, ["授权服务", "Policy evaluator"], ["快照新鲜度", "Snapshot freshness"],
        ["对照控制面要求的最低版本读取区域副本，必要时回源。若两者都无法提供新快照，则暂缓查询，记录复制延迟与重试原因。", "Read the regional replica against the revision floor supplied by the control plane. Fall back to the primary when needed. Defer the query if neither can serve fresh data, recording lag and the retry reason."]),
      component("replica", 4, 1, ["区域副本", "Regional replica"], ["版本化快照", "Versioned snapshot"],
        ["区域内读取可减少授权延迟。副本需要同时返回快照和已应用版本，供授权服务判断撤权变更是否已到达。", "Regional reads reduce latency. Return the snapshot with its applied revision so the evaluator can tell whether revocation has reached this region."])
    ],
    edges: [
      flow("idp", "sync", ["同步账号与组", "Sync accounts and groups"], "right", "left"),
      flow("sync", "store", ["写入新版本", "Apply revision"], "right", "left"),
      flow("idp", "gateway", ["经用户提交登录断言", "Deliver sign-in assertion via user"], "bottom", "top"),
      flow("gateway", "pdp", ["请求读表授权", "Request SELECT decision"], "right", "left"),
      flow("store", "replica", ["复制版本快照", "Replicate snapshots"], "bottom", "top"),
      flow("pdp", "replica", ["读取本地版本", "Read local revision"], "right", "left"),
      flow("pdp", "store", ["按需回源", "Read primary on lag"], "top", "bottom")
    ]
  };

  architectures.agent = {
    title: ["MCP 报表服务的信任边界", "Trust boundaries around an MCP server"],
    initial: "server",
    nodes: [
      component("user", 0, 0, ["用户", "User"], ["林", "Lin"],
        ["林选择月报版本并授权助手代表自己操作。服务仍要核对林的权限、委托范围和代理自身的策略。", "Lin chooses a report version and delegates work to the assistant. The service still checks Lin’s rights, the delegation and the agent’s own policy."]),
      component("client", 2, 0, ["报表助手", "Reporting assistant"], ["MCP 客户端", "MCP client"],
        ["助手为报表服务器申请访问令牌，调用发布工具。授权服务器签发的令牌限定了接收端与委托范围。", "The assistant requests a token for the reports server and calls the publish tool. The authorization server limits the token’s intended recipient and delegated scope."]),
      component("server", 4, 0, ["报表服务", "Reports server"], ["MCP 资源服务器", "MCP resource server"],
        ["先验证令牌及其接收方，再核实用户委托、助手权限和版本审批。服务在执行发布前完成这些检查，并为判定生成审计记录。", "Validate the token and its audience, then check delegation, agent permissions and version approval. Complete the checks before publishing and produce an audit event for the decision."]),
      component("issuer", 0, 1, ["授权服务器", "Authorization server"], ["OAuth", "OAuth"],
        ["授权服务器在用户同意的权限范围内为指定资源签发令牌。签发给目录服务的令牌无法授权报表服务。", "The authorization server issues a token for a specified resource within the user’s consent. A token for the catalog cannot authorize the reports service."]),
      component("audit", 2, 1, ["审计日志", "Audit log"], ["判定与原因", "Decision and reason"],
        ["使用请求 ID 关联判定和原因，只有经过验证的身份才能写入操作人字段。令牌原文和报表内容不应进入日志。", "Correlate the decision and reason by request ID. Populate actor fields only from verified identities and keep raw tokens and report contents out of logs."]),
      component("policy", 4, 1, ["策略与审批", "Policy and approvals"], ["工具与版本", "Tools and versions"],
        ["记录管理员启用的工具及绑定代理、操作和版本的审批单。版本更新后须核对新版本的审批，不能沿用旧版审批。", "Store the admin-enabled tools and approvals bound to agent, operation and version. A new report version needs its own matching approval."])
    ],
    edges: [
      flow("user", "client", ["委托发布月报", "Delegate report release"], "right", "left"),
      flow("issuer", "client", ["签发报表服务令牌", "Issue reports token"], "top", "bottom"),
      flow("client", "server", ["调用发布工具", "Call publish tool"], "right", "left"),
      flow("server", "policy", ["查询工具和版本审批", "Check tools and approvals"], "bottom", "top"),
      flow("server", "audit", ["写入判定事件", "Record decision event"], "bottom", "top")
    ]
  };
})();

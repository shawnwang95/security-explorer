(() => {
  const diagrams = (window.labDiagrams ||= {});

  diagrams.keys = (values, result) => {
    const sources = [
      {
        id: "writers", label: ["两地写入服务", "Regional writers"],
        readings: { v2: ["只用 v2", "v2 only"], mixed: ["备用区域用 v1", "Standby uses v1"] },
      },
      {
        id: "inventory", label: ["在线数据与副本", "Data and replicas"],
        readings: { clear: ["0 个 v1 引用", "0 v1 references"], pending: ["1 个 v1 引用", "1 v1 reference"], unknown: ["缺备用区清单", "Standby unknown"] },
      },
      {
        id: "recovery", label: ["备份与恢复", "Backup recovery"],
        readings: { proven: ["v2 恢复成功", "v2 restore passed"], legacy: ["1 个 v1 恢复点", "1 v1 restore point"], untested: ["恢复未经验证", "Restore untested"] },
      },
    ];
    const nodes = sources.map(({ id, label, readings }, index) => {
      const step = result.steps[index];
      const input = values[id];
      const evidenceMissing = input === "unknown" || input === "untested";
      return {
        id, x: index * 2, y: 0, label, value: readings[input], detail: step.detail,
        tone: step.status === "pass" ? "active" : evidenceMissing ? "warning" : "blocked",
        control: id,
      };
    });
    const gate = {
      id: "unwrap", x: 2, y: 1, label: ["v1 解封权限", "v1 unwrap access"],
      value: result.allow ? ["可停用", "Ready to disable"] : ["继续保留", "Keep enabled"],
      detail: result.allow
        ? ["两地已停止创建 v1 封装，现有副本和备份也已验证。现在可以停用应用的 v1 解封权限。", "New v1 wraps have stopped in both regions. Live replicas and recovery evidence are clear, so the application can turn off v1 unwrap access."]
        : ["写入服务、在线副本、恢复路径都要核实。保留 v1 解封权限，逐项处理仍有依赖或缺少证据的分支。", "Verify writers, live replicas, and recovery separately. Keep v1 unwrap available until every remaining dependency or evidence gap is resolved."],
      tone: result.allow ? "active" : "blocked",
    };
    const sides = ["left", "top", "right"];
    const edges = nodes.map((node, i) => ({
      from: node.id, to: gate.id, tone: node.tone, fromSide: "bottom", toSide: sides[i],
    }));
    return { title: ["旧密钥的三条依赖", "Dependencies on the old key"], nodes: [...nodes, gate], edges, initial: gate.id };
  };

  diagrams.posture = (values, result) => {
    const { outcome } = result;
    const scoped = outcome !== "out_of_scope";
    const finding = outcome === "finding";
    const unknown = outcome === "unknown";
    const skipped = ["未执行", "Skipped"];
    const scopeValues = {
      admin: ["A · 人工管理员", "A · Human admin"], service: ["A · 服务账号", "A · Service user"],
      disabled: ["A · 已停用", "A · Disabled"], member: ["A · 普通成员", "A · Member"],
      foreign: ["B · 其他租户", "B · Other tenant"],
    };
    const observationAges = {
      on: ["1 小时", "1 hour old"], off: ["1 小时", "1 hour old"], boundary: ["恰好 24 小时", "Exactly 24h"],
      stale: ["24 小时零 1 秒", "24h + 1s"], missing: ["无观测", "Missing"],
    };
    const outcomes = {
      out_of_scope: { value: skipped, detail: ["账号已在范围检查时被排除。", "Scope filtering excluded this account."], tone: "idle" },
      unknown: { value: ["状态未知", "Unknown"], detail: ["需要重新采集有效的 MFA 观测，才能判断这个账号是否存在风险。", "Collect a fresh MFA observation to determine whether this account has a gap."], tone: "warning" },
      healthy: { value: ["已注册 MFA", "Enrolled"], detail: result.steps[2]?.detail, tone: "active" },
      finding: { value: ["缺少 MFA", "MFA missing"], detail: result.steps[2]?.detail, tone: "warning" },
    };
    const exceptionValues = {
      none: ["无例外", "None"], active: ["明天到期", "Active until tomorrow"], expired: ["扫描时已到期", "Expired at scan"],
    };
    const publications = {
      out_of_scope: ["未进入发布", "Skipped"], unknown: ["等待新观测", "Await evidence"],
      healthy: ["无风险发现", "No finding"], finding: result.allow ? ["已发布", "Published"] : ["暂缓发布", "Deferred"],
    };
    const publicationDetail = {
      out_of_scope: ["只为本租户内符合条件的账号发布发现。", "Only eligible accounts in this tenant can produce a finding."],
      unknown: ["缺少可靠的注册状态，先补充证据再扫描。", "Run the scan again after collecting reliable enrollment evidence."],
      healthy: ["本次观测确认账号已注册 MFA，无需发布风险发现。", "The account is enrolled in MFA. This scan has no gap to publish."],
      finding: result.steps[3]?.detail,
    };
    const nodes = [
      { id: "scope", x: 0, y: 0, label: ["账号范围", "Account scope"], value: scopeValues[values.account],
        detail: result.steps[0].detail, tone: scoped ? "active" : "idle", control: "account" },
      { id: "freshness", x: 2, y: 0, label: ["证据时效", "Evidence age"], value: scoped ? observationAges[values.observation] : skipped,
        detail: scoped ? result.steps[1].detail : ["范围检查已结束，本次没有读取 MFA 观测。", "The scope check ended this scan before it read any MFA observation."],
        tone: scoped ? (unknown ? "warning" : "active") : "idle", control: "observation" },
      { id: "assessment", x: 4, y: 0, label: ["风险判定", "Assessment"], ...outcomes[outcome] },
      { id: "exception", x: 4, y: 1, label: ["规则例外", "Rule exception"], value: finding ? exceptionValues[values.exception] : skipped,
        detail: finding ? result.steps[3].detail : ["只对已确认的风险检查限时例外。", "Time-limited exceptions are checked only for a confirmed gap."],
        tone: finding ? (result.allow ? "active" : "warning") : "idle", control: "exception" },
      { id: "publication", x: 2, y: 1, label: ["发现发布", "Publication"], value: publications[outcome],
        detail: publicationDetail[outcome], tone: finding ? (result.allow ? "active" : "warning") : "idle" },
    ];
    const edges = [
      { from: "scope", to: "freshness", tone: scoped ? "active" : "idle", fromSide: "right", toSide: "left" },
      { from: "freshness", to: "assessment", tone: nodes[1].tone, fromSide: "right", toSide: "left" },
      { from: "assessment", to: "exception", tone: finding ? "warning" : "idle", fromSide: "bottom", toSide: "top" },
      { from: "exception", to: "publication", tone: nodes[3].tone, fromSide: "left", toSide: "right" },
    ];
    return { title: ["MFA 发现如何发布", "From MFA evidence to a finding"], nodes, edges, initial: "assessment" };
  };

  const architectures = (window.labArchitectures ||= {});
  architectures.keys = {
    title: ["跨区域信封加密", "Cross-region envelope encryption"],
    nodes: [
      { id: "writer", x: 0, y: 0, label: ["写入服务", "Write service"], value: ["加密对象", "Encrypt object"], tone: "active",
        detail: ["写入服务用新生成的数据密钥（DEK）加密对象，再请 KMS 封装 DEK。两步都成功才提交对象，避免留下无法解封的数据。", "The writer encrypts the object with a new data encryption key (DEK) and asks KMS to wrap that DEK. It commits the object only after both operations succeed so a failed wrap cannot strand the bytes."] },
      { id: "kms", x: 2, y: 0, label: ["密钥服务", "Key service"], value: ["封装与解封", "Wrap / unwrap"], tone: "active",
        detail: ["KMS 按租户和版本选择封装密钥，分别授权写入身份和恢复身份。切换写入版本后，旧版本的解封权限要保留到旧数据也能恢复。", "KMS selects a wrapping key by tenant and version and authorizes writers and recovery workers separately. Old unwrap access must outlive the write cutover until older data is recoverable."] },
      { id: "restore", x: 4, y: 0, label: ["恢复服务", "Restore worker"], value: ["还原对象", "Recover object"], tone: "active",
        detail: ["恢复服务读取备份密文和已封装 DEK，通过 KMS 解封后还原对象。用实际恢复身份做演练，才能同时验证备份内容、密钥版本和访问权限。", "The recovery worker reads the backup envelope, obtains its DEK through KMS, and decrypts the object. A drill with the real recovery identity checks backup bytes, key versions, and permissions together."] },
      { id: "objects", x: 0, y: 1, label: ["主区域对象库", "Primary storage"], value: ["密文与密钥封套", "Stored envelope"], tone: "active",
        detail: ["同一个版本化对象保存密文、已封装 DEK 和封装密钥标识。重新封装时使用条件更新，避免重试覆盖较新的封套。", "A versioned object stores ciphertext, the wrapped DEK, and its wrapping-key reference together. Conditional updates prevent a retried rewrap from overwriting a newer envelope."] },
      { id: "replica", x: 2, y: 1, label: ["备用区域副本", "Regional replica"], value: ["异步复制", "Async replication"], tone: "active",
        detail: ["复制任务按对象版本搬运完整封套。异步复制允许主区域先完成写入，也意味着备用区域可能仍持有依赖 v1 的数据。", "Replication copies complete versioned envelopes. Asynchronous delivery lets primary writes finish first, so standby copies may still depend on v1 after the primary has migrated."] },
      { id: "backup", x: 4, y: 1, label: ["保留期备份", "Backup vault"], value: ["历史恢复点", "Recovery points"], tone: "active",
        detail: ["备份任务为副本创建恢复点，记录每个恢复点引用的封装密钥版本。保留期越长，读取历史密钥的需求可能持续越久。", "Backup jobs snapshot the replica and inventory the key versions each recovery point references. Longer retention can extend how long historical keys must remain readable."] },
    ],
    edges: [
      { from: "writer", to: "kms", fromSide: "right", toSide: "left", tone: "active", label: ["封装 DEK 请求", "DEK wrap request"] },
      { from: "writer", to: "objects", fromSide: "bottom", toSide: "top", tone: "active", label: ["对象密文与封套", "Ciphertext and envelope"] },
      { from: "objects", to: "replica", fromSide: "right", toSide: "left", tone: "active", label: ["版本化对象", "Versioned object"] },
      { from: "replica", to: "backup", fromSide: "right", toSide: "left", tone: "active", label: ["快照与密钥引用", "Snapshot and key references"] },
      { from: "backup", to: "restore", fromSide: "top", toSide: "bottom", tone: "active", label: ["备份密文与封套", "Backup ciphertext and envelope"] },
      { from: "restore", to: "kms", fromSide: "left", toSide: "right", tone: "active", label: ["指定版本的解封请求", "Versioned unwrap request"] },
    ],
    initial: "kms",
  };

  architectures.posture = {
    title: ["租户安全态势扫描", "Tenant posture scanning"],
    nodes: [
      { id: "collector", x: 0, y: 0, label: ["观测采集器", "Collector"], value: ["按租户采集", "Tenant-scoped"], tone: "active",
        detail: ["定时扫描或账号变更触发采集。记录观测时间和扫描时刻，避免重试时把旧证据误当成新数据。", "A scheduled scan or account change triggers collection. Preserving observation and scan timestamps prevents a retry from making old evidence look fresh."] },
      { id: "queue", x: 2, y: 0, label: ["任务队列", "Scan queue"], value: ["至少一次投递", "At-least-once"], tone: "active",
        detail: ["队列吸收大租户的突发流量，按租户限制并发。处理超时后任务会再次投递，工作节点需要能重复执行同一任务。", "The queue absorbs bursts, with concurrency limited per tenant. Timed-out tasks are redelivered, so workers must tolerate running the same scan again."] },
      { id: "detector", x: 4, y: 0, label: ["检测工作节点", "Detector workers"], value: ["评估 MFA", "Assess MFA"], tone: "active",
        detail: ["工作节点检查租户、账号类型和证据时效，再判断 MFA 状态。证据过期时记录未知，避免把采集失败误记为健康。", "Workers check tenant, account type, and evidence age before evaluating MFA. Stale evidence produces an unknown assessment so a collector outage cannot be mistaken for a healthy account."] },
      { id: "findings", x: 4, y: 1, label: ["判定存储", "Assessment store"], value: ["判定与发件箱", "Results and outbox"], tone: "active",
        detail: ["按租户、规则和账号保存最新扫描判定，拒绝较旧扫描覆盖新结论。确认风险且没有有效例外时，在同一事务中写入通知发件箱。", "Keep the latest assessment per tenant, rule, and account, rejecting older scans that arrive late. For a confirmed gap with no active exception, write its notification to an outbox in the same transaction."] },
      { id: "notifier", x: 2, y: 1, label: ["通知工作节点", "Notifier"], value: ["发送与重试", "Send and retry"], tone: "active",
        detail: ["通知节点消费发件箱。若对方已接收但应答丢失，节点会用同一事件标识重试，让接收方能识别重复投递。", "The notifier drains the outbox. If a recipient accepts a message but its acknowledgment is lost, a retry carries the same event ID for recipient-side deduplication."] },
      { id: "inbox", x: 0, y: 1, label: ["租户工单系统", "Tenant tickets"], value: ["跟踪发现", "Track findings"], tone: "active",
        detail: ["工单系统按租户隔离接收端，并按事件标识去重。稳定的发现标识把同一账号和规则的后续观测关联到已有工单。", "Tenant-scoped destinations deduplicate by event ID. A stable finding key links later observations for the same account and rule to its existing ticket."] },
    ],
    edges: [
      { from: "collector", to: "queue", fromSide: "right", toSide: "left", tone: "active", label: ["租户扫描任务", "Tenant scan job"] },
      { from: "queue", to: "detector", fromSide: "right", toSide: "left", tone: "active", label: ["带时间戳的观测", "Timestamped observation"] },
      { from: "detector", to: "findings", fromSide: "bottom", toSide: "top", tone: "active", label: ["账号判定与扫描版本", "Assessment and scan version"] },
      { from: "findings", to: "notifier", fromSide: "left", toSide: "right", tone: "active", label: ["待发布的发现事件", "Finding event to deliver"] },
      { from: "notifier", to: "inbox", fromSide: "left", toSide: "right", tone: "active", label: ["带事件标识的通知", "Notification with event ID"] },
    ],
    initial: "findings",
  };
})();

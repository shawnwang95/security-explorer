(() => {
  const ready = { writers: "v2", inventory: "clear", recovery: "proven" };
  const missingEvidence = ["需要补齐这项证据。", "Collect this evidence before proceeding."];
  const checks = [
    {
      id: "writers",
      label: ["新写入使用的密钥", "Key used for new writes"],
      step: ["关闭旧版封装入口", "Stop new v1 wraps"],
      options: [
        { value: "v2", label: ["两地只使用 v2", "Both regions use v2 only"],
          detail: ["两地写入服务均已切换，策略也禁止新建 v1 封装。", "Both regions have switched writers to v2, and policy prevents new v1 wraps."] },
        { value: "mixed", label: ["备用区域仍使用 v1", "Standby still writes with v1"],
          detail: ["先切换备用区域的写入服务，否则故障切换后仍会产生 v1 封装。", "Switch the standby writers first. A failover can still produce v1 wraps."] },
      ],
    },
    {
      id: "inventory",
      label: ["在线数据与副本", "Live data and replicas"],
      step: ["清点旧版封装", "Inventory v1 dependencies"],
      options: [
        { value: "clear", label: ["两地 v1 引用为零", "Zero v1 references in both regions"],
          detail: ["最新清单覆盖两地在线数据与副本，所有数据密钥均可通过 v2 解封。", "A current inventory covers live data and replicas in both regions. Every data key can be unwrapped with v2."] },
        { value: "pending", label: ["副本上还有 1 个 v1 引用", "One v1 reference on a replica"],
          detail: ["为副本上的最后一个数据密钥重新封装，再用 v2 验证该副本可读。", "Rewrap the replica's remaining data key and verify the replica can be read using v2."] },
        { value: "unknown", label: ["备用区域尚未上报", "Standby inventory missing"],
          detail: ["等待备用区域上报完整清单，主区域的零计数只涵盖本地数据。", "Collect the standby inventory. The primary's zero count covers local data only."] },
      ],
    },
    {
      id: "recovery",
      label: ["保留期内的备份", "Retained backups"],
      step: ["验证恢复路径", "Verify recovery access"],
      options: [
        { value: "proven", label: ["清单通过，恢复演练成功", "Inventory clear, restore tested"],
          detail: ["备份清单覆盖整个保留期，v1 引用为零。恢复服务仅获 v2 权限，已在备用区域成功还原样本。", "The full retention inventory has zero v1 references. With access limited to v2, the recovery service restored a sample in the standby region."] },
        { value: "legacy", label: ["一个恢复点仍依赖 v1", "One recovery point needs v1"],
          detail: ["保留 v1 解封能力，直到该恢复点按策略到期，或已验证可独立恢复的替代备份。", "Keep v1 unwrap access until the recovery point expires under policy or a replacement backup is verified independently recoverable."] },
        { value: "untested", label: ["清单通过，尚未演练", "Inventory clear, restore untested"],
          detail: ["用仅有 v2 权限的恢复服务在备用区域执行恢复演练，验证实际读取路径。", "Run a restore in the standby region with a v2-only recovery identity to verify the actual read path."] },
      ],
    },
  ];

  function evaluate(values) {
    const steps = checks.map(({ id, step, options }) => {
      const observation = options.find(option => option.value === values[id]);
      return {
        label: step,
        detail: observation?.detail || missingEvidence,
        status: values[id] === ready[id] ? "pass" : "fail",
      };
    });
    const allow = steps.every(step => step.status === "pass");
    const evidence = [
      "change = disable application unwrap(v1)",
      "scope = primary + standby",
      "writer_policy = " + values.writers,
      "live_v1_refs = " + ({ clear: "0", pending: "1", unknown: "unknown" }[values.inventory] || "unknown"),
      "backup_v1_refs = " + ({ proven: "0", legacy: "1", untested: "0" }[values.recovery] || "unknown"),
      "restore_with_v2_only = " + (values.recovery === "proven" ? "verified" : "unverified"),
    ].join("\n");
    return {
      allow,
      verdict: allow ? ["允许停用 v1 解封", "Approve disabling v1 unwrap"] : ["保留 v1 解封", "Keep v1 unwrap available"],
      steps, evidence,
    };
  }

  (window.securityLabs = window.securityLabs || {}).keys = {
    title: ["密钥轮换", "Key rotation"],
    question: ["两个区域都启用新密钥后，什么时候可以停用旧版本？", "When can two regions stop using the old wrapping key?"],
    context: [
      "数据平台先用数据密钥加密对象，再用封装密钥保护数据密钥。v1 和 v2 表示应用管理的两代封装密钥。值班工程师要决定何时停用 v1 的解封权限。",
      "The platform encrypts each object with a data key, then wraps that key. Its application tracks two wrapping-key generations, v1 and v2. The on-call engineer must decide when to turn off v1 unwrap access.",
    ],
    exercise: [
      "先处理在线副本的最后一个 v1 引用。再把备份状态切到「尚未演练」，找出仍缺哪项证据。",
      "Clear the replica's final v1 reference, then select the untested restore. Identify the evidence you still need.",
    ],
    controls: checks.map(({ id, label, options }) => ({
      id, label, options: options.map(({ value, label }) => ({ value, label })),
    })),
    defaults: { ...ready, inventory: "pending" },
    evaluate,
    cases: [
      { label: ["两地已验证恢复", "Regional recovery verified"], values: { ...ready }, allow: true },
      { label: ["备用区域仍写 v1", "Standby still uses v1"], values: { ...ready, writers: "mixed" }, allow: false },
      { label: ["最后一个副本待迁移", "Last replica pending"], values: { ...ready, inventory: "pending" }, allow: false },
      { label: ["备用区域清单缺失", "Standby inventory missing"], values: { ...ready, inventory: "unknown" }, allow: false },
      { label: ["旧备份仍在保留期", "Retained backup needs v1"], values: { ...ready, recovery: "legacy" }, allow: false },
      { label: ["恢复身份尚未验证", "Recovery identity untested"], values: { ...ready, recovery: "untested" }, allow: false },
    ],
    source: { label: "Google Cloud KMS · Key rotation", url: "https://docs.cloud.google.com/kms/docs/key-rotation" },
  };
})();

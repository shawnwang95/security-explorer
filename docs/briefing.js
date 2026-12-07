(() => {
  const roleUrl = "https://jobs.ashbyhq.com/snowflake/5f731aa9-26a6-4760-8941-9f4aff96864d";
  const qualifications = [
    {
      title: ["生产系统", "Production ownership"],
      body: ["5 年以上在生产云环境中设计、构建和运维大规模分布式系统的行业经验。选一个你上线并值过班的服务，解释一次可用性或可靠性问题，以及哪个指标帮你定位了它。", "The posting calls for 5+ years designing, building and operating large distributed systems in production cloud environments. Pick a service you shipped and supported on call. Explain a reliability or availability problem and the signal that helped you diagnose it."]
    },
    {
      title: ["编程与设计", "Coding and design"],
      body: ["准备说明你最熟悉的 Java、C++、Python、Go 或 Rust，以及能体现扎实 SQL 能力的一项实际工作。用同一个设计决定展示数据结构、算法、系统设计或分布式计算基础。", "Name your strongest language among Java, C++, Python, Go and Rust, plus a project that demonstrates solid SQL skills. Use a design decision to demonstrate your foundations in data structures, algorithms, systems design or distributed computing."]
    },
    {
      title: ["协作与背景", "Collaboration and background"],
      body: ["职位接受计算机科学、计算机工程或相关专业学士学位，或同等实践经验。准备一个与产品、设计或工程同事快速迭代的例子，说明对方的反馈怎样影响最终决定。", "A bachelor’s in CS, computer engineering or a related technical field, or equivalent practical experience, meets the education criterion. Have an example of iterating with product, design or engineering peers and explain how feedback changed the result."]
    }
  ];

  const domains = [
    {
      id: "identity", name: ["身份与撤权", "Identity and revocation"],
      prompt: ["员工还能登录，为什么已经读不了表？", "Why can someone still sign in after losing table access?"],
      explain: [
        ["企业身份提供方可用 SAML 断言实现单点登录（SSO），并在登录时用 MFA 验证多个独立因素。SCIM 将用户和组的生命周期变更同步到平台，RBAC 再通过角色决定谁能对哪张表执行 SELECT。撤权能否及时生效，取决于授权服务读到了哪个版本。", "An enterprise identity provider can use a SAML assertion for single sign-on (SSO) and require multiple independent factors (MFA). SCIM provisions users and groups. Role-based access control (RBAC) maps roles to operations such as SELECT. Revocation takes effect when the authorization check sees the updated grant."],
        ["用 OAuth 可以委托受限的资源访问权。OIDC 在 OAuth 之上增加登录身份信息，让客户端确认谁已登录。给资源服务器的是访问令牌，供客户端验证登录的是 ID 令牌。", "OAuth delegates limited access to a resource. OpenID Connect (OIDC) adds an identity layer so a client can establish who signed in. The access token goes to the resource server. The client uses the ID token to establish the login."]
      ]
    },
    {
      id: "agent", name: ["代理身份与 MCP", "Agent identity and MCP"],
      prompt: ["谁允许助手代人发布这份月报？", "Who authorized the assistant to publish this report?"],
      explain: [
        ["MCP（Model Context Protocol）让客户端调用服务器提供的工具。例子里，服务先确认访问令牌的接收方是自己，再核对用户委托、助手可用工具和本次版本审批。审批是这个月报应用自己的规则。", "Model Context Protocol (MCP) lets a client call tools exposed by a server. In the lab, the server checks that the token is intended for it, then checks the user’s delegation, the assistant’s allowed tools and an approval for this version. The version approval is the report app’s own rule."],
        ["审计时需要回答谁委托、哪个代理执行、对哪个对象做了什么，以及为何获准或被拒。代理身份让服务能单独限制工具，避免把人的全部权限交给自动化。", "An audit record should identify the delegating user, acting agent, object, operation and decision reason. A separate agent identity lets the service constrain the tools available to the automation."]
      ]
    },
    {
      id: "keys", name: ["服务身份与密钥", "Service identity and keys"],
      prompt: ["切到新密钥之后，旧备份还能恢复吗？", "Will an old backup restore after a key rotation?"],
      explain: [
        ["服务身份让工作负载证明自己是谁，并按策略读取所需凭据或调用密钥管理服务（KMS）。信封加密用数据密钥（DEK）加密数据，再用密钥加密密钥（KEK）封装 DEK。轮换 KEK 可以重新封装 DEK，无须重写全部数据。", "A service identity lets a workload authenticate and obtain authorized secrets or call a key management service (KMS). In envelope encryption, a data encryption key (DEK) encrypts the data. A key encryption key (KEK) wraps the DEK. Rotating a KEK can require rewrapping DEKs while leaving the encrypted data intact."],
        ["值班人员需要确认所有区域都停止旧版写入、清点副本与备份，并验证恢复路径。只看到新写入都走 v2，仍不足以证明旧版可以停用。", "Before retiring v1, check every region’s writers, inventory live and backup dependencies, and test a restore. A successful new write under v2 proves only the new-write path."]
      ]
    },
    {
      id: "posture", name: ["安全态势与检测", "Posture and detection"],
      prompt: ["缺少 MFA 和发现可疑导出，各需要什么证据？", "What evidence distinguishes missing MFA from a suspicious export?"],
      explain: [
        ["态势检查把配置与安全基线比较。CIS Benchmarks 是可参考的配置建议，Trust Center 的扫描器可以按规则生成发现。例如，人工管理员未启用 MFA 属于配置风险。采集数据过期时，结果应显示未知。", "A posture check compares configuration with a baseline. CIS Benchmarks provide configuration guidance, and a Trust Center scanner can turn a rule violation into a finding. A human admin without MFA is a configuration risk. Stale evidence makes the assessment unknown."],
        ["行为检测需要跨时间观察事件。调查异常导出时，可关联查询量、表的 PII（个人身份信息）分类和网络出口记录，核查影响范围与合法业务流量。向工程团队解释清楚误报成本，也要保护日志中的敏感数据。", "Behavioral detection examines activity over time. To investigate unusual exports, correlate query volumes, table classifications for personally identifiable information (PII), and network egress records. Check the affected data and legitimate traffic before escalating, and protect sensitive data in the logs."]
      ]
    }
  ];

  const bonus = [
    ["IAM 与安全基础设施", "IAM and security infrastructure",
      "提到做过的联合身份、认证或授权、凭据托管、密钥管理或工作负载身份，并说明你在其中负责的边界。",
      "Name a federation, authentication, authorization, secret management, key management or service identity problem you owned and describe your responsibility."],
    ["数据平台与分析", "Data platforms and analytics",
      "数据库内部机制、查询引擎或数据平台经验可映射到权限检查的位置。做过 ML 或 AI 的话，说明如何验证异常检测、行为分析或风险分类的效果。",
      "Database internals, query engines or data platform experience can show where you enforced access. For ML or AI, explain how you evaluated anomaly detection, behavioral analytics or risk classification."],
    ["扩展平台与云运维", "Extensibility and cloud operations",
      "开发者平台、SDK 或多租户扩展框架可以用一个插件接口来讲。云平台或 Kubernetes 经验可以用一次 AWS、Azure 或 GCP 上的部署、故障或恢复说明。",
      "Use a plugin interface to discuss a developer platform, SDK or multi-tenant extension framework. A deployment or recovery on Kubernetes, AWS, Azure or GCP can illustrate cloud operations."]
  ];

  const practice = [
    {
      q: "Which parts of this role interest you, and how would you describe one of the problems?",
      answer: "One problem that stands out is revocation across regions. A valid login identifies the user. The query service still needs current authorization data before returning a table. If its local copy is stale, a design must decide when to read a fresh copy and when to defer the query.",
      check: ["能否用一个用户动作、一个系统取舍讲清兴趣，并补上你确实做过的相关工作？", "Can you explain the interest with one user action and one design tradeoff, then connect it to work you actually did?"]
    },
    {
      q: "How would you explain the security risk when an AI assistant acts for a user?",
      answer: "The user and the assistant are separate actors. The server needs to know which user delegated access, which tools the assistant may call, and whether the requested action falls within both limits. A decision record should let us trace who requested what and why it was allowed.",
      check: ["听众能否复述谁在委托、谁在执行、谁做判定，以及事后如何查证？", "Could the listener identify the delegating user, acting agent, enforcement point and audit evidence?"]
    },
    {
      q: "Tell me about a production service you owned and a reliability issue you handled.",
      answer: "I owned [specific component] in [real system]. When [failure] affected [users or workload], [signal] helped us isolate [cause]. I chose [change] because [tradeoff], worked with [partner] to ship it, and verified [measured result or observed recovery].",
      check: ["用真实项目填空。分清团队成果和你自己的决定。没有测量数字时，说明你实际看到的恢复信号。", "Fill the template with a real project. Separate your decision from the team outcome. If you lack a measured number, describe the recovery signal you actually observed."],
      template: true
    }
  ];

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function link(label, href) {
    const anchor = node("a", label);
    anchor.href = href;
    return anchor;
  }

  function disclosure(id, summary, open) {
    const box = node("details");
    box.dataset.topic = id;
    box.open = open.has(id);
    box.append(summary);
    return box;
  }

  window.renderBriefing = translate => {
    const root = document.getElementById("briefing");
    const open = new Set([...root.querySelectorAll("details[open]")].map(box => box.dataset.topic));
    const t = translate;
    function section(title, time) {
      const block = node("section", undefined, "brief-section");
      const heading = node("header", undefined, "brief-heading");
      heading.append(node("h2", t(title)), node("span", t(time), "brief-time"));
      block.append(heading);
      return block;
    }

    const hero = node("header", undefined, "brief-intro");
    const h1 = node("h1", t(["技术 HR 初筛", "Technical recruiter screen"]));
    h1.id = "briefing-title";
    h1.tabIndex = -1;
    const role = link("Snowflake · Senior Software Engineer – Identity, Data Security and Trust ↗", roleUrl);
    role.lang = "en";
    hero.append(h1, role, node("p", t([
      "给自己 30 分钟。先用一个安全决策说明你理解团队的工作，再用自己的生产系统经历说明你能承担它。下面按职位原文区分任职条件、工作内容与加分经验。",
      "Set aside 30 minutes. Explain one security decision the team faces, then connect it to a production service you have worked on. The guide distinguishes qualifications, responsibilities and bonus experience in the posting."
    ])));

    const baseline = section(["把任职条件对应到自己的经历", "Match your experience to the qualifications"], ["8 分钟", "8 min"]);
    const rows = node("dl", undefined, "brief-facts");
    for (const q of qualifications) {
      const row = node("div");
      row.append(node("dt", t(q.title)), node("dd", t(q.body)));
      rows.append(row);
    }
    baseline.append(rows);
    const bonusBox = disclosure("bonus", node("summary", t(["JD 列出的加分经验", "Bonus experience listed in the posting"])), open);
    const bonusBody = node("div", undefined, "brief-reveal");
    bonusBody.append(node("p", t([
      "优先挑与你实际经历最贴近的一两项。说明你设计、交付或运维过什么，以及设计中最难的取舍。",
      "Choose one or two that match work you have actually done. Explain what you designed, shipped or operated and the hardest tradeoff you faced."
    ])));
    const bonusList = node("dl", undefined, "brief-facts");
    for (const [zh, en, zhText, enText] of bonus) {
      const item = node("div");
      item.append(node("dt", t([zh, en])), node("dd", t([zhText, enText])));
      bonusList.append(item);
    }
    bonusBody.append(bonusList);
    bonusBox.append(bonusBody);
    baseline.append(bonusBox);

    const knowledge = section(["用一分钟讲清一个安全决策", "Explain one security decision in a minute"], ["15 分钟", "15 min"]);
    knowledge.append(node("p", t([
      "下面四类是团队的工作内容。JD 将已有的 IAM 和安全基础设施知识列为加分项。先讲清身份与撤权，再选与你经历最接近的一项，沿着架构图解释一次请求。",
      "These are team responsibilities. The posting lists prior knowledge of IAM and security infrastructure as a bonus. Start with identity and revocation, then pick a second domain and trace one request through its design diagram."
    ]), "brief-lede"));
    for (const domain of domains) {
      const summary = node("summary");
      const text = node("span", undefined, "brief-topic-heading");
      text.append(node("strong", t(domain.name)), node("span", t(domain.prompt)));
      summary.append(text);
      const box = disclosure(domain.id, summary, open);
      const content = node("div", undefined, "brief-reveal");
      for (const paragraph of domain.explain) content.append(node("p", t(paragraph)));
      const nav = node("div", undefined, "brief-links");
      nav.append(link(t(["运行实验", "Run the lab"]), "#" + domain.id),
        link(t(["查看系统设计图", "Open system design"]), "#" + domain.id + "/design"));
      content.append(nav);
      box.append(content);
      knowledge.append(box);
    }

    const rehearsal = section(["用英语练习回答", "Rehearse your answers in English"], ["7 分钟", "7 min"]);
    rehearsal.append(node("p", t([
      "这些是根据公开 JD 编写的练习题。先不看提示，用自己的话回答，再展开示例或模板自检。",
      "These practice prompts are based on the public job description. Answer aloud first, then open the sample or template and check your reasoning."
    ]), "brief-lede"));
    practice.forEach((item, index) => {
      const summary = node("summary", item.q);
      summary.lang = "en";
      const box = disclosure("practice-" + index, summary, open);
      const body = node("div", undefined, "brief-reveal");
      const sample = node("blockquote", item.answer);
      sample.lang = "en";
      body.append(node("h3", t(item.template ? ["个人经历填空模板", "Personal experience template"] : ["示例表达", "Sample explanation"])),
        sample, node("p", t(item.check)));
      box.append(body);
      rehearsal.append(box);
    });

    root.replaceChildren(hero, knowledge, baseline, rehearsal);
  };
})();

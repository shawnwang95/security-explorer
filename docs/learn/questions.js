window.interviewQuestions = [
  {
    lesson: 1,
    question: [
      "能用你做过的一个项目，解释 Authentication 和 Authorization 的区别吗？",
      "Can you explain the difference between authentication and authorization using a project you worked on?"
    ],
    answer: [
      "以月报应用为例，服务先验证 Session，确认发起请求的人是 Sam，这一步是 Authentication。接着，服务检查 Sam 当前的 Role 是否允许他读取这份月报，这一步是 Authorization。假如 Sam 只能通过分析组获得读取权限，离开这个 Group 后，即使 Session 仍然有效，他也看不了月报了。",
      "Take a reporting app. Authentication verifies Sam’s identity through his session. Authorization checks whether his current roles allow him to read the report. When Sam leaves Analytics, he can still be signed in even though he’s lost his only grant to read it."
    ]
  },
  {
    lesson: 1,
    question: [
      "用户登录成功后仍然打不开报表，你会先查 Session 还是访问权限？",
      "A user signs in and still can’t open a report. What would you check first?"
    ],
    answer: [
      "我会先用 Request ID 找到服务端的决策记录，看看请求在哪一步被拦下。如果 Session 已过期，用户需要重新完成 Authentication。如果 Session 仍然有效，我会核对用户对这份报表的实际权限，并查看最近有没有 Role 变更。",
      "I’d use the request ID to find where the service stopped the request. An expired session calls for fresh authentication. If the session is valid, I’d check the user’s effective permissions on that report and look for recent role changes."
    ]
  },
  {
    lesson: 2,
    question: [
      "接入企业 SSO 时，你会怎样在 SAML 和 OIDC 之间做选择？",
      "How would you choose between SAML and OIDC for enterprise single sign-on?"
    ],
    answer: [
      "我会先确认客户的 IdP 和应用各自支持哪些协议。如果现有门户已经能验证 SAML Assertion，沿用这套集成可以减少迁移工作。对于还要代表用户调用 API 的新应用，我会考虑用 OIDC 登录，再通过 OAuth 获取 Access Token。",
      "I’d start with what the customer’s identity provider and application support. An existing portal that already validates SAML assertions may need very little work to keep that integration. For a new app that also calls APIs on a user’s behalf, I’d consider OIDC for sign-in and OAuth for API access."
    ]
  },
  {
    lesson: 2,
    question: [
      "JWT 的签名有效，报表 API 为什么还可能拒绝它？",
      "Why might the reports API reject a JWT with a valid signature?"
    ],
    answer: [
      "我会先看 Token 的类型，再核对 Issuer、Audience 和有效期。比如，OIDC 的 ID Token 可能把登录客户端列为 Audience。报表 API 需要的是签发给自己的 Access Token，还会检查 Scope 是否允许读取报表。",
      "I’d check the token type, issuer, audience and expiry. An OIDC ID token, for example, may name the sign-in client as its audience. The reports API expects an access token intended for that API and checks whether its scope covers the read."
    ]
  },
  {
    lesson: 2.1,
    question: [
      "Authorization Code 只能用一次，为什么 Public Client 还需要 PKCE？",
      "An authorization code is single-use. Why does a public client still need PKCE?"
    ],
    answer: [
      "一次性只能防止重复使用。若 Authorization Code 泄露，别人可能先用它换到 Token。启用 PKCE 后，Client 为每次授权生成随机的 code_verifier，只把用 S256 算出的 code_challenge 放进授权请求。Authorization Server 把它和计算方法绑定到这次的 Code。换 Token 时，Client 提交 code_verifier，服务端重算并比对。只拿到 Code 的人无法通过这项检查。",
      "Single-use still lets someone who intercepts the code redeem it first. With PKCE, the client generates a fresh random code_verifier and sends its S256 code_challenge in the authorization request. The server binds that challenge and method to the code. At the token endpoint, it recomputes the challenge from the submitted verifier and checks for a match. The code alone can’t pass that check."
    ]
  },
  {
    lesson: 3,
    question: [
      "员工转岗后仍能看到原部门的数据，你会怎么追查这项 Privilege 是从哪来的？",
      "An employee can still see their old team’s data after a transfer. How would you trace the grant?"
    ],
    answer: [
      "我会先核对企业目录中的变更、SCIM 同步记录和应用里的 Group 成员列表。接着从目标表的 SELECT Privilege 反查哪些 Role 能授予它。即使员工已经退出原来的 Group，另一个 Role 也可能继承了同一项 Privilege。",
      "I’d compare the directory change with the SCIM provisioning record and the group membership in the app. Then I’d work backward from the table’s read privilege to the roles that grant it. Another role might still inherit the same privilege even after the old group membership is gone."
    ]
  },
  {
    lesson: 3,
    question: [
      "两个区域对同一用户做出了不同的 Authorization 决定，你会怎么处理？",
      "Two regions made different access decisions for the same user. How would you handle that?"
    ],
    answer: [
      "我会先确认两次请求的 Tenant、资源和操作都相同，再比较两个区域使用的 Policy 版本。如果某个副本落后，我会向权威数据源确认。读取敏感数据时，如果拿不到足够新的记录，我会暂缓请求并记录 Replication Lag，方便区分同步故障和已经生效的 Revocation。",
      "I’d first confirm the tenant, resource and action match, then compare the policy revisions each region used. If a replica is behind, I’d check the authoritative source. For a sensitive read, I’d defer the request if I couldn’t get fresh data and record the lag so we can distinguish a sync failure from a confirmed revocation."
    ]
  },
  {
    lesson: 3,
    question: [
      "这个岗位的哪些方向让你感兴趣？能挑一个具体问题讲讲吗？",
      "Which parts of this role interest you, and how would you describe one of the problems?"
    ],
    answer: [
      "我对跨区域的 Revocation 很感兴趣。有效的 Session 能确认用户身份，查询服务在返回表中数据前还需要最新的 Authorization 信息。如果本地副本已经过时，就得权衡什么时候去读最新副本，什么时候暂缓查询。",
      "One problem that stands out is revocation across regions. A valid login identifies the user. The query service still needs current authorization data before returning a table. If its local copy is stale, a design must decide when to read a fresh copy and when to defer the query."
    ]
  },
  {
    lesson: 4,
    question: [
      "用户通过 Proxy 访问后端，mTLS 在这里能证明什么？",
      "When a user reaches a backend through a proxy, what does mTLS establish?"
    ],
    answer: [
      "从 Proxy 到后端的这段连接上，双方用 Certificate 相互验证身份。后端因此能确认调用方的 Service Identity。要返回某个用户的账单，后端还得验证用户身份，并分别检查用户和 Proxy 的权限。",
      "On the proxy-to-backend connection, each side authenticates the other using certificates. That lets the backend identify the calling proxy. To return a user’s invoice, the backend also needs verified user context and permission checks for both the user and the proxy."
    ]
  },
  {
    lesson: 4,
    question: [
      "一个浏览器扩展只需查询订单状态，你会怎样落实 Least Privilege 原则？",
      "A browser extension only needs to look up order status. How would you apply least privilege?"
    ],
    answer: [
      "我会让用户通过公司 IdP 登录，由后端提供一个只返回订单状态的 API。后端检查用户能否查看这笔订单，后端的 Service Identity 也只获得必要的读取权限。这样扩展无需保存长期有效的服务凭据，也不能修改订单。",
      "I’d use corporate sign-in and expose a backend endpoint that returns only order status. The backend would check the user’s access to that order, and its service identity would get only the necessary read permissions. The extension would hold no long-lived service credentials and have no way to edit orders."
    ]
  },
  {
    lesson: 5,
    question: [
      "销售人员能修改客户资料，怎样让 AI 助手只能代他查询？",
      "A sales rep can edit customer records. How would you let an AI assistant look them up without granting edits?"
    ],
    answer: [
      "我会把这次 Delegation 的 Scope 限为只读，并且只给助手启用查询工具。MCP Server 会核对 Access Token 的 Audience 和 Scope，再检查销售人员能否读取这条客户记录。即使模型提出修改请求，服务也会拒绝。",
      "I’d scope the delegation to reads and enable only lookup tools for that assistant. The MCP server would validate the token’s audience and scope, then check the rep’s access to the specific customer record. That gives the server a clear reason to reject an edit even if the model requests one."
    ]
  },
  {
    lesson: 5,
    question: [
      "一份已获批准的报告在发布前被改了，AI Agent 应该怎么处理？",
      "An approved report changes just before an agent publishes it. What should happen?"
    ],
    answer: [
      "如果业务要求逐版审批，我会把审批记录绑定到 Agent Identity、发布操作和不可变的报告版本。执行时，服务会再次核对版本，内容有变就暂停发布并请求重新审批。Audit Log 会记录谁发起委托、哪个 Agent 执行、目标版本和处理结果。",
      "If the business requires approval per version, I’d bind approval to the agent, the publish action and an immutable report version. The service would check again at execution time and request fresh approval if the content changed. I’d log the delegating user, acting agent, target version and outcome together."
    ]
  },
  {
    lesson: 5,
    question: [
      "AI 助手代表用户操作时，你会怎样解释其中的安全风险？",
      "How would you explain the security risk when an AI assistant acts for a user?"
    ],
    answer: [
      "用户和 AI 助手是两个独立的操作主体。服务端需要知道谁发起了 Delegation、助手能调用哪些工具，以及本次操作是否同时符合用户的委托范围和工具限制。通过 Audit Log，我们应该能追溯谁提出了什么请求，以及当时为什么允许执行。",
      "The user and the assistant are separate actors. The server needs to know which user delegated access, which tools the assistant may call, and whether the requested action falls within both limits. A decision record should let us trace who requested what and why it was allowed."
    ]
  },
  {
    lesson: 6,
    question: [
      "服务要保存加密附件，Service Credential、DEK 和 KEK 分别做什么？",
      "A service stores encrypted attachments. What roles do the service credential, DEK and KEK play?"
    ],
    answer: [
      "服务用 Service Credential 证明自己的身份，KMS 再检查它可以执行哪些密钥操作。在 Envelope Encryption 中，DEK 用来加密附件，KEK 用来加密 DEK。服务可以把加密后的 DEK 和附件密文放在一起，读取时再向 KMS 申请解封 DEK。",
      "The service uses its credential to authenticate, and the KMS checks which key operations it can perform. A DEK encrypts the attachment, and a KEK wraps the DEK. The service can store the wrapped DEK alongside the ciphertext and request an unwrap when it needs to read the attachment."
    ]
  },
  {
    lesson: 6,
    question: [
      "完成 Key Rotation 后，你需要哪些证据才能放心停用旧版本？",
      "After a key rotation, what evidence would convince you it’s safe to disable the old version?"
    ],
    answer: [
      "我会确认所有区域都已停止用旧版本加密新数据，再检查在线副本和保留期内的备份是否还依赖它。只要有一个必须保留的 Recovery Point 还需要旧版本，我就会保留相应的解密能力。最后，我会用只能访问新版本的 Service Identity 做一次恢复演练。",
      "I’d verify that every region has stopped using the old version for new writes and inventory live replicas and retained backups. If a required recovery point still depends on the old key, I’d keep decryption available. Finally, I’d run a restore with a service that can use only the new version."
    ]
  },
  {
    lesson: 7,
    question: [
      "一条邮件 DLP 规则每天都在拦截外发邮件，你怎么判断它是否有效？",
      "An email DLP rule blocks messages every day. How would you tell whether it’s working?"
    ],
    answer: [
      "我会抽查被拦截的邮件，统计其中有多少属于 False Positive，再抽查放行的邮件，找出 False Negative。比如，同一份含 PII 的附件，发给已获授权的合作方和发给无关收件人，风险就不同。我还会跟踪人工复核耗时，并限制复核人员能看到的敏感内容。",
      "I’d review samples of both blocked and allowed messages to find false positives and missed risks. An attachment containing PII may be appropriate for an authorized partner but risky for an unrelated recipient. I’d also track review time and limit how much sensitive content reviewers can see."
    ]
  },
  {
    lesson: 7,
    question: [
      "Trust Center 里的一条 Finding 和一次可疑的数据导出，你会分别怎么调查？",
      "How would you investigate a Trust Center finding and a suspicious data export?"
    ],
    answer: [
      "对于配置类 Finding，我会核对 Scanner 的规则、受影响的账号和证据时间。比如，MFA 的检查结果已经过时，我就会重新检查。对于可疑导出，我会结合 Query History、Data Classification 和传输记录，把这次导出的时间与数据量同日常批处理作比较。",
      "For a configuration finding, I’d check the scanner rule, affected account and age of the evidence. A stale MFA observation calls for a fresh check. For an unusual export, I’d correlate query history, data sensitivity and transfer records, then compare timing and volume with routine batch jobs."
    ]
  },
  {
    lesson: 8,
    question: [
      "能用一条 SQL 查询解释 Snowflake 的 Compute、Storage 和 Cloud Services 如何配合吗？",
      "Can you use a SQL query to explain how compute, storage and cloud services work together in Snowflake?"
    ],
    answer: [
      "以按地区汇总销售额为例，Cloud Services 负责访问控制和查询优化。执行查询时，Virtual Warehouse 提供算力，从 Storage 读取所需数据并完成聚合。如果出现权限错误，我会检查当前启用的 Role 能否使用 Warehouse、访问 Database 和 Schema，以及读取目标表。",
      "Take a query that totals sales by region. Cloud services handle access control and query optimization. When the query runs on a virtual warehouse, the warehouse reads the required data from storage and computes the totals. For a permissions error, I’d check the active roles’ access to the warehouse, database, schema and table."
    ]
  },
  {
    lesson: 8,
    question: [
      "给你一张 Audit Log 表，你会怎样用 SQL 找出访问拒绝率突然升高的 Tenant？",
      "Given an audit events table, how would you use SQL to find tenants with a sudden spike in access denials?"
    ],
    answer: [
      "我会先按 Tenant 和 Request ID 去重，每次请求保留最终的 Authorization 决定。然后按 Tenant 和小时分组，用拒绝次数除以允许与拒绝的总次数，系统错误单独统计。我会用 Window Function 和前几个小时的拒绝率作比较，并设定最小请求量，减少小样本造成的误报。",
      "I’d deduplicate by tenant and request ID, keeping each request’s final decision. I’d group by tenant and hour, divide denials by total allow and deny decisions, and count system errors separately. Then I’d use a window function to compare with previous hours and require enough traffic to make the rate meaningful."
    ]
  },
  {
    lesson: 8,
    question: [
      "你在生产环境值班，发现发布后某个区域的 Authorization 错误激增，会怎么处理？",
      "You’re on call and authorization errors spike in one region after a release. What would you do?"
    ],
    answer: [
      "我会先区分 Policy 拒绝和服务故障，确认受影响的 Tenant，并检查有没有请求被错误放行。接着暂停发布，对比新旧版本的决策记录和 Replication Lag。如果确认问题来自新版本，我会保留最新的 Revocation 记录，回滚代码，再分别用应该放行和应该拒绝的请求验证恢复情况。",
      "I’d separate policy denials from service errors, identify affected tenants and check for unintended grants. I’d pause the rollout and compare decision logs and replication lag across versions. If the release caused the issue, I’d roll back the code while preserving current revocations, then verify both allowed and denied requests."
    ]
  },
  {
    lesson: 8,
    question: [
      "能讲讲你负责过的一个生产服务，以及你处理过的一次 Reliability 问题吗？",
      "Tell me about a production service you owned and a reliability issue you handled."
    ],
    answer: [
      "我在［实际系统］里负责［具体组件］。当［故障］影响到［用户或工作负载］时，我们通过［监控信号］定位到［根因］。考虑到［技术取舍］，我选择了［改动］，和［合作方］一起上线，并通过［实测结果或观察到的恢复信号］确认服务恢复。",
      "I owned [specific component] in [real system]. When [failure] affected [users or workload], [signal] helped us isolate [cause]. I chose [change] because [tradeoff], worked with [partner] to ship it, and verified [measured result or observed recovery]."
    ]
  }
];

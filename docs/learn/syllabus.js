window.syllabus = [
  {
    title: ["Authentication & Authorization", "Authentication and authorization"],
    question: ["Authentication 和 Authorization 分别回答什么问题？", "What questions do authentication and authorization answer?"],
    topics: [
      ["理解 Authentication 如何验证请求者的身份", "Explain how authentication verifies the caller’s identity"],
      ["理解 Authorization 如何判断请求者能否对指定资源执行某项操作", "Explain how authorization determines whether the caller can perform an action on a resource"],
      ["区分 Session 是否有效和 Permission 是否允许访问", "Distinguish session validity from permission to access a resource"]
    ],
    experiment: ["假设查看一份文件只需通过两项检查。分别改变 Session 是否有效和 Permission 是否允许访问，比较四种组合下的结果。", "Assume viewing a document requires two checks. Vary session validity and access permission independently, then compare all four outcomes."],
    path: ["authn", "session", "authz"],
    terms: ["authn", "authz", "session"]
  },
  {
    title: ["SSO、OAuth 2.0 与 OIDC", "SSO, OAuth 2.0 and OIDC"],
    question: ["ID Token 和 Access Token 分别由谁验证，用来确认什么？", "Who validates an ID token and an access token, and what does each establish?"],
    topics: [
      ["沿 Authorization Code Flow 看 OAuth 2.0 怎样授权、OIDC 怎样确认身份", "Trace OAuth 2.0 authorization and OIDC authentication in the authorization code flow"],
      ["比较 SAML 和 OIDC 如何支持 SSO", "Compare how SAML and OIDC support SSO"],
      ["区分 ID Token 和 Access Token 各自的 Audience", "Identify the audiences for OIDC ID tokens and OAuth access tokens"],
      ["解释 JWT 的签名、Issuer、Audience 和有效期", "Explain a JWT’s signature, issuer, audience and expiry"]
    ],
    experiment: ["假设报表应用和报表 API 各自只接受指定 Audience 的 Token。分别把 ID Token 和 Access Token 交给两端，比较校验结果。", "Assume a reporting app and its API each require their own audience. Present each token to both recipients and compare the validation results."],
    path: ["idp", "sso", "oidc", "oauth", "token"],
    terms: ["sso", "idp", "idtoken", "token", "bearer", "saml", "oidc", "oauth", "jwt"],
    sublessons: [{
      number: 2.1,
      title: ["PKCE · Verifier 与 Challenge", "PKCE · Verifier and challenge"],
      question: ["有了 PKCE，为什么只拿到 Authorization Code 还换不到 Token？", "Why does PKCE prevent someone with just the authorization code from getting tokens?"],
      topics: [
        ["理解 Public Client 的 Authorization Code 在回调中泄露会带来什么风险", "Explain the risk of a public client’s authorization code leaking during the redirect"],
        ["追踪 Client 如何保管 code_verifier，用 S256 算出 code_challenge 并发起授权", "Trace how the client keeps its code_verifier private and sends an S256 code_challenge with the authorization request"],
        ["看 Token Endpoint 如何重新计算 code_challenge，并与签发 Authorization Code 时绑定的值比较", "See how the token endpoint recomputes the challenge and compares it with the one bound to the authorization code"]
      ],
      experiment: ["假设只有 Authorization Code 泄露。对照启用 PKCE 前后的两张图，再看 Client 提交正确的 code_verifier 时会发生什么。", "Assume only the authorization code leaks. Compare the diagrams with and without PKCE, then see what happens when the client supplies the correct code_verifier."],
      path: ["oauth", "pkce", "code-verifier", "code-challenge", "authorization-code"],
      terms: ["pkce", "authorization-code", "code-verifier", "code-challenge"]
    }]
  },
  {
    title: ["RBAC、ABAC 与 SCIM", "RBAC, ABAC and SCIM"],
    question: ["RBAC 和 ABAC 如何决定访问权限？SCIM 同步如何影响撤权生效时间？", "How do RBAC and ABAC determine access, and how does SCIM synchronization affect revocation delay?"],
    topics: [
      ["区分两种决策依据。RBAC 检查 Role 具有哪些 Privilege，ABAC 根据 Attribute 评估 Policy", "Compare role-based privileges in RBAC with attribute-based policies in ABAC"],
      ["追踪 SCIM 同步的 Group 成员变更如何影响 Role 分配", "Trace how membership changes synchronized by SCIM affect role assignments"],
      ["理解同步延迟和 Replica 版本差异如何影响 Revocation 生效时间", "Explain how synchronization lag and stale replicas can delay revocation"],
      ["区分已确认撤权和暂时无法完成权限检查", "Distinguish confirmed revocation from a temporarily unavailable access check"]
    ],
    experiment: ["假设员工通过一个 Group 获得唯一的报表读取 Role，另有一条 ABAC Policy 限制只能读本部门的报表。切换报表所属部门，再移除 Group 成员资格，比较 Replica 同步前后的结果。", "Assume one group grants the only report-reading role and an ABAC policy limits access to the reader’s department. Change the report’s department, then remove the reader from the group. Compare decisions before and after replica synchronization."],
    path: ["scim", "group", "role", "privilege", "authz"],
    terms: ["rbac", "abac", "attribute", "scim", "group", "role", "privilege", "revocation", "replica"]
  },
  {
    title: ["Web 安全与 Zero Trust", "Web security and zero trust"],
    question: ["Zero Trust 为什么要分别验证 User Identity 和 Service Identity？", "Why does zero trust distinguish between user identity and service identity?"],
    topics: [
      ["从 HTTP、HTTPS、TLS 和 Certificate 看网站如何证明身份", "Trace how HTTPS protects HTTP and verifies the website using TLS certificates"],
      ["跟踪 Cookie、Session ID 和服务端 Session 的生命周期", "Trace cookies, session IDs and server-side sessions"],
      ["对比 Forward Proxy 与 Reverse Proxy 的连接边界", "Compare forward and reverse proxy connections"],
      ["区分 User Identity 和 Service Identity 各自标识的主体", "Identify the principals represented by user and service identities"],
      ["解释 mTLS 连接两端如何互相验证 Certificate", "Explain how peers verify each other’s certificates in mTLS"],
      ["按 Least Privilege 原则限定服务能执行的操作", "Apply least privilege to limit which operations a service can perform"]
    ],
    experiment: ["假设用户已登录，文件服务还要求调用方通过 mTLS 并有读取权限。分别更换调用方的 Certificate 和调整读取权限，观察请求停在哪一步。", "Assume the user is signed in and a file service requires both mTLS and read permission from the calling service. Change its certificate and read permission separately to see where each request stops."],
    path: ["certificate", "mtls", "service", "authz"],
    terms: ["zero-trust", "user-identity", "service", "least-privilege", "http", "https", "cookie", "tls", "mtls", "certificate", "ca", "forward-proxy", "reverse-proxy"]
  },
  {
    title: ["AI Agents & MCP", "AI agents and MCP delegation"],
    question: ["用户的权限、Delegation 和 Tool 权限如何共同限制 AI Agent？", "How do user permissions, delegation and tool permissions constrain an AI agent?"],
    topics: [
      ["区分发起委托的用户、执行任务的 Agent 和提供工具的 MCP Server", "Distinguish the delegating user, the acting agent and the MCP server that provides tools"],
      ["应用第 2 课的 OAuth 2.0，区分 Access Token 的 Audience、委托的 Scope 和 Tool 的调用权限", "Apply OAuth 2.0 from lesson 2 to distinguish token audience, delegated scope and tool permissions"],
      ["理解额外审批如何限定可执行的操作及其目标", "Explain how an additional approval can constrain an action and its target"]
    ],
    experiment: ["假设用户有权发布月报，团队还要求逐版审批。先让 Agent 成功发布第 4 版，再分别收紧 Scope、禁用发布工具、改用第 3 版的审批，比较拒绝原因。", "Assume a user may publish reports and the team requires approval for each version. Let the agent publish version 4, then separately narrow the scope, disable the tool or use approval for version 3. Compare the reasons for denial."],
    path: ["agent", "delegation", "authz", "tool", "mcp"],
    terms: ["agent", "mcp", "delegation", "scope"]
  },
  {
    title: ["Encryption & Key Rotation", "Encryption, secrets and key rotation"],
    question: ["Envelope Encryption 中，Key Rotation 如何影响已有数据的解密？", "How does key rotation affect decryption of existing data in envelope encryption?"],
    topics: [
      ["区分服务访问 KMS 时使用的凭据和加密数据所用的 DEK", "Distinguish credentials for accessing a KMS from data encryption keys"],
      ["解释 KEK 如何封装 DEK，以及重新封装与重新加密数据的区别", "Explain how a KEK wraps a DEK and how rewrapping differs from re-encrypting data"],
      ["理解停用旧版 KEK 前为何要检查历史数据和备份的密钥依赖", "Explain why retiring a KEK requires checking key dependencies in older data and backups"]
    ],
    experiment: ["假设新文件已改用新版 KEK 封装 DEK，但一份备份仍依赖旧版 KEK。模拟恢复这份备份，判断停用旧版前还需完成哪些工作。", "Assume new files use a new KEK to wrap their data keys while one backup still depends on the old KEK. Simulate a restore and determine what remains before retirement."],
    path: ["kms", "kek", "dek", "data"],
    terms: ["kms", "kek", "dek", "rotation"]
  },
  {
    title: ["DLP & Threat Detection", "Data loss prevention and threat detection"],
    question: ["DLP 和 Threat Detection 各自关注哪些风险，依赖哪些证据？", "Which risks do DLP and threat detection address, and what evidence does each rely on?"],
    topics: [
      ["解释 Data Classification 如何帮助 DLP 识别并保护 PII", "Explain how data classification helps DLP identify and protect PII"],
      ["区分可疑行为、配置缺陷和证据缺失", "Distinguish suspicious activity, configuration gaps and missing evidence"],
      ["理解 Trust Center 中 Scanner 的检查范围和证据时效如何影响 Finding 的解读", "Explain how scanner coverage and evidence freshness affect the interpretation of Trust Center findings"]
    ],
    experiment: ["假设团队只接受 24 小时内的 MFA 检查记录，并允许临时豁免。让记录从刚满 24 小时变成超时一秒，再加入限时豁免，比较风险判定和 Finding 发布结果。", "Assume a team accepts MFA evidence up to 24 hours old and allows temporary exceptions. Age a record from exactly 24 hours to one second past the cutoff, then add an exception. Compare risk assessment and publication of findings."],
    path: ["dlp", "pii", "classification", "data"],
    terms: ["pii", "dlp", "scanner", "finding", "audit"]
  },
  {
    title: ["Snowflake Data Access", "Snowflake architecture and data access"],
    question: ["Snowflake 如何分别控制计算资源的使用和数据访问？", "How does Snowflake control access to compute resources and data?"],
    topics: [
      ["区分 Cloud Services、Virtual Warehouse 和 Storage 的职责", "Explain the responsibilities of cloud services, virtual warehouses and storage"],
      ["理解 Role 与 Warehouse、Database、Schema 和 Table 的权限关系", "Explain how roles carry privileges on warehouses, databases, schemas and tables"],
      ["区分 Warehouse 的 USAGE 权限和 Table 的 SELECT 权限", "Distinguish USAGE on a warehouse from SELECT on a table"]
    ],
    experiment: ["假设读取订单表需要使用 Warehouse，且 Database 和 Schema 的 USAGE 权限已具备。保持表的 SELECT 权限不变，调整 Warehouse 的 USAGE 权限和当前启用的 Role，比较查询结果。", "Assume reading an orders table requires a warehouse and database and schema USAGE are already granted. Keep table SELECT fixed, then vary warehouse USAGE and the active role. Compare the query results."],
    path: ["snowflake", "rbac", "role", "privilege", "authz"],
    terms: ["snowflake", "data", "trust-center", "privilege"]
  }
];

// Insert supplements in reading order without renumbering the main lessons or their URLs.
window.lessonCatalog = new Map();
window.syllabus.forEach((lesson, index) => {
  window.lessonCatalog.set(index + 1, lesson);
  for (const child of lesson.sublessons || []) window.lessonCatalog.set(child.number, child);
});

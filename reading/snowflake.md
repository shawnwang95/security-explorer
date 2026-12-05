# Snowflake 身份与数据安全工程阅读

下面的阅读顺序对应 Snowflake「Senior Software Engineer – Identity, Data Security and Trust」公开职责。先从一个产品行为入手，找出系统依赖的证据，再用仓库里的实验改变其中一个条件。[职位说明](https://jobs.ashbyhq.com/snowflake/5f731aa9-26a6-4760-8941-9f4aff96864d)

如果只读三份，先读 **Agent 会话的权限上限**、**Trust Center 扩展接口**、**密钥轮换的图 2 和图 3**。读完分别画出一次授权判定、一条检测结果的生命周期，以及一份旧备份的解密依赖。

## Agent 身份、MCP 与委托权限

- **看安全产品团队如何定义问题。** Luis Leon 和 Snowflake 安全产品管理总监 Nitika Gupta 共同讨论了独立的 Agent 身份、代理用户行事时的授权边界和运行时策略。画一条审计记录，分别标明谁授权、谁执行，以及能够佐证这两个身份的信号。[The Agentic Reckoning](https://www.snowflake.com/en/blog/engineering/agent-identity-enterprise-ai-security/)
- **看一次会话如何收窄权限。** Luis Leon 在 2026 年 10 月的工程博客里给了 Restricted Session Scope 的完整例子。管理员可以限定写入范围，用户还可以为单次会话选择更窄的范围。假设用户能写生产库和沙箱，管理员只允许写沙箱，当前会话又选择只读，最终哪些写入可以通过？再对照查询历史里的用户和 Agent 归属字段。[Control What AI Agents Can Do in Your Snowflake Sessions](https://www.snowflake.com/en/blog/engineering/control-what-ai-agents-can-do-in-your-snowflake-sessions/) · [OAuth token exchange for agent delegation](https://docs.snowflake.com/en/user-guide/oauth-token-exchange)
- **看 MCP 工具发现和执行分别检查什么。** 用户能列出一个工具，调用却被拒绝。沿着服务器的 `USAGE` 权限和底层对象的权限各查一次，再对照实验中的用户委托、助手配置和按版本审批。按版本审批是实验里的应用策略。[Snowflake-managed MCP server](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents-mcp) · [动手验证](https://shawnwang95.github.io/security-explorer/#agent)

## IAM、撤权与强认证迁移

- **分开画登录和供应账号的流程。** 选择一位通过 SSO 登录的分析师。画出 IdP 如何验证登录、SCIM 如何同步组成员，再画出角色如何继承表权限。现在把用户从组里移除。若另一区域还没收到更新，查询服务凭什么决定是否读表？仓库的 Python 练习可以重放重复和乱序的账号快照。[Snowflake SCIM support](https://docs.snowflake.com/en/user-guide/scim-intro) · [Overview of Access Control](https://docs.snowflake.com/en/user-guide/security-access-control-overview) · [重放练习](../exercises/replay_identity.py)
- **看安全策略如何迁移到存量账户。** Strong Authentication Hub 的扫描器会找出曾用密码单因素登录的用户，也会找出平时使用 OAuth、却仍保留未受 MFA 保护的有效密码的用户。设计迁移仪表盘时，把“过去用了什么”和“现在还能用什么”各列一项指标。对于非交互式服务账号，再画出云工作负载凭证如何映射到 Snowflake 服务用户。[The New Strong Authentication Hub](https://www.snowflake.com/en/blog/engineering/streamlining-transition-mandatory-mfa-strong-authentication-hub/) · [Workload identity federation](https://docs.snowflake.com/en/user-guide/workload-identity-federation)

## Trust Center、检测器与响应

- **先读扩展接口。** Snowflake 用 Native App 打包扩展扫描器，扫描过程需要按约定返回风险标识、严重程度和受影响实体等信息。分别测试三种结果，包括扫描成功且未发现风险、扫描失败，以及扫描成功但输入观测过期。你的平台应该给值班人员显示什么？实验用 SQL 实现了第三种情形的处理。[Using Trust Center extensions](https://docs.snowflake.com/en/user-guide/trust-center/trust-center-extensions) · [SQL 检测练习](../exercises/posture.sql)
- **再读检测团队如何上线一条规则。** Snowflake Threat Detection 的 Haider Dost、Tammy Truong 和 Michele Freschi 介绍了历史回放、实时测试队列，以及与事件响应团队商定验收条件的过程。假设一条新规则每天额外发出 30 条告警，你要看哪些样本和指标，才会同意让它进入值班队列？这篇记录的是公司内部检测团队的实践。[Detection Development Lifecycle](https://medium.com/snowflake/detection-development-lifecycle-af166fffb3bc)
- **从发现走到修复。** Trust Center 与 Cortex Code 的产品文章展示了从违规记录到修复 SQL、人工审阅和执行的流程。为“收回某个角色权限”的修复制定执行前检查，并说明如何验证依赖该角色的服务仍然可用。对于涉及 PII 的发现，另看分类文档中的抽样、标签建议和人工复核，考虑审核人需要看到多少原始数据。[Scaling Trust with Agentic AI](https://www.snowflake.com/en/blog/engineering/ai-security-remediation-trust-center/) · [Sensitive data classification](https://docs.snowflake.com/en/user-guide/classify-ui-trust-center)

## 密钥基础设施与网络边界

- **沿旧文件追一次密钥。** Martin Hentschel 和 Peter Povinec 在 2015 年的架构文章里画出了文件密钥、表密钥和上层密钥的关系。看图 2，再看图 3。新写入已经使用新版本，旧文件何时才摆脱旧材料？带着这个区别读当前产品文档，再在实验中加入一份仍处于保留期的备份。[Encryption Key Management in Snowflake](https://www.snowflake.com/en/blog/encryption-key-management-in-snowflake/) · [当前密钥管理文档](https://docs.snowflake.com/en/user-guide/security-encryption-manage) · [密钥轮换实验](https://shawnwang95.github.io/security-explorer/#keys)
- **从合作方防火墙看多云出口。** Snowflake Staff Software Engineer Niranjan Sharma 与 Principal Product Manager Bhanu Prakash 解释了客户如何取得 Snowflake 公网出口地址范围和生效时间。演练一次允许列表更新。如果一处配置没有及时刷新，监控用什么证据区分网络阻断与应用层认证失败？[Snowflake Egress IPs](https://www.snowflake.com/en/blog/engineering/snowflake-egress-ips/)

这里按公开署名注明了作者与职务。与岗位的关联来自 JD 列出的技术职责。具体面试小组的产品归属未公开。实验中的区域副本、月报审批和样例数据都是用于检验设计取舍的教学模型。

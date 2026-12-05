# Security Explorer

Sam 已经通过 SSO 登录。管理员刚把他移出分析组，另一个区域的授权副本还停在一分钟前。此时他查询销售月报，服务应该拒绝、回源确认，还是告诉调用方稍后重试？

[打开身份同步实验](https://shawnwang95.github.io/security-explorer/#identity)，先让主库不可用，再让副本追上最新版本。两次请求都没有返回数据，展开判定记录，看看值班人员该处理哪一次。

## 四个数据平台安全问题

| 场景 | 动手检验 |
| --- | --- |
| [身份同步与撤权](https://shawnwang95.github.io/security-explorer/#identity) | 登录会话仍然有效时，服务端怎样确认用户仍有表的读取权限？ |
| [MCP 代理授权](https://shawnwang95.github.io/security-explorer/#agent) | 用户有发布权，助手也启用了发布工具。如果管理员只批准了上一版月报，本次调用能通过吗？ |
| [密钥轮换](https://shawnwang95.github.io/security-explorer/#keys) | 新写入已经使用 v2。备用区域还有一个旧副本，恢复服务能否放弃 v1 的解封权限？ |
| [账号安全态势](https://shawnwang95.github.io/security-explorer/#posture) | 一个管理员上次被观测到未注册 MFA 是 24 小时前。再过一秒，扫描器还能发布相同的判断吗？ |

每个实验都能修改条件、检查决策过程和运行回归用例。直接用浏览器打开 [docs/index.html](docs/index.html) 即可离线使用，中英文共用同一组输入。基础练习还有[文档授权](https://shawnwang95.github.io/security-explorer/#access)、[制品发布](https://shawnwang95.github.io/security-explorer/#release)和[审计日志](https://shawnwang95.github.io/security-explorer/#audit)。

## 看实际产品怎样解决这些问题

从 Snowflake 的 Restricted Session Scopes、Trust Center 扩展接口和密钥层级图开始。每份材料都配有一个设计问题，可以与实验里的决策对照。[Snowflake 工程文章与产品阅读指南](reading/snowflake.md)

## 在代码里验证

**Python · 重放身份事件。** 在仓库根目录运行下面的命令，观察撤权生效后，旧版本晚到、同一事件重复投递，以及另一个租户出现同名账号时的结果。试着加入一条同版本但角色不同的快照，检查哪一份状态生效。[实现](exercises/replay_identity.py) · [测试](test/test_replay_identity.py)

```sh
python3 exercises/replay_identity.py
python3 -m unittest discover -s test -p 'test_*.py'
```

**SQL · 实现租户隔离的 MFA 检测。** 用 SQLite 在内存中运行查询，先看缺失观测，再把扫描时钟拨快一秒，比较哪些账号的结果发生了变化。查询末尾给出了默认场景的预期结果。[样例数据与查询](exercises/posture.sql)

```sh
sqlite3 -header -column :memory: < exercises/posture.sql
```

在仓库根目录运行 `node --test` 可检查所有浏览器实验的回归用例。

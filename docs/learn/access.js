(() => {
  const state = {role:true, match:false, phase:0, authority:true};

  function decision({role,match}) {
    return {rbac:role, abac:match, allowed:role && match};
  }

  // The example's service receives a trusted minimum version after provisioning.
  // Its local reader may consult the authority but must not trust a stale grant.
  function revocation({phase,authority}) {
    const removed = phase >= 1, accepted = phase >= 2, copied = phase >= 3;
    const stale = accepted && !copied;
    return {
      removed, accepted, copied, stale,
      result: !removed ? "allow" : !accepted ? "pending" :
        stale ? (authority ? "fresh" : "retry") : "deny"
    };
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {decision,revocation};
    return;
  }

  const icons = {
    role:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 3 .8m2 3 2 2 5-6"/>',
    attr:'<path d="M3 3h9l10 10-9 9L3 12Z"/><circle cx="8" cy="8" r="1.3"/>',
    lock:'<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v3"/>',
    store:'<ellipse cx="12" cy="5" rx="9" ry="3.5"/><path d="M3 5v14a9 3.5 0 0 0 18 0V5M3 12a9 3.5 0 0 0 18 0"/>',
    group:'<circle cx="9" cy="7" r="3.5"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v2"/>'
  };
  const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
  const term = (key,name) => `<a href="#graph/${key}">${name}</a>`;
  window.renderAccess = (main,t) => {
    const lane = (key,heading,yes,no,model,iconName) =>
      `<label class="az-choice az-${key}"><span>${heading}</span>
        <select id="az-${key}"><option value="yes">${yes}</option><option value="no">${no}</option></select>
      </label>
      <i class="az-wire az-${key}"></i>
      <div class="az-box az-${key}" id="az-${model}">${icon(iconName)}<div><b>${model}</b><span></span></div></div>`;
    const stages = [
      t("移除前","Before removal"),t("移出 Group","Group updated"),
      t("应用收到变更","App updated"),t("副本同步完成","Replica updated")
    ];
    const store = (id,title,img) => `<div class="az-box" id="az-${id}">${icon(img)}<b>${title}</b><span></span></div>`;
    main.innerHTML = `
      <div class="eyebrow">${t("第 03 课","Lesson 03")}　/　Authorization</div>
      <h1>${t("RBAC 和 ABAC 分别看什么？","How do RBAC and ABAC decide access?")}</h1>
      <p class="lead">${t("身份已确认后，系统要判断谁能对哪个资源执行什么操作。两种常见的授权模型，区别在于判断依据。","Once identity is established, the system decides who can do what to a resource. Two common models use different evidence.")}</p>
      <div class="az-pair" data-reading>
        <div><h2>${term("rbac","RBAC")} · ${t("基于角色","Role-based access control")}</h2>
          <p>${t("看当前启用的 "+term("role","Role")+"（角色）拥有哪些 "+term("privilege","Privilege")+"（操作权限）。Role 把一组权限组织在一起，用户通过 Role 获得权限。","Check the privileges granted through active "+term("role","roles")+". Each role bundles "+term("privilege","privileges")+" that permit actions on resources.")}</p></div>
        <div><h2>${term("abac","ABAC")} · ${t("基于属性","Attribute-based access control")}</h2>
          <p>${t("看 "+term("attribute","Attribute")+"（属性）是否满足 "+term("policy","Policy")+"（访问规则）。属性可以描述请求者、目标资源、操作或请求发生时的环境。","Evaluate "+term("attribute","attributes")+" against a "+term("policy","policy")+". Attributes can describe the requester, resource, action or environment.")}</p></div>
      </div>

      <section class="surface az-example" data-reading>
        <h2>${t("实验一 · 有读取权限，为什么还会被拒绝？","Experiment 1 · Why might a read grant be insufficient?")}</h2>
        <p>${t("假设读取报表要同时满足两个条件。Role 授予读取权限，且报表属于用户所在部门。这里把两种模型组合使用。","Assume a report read requires both a role with read permission and a match between the user’s and report’s departments. This policy combines the two models.")}</p>
        <div class="az-flow" data-reading>
          ${lane("role",t("Role 的权限","Role grants"),t("允许读取","Read granted"),t("没有读取权限","Read missing"),"RBAC","role")}
          ${lane("match",t("用户与报表的部门","User and report departments"),t("同一部门","Same department"),t("不同部门","Different departments"),"ABAC","attr")}
          <div class="az-merge" aria-hidden="true"></div>
          <div class="az-box" id="az-final">${icon("lock")}<b>Authorization</b><small>${t("两项都要通过","Both required")}</small><span></span></div>
        </div>
        <div class="az-result" id="az-reason" role="status"></div>
      </section>

      <section class="az-sync" data-reading>
        <h2>${t("SCIM 和权限判断有什么关系？","How does SCIM affect authorization?")}</h2>
        <p>${t(term("group","Group")+" 是用户的集合，Role 是权限的集合。系统可以把两者关联起来，让 Group 成员获得对应的 Role。","A "+term("group","group")+" collects users. A role collects privileges. A system can map a group to a role so its members receive those privileges.")}</p>
        <p>${t(term("scim","SCIM")+" 是跨系统管理用户和 Group 的标准协议。身份提供方 IdP 通过它把成员变更同步给应用。应用更新 Role 分配，再用最新的权限做 Authorization。","The "+term("scim","SCIM")+" protocol manages users and groups across systems. An IdP can send membership changes to an application. The application updates role assignments and uses the resulting access data for authorization.")}</p>
        <p>${t(term("revocation","Revocation")+" 指撤销之前授予的访问权。登录 Session 可能仍有效，权限的变化何时生效，取决于授权系统何时看到并采用新状态。",term("revocation","Revocation")+" withdraws previously granted access. A session can remain valid. Enforcement depends on when the authorization system sees and applies the change.")}</p>
      </section>
      <section class="surface az-example" data-reading>
        <h2>${t("实验二 · 沿时间线追踪一次撤权","Experiment 2 · Follow a revocation over time")}</h2>
        <p>${t("独立实验。假设用户已登录，只有一个 Group 能授予读取权限，其他条件都满足。应用的权限库把变更复制到另一区域的 "+term("replica","Replica")+"（副本）。","This experiment stands alone. Assume the user is signed in, one group is the only path to read access and other requirements pass. The application copies grants to a regional "+term("replica","replica")+".")}</p>
        <div class="az-stores" data-reading>
          ${store("idp","IdP","group")}
          <div class="az-bridge" id="az-scim"><span>SCIM</span><i class="az-wire"></i></div>
          ${store("source",t("应用权限库","Access store"),"store")}
          <div class="az-bridge" id="az-copy"><span>${t("跨区域复制","Replication")}</span><i class="az-wire"></i></div>
          ${store("replica","Replica","store")}
        </div>
        <div class="az-timeline" data-reading>
          <input type="range" min="0" max="3" value="${state.phase}" id="az-phase" aria-label="${t("撤权进度","Revocation timeline")}">
          <div>${stages.map((s,i)=>`<button type="button" data-phase="${i}">${s}</button>`).join("")}</div>
        </div>
        <label id="az-refresh" hidden><input type="checkbox" id="az-source" ${state.authority?"checked":""}> ${t("可以回源读取最新权限","Latest grants available from the source")}</label>
        <div class="az-result" id="az-outcome" role="status" aria-atomic="true"></div>
        <p class="note">${t("本实验假设应用收到变更后，查询服务能获知所需的最低版本。若副本太旧且无法回源，就暂缓访问。这是本实验的设计选择，SCIM 本身不规定副本策略。","Here the query service learns the minimum required version once the app receives a change. It defers access if the replica is stale and the source is unavailable. This is a design choice outside the SCIM protocol.")}</p>
      </section>
      <footer>
        <a href="https://csrc.nist.gov/projects/role-based-access-control/faqs">NIST · RBAC ↗</a>
        <a href="https://csrc.nist.gov/pubs/sp/800/162/upd2/final">NIST · ABAC ↗</a>
        <a href="https://www.rfc-editor.org/rfc/rfc7644.html#section-3.5.2.2">RFC 7644 · SCIM ↗</a>
        <a href="https://docs.snowflake.com/en/user-guide/scim-intro">Snowflake · SCIM ↗</a>
      </footer>`;
    const get = id => main.querySelector("#az-"+id);
    function mark(id,pass,text) {
      get(id).dataset.state = pass?"pass":"fail";
      get(id).querySelector("span").textContent = text;
    }
    function update() {
      const {rbac,abac,allowed}=decision(state);
      mark("RBAC",rbac,rbac?t("有读取权限","Read granted"):t("无读取权限","No read grant"));
      mark("ABAC",abac,abac?t("属性匹配","Match"):t("属性不匹配","Mismatch"));
      mark("final",allowed,allowed?t("允许读取","Allow read"):t("拒绝读取","Deny read"));
      const result=get("reason");
      result.dataset.state=allowed?"pass":"fail";
      result.textContent = allowed ? t("允许。Role 授予读取权限，报表也属于用户所在部门。","Allowed. The role grants read access and the departments match.") :
        rbac ? t("拒绝。仅检查 RBAC 会允许读取，但 ABAC 还要求两个部门一致。","Denied. RBAC alone would allow the read. The ABAC rule also requires a department match.") :
        abac ? t("拒绝。部门匹配，但这条规则还要求 Role 授予读取权限。","Denied. A matching department cannot supply the missing role grant.") :
        t("拒绝。Role 没有读取权限，部门也不匹配。只改变一项还不够。","Denied. Both the read grant and the department match are missing. Changing only one will not suffice.");
      window.annotateTerms(result);
    }

    function advance() {
      const {removed,accepted,copied,stale,result}=revocation(state);
      mark("idp",!removed,removed?t("已移出 Group","Membership removed"):t("仍在 Group","Still a member"));
      mark("source",!accepted,accepted?t("新版本 · 无 Role","New · No role"):t("旧版本 · 有 Role","Original · Has role"));
      mark("replica",!copied,copied?t("新版本 · 无 Role","New · No role"):t("旧版本 · 有 Role","Original · Has role"));
      get("scim").classList.toggle("az-wait",removed&&!accepted);
      get("copy").classList.toggle("az-wait",stale);
      get("refresh").hidden=!stale;
      get("phase").setAttribute("aria-valuetext",stages[state.phase]);
      main.querySelectorAll("[data-phase]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.phase)===state.phase)));
      const descriptions = {
        allow:t("允许读取。三个系统都保留着这条授权。","Allowed. Membership and grant data agree across all three systems."),
        pending:t("应用仍可能允许读取。IdP 已经移除成员，但 SCIM 变更还没有到达应用。","The app can still allow access. The IdP removed the membership, but the SCIM change has not reached the app."),
        fresh:t("拒绝读取。Replica 还在旧版本。查询服务回源读取新版本，确认 Role 已被撤销。","Denied. The replica is stale. A fresh read from the source confirms the revoked role."),
        retry:t("暂缓访问。Replica 版本过旧，又无法回源。服务暂时无法判断最新权限，需要重试。","Deferred. The replica is stale and the source is unavailable. The service needs a fresh decision before granting access."),
        deny:t("拒绝读取。Replica 已收到变更，本地就能确认已撤权，即使登录 Session 还有效。","Denied. The replica now confirms revocation locally, even with an active session.")
      };
      get("outcome").dataset.state=result==="allow"?"pass":result==="pending"||result==="retry"?"wait":"fail";
      get("outcome").textContent=descriptions[result];
      window.annotateTerms(get("outcome"));
    }
    for(const key of ["role","match"]) {
      get(key).value = state[key]?"yes":"no";
      get(key).onchange=e=>{state[key]=e.target.value==="yes";update();};
    }
    get("phase").oninput=e=>{state.phase=Number(e.target.value);advance();};
    main.querySelectorAll("[data-phase]").forEach(b=>b.onclick=()=>{
      get("phase").value=b.dataset.phase;
      state.phase=Number(b.dataset.phase);
      advance();
    });
    get("refresh").querySelector("input").onchange=e=>{state.authority=e.target.checked;advance();};
    update();
    advance();
  };
})();

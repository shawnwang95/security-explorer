(() => {
  const labs = window.securityLabs;
  const byId = id => document.getElementById(id);
  const values = {};
  const suites = {};
  for (const [id, lab] of Object.entries(labs)) values[id] = { ...lab.defaults };

  let english = false;
  try { english = localStorage.getItem("security-explorer.language") === "en"; } catch {}
  const translate = pair => pair[english ? 1 : 0];
  const statuses = { pass: ["通过", "Passed"], fail: ["未通过", "Failed"], skip: ["已跳过", "Skipped"] };
  const current = () => {
    const id = location.hash.slice(1);
    return Object.hasOwn(labs, id) ? id : "access";
  };

  function element(tag, content) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function renderResults() {
    const id = current();
    const lab = labs[id];
    const result = lab.evaluate(values[id]);
    const verdict = byId("verdict");
    verdict.textContent = translate(result.verdict);
    verdict.dataset.allow = result.allow;
    const trace = result.steps.map(step => {
      const item = element("li");
      item.dataset.status = step.status;
      const status = element("span", translate(statuses[step.status]) + " · ");
      status.className = "visually-hidden";
      item.append(status, element("strong", translate(step.label)), element("p", translate(step.detail)));
      return item;
    });
    byId("trace").replaceChildren(...trace);
    byId("evidence").textContent = result.evidence;
    Array.from(byId("case-list").children).forEach((button, index) => {
      const sample = lab.cases[index];
      const matches = lab.controls.every(({ id: key }) => sample.values[key] === values[id][key]);
      button.setAttribute("aria-pressed", String(matches));
    });
  }

  function renderSuite() {
    const failed = suites[current()];
    const target = byId("suite-result");
    if (!failed) {
      target.textContent = "";
    } else if (failed.length) {
      const names = failed.map(sample => translate(sample.label)).join(english ? ", " : "、");
      target.textContent = translate(["结果与预期不符的用例", "Unexpected results"]) + " · " + names;
    } else {
      const count = labs[current()].cases.length;
      target.textContent = translate([`全部 ${count} 个用例均符合预期。`, `All ${count} cases matched their expected decisions.`]);
    }
  }

  function renderLab() {
    const id = current();
    const lab = labs[id];
    document.documentElement.lang = english ? "en" : "zh-CN";
    document.title = translate(lab.title) + " · Security Explorer";
    const copy = {
      question: lab.question, context: lab.context, "try-text": lab.exercise,
      conditions: ["输入条件", "Inputs"], "try-title": ["动手试试", "Try it"],
      "trace-title": ["决策过程", "Decision trace"], "evidence-title": ["查看判定记录", "Inspect the record"],
      "cases-title": ["回归用例", "Regression cases"], run: ["运行全部用例", "Run all cases"],
      "cases-hint": ["选择一个用例载入它的输入条件。", "Select a case to load its inputs."],
      "ref-label": ["延伸阅读", "Further reading"]
    };
    for (const [key, pair] of Object.entries(copy)) byId(key).textContent = translate(pair);
    byId("locale").textContent = english ? "中文" : "English";
    byId("locale").lang = english ? "zh-CN" : "en";

    const nav = byId("labs");
    nav.setAttribute("aria-label", translate(["选择实验", "Choose a lab"]));
    for (const link of nav.children) {
      link.lastChild.textContent = translate(labs[link.hash.slice(1)].title);
      if (link.hash === "#" + id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }

    const fields = lab.controls.map(control => {
      const label = element("label", translate(control.label));
      const select = element("select");
      select.name = control.id;
      for (const option of control.options) select.add(new Option(translate(option.label), option.value));
      select.value = values[id][control.id];
      select.addEventListener("change", () => {
        values[id][control.id] = select.value;
        renderResults();
      });
      label.append(select);
      return label;
    });
    byId("fields").replaceChildren(...fields);
    const buttons = lab.cases.map(sample => {
      const button = element("button", translate(sample.label));
      button.type = "button";
      button.addEventListener("click", () => {
        Object.assign(values[id], sample.values);
        for (const select of byId("fields").querySelectorAll("select")) select.value = values[id][select.name];
        renderResults();
      });
      return button;
    });
    byId("case-list").replaceChildren(...buttons);
    byId("ref").textContent = lab.source.label + " ↗";
    byId("ref").href = lab.source.url;
    renderResults();
    renderSuite();
  }

  for (const [id, lab] of Object.entries(labs)) {
    const link = element("a");
    link.href = "#" + id;
    const icon = element("i");
    icon.className = "nav-icon icon-" + id;
    icon.setAttribute("aria-hidden", "true");
    link.append(icon, element("span", translate(lab.title)));
    byId("labs").append(link);
  }
  byId("locale").addEventListener("click", () => {
    english = !english;
    try { localStorage.setItem("security-explorer.language", english ? "en" : "zh"); } catch {}
    renderLab();
  });
  byId("run").addEventListener("click", () => {
    const id = current();
    const lab = labs[id];
    suites[id] = lab.cases.filter(sample => lab.evaluate(sample.values).allow !== sample.allow);
    renderSuite();
  });
  window.addEventListener("hashchange", renderLab);
  renderLab();
})();

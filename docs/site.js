(() => {
  const labs = window.securityLabs;
  const byId = id => document.getElementById(id);
  const values = {};
  const suites = {};
  for (const [id, lab] of Object.entries(labs)) values[id] = { ...lab.defaults };
  const exercises = {
    identity: { file: "replay_identity.py", label: ["用 Python 重放身份事件 ↗", "Replay identity events in Python ↗"] },
    posture: { file: "posture.sql", label: ["运行 SQL 检测器 ↗", "Run the SQL detector ↗"] }
  };
  const postureTones = { healthy: "positive", finding: "negative", unknown: "caution", out_of_scope: "neutral" };

  let english = false;
  try { english = localStorage.getItem("security-explorer.language") === "en"; } catch {}
  const translate = pair => pair[english ? 1 : 0];
  const statuses = { pass: ["通过", "Passed"], fail: ["未通过", "Failed"], skip: ["已跳过", "Skipped"] };
  const current = () => {
    const id = location.hash.slice(1).split("/")[0];
    return Object.hasOwn(labs, id) ? id : "briefing";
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
    window.renderLabDiagram({
      id, lab, values: values[id], result, translate,
      study: location.hash === "#" + id + "/design",
      setValue(key, value) {
        values[id][key] = value;
        byId("fields").querySelector('[name="' + key + '"]').value = value;
        renderResults();
      }
    });
    const verdict = byId("verdict");
    verdict.textContent = translate(result.verdict);
    verdict.dataset.allow = result.allow;
    verdict.dataset.tone = id === "posture" ? postureTones[result.outcome] : result.allow ? "positive" : "negative";
    const traceRoot = byId("trace");
    traceRoot.classList.toggle("detector-trace", id === "posture");
    const stepStatuses = id === "posture"
      ? { pass: ["条件成立", "Condition met"], fail: ["条件不成立", "Condition unmet"], skip: statuses.skip }
      : statuses;
    const trace = result.steps.map(step => {
      const item = element("li");
      item.dataset.status = step.status;
      const status = element("span", translate(stepStatuses[step.status]) + " · ");
      status.className = "visually-hidden";
      item.append(status, element("strong", translate(step.label)), element("p", translate(step.detail)));
      return item;
    });
    traceRoot.replaceChildren(...trace);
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
    const briefing = id === "briefing";
    byId("briefing").hidden = !briefing;
    byId("lab-page").hidden = briefing;
    document.title = (briefing ? translate(["技术 HR 初筛", "Technical HR screen"]) : translate(lab.title)) + " · Security Explorer";
    const copy = {
      conditions: ["输入条件", "Inputs"], "try-title": ["动手试试", "Try it"],
      "trace-title": ["决策过程", "Decision trace"], "evidence-title": ["查看判定记录", "Inspect the record"],
      "cases-title": ["验证安全规则", "Test the policy"], run: ["运行全部用例", "Run all cases"],
      "cases-hint": ["每个用例都有固定的输入和预期结果。点选用例查看判定过程。修改规则后，运行全部用例，检查原先通过的测试是否仍然通过。", "Each case has inputs and an expected decision. Select one to inspect the decision. After changing a rule, run all cases to check for regressions."],
      "ref-label": ["延伸阅读", "Further reading"], "foundation-title": ["基础实验", "Foundations"],
      "engineering-reading": ["Snowflake 工程阅读", "Snowflake engineering reading"]
    };
    for (const [key, pair] of Object.entries(copy)) byId(key).textContent = translate(pair);
    byId("locale").textContent = english ? "中文" : "English";
    byId("locale").lang = english ? "zh-CN" : "en";

    byId("labs").setAttribute("aria-label", translate(["数据平台安全实验", "Data platform security labs"]));
    for (const link of document.querySelectorAll("#labs a, #foundation-labs a")) {
      link.textContent = translate(labs[link.hash.slice(1)].title);
      if (link.hash === "#" + id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }

    if (briefing) {
      byId("brief-link").setAttribute("aria-current", "page");
      window.renderBriefing(translate);
      return;
    }
    byId("brief-link").removeAttribute("aria-current");
    byId("question").textContent = translate(lab.question);
    byId("context").textContent = translate(lab.context);
    byId("try-text").textContent = translate(lab.exercise);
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
    const exercise = exercises[id];
    const exerciseLink = byId("code-exercise");
    exerciseLink.hidden = !exercise;
    if (exercise) {
      exerciseLink.textContent = translate(exercise.label);
      exerciseLink.href = "https://github.com/shawnwang95/security-explorer/blob/main/exercises/" + exercise.file;
    } else {
      exerciseLink.removeAttribute("href");
      exerciseLink.textContent = "";
    }
    renderResults();
    renderSuite();
  }

  for (const [parent, items] of [
    ["labs", ["identity", "agent", "keys", "posture"]],
    ["foundation-labs", ["access", "release", "audit"]]
  ]) {
    for (const id of items) {
      const link = element("a");
      link.href = "#" + id;
      byId(parent).append(link);
    }
  }
  // Both translations render the same reading blocks in the same order. Anchor
  // to a block because translated paragraphs can wrap to different heights.
  function rememberReadingPosition() {
    const y = window.scrollY;
    if (y <= 0) return () => window.scrollTo(0, 0);
    if (y + window.innerHeight >= document.documentElement.scrollHeight - 1) {
      return () => window.scrollTo(0, document.documentElement.scrollHeight);
    }

    const page = byId(current() === "briefing" ? "briefing" : "lab-page");
    const readingBlocks = "h1, h2, h3, p, summary, dt, dd, blockquote, label, pre, .diagram-board, #case-list";
    const boundary = document.querySelector(".top").getBoundingClientRect().bottom;
    let nearest = Infinity;
    let index = -1;
    let offset = 0;
    let fractionRead = 0;
    page.querySelectorAll(readingBlocks).forEach((block, i) => {
      if (block.closest("details:not([open])") && !block.matches("summary")) return;
      const rect = block.getBoundingClientRect();
      if (!rect.height || rect.bottom <= boundary || rect.top >= window.innerHeight) return;
      const gap = Math.max(0, rect.top - boundary);
      if (gap < nearest) {
        nearest = gap;
        index = i;
        offset = Math.max(0, rect.top - boundary);
        fractionRead = Math.max(0, boundary - rect.top) / rect.height;
      }
    });

    return () => {
      const block = page.querySelectorAll(readingBlocks)[index];
      if (!block) { window.scrollTo(0, y); return; }
      const headerBottom = document.querySelector(".top").getBoundingClientRect().bottom;
      const rect = block.getBoundingClientRect();
      window.scrollBy(0, rect.top + fractionRead * rect.height - headerBottom - offset);
    };
  }

  byId("locale").addEventListener("click", () => {
    const restorePosition = rememberReadingPosition();
    english = !english;
    try { localStorage.setItem("security-explorer.language", english ? "en" : "zh"); } catch {}
    renderLab();
    // The sidebar and the expanded topic guide translate in a mutation observer.
    queueMicrotask(restorePosition);
  });
  byId("run").addEventListener("click", () => {
    const id = current();
    const lab = labs[id];
    suites[id] = lab.cases.filter(sample => {
      const result = lab.evaluate(sample.values);
      return result.allow !== sample.allow || (sample.outcome !== undefined && result.outcome !== sample.outcome);
    });
    renderSuite();
  });
  window.addEventListener("hashchange", event => {
    const previous = new URL(event.oldURL).hash.slice(1).split("/")[0];
    renderLab();
    if (previous !== current()) {
      byId(current() === "briefing" ? "briefing-title" : "question").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  });
  renderLab();
})();

(() => {
  const $ = id => document.getElementById(id);
  const t = (zh, en) => document.documentElement.lang === "en" ? en : zh;
  const tr = pair => t(...pair);
  const num = n => String(n).padStart(2, "0");
  const {nodes, edges} = window.termMap;
  const terms = new Map(nodes.map(d => [d.id,d]));
  const name = id => terms.get(id).en;
  const catalog = window.lessonCatalog;
  const mainCount = window.syllabus.length;
  const extraCount = catalog.size - mainCount;
  const storageKey = "security-explorer.understood.v1";
  let known = new Set();
  try { known = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]").filter(id => terms.has(id))); } catch {}
  const progress = n => {
    const all = nodes.filter(d => !n || d.lesson === n);
    return [all.filter(d => known.has(d.id)).length, all.length];
  };
  const pages = {
    courses: [$("courses-view")],
    lesson: [$("lesson-view")],
    projects: [$("projects-view"),["联系项目","Projects"]],
    graph: [$("graph-view"),["知识图谱","Knowledge graph"]],
    bank: [$("bank-view"),["面试题库","Interview Q&A"]]
  };
  const tabs = [...document.querySelectorAll(".nav-tabs a")];
  // Project notes come only from the optional local preview.
  const localPreview = ["localhost","127.0.0.1"].includes(location.hostname);
  if (!localPreview) tabs.find(tab=>tab.dataset.view==="projects").hidden=true;
  const positions = {};
  let active, chapter = 2, category = "all", query = "";
  try {
    const last = Number(localStorage.getItem("security-explorer.lesson"));
    if (catalog.has(last)) chapter = last;
  } catch {}
  const lessons = {
    1:window.renderFoundations, 2:window.renderSignIn, 2.1:window.renderPKCE,
    3:window.renderAccess, 4:window.renderService
  };
  const openAnswers = new Set();
  const drafts = new Map();
  function shortPath(ids) {
    return ids.map((id,i) => {
      const link = `<a href="#graph/${id}">${name(id)}</a>`;
      if (!i) return link;
      const prev = ids[i-1];
      const edge = edges.find(e => e.from===prev && e.to===id || e.to===prev && e.from===id);
      const direction = edge.from === id ? "backward" : "forward";
      return `<span class="path-link ${direction}">${tr(edge.verb)}</span>` + link;
    }).join("");
  }
  const courseURL = n => (lessons[n] ? "#lesson/" : "#courses/")+n;
  function courseList() {
    return Array.from(catalog, ([n,item]) => {
      return `<a href="${courseURL(n)}" ${Number.isInteger(n)?"":'class="sublesson"'} ${n===chapter?'aria-current="true"':""}>
        <span>${num(n)}</span><b>${tr(item.title)}</b>
        <small>${lessons[n]?t("已开放","Live"):t("大纲","Outline")}</small></a>`;
    }).join("");
  }

  const picker = $("picker"), choose = $("choose"), options = $("lesson-options");
  function toggleLessons(show) {
    choose.setAttribute("aria-expanded",String(show));
    options.hidden = !show;
    if (!show) return;
    options.setAttribute("aria-label",t("选择课程","Choose a lesson"));
    options.innerHTML = `<div class="course-list">${courseList()}</div>
      <div class="picker-progress">${t(mainCount+" 节主课 + "+extraCount+" 节补充课",mainCount+" main lessons + "+extraCount+" supplement"+(extraCount===1?"":"s"))}
      <span>${t("已理解","Understood")} ${progress().join(" / ")} ${t("个术语","terms")}</span></div>`;
    window.annotateTerms(options);
  }
  choose.onclick = () => toggleLessons(options.hidden);
  picker.onkeydown = e => {
    if (e.key==="Escape" && !options.hidden) {
      toggleLessons(false);
      choose.focus({preventScroll:true});
    }
    if (e.key!=="ArrowDown" && e.key!=="ArrowUp") return;
    e.preventDefault();
    if (options.hidden) toggleLessons(true);
    const links = [...options.querySelectorAll("a")];
    const pos = links.indexOf(document.activeElement);
    const step = e.key==="ArrowDown" ? 1 : -1;
    const next = pos===-1 ? (step===1 ? 0 : links.length-1) : (pos+step+links.length)%links.length;
    links[next].focus();
  };
  function dismissPicker(e) {
    if (!options.hidden && !picker.contains(e.target)) toggleLessons(false);
  }
  document.addEventListener("pointerdown",dismissPicker);
  document.addEventListener("focusin",dismissPicker);
  let selectedFromMenu = false;
  options.onclick = e => {
    const link = e.target.closest("a");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    selectedFromMenu = true;
    toggleLessons(false);
    choose.focus({preventScroll:true});
    if (location.hash===link.hash) route();
    else location.hash=link.hash;
  };
  function outline() {
    const current = catalog.get(chapter);
    const root = pages.courses[0];
    root.innerHTML = `<article class="course-details">
          <div class="eyebrow">${t("第 "+num(chapter)+" 课","Lesson "+num(chapter))}　/　${tr(current.title)} · ${t("大纲","Outline")}</div>
          <h1>${tr(current.question)}</h1>
          <div class="path-line">${shortPath(current.path)}</div>

          <h2>${t("本课要弄清的关系","Relationships to understand")}</h2>
          <ul>${current.topics.map(x=>"<li>"+tr(x)+"</li>").join("")}</ul>
          <h2>${t("实验预告","Planned experiment")}</h2>
          <p>${tr(current.experiment)}</p>
          <h2>${t("本课在图谱中的位置","This lesson on the map")}</h2>
          <div class="topic-links">${nodes.filter(d=>d.lesson===chapter).map(d=>
            `<a href="#graph/${d.id}">${known.has(d.id)?"✓ ":""}${name(d.id)}</a>`).join("")}</div>
          <div class="course-foot"><a class="study-link" href="#graph/${current.terms[0]}">${t("先看知识图谱","Explore the concepts")} →</a>
          <span>${t("本课已理解","Understood here")} ${progress(chapter).join(" / ")}</span></div>
        </article>`;
    window.annotateTerms(root);
  }

  function questions() {
    const project = window.localExample;
    const screen = project?.screen || [];
    const rows = [...window.interviewQuestions,...screen];
    if (project?.reason && project.sample) rows[0] = {...rows[0],answer:[project.reason[0],project.sample]};
    return rows.map((item,i) => ({...item, id:"q"+i}));
  }
  function results() {
    const root = $("answer-list");
    const search = query.trim().toLowerCase();
    const rows = questions().filter(q =>
      (category === "all" || String(q.lesson)===category) &&
      [...q.question,...q.answer,q.project||""].join(" ").toLowerCase().includes(search));
    $("result-count").textContent = t(rows.length+" 道题",rows.length+" questions");
    root.replaceChildren();
    for(const n of [...catalog.keys(),0]) {
      const group = rows.filter(q=>q.lesson===n);
      if (!group.length) continue;
      const block = document.createElement("section");
      const heading = document.createElement("h2");
      heading.textContent = n ? num(n)+"　"+tr(catalog.get(n).title) : t("技术初筛与项目经历","Recruiter screen and projects");
      block.append(heading);
      for (const q of group) {
        const card = document.createElement("details");
        card.dataset.q = q.id;
        card.innerHTML = `<summary><span lang="en"></span><small></small></summary>
          <div class="answer"><p class="answer-context"></p>
          <blockquote lang="en"></blockquote><p class="answer-note"></p>
          <label>${t("我的 30 秒回答（当前页面暂存）","My 30-second answer (this page only)")}
          <textarea lang="en" rows="2" placeholder="In my project, …"></textarea></label></div>`;
        card.querySelector("summary span").textContent = q.question[1];
        card.querySelector("summary small").textContent = t(q.question[0],"");
        card.querySelector(".answer-context").textContent = q.project ? t("项目提示  ","Project  ")+q.project : t("英文参考回答","Sample answer");
        card.querySelector("blockquote").textContent = q.answer[1];
        card.querySelector(".answer-note").textContent = t(q.answer[0],"");
        const area = card.querySelector("textarea");
        area.value = drafts.get(q.id)||"";
        area.oninput = () => drafts.set(q.id,area.value);
        card.open = openAnswers.has(q.id);
        card.ontoggle = () => {
          if (!card.isConnected) return;
          if (card.open) openAnswers.add(q.id);
          else openAnswers.delete(q.id);
        };
        block.append(card);
      }
      root.append(block);
    }
    if (!rows.length) root.textContent = t("没有匹配的题目。试试其他关键词。","No matches. Try a different term.");
    window.annotateTerms(root);
  }
  function bank() {
    const root = pages.bank[0];
    root.innerHTML = `<div class="section-lead"><div><h1>${t("面试题库","Interview Q&A")}</h1>
      <p>${t("先用英文试答，再展开题目查看参考回答。题目按岗位和课程整理，供模拟练习。","Answer aloud, then open each practice question to compare with a sample.")}</p></div>
      <span id="result-count" role="status"></span></div>
      <div class="filters"><select aria-label="${t("选择题目分类","Filter questions")}" id="category">
      <option value="all">${t("全部分类","All topics")}</option>
      ${window.localExample?.screen?'<option value="0">'+t("技术初筛与项目经历","Recruiter screen and projects")+'</option>':""}
      ${Array.from(catalog,([n,c])=>'<option value="'+n+'">'+num(n)+"　"+tr(c.title)+'</option>').join("")}</select>
      <input type="search" id="q-search" aria-label="${t("搜索题库","Search questions")}" placeholder="${t("搜索问题或回答","Search questions or answers")}"></div>
      <div id="answer-list"></div>`;
    $("category").value = category;
    $("category").onchange = e => { category = e.target.value; results(); };
    $("q-search").value = query;
    $("q-search").oninput = e => { query = e.target.value; results(); };
    results();
  }
  const atlas = window.makeAtlas({root:$("graph-view"), tr, t, name, terms, known,
    save() {
      try { localStorage.setItem(storageKey, JSON.stringify([...known])); return true; }
      catch { return false; }
    }
  });
  function projects() {
    const root = pages.projects[0];
    const example = window.localExample;
    const expanded = root.querySelector("details")?.open;
    root.innerHTML = `<h1>${tr(pages.projects[1])}</h1>`;
    if (!example) {
      const hint = document.createElement("p");
      hint.textContent = t("当前没有载入本地项目案例。","No local project example loaded.");
      root.append(hint);
      return;
    }
    root.insertAdjacentHTML("beforeend",`<article class="surface">
      <a class="eyebrow" href="#lesson/1">${t("第 01 课","Lesson 01")}　/　${tr(catalog.get(1).title)} ↗</a>
      <h2></h2><p></p>
      <details><summary>${t("对照项目中的两项检查","Compare the two checks")}</summary><p></p></details>
      <div class="topic-links">${["webauthn","sso","oidc","authn","rbac","authz"].map(k=>
        `<a href="#graph/${k}">${name(k)} ↗</a>`).join("")}</div>
    </article>`);
    root.querySelector("h2").textContent = tr(example.name);
    root.querySelector("p").textContent = tr(example.body);
    root.querySelector("details p").textContent = tr(example.reason);
    root.querySelector("details").open = Boolean(expanded);
    window.annotateTerms(root);
  }

  // Keep the same question or paragraph under the pinned header when text reflows.
  function readingAnchor(root) {
    const selector = "[data-q],.course-details > *,#projects-view article,#kg-inspector,#lesson-view :is([data-reading],h1,h2,.lead,.f-flow,.f-result,.signin-board,.signin-result,.tokens dl,.token-route,.protocols,footer)";
    const bottom = document.querySelector("header").getBoundingClientRect().bottom;
    const list = [...root.querySelectorAll(selector)];
    let index = -1;
    for (const [i,el] of list.entries()) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= bottom || !rect.height) continue;
      if (index>=0 && rect.top>bottom) break;
      index=i;
    }
    const y = list[index]?.getBoundingClientRect().top;
    return () => {
      const item = root.querySelectorAll(selector)[index];
      if (item) window.scrollBy(0,item.getBoundingClientRect().top-y);
    };
  }
  function route(language=false) {
    const [view,param,end,step] = location.hash.slice(1).split("/");
    const auxiliary = ["projects","bank","graph"].includes(view);
    const requested = ["lesson","courses"].includes(view) && catalog.has(Number(param)) ? Number(param) : chapter;
    const key = auxiliary ? view : lessons[requested] ? "lesson" : "courses";
    const changed = active !== key;
    const previous = chapter;
    if (changed && active) positions[active] = window.scrollY;
    const restore = language && window.scrollY ? readingAnchor(pages[key][0]) : null;
    chapter = requested;
    if (!auxiliary) {
      try { localStorage.setItem("security-explorer.lesson",chapter); } catch {}
      if (!view) history.replaceState(null,"",courseURL(chapter));
    }
    toggleLessons(false);
    choose.querySelector("span").textContent=t("选课","Lessons");
    document.querySelector(".brand").href=courseURL(chapter);
    document.querySelector(".nav-tabs").setAttribute("aria-label",t("学习视图","Study views"));
    for (const [id,[root]] of Object.entries(pages)) root.hidden = id!==key;
    for (const tab of tabs) {
      const id = tab.dataset.view;
      tab.textContent = tr(pages[id][1]);
      if(id===key) tab.setAttribute("aria-current","page");
      else tab.removeAttribute("aria-current");
    }
    const title = tr(pages[key][1] || catalog.get(chapter).title);
    document.title = title + " · Security Explorer";
    active = key;
    if (key==="lesson") {
      lessons[chapter](pages.lesson[0],t,!language && (end==="flow" || chapter===2 && end==="network") ? Number(step) : undefined);
      window.annotateTerms(pages.lesson[0]);
    }
    if (key==="courses") outline();
    if (key==="projects") projects();
    if (key==="bank") bank();
    if (key==="graph") atlas.open(param,end,language);
    const section = key==="lesson" && end && document.getElementById((end==="cookies" ? "cookie" : end)+"-section");
    if (restore) restore();
    else if (!language && section && pages.lesson[0].contains(section)) {
      if (section.matches("details")) section.open=true;
      section.scrollIntoView({block:"start"});
    }
    else if (selectedFromMenu || previous!==chapter) window.scrollTo(0,0);
    else if (changed) window.scrollTo(0,positions[key] || 0);
    else if (key==="graph" && !language && window.scrollY>80) window.scrollTo(0,0);
    selectedFromMenu = false;
    const graphTab = tabs.find(tab=>tab.dataset.view==="graph");
    if (key==="graph") graphTab.href=atlas.link();
    else if (!auxiliary) graphTab.href="#graph/"+catalog.get(chapter).terms[0];
  }
  pages.lesson[0].addEventListener("click",e=>{
    const link = e.target.closest('a[href^="#lesson/"]');
    if (!link || link.hash!==location.hash || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // Revisit the same section even when its hash hasn't changed.
    e.preventDefault();
    route();
  });
  window.addEventListener("hashchange",()=>route());
  window.addEventListener("explorer-language",()=>route(true));
  route();
  window.resumeLesson();
  if (!localPreview) return;
  fetch("project.json",{headers:{"X-Lesson":"1"}})
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!data) return;
      window.localExample = data;
      if (active==="projects") projects();
      if (active==="bank") bank();
    })
    .catch(()=>{});
})();

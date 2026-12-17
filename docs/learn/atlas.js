// The overview uses stable positions so changing languages keeps the same mental map.
window.makeAtlas = function({root,tr,t,name,terms,known,save}) {
  const {nodes,edges} = window.termMap;
  const find = id => root.querySelector("#"+id);
  const neighbors = new Map(nodes.map(n=>[n.id,[]]));
  for (const edge of edges) {
    neighbors.get(edge.from).push([edge.to,edge]);
    neighbors.get(edge.to).push([edge.from,edge]);
  }
  // Traversal can follow a relation either way. Its arrow always keeps its original meaning.
  function path(a,b) {
    const seen = new Set([a]), queue = [[a,[]]];
    for (const [key,chain] of queue) {
      if (key === b) return chain;
      for (const [other,edge] of neighbors.get(key)) {
        if (seen.has(other)) continue;
        seen.add(other);
        queue.push([other,[...chain,edge]]);
      }
    }
    return [];
  }
  const colors = ["#177454","#4273b4","#8a5ab2","#287784","#b85b32","#956917","#be4e74","#495777"];
  const shade = n => colors[Math.floor(n)-1];
  const color = id => shade(terms.get(id).lesson);
  const home = {
    iam:[412,213],authn:[345,292],authz:[519,338],session:[442,282],policy:[626,390],
    idp:[241,179],sso:[128,148],mfa:[285,91],webauthn:[172,50],saml:[58,94],
    oidc:[48,266],oauth:[123,294],jwt:[56,202],idtoken:[170,221],token:[224,295],bearer:[267,360],
    pkce:[38,352],"authorization-code":[146,352],"code-verifier":[58,409],"code-challenge":[178,409],
    scim:[394,54],group:[494,40],role:[592,92],rbac:[677,164],abac:[591,218],privilege:[514,171],revocation:[433,141],
    attribute:[599,314],replica:[334,158],
    "zero-trust":[366,396],"user-identity":[283,436],service:[484,496],"least-privilege":[598,473],
    mtls:[397,556],certificate:[395,620],ca:[484,620],http:[144,620],https:[230,620],tls:[313,620],
    "forward-proxy":[179,555],"reverse-proxy":[296,555],cookie:[73,486],
    agent:[376,485],mcp:[51,550],tool:[40,616],delegation:[287,491],scope:[182,486],
    kms:[574,557],rotation:[561,625],kek:[686,559],dek:[802,519],envelope:[791,614],
    dlp:[722,409],pii:[919,467],classification:[876,391],
    finding:[911,141],scanner:[758,56],audit:[454,397],
    snowflake:[782,224],data:[691,317],"trust-center":[879,55],rss:[849,299]
  };
  const mobile = matchMedia("(max-width: 700px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let id = "authz", end = "", local = mobile.matches, scale = 1, pan = [0,0];
  let focus = null, links = [], visible = [], positions = {}, raf = 0, gesture = null;
  let scene, svg, lines, points, railScroll=0;
  const screen = {w:1240,h:675};
  const rootLinks = n => "#graph/"+n;
  function pick(term,other="") {
    if (!terms.has(term)) return;
    const hash = rootLinks(term)+(other?"/"+other:"");
    if (location.hash === hash) open(term,other);
    else location.hash=hash;
  }
  function getPositions() {
    if (!local) return Object.fromEntries(visible.map(k=>[k,[home[k][0]*screen.w/990,home[k][1]]]));
    const w = screen.w, h = screen.h;
    const narrow = mobile.matches;
    if (end) {
      // Follow the path in reading order and turn at the end of each row.
      const cols = narrow ? 2 : Math.min(4,visible.length);
      const rows = Math.ceil(visible.length/cols);
      return Object.fromEntries(visible.map((k,i)=>{
        const row = Math.floor(i/cols);
        const col = row%2 ? cols-1-i%cols : i%cols;
        return [k,[80+(w-160)*col/(cols-1), rows===1?h/2:46+(h-116)*row/(rows-1)]];
      }));
    }
    const around = visible.filter(k=>k!==id);
    const result = {[id]:[w/2,h/2]};
    // Put half of the neighbors on each side, with room on the spokes for verbs.
    if (around.length===1) {
      result[id]=narrow?[w/2,70]:[w*.21,h/2];
      result[around[0]]=narrow?[w/2,h-90]:[w*.79,h/2];
      return result;
    }
    around.forEach((k,i)=>{
      const side = i%2, count = Math.ceil((around.length-side)/2);
      const f = count===1 ? .5 : Math.floor(i/2)/(count-1);
      if (narrow && around.length>7) {
        // Spread the ends of the ring so long labels have room on small screens.
        const sideCount = count-3;
        const slot = Math.floor(i/2);
        if (slot<3) result[k]=[90+(w-180)*slot/2,side?h-64:42];
        else result[k]=[side?w-76:76,sideCount===1?h/2:142+(h-304)*(slot-3)/(sideCount-1)];
      } else result[k]=narrow && around.length<=4 ? [72+(w-144)*f,side?h-64:42] : [side?w-80:80,42+(h-110)*f];
    });
    return result;
  }
  function caption(e) {
    const verb=tr(e.verb);
    const limit=mobile.matches?13:!end && visible.length>8?25:19;
    let parts=[verb];
    if (/\s/.test(verb) && verb.length>limit) {
      const spaces=[...verb.matchAll(/ /g)].map(m=>m.index);
      const middle=spaces.sort((a,b)=>Math.abs(a-verb.length/2)-Math.abs(b-verb.length/2))[0];
      parts=[verb.slice(0,middle),verb.slice(middle+1)];
    } else if(mobile.matches && /\p{Script=Han}/u.test(verb) && verb.length>7) {
      const mid=Math.ceil(verb.length/2);
      parts=[verb.slice(0,mid),verb.slice(mid)];
    }
    return `<text class="kg-verb" text-anchor="middle" aria-hidden="true">${parts.map((p,i)=>`<tspan x="0" y="${(i-(parts.length-1)/2)*18+5}">${p}</tspan>`).join("")}</text>`;
  }
  function layout() {
    const narrow = local && mobile.matches;
    const candidates = [id];
    if(end) for(const edge of links) candidates.push(edge.from===candidates.at(-1)?edge.to:edge.from);
    else for (const [k] of neighbors.get(id)) candidates.push(k);
    visible = local ? candidates : nodes.map(n=>n.id);
    const dense = narrow && !end && visible.length>5;
    screen.w = !local ? 1240 : dense ? 570 : narrow ? 440 : 960;
    screen.h = !local ? 675 : dense ? 660 : narrow && end ? Math.max(360,Math.ceil(visible.length/2)*160) : 500;
    svg.setAttribute("viewBox",`0 0 ${screen.w} ${screen.h}`);
    svg.classList.toggle("kg-local",local);
    const shown = !local ? edges : end ? links : neighbors.get(id).map(pair=>pair[1]);
    scene.innerHTML = shown.map((e,i)=>`<path class="kg-wire" data-wire="${i}" fill="none"/>`).join("") +
      (local?shown.map(caption).join(""):"") +
      visible.map(k=>{
        const r = k===id ? 12 : Math.min(10,4.8+neighbors.get(k).length*.69);
        return `<g tabindex="0" role="button" data-term="${k}" aria-label="${name(k)}, ${terms.get(k).full}" aria-pressed="${k===id}" style="--dot:${color(k)}">
          <circle class="kg-hit" r="19"/><circle class="kg-halo" r="${r+5}"/>
          <circle class="kg-dot" r="${r}"/><text y="${r+22}" text-anchor="middle">${name(k)}</text>
          ${known.has(k)?'<path class="kg-check" d="M -3 0 L -1 2.4 L 3.6 -2.5"/>':""}</g>`;
      }).join("");
    points = [...scene.querySelectorAll("[data-term]")];
    const verbs = scene.querySelectorAll(".kg-verb");
    lines = [...scene.querySelectorAll(".kg-wire")].map((el,i)=>[el,shown[i],verbs[i]]);
    const next = getPositions();
    // Keep long parameter names inside the viewport in both local layouts.
    if (local) for (const [key, margin] of [["authorization-code",110],["code-challenge",90]]) {
      if (next[key]) next[key][0] = Math.max(margin,Math.min(screen.w-margin,next[key][0]));
    }
    const prev = positions;
    cancelAnimationFrame(raf);
    const start = performance.now();
    function tween(now) {
      const p = reduced.matches || !Object.keys(prev).length ? 1 : Math.min(1,(now-start)/320);
      const amount = 1-Math.pow(1-p,3);
      positions = {};
      for (const k of visible) {
        const origin=prev[k] || next[k];
        positions[k]=next[k].map((v,i)=>origin[i]+(v-origin[i])*amount);
      }
      draw();
      if (p<1) raf=requestAnimationFrame(tween);
    }
    tween(start);
    paint();
  }
  function draw() {
    const [x,y] = pan;
    scene.setAttribute("transform",`translate(${x+(1-scale)*screen.w/2} ${y+(1-scale)*screen.h/2}) scale(${scale})`);
    for (const el of points) {
      const [x,y]=positions[el.dataset.term];
      el.setAttribute("transform",`translate(${x} ${y})`);
    }
    for (const [el,e,verb] of lines) {
      const [x,y]=positions[e.from], [u,v]=positions[e.to];
      const theta = Math.atan2(v-y,u-x);
      const gap = e.to===id?17:12;
      el.setAttribute("d",`M${x} ${y} L${u-gap*Math.cos(theta)} ${v-gap*Math.sin(theta)}`);
      if (verb) {
        const f=end || visible.length===2 || (mobile.matches && visible.length>5) ? .5 : e.from===id ? .59 : .41;
        verb.setAttribute("transform",`translate(${x+(u-x)*f} ${y+(v-y)*f})`);
      }
    }
  }
  function paint() {
    const key = focus || id;
    const connected = new Set([key]);
    const pathOnly = !focus && end;
    for (const [el,e,verb] of lines) {
      const lit = pathOnly ? links.includes(e) : e.from===key || e.to===key;
      el.classList.toggle("kg-lit",lit);
      if (verb) {
        const crowded = !end && mobile.matches && lines.length>7;
        verb.style.display = lit && (!crowded || (focus && focus!==id)) ? "" : "none";
      }
      if(lit) {
        connected.add(e.from); connected.add(e.to);
        el.setAttribute("marker-end","url(#kg-arrow)");
      } else el.removeAttribute("marker-end");
    }
    for(const el of points) {
      const k=el.dataset.term;
      el.classList.toggle("kg-near",connected.has(k));
      el.classList.toggle("kg-dim",Boolean(focus||end) && !connected.has(k));
      el.classList.toggle("kg-pointed",k===focus || k===end);
    }
  }
  function fit() {
    scale=1; pan=[0,0];
    draw();
  }
  function coordinate(e) {
    const p = svg.createSVGPoint();
    p.x=e.clientX;p.y=e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }
  function zoom(factor,point={x:screen.w/2,y:screen.h/2}) {
    const old = scale;
    scale=Math.max(.55,Math.min(4.5,old*factor));
    pan = pan.map((d,i)=>d+(1-scale/old)*((i?point.y:point.x)-(i?screen.h:screen.w)/2-d));
    draw();
  }
  function unfocus() {
    focus=null;
    find("kg-tooltip").hidden=true;
    paint();
  }
  function hover(el) {
    if(gesture || !el) return;
    focus=el.dataset.term;
    paint();
    const box=el.getBoundingClientRect(), area=svg.parentElement.getBoundingClientRect();
    const tooltip=find("kg-tooltip");
    tooltip.hidden=false;
    tooltip.textContent=terms.get(focus).full;
    tooltip.style.left=Math.max(8, Math.min(area.width-tooltip.offsetWidth-8,box.left+box.width/2-area.left-tooltip.offsetWidth/2))+"px";
    const y = box.top-area.top-tooltip.offsetHeight-6;
    tooltip.style.top=(y<5 ? box.bottom-area.top+6:y)+"px";
  }
  function wireCanvas() {
    svg.onpointerover = e => { if(e.pointerType!=="touch") hover(e.target.closest("[data-term]")); };
    svg.onpointerout = e => {
      if(e.target.closest("[data-term]")!==e.relatedTarget?.closest?.("[data-term]")) unfocus();
    };
    svg.onfocusin = e => hover(e.target.closest("[data-term]"));
    svg.onfocusout = unfocus;
    svg.onkeydown = e => {
      if (e.key==="Escape") { unfocus(); fit(); }
      const key=e.target.closest("[data-term]")?.dataset.term;
      if (key && ["Enter"," "].includes(e.key)) { e.preventDefault(); pick(key); }
      if (e.key==="+"||e.key==="=") zoom(1.25);
      if (e.key==="-") zoom(.8);
    };
    svg.onpointerdown = e => {
      if(e.button!==0 || gesture) return;
      const term=e.target.closest("[data-term]")?.dataset.term;
      unfocus();
      cancelAnimationFrame(raf);
      gesture={key:term, pointer:e.pointerId, start:coordinate(e), pan, origin:positions, moved:false};
      svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = e => {
      if(!gesture || gesture.pointer!==e.pointerId) return;
      const p=coordinate(e), {start,key,origin}=gesture;
      const dx=p.x-start.x, dy=p.y-start.y;
      if(Math.hypot(dx,dy)<4 && !gesture.moved) return;
      gesture.moved=true;
      if(key) {
        positions={...origin};
        for(const k of visible) {
          const weight=k===key?1:neighbors.get(key).some(([a])=>a===k)?.12:0;
          if(weight) positions[k]=[origin[k][0]+dx/scale*weight,origin[k][1]+dy/scale*weight];
        }
      } else pan=[gesture.pan[0]+dx,gesture.pan[1]+dy];
      draw();
    };
    svg.onpointerup = e => {
      if(!gesture || gesture.pointer!==e.pointerId) return;
      const {key,moved}=gesture;
      gesture=null;
      if (!moved && key) pick(key);
    };
    svg.onpointercancel = () => {gesture=null;};
    svg.onwheel = e => {
      if (mobile.matches && !e.ctrlKey) return;
      e.preventDefault();
      unfocus();
      zoom(Math.exp(-Math.sign(e.deltaY)*.13),coordinate(e));
    };
  }

  function inspector() {
    const term=terms.get(id);
    const panel=find("kg-inspector");
    const rows=end?links:neighbors.get(id).map(pair=>pair[1]);
    const list=nodes.filter(d=>d.id!==id).sort((a,b)=>name(a.id).localeCompare(name(b.id)));
    const word=k=>k===id ? `<b>${name(k)}</b>` : `<a href="#graph/${k}">${name(k)}</a>`;
    panel.innerHTML=`<div class="kg-term-meta">
        <a href="#courses/${term.lesson}"><i style="background:${color(id)}"></i>${t("第 "+term.lesson+" 课","Lesson "+term.lesson)} ↗</a>
        <label><input type="checkbox" id="kg-known" ${known.has(id)?"checked":""}>${t("已理解","Understood")}</label>
      </div>
      <h2>${name(id)}</h2>
      ${name(id)===term.full?"":'<p class="kg-full">'+term.full+'</p>'}
      <p class="kg-meaning">${tr(term.desc)}</p>
      <label class="kg-compare">${t("它和哪个术语有关？","How does this connect to…?")}
        <select id="kg-end"><option value="">${t("显示所有直接关系","All direct connections")}</option>
          ${list.map(d=>`<option value="${d.id}" ${end===d.id?"selected":""}>${name(d.id)}</option>`).join("")}
        </select>
      </label>
      <h3>${end?t("一条关联路径","A connecting path"):t("直接关系","Direct connections")} <span>${rows.length}</span></h3>
      ${end?`<p class="kg-caption">${t("每行按箭头原意解释，连接顺序不代表执行顺序。","Each line preserves the original direction. This is a conceptual path, not an execution sequence.")}</p>`:""}
      <ol>${rows.map(e=>`<li>${word(e.from)} <span>${tr(e.verb)}</span> ${word(e.to)}</li>`).join("")}</ol>`;
    find("kg-end").onchange = e => pick(id,e.target.value);
    find("kg-known").onchange = e => {
      if (e.target.checked) known.add(id);
      else known.delete(id);
      if(!save()) e.target.parentElement.title=t("仅本次浏览有效","Saved for this visit only");
      const node=points.find(el=>el.dataset.term===id);
      if (e.target.checked) {
        const tick = document.createElementNS("http://www.w3.org/2000/svg","path");
        tick.setAttribute("class","kg-check");
        tick.setAttribute("d","M-3 0 L-1 2.4 L3.6 -2.5");
        node.append(tick);
      } else node.querySelector(".kg-check")?.remove();
    };
    window.annotateTerms(panel);
    panel.scrollTop=railScroll;
  }

  function search() {
    const input=find("kg-search"), menu=find("kg-results");
    let cursor=-1;
    let items=[];
    const close=()=>{menu.hidden=true;cursor=-1;input.removeAttribute("aria-activedescendant");input.setAttribute("aria-expanded","false");};
    function show() {
      const q=input.value.trim().toLowerCase();
      if(!q) {close();return;}
      const matches=nodes.map(n=>({n, pos:Math.min(...[n.id,n.zh,n.en,n.full].map(v=>{
        const p=v.toLowerCase().indexOf(q);
        return p<0 ? Infinity : p;
      }))})).filter(x=>Number.isFinite(x.pos)).sort((a,b)=>a.pos-b.pos).slice(0,7);
      items=matches.map(x=>x.n.id);
      cursor=-1;
      menu.hidden=false;
      menu.innerHTML=items.length?matches.map(({n})=>`<a id="kg-match-${n.id}" role="option" href="#graph/${n.id}"><strong>${name(n.id)}</strong><small>${n.full}</small></a>`).join(""):`<p>${t("没有匹配的术语","No matching terms")}</p>`;
      input.setAttribute("aria-expanded","true");
      window.annotateTerms(menu);
    }
    input.oninput=show;
    input.onfocus=show;
    menu.onclick=()=>{input.value="";close();};
    input.parentNode.onfocusout = e=>{ if(!input.parentNode.contains(e.relatedTarget)) close(); };
    input.onkeydown=e=>{
      if(e.key==="Escape") {input.value="";close();}
      if (!items.length||menu.hidden || e.isComposing) return;
      if (e.key==="Enter") {
        pick(items[Math.max(cursor,0)]);
        input.value="";close();
      } else if(["ArrowDown","ArrowUp"].includes(e.key)) {
        e.preventDefault();
        cursor=(cursor+(e.key==="ArrowDown"?1:items.length-1)+items.length)%items.length;
        input.setAttribute("aria-activedescendant",menu.children[cursor].id);
        [...menu.children].forEach((a,i)=>a.setAttribute("aria-selected",i===cursor?"true":"false"));
        menu.children[cursor].scrollIntoView({block:"nearest"});
      }
    };
  }

  function build() {
    root.innerHTML = `
      <div class="kg-bar">
        <div><h1>${t("知识图谱","Knowledge graph")}</h1><small>${nodes.length} ${t("个术语","terms")}　/　${edges.length} ${t("条关系","connections")}</small></div>
        <div class="kg-searchbox">
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input id="kg-search" autocomplete="off" type="search" role="combobox" aria-autocomplete="list" aria-controls="kg-results" aria-expanded="false" aria-label="${t("搜索术语","Search terms")}" placeholder="${t("搜索中文、英文或缩写","Find terms or abbreviations")}">
          <div hidden id="kg-results" role="listbox"></div>
        </div>
      </div>
      <div class="kg-layout">
        <div class="kg-canvas">
          <div class="kg-toolbar">
            <div>
              <button id="kg-global">${t("全图","Overview")}</button><button id="kg-local">${t("局部","Nearby")}</button>
            </div>
            <small>${t("拖动节点与画布，滚轮缩放","Drag nodes or pan. Scroll to zoom.")}</small>
            <div><button id="kg-minus" aria-label="${t("缩小","Zoom out")}">−</button><button id="kg-fit">${t("复位","Fit")}</button><button id="kg-plus" aria-label="${t("放大","Zoom in")}">+</button></div>
          </div>
          <div class="kg-field">
            <svg id="kg-svg" role="group" aria-label="${t("可拖动的安全术语图谱","Interactive security terminology graph")}">
              <defs><marker id="kg-arrow" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="8" refY="4" orient="auto"><path fill="#387361" d="M0 0 L8 4 L0 8Z"/></marker></defs>
              <g id="kg-scene"></g>
            </svg>
            <div id="kg-tooltip" hidden></div>
          </div>
          <div class="kg-legend">${[
            ["身份","Identity"],["登录","Sign-in"],["权限","Access"],["服务","Services"],
            ["代理","Agents"],["加密","Encryption"],["检测","Detection"],["平台","Platform"]
          ].map((x,i)=>`<span><i style="background:${shade(i+1)}"></i>${tr(x)}</span>`).join("")}</div>
        </div>
        <aside id="kg-inspector" aria-label="${t("术语释义与关系","Term details and links")}"></aside>
      </div>`;
    svg=find("kg-svg"); scene=find("kg-scene");
    wireCanvas();
    search();
    find("kg-fit").onclick=()=>{positions={};layout();fit();};
    find("kg-plus").onclick=()=>zoom(1.25);
    find("kg-minus").onclick=()=>zoom(.8);
    for(const mode of ["global","local"]) find("kg-"+mode).onclick=()=>{
      local=mode==="local"; positions={};layout();fit();markMode();
    };
  }
  function markMode() {
    find("kg-global").setAttribute("aria-pressed",String(!local));
    find("kg-local").setAttribute("aria-pressed",String(local));
  }
  function open(term,other,language=false) {
    const previous=id;
    id=terms.has(term)?term:"authz";
    end=terms.has(other)&&other!==id ? other : "";
    links=end?path(id,end):[];
    const rebuild=!svg || root.dataset.language!==document.documentElement.lang;
    railScroll=language ? find("kg-inspector")?.scrollTop || 0 : 0;
    if (rebuild) {
      root.dataset.language=document.documentElement.lang;
      build();
    }
    focus=null;gesture=null;
    find("kg-tooltip").hidden=true;
    if(previous!==id) {scale=1; pan=[0,0];}
    layout(); markMode();inspector();
  }
  mobile.addEventListener("change",()=>{
    if(!svg) return;
    local=mobile.matches;
    positions={};layout();fit();markMode();
  });
  return {open,link:()=>rootLinks(id)+(end?"/"+end:"")};
};

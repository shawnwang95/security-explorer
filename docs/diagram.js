(() => {
  const section = document.getElementById("lab-diagram");
  const selections = new Map();
  let resizeObserver;
  const ns = "http://www.w3.org/2000/svg";

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  const opposite = { left: "right", right: "left", top: "bottom", bottom: "top" };
  const horizontal = side => side === "right" || side === "left";
  function port(rect, side, offset) {
    if (side === "left" || side === "right") return [rect[side], rect.cy + offset];
    return [rect.cx + offset, rect[side]];
  }
  function sidesFor(a, b, edge) {
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const side = edge.fromSide || (Math.abs(dx) > Math.abs(dy)
      ? dx > 0 ? "right" : "left" : dy > 0 ? "bottom" : "top");
    return [side, edge.toSide || opposite[side]];
  }
  function pathFor([x1, y1], [x2, y2], side, endSide) {
    const start = `M ${x1} ${y1}`;
    if (horizontal(side) !== horizontal(endSide)) {
      return start + (horizontal(side) ? ` H ${x2} V ${y2}` : ` V ${y2} H ${x2}`);
    }
    return start + (horizontal(side)
      ? ` H ${(x1 + x2) / 2} V ${y2} H ${x2}`
      : ` V ${(y1 + y2) / 2} H ${x2} V ${y2}`);
  }

  function drawLines(board, layer, graph, buttons, study, t) {
    const bounds = board.getBoundingClientRect();
    if (!bounds.width) return;
    const boxes = new Map();
    for (const [id, button] of buttons) {
      const rect = button.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      boxes.set(id, { left, top, right: left + rect.width, bottom: top + rect.height,
        cx: left + rect.width / 2, cy: top + rect.height / 2 });
    }
    const defs = svgEl("defs", {});
    for (const tone of ["active", "blocked", "warning", "idle", "study"]) {
      const marker = svgEl("marker", { id: "arrow-" + tone, viewBox: "0 0 8 8", markerWidth: 6,
        markerHeight: 6, refX: 8, refY: 4, orient: "auto" });
      marker.append(svgEl("path", { d: "M0,0 L8,4 L0,8 z", fill: "var(--wire-" + tone + ")" }));
      defs.append(marker);
    }
    // Separate arrows that meet the same side, including reads and replication
    // that travel in opposite directions at the primary store.
    const ports = new Map();
    function attach(id, side, edge) {
      const key = id + "/" + side;
      if (!ports.has(key)) ports.set(key, []);
      ports.get(key).push(edge);
    }
    function anchor(id, side, edge) {
      const peers = ports.get(id + "/" + side);
      const offset = (peers.indexOf(edge) - (peers.length - 1) / 2) * 10;
      return port(boxes.get(id), side, offset);
    }
    const routes = graph.edges.map(edge => {
      const [fromSide, toSide] = sidesFor(boxes.get(edge.from), boxes.get(edge.to), edge);
      attach(edge.from, fromSide, edge);
      attach(edge.to, toSide, edge);
      return { edge, fromSide, toSide };
    });
    const paths = [];
    const captions = [];
    for (const { edge, fromSide, toSide } of routes) {
      const start = anchor(edge.from, fromSide, edge);
      const end = anchor(edge.to, toSide, edge);
      const tone = study ? "study" : edge.tone;
      paths.push(svgEl("path", { d: pathFor(start, end, fromSide, toSide),
        "data-from": edge.from, "data-to": edge.to,
        "data-tone": tone, "marker-end": `url(#arrow-${tone})`, class: "wire" }));
      if (study && horizontal(fromSide) && horizontal(toSide) && Math.abs(start[1] - end[1]) < 12) {
        const text = svgEl("text", { x: (start[0] + end[0]) / 2, y: Math.min(start[1], end[1]) - 5,
          "text-anchor": "middle", class: "wire-caption" });
        text.textContent = t(edge.label);
        captions.push({ text, space: Math.abs(end[0] - start[0]) - 10 });
      }
    }
    layer.replaceChildren(defs, ...paths, ...captions.map(caption => caption.text));
    for (const { text, space } of captions) if (text.getComputedTextLength() > space) text.remove();
  }

  window.renderLabDiagram = function render({ id, lab, values, result, translate: t, setValue, study }) {
    resizeObserver?.disconnect();
    const model = window.labDiagrams?.[id];
    section.hidden = !model;
    if (!model) { section.replaceChildren(); return; }

    const graph = study ? window.labArchitectures[id] : model(values, result);
    const selectionKey = id + (study ? "-design" : "-flow");
    const focusedKey = section.contains(document.activeElement) ? document.activeElement.dataset.diagramFocus : null;
    const selected = graph.nodes.find(n => n.id === selections.get(selectionKey)) ||
      graph.nodes.find(n => n.id === graph.initial) || graph.nodes[0];

    const head = el("div", "diagram-heading");
    const title = el("h2", "", t(graph.title));
    title.id = "diagram-title";
    section.setAttribute("aria-labelledby", title.id);
    const group = el("div", "diagram-modes");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", t(["图示视图", "Diagram view"]));
    for (const [mode, label] of [["flow", ["决策流程", "Decision flow"]], ["architecture", ["系统设计", "System design"]]]) {
      const button = el("button", "", t(label));
      button.type = "button";
      button.dataset.diagramFocus = mode;
      button.setAttribute("aria-pressed", String(study === (mode === "architecture")));
      button.addEventListener("click", () => {
        location.hash = id + (mode === "architecture" ? "/design" : "");
      });
      group.append(button);
    }
    head.append(title, group);
    const hint = el("p", "diagram-hint", study
      ? t(["教学参考架构。点选组件，查看它接收和发出的数据及故障影响。", "Reference design. Select a component to inspect its data flows and failure tradeoffs."])
      : t(["点选节点查看原因，调整节点条件可以重算整条路径。", "Select a node to inspect it. Change an input in the diagram to recalculate the path."]));
    const board = el("div", "diagram-board");
    const layer = svgEl("svg", { class: "diagram-wires", "aria-hidden": true, focusable: false });
    board.append(layer);
    const buttons = new Map();
    const byId = new Map(graph.nodes.map(node => [node.id, node]));
    const inspector = el("div", "diagram-inspector");
    inspector.id = "diagram-inspector";

    function highlightFlows() {
      for (const line of layer.querySelectorAll(".wire")) {
        const connected = [line.dataset.from, line.dataset.to].includes(board.dataset.selected);
        line.classList.toggle("related-wire", connected);
      }
    }

    function inspect(node) {
      selections.set(selectionKey, node.id);
      board.dataset.selected = node.id;
      if (study) highlightFlows();
      for (const [key, button] of buttons) button.setAttribute("aria-pressed", String(key === node.id));
      const info = el("div", "diagram-info");
      info.append(el("h3", "", t(node.label)), el("p", "", t(node.detail)));
      const contents = [info];
      if (study) {
        const flows = el("ul", "diagram-flows");
        for (const edge of graph.edges.filter(edge => edge.from === node.id || edge.to === node.id)) {
          const line = el("li", "");
          line.append(el("strong", "", t(byId.get(edge.from).label) + " → " + t(byId.get(edge.to).label)),
            document.createTextNode(" · " + t(edge.label)));
          flows.append(line);
        }
        info.append(flows);
      } else if (node.control) {
        const control = lab.controls.find(item => item.id === node.control);
        const label = el("label", "diagram-field", t(control.label));
        const select = el("select");
        select.dataset.diagramFocus = "edit-" + control.id;
        for (const option of control.options) select.add(new Option(t(option.label), option.value));
        select.value = values[control.id];
        select.addEventListener("change", () => setValue(control.id, select.value));
        label.append(select);
        contents.push(label);
      }
      inspector.replaceChildren(...contents);
    }
    const symbols = { active: "✓", blocked: "×", warning: "!", idle: "–" };
    for (const node of graph.nodes) {
      const button = el("button", "diagram-node");
      button.type = "button";
      button.dataset.diagramFocus = "node-" + node.id;
      button.dataset.tone = study ? "study" : node.tone;
      button.style.gridColumn = (node.x + 1) + " / span 2";
      button.style.gridRow = node.y + 1;
      button.setAttribute("aria-controls", inspector.id);
      const name = el("span", "diagram-name");
      const sign = el("span", "node-sign", study ? "◇" : symbols[node.tone]);
      sign.setAttribute("aria-hidden", "true");
      name.append(sign, el("strong", "", t(node.label)));
      button.append(name, el("span", "diagram-value", t(node.value)));
      button.addEventListener("click", () => inspect(node));
      buttons.set(node.id, button);
      board.append(button);
    }
    inspect(selected);
    section.replaceChildren(head, hint, board, inspector);
    if (focusedKey) {
      Array.from(section.querySelectorAll("[data-diagram-focus]"))
        .find(node => node.dataset.diagramFocus === focusedKey)?.focus({ preventScroll: true });
    }
    const redraw = () => {
      drawLines(board, layer, graph, buttons, study, t);
      if (study) highlightFlows();
    };
    redraw();
    resizeObserver = new ResizeObserver(redraw);
    resizeObserver.observe(board);
    for (const button of buttons.values()) resizeObserver.observe(button);
  };
})();

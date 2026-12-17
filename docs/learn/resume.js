(() => {
  // Only lesson choices are saved. Never serialize response text or free-form input.
  const key = "security-explorer.reload.v1";
  const root = document.getElementById("lesson-view");
  const fields = 'select[id],input[type=range][id],input[type=checkbox],input[type=radio]:checked,details[id]';
  function save() {
    if (root.hidden) return;
    const controls = {};
    for (const el of root.querySelectorAll(fields)) {
      controls[el.id || el.name] = el.tagName==="DETAILS" ? el.open :
        el.type==="checkbox" ? el.checked : el.value;
    }
    const pan = {};
    for (const el of root.querySelectorAll("[data-pan]")) pan[el.dataset.pan] = el.scrollLeft;
    const sample = !!root.querySelector(".ob-output:not([hidden])");
    const inspector=root.querySelector("#if-inspector");
    const network=root.querySelector("#network-section")?.snapshot?.();
    const snapshot = {network, hash:location.hash, y:window.scrollY, controls, pan, sample, cookiesOpen:inspector && !inspector.hidden, inspected:inspector?.dataset.view};
    try { sessionStorage.setItem(key, JSON.stringify(snapshot)); } catch {}
  }
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState==="hidden") save();
  });

  function restoreField(el, value) {
    if (el.tagName==="DETAILS") {
      if (typeof value==="boolean") el.open=value;
      return;
    }
    if (el.type==="checkbox") {
      if (typeof value!=="boolean") return;
      el.checked=value;
    } else {
      if (typeof value!=="string") return;
      if (el.type==="radio") {
        if (el.value!==value) return;
        el.checked=true;
      } else {
        if (el.options && !Array.from(el.options).some(option=>option.value===value)) return;
        el.value=value;
      }
    }
    // Use the same handlers as a manual selection to rebuild the explanations.
    el.dispatchEvent(new Event(el.type==="range" ? "input" : "change",{bubbles:true}));
  }

  window.resumeLesson = async () => {
    if (root.hidden || performance.getEntriesByType("navigation")[0]?.type!=="reload") return;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch { return; }
    if (!saved || saved.hash!==location.hash || !saved.controls || !Number.isFinite(saved.y)) return;
    history.scrollRestoration="manual";
    // Selects can replace their dependent radio buttons or reset a slider.
    for (const group of ["select[id]", "input[type=range][id],input[type=checkbox],input[type=radio],details[id]"]) {
      for (const el of root.querySelectorAll(group)) restoreField(el,saved.controls[el.id || el.name]);
    }
    if (saved.network) root.querySelector("#network-section")?.restore?.(saved.network);
    if (typeof saved.cookiesOpen==="boolean") root.querySelector("#if-inspector")?.restoreOpen(saved.cookiesOpen,saved.inspected);
    for (const el of root.querySelectorAll("[data-pan]")) {
      const left=saved.pan?.[el.dataset.pan];
      if (Number.isFinite(left)) el.scrollLeft=left;
    }
    if (saved.sample) await root.querySelector("#observe-section")?.restoreSample?.();
    if (saved.hash===location.hash) window.scrollTo(0,saved.y);
    history.scrollRestoration="auto";
  };
})();

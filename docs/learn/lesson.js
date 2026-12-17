(() => {
  const locale = document.getElementById("locale");
  function applyLanguage(en) {
    document.documentElement.lang = en ? "en" : "zh-CN";
    locale.textContent = en ? "中文" : "English";
    locale.lang = en ? "zh-CN" : "en";
    locale.title = en ? "Press L to switch language" : "按 L 切换语言";
    locale.setAttribute("aria-label", locale.textContent);
  }
  let en = false;
  try { en = localStorage.getItem("security-explorer.language")==="en"; } catch {}
  applyLanguage(en);
  locale.onclick = () => {
    en = !en;
    applyLanguage(en);
    try { localStorage.setItem("security-explorer.language",en ? "en" : "zh"); } catch {}
    window.dispatchEvent(new Event("explorer-language"));
  };
  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key.toLowerCase()!=="l" || e.target.isContentEditable || e.target.closest("input:not([type=checkbox]), textarea, [role=combobox]")) return;
    e.preventDefault();
    locale.click();
  });
})();

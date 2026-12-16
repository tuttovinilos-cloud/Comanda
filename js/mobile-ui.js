/* Comanda Mobile UI v1 — comportamiento común de teclado y foco.
   No contiene lógica de negocio, autenticación ni llamadas de red. */
(function () {
  "use strict";
  if (window.ComandaMobileUI) return;
  const root = document.documentElement;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const mobile = window.matchMedia("(max-width:720px), (max-width:1024px) and (pointer:coarse)");
  const meta = document.querySelector('meta[name="viewport"]');
  const originalViewport = meta ? meta.content : "";
  const selector = 'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]),textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"]';
  const restored = new Map();
  let activeOverlay = null, activePanel = null, raf = 0, scrollTimer = 0;
  let baseline = 0, lastKeyboard = false;
  const style = document.createElement("style");
  style.id = "comanda-mobile-global-style";
  style.textContent = `
    html.comanda-mobile-ui{-webkit-text-size-adjust:100%;text-size-adjust:100%}
    html.comanda-mobile-ui body :is(${selector}){
      font-size:17px!important;
      -webkit-text-size-adjust:100%!important;
      text-size-adjust:100%!important;
      scroll-margin-block:12px;
    }
    html.comanda-mobile-ui body #searchInput{font-size:18px!important}
    html.comanda-mobile-ui body .comanda-keyboard-overlay{
      top:var(--comanda-viewport-top,0px)!important;
      bottom:auto!important;
      height:var(--comanda-viewport-height,100dvh)!important;
      max-height:var(--comanda-viewport-height,100dvh)!important;
      overflow-y:auto!important;
      overscroll-behavior-y:contain;
    }
    html.comanda-mobile-ui body .comanda-keyboard-panel{
      max-height:calc(var(--comanda-viewport-height,100dvh) - 16px)!important;
      overflow-y:auto!important;
      -webkit-overflow-scrolling:touch;
    }
  `;
  document.head.appendChild(style);

  function editable(el) { return el && el.matches && el.matches(selector) && !el.disabled; }
  function ensureFont(el) {
    if (!mobile.matches || !editable(el)) return;
    const min = el.id === "searchInput" ? 18 : 17;
    if (parseFloat(getComputedStyle(el).fontSize) >= min) return;
    if (!restored.has(el)) restored.set(el, [el.style.getPropertyValue("font-size"), el.style.getPropertyPriority("font-size")]);
    el.style.setProperty("font-size", min + "px", "important");
  }
  function clearPanels() {
    if (activeOverlay) activeOverlay.classList.remove("comanda-keyboard-overlay");
    if (activePanel) activePanel.classList.remove("comanda-keyboard-panel");
    activeOverlay = activePanel = null;
  }
  function fitPanels(el, keyboard) {
    const overlay = keyboard && editable(el) ? el.closest(".backdrop,.modal-backdrop,.supplier-modal-backdrop") : null;
    // Pedidos tiene modales a pantalla completa con sus propias reglas de diseño.
    // Comparte las variables de altura, pero no necesita reglas genéricas.
    if (overlay && document.getElementById("mobileOrderCards") &&
        (overlay.id === "orderBackdrop" || overlay.id === "pagoSimpleBackdrop")) {
      clearPanels();
      return;
    }
    const fixed = overlay && getComputedStyle(overlay).position === "fixed" ? overlay : null;
    const panel = fixed && el.closest(".modal,.modal-card,.supplier-modal");
    if (fixed === activeOverlay && panel === activePanel) return;
    clearPanels();
    activeOverlay = fixed || null;
    activePanel = panel || null;
    if (activeOverlay) activeOverlay.classList.add("comanda-keyboard-overlay");
    if (activePanel) activePanel.classList.add("comanda-keyboard-panel");
  }
  function keepFieldVisible() {
    if (!mobile.matches || !lastKeyboard) return;
    const el = document.activeElement;
    if (!editable(el) || !window.visualViewport) return;
    const v = window.visualViewport;
    if (Math.abs(v.scale - 1) > 0.05) return;
    const rect = el.getBoundingClientRect();
    if (rect.bottom > v.offsetTop + v.height - 12 || rect.top < v.offsetTop + 8) {
      el.scrollIntoView({block:"nearest",inline:"nearest",behavior:"auto"});
    }
  }
  function updateViewport() {
    raf = 0;
    if (!mobile.matches) return;
    const v = window.visualViewport;
    if (v && Math.abs(v.scale - 1) > 0.05) return;
    const height = Math.round(v ? v.height : window.innerHeight);
    const top = Math.round(v ? v.offsetTop : 0);
    const el = document.activeElement;
    if (!editable(el)) baseline = Math.max(height, window.innerHeight);
    if (!baseline) baseline = Math.max(height, window.innerHeight);
    const keyboard = editable(el) && Math.max(baseline, window.innerHeight) - height > 100;
    root.style.setProperty("--comanda-viewport-height", height + "px");
    root.style.setProperty("--comanda-viewport-top", top + "px");
    // Compatibilidad con los modales compactos de Pedidos.
    root.style.setProperty("--mv2-viewport-height", height + "px");
    root.style.setProperty("--mv2-viewport-top", top + "px");
    root.classList.toggle("comanda-keyboard-open", keyboard);
    fitPanels(el, keyboard);
    lastKeyboard = keyboard;
    clearTimeout(scrollTimer);
    if (keyboard) scrollTimer = setTimeout(keepFieldVisible, 160);
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(updateViewport); }
  function applyMode() {
    root.classList.toggle("comanda-mobile-ui", mobile.matches);
    if (meta) {
      if (ios && mobile.matches) {
        const base = originalViewport.replace(/,?\s*(?:maximum-scale|user-scalable)\s*=\s*[^,]+/gi, "").trim();
        meta.content = base + ", maximum-scale=1.0";
      } else meta.content = originalViewport;
    }
    if (!mobile.matches) {
      clearPanels();
      root.classList.remove("comanda-keyboard-open");
      ["--comanda-viewport-height","--comanda-viewport-top","--mv2-viewport-height","--mv2-viewport-top"].forEach(x=>root.style.removeProperty(x));
      restored.forEach(([value,priority],el)=>{ if(value) el.style.setProperty("font-size",value,priority); else el.style.removeProperty("font-size"); });
      restored.clear();
      lastKeyboard = false;
    }
    baseline = 0;
    schedule();
  }
  // Captura previa al foco: también cubre campos creados dinámicamente.
  function beforeFocus(e) {
    let el = e.target;
    if (!editable(el) && el && el.closest) {
      const label = el.closest("label");
      if (label && label.control) el = label.control;
    }
    ensureFont(el);
  }
  document.addEventListener("pointerdown",beforeFocus,true);
  document.addEventListener("touchstart",beforeFocus,{capture:true,passive:true});
  document.addEventListener("focusin",e=>{ ensureFont(e.target); schedule(); },true);
  document.addEventListener("focusout",schedule,true);
  window.addEventListener("resize",schedule);
  window.addEventListener("orientationchange",()=>{ baseline=0; schedule(); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize",schedule);
    window.visualViewport.addEventListener("scroll",schedule);
  }
  if(mobile.addEventListener) mobile.addEventListener("change",applyMode);
  else if(mobile.addListener) mobile.addListener(applyMode);
  document.addEventListener("DOMContentLoaded",()=>{ document.head.appendChild(style); schedule(); },{once:true});
  window.ComandaMobileUI = {version:"1.0.0", refresh:schedule};
  applyMode();
})();

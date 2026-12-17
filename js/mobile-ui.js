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

;(function mobileNavigation(){
  "use strict";
  const media=window.matchMedia("(max-width:720px)");
  const names={"index.html":"Pedidos","precios.html":"Precios","clientes.html":"Clientes","label.html":"Label","cotizador.html":"Cotizador","organizador de ideas.html":"Organizador","estadisticas.html":"Estadísticas","marketing.html":"Marketing","materiales.html":"Materiales","compras.html":"Compras","contabilidad.html":"Contabilidad","configuracion.html":"Configuración"};
  const old=new WeakMap();
  const style=document.createElement("style");
  style.id="comanda-mobile-nav-v2";
  style.textContent=`@media(max-width:720px){
    html body:has(#authMenu){padding-bottom:calc(88px + env(safe-area-inset-bottom))!important}
    html body .header:has(#authMenu){overflow:visible!important}
    html body #mobileMenuBtn{display:none!important}
    html body #authMenu#authMenu.header-tabs{
      position:fixed!important;left:0!important;right:0!important;bottom:0!important;top:auto!important;
      z-index:950!important;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;
      align-items:center!important;justify-content:flex-start!important;width:100%!important;max-width:100vw!important;
      min-width:0!important;height:auto!important;min-height:65px!important;max-height:none!important;
      margin:0!important;padding:8px 10px calc(8px + env(safe-area-inset-bottom))!important;
      gap:7px!important;border:0!important;border-top:1px solid #dfe5ef!important;border-radius:0!important;
      background:#fff!important;box-shadow:0 -4px 18px #12294a12!important;box-sizing:border-box!important;
      overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch;
      scrollbar-width:none;overscroll-behavior-x:contain;touch-action:pan-x;
    }
    html body #authMenu#authMenu.header-tabs::-webkit-scrollbar{display:none}
    html body #authMenu#authMenu.header-tabs>.tab-btn,html body #authMenu#authMenu.header-tabs>.storage-pill{
      flex:0 0 auto!important;width:auto!important;min-width:76px!important;max-width:none!important;
      min-height:47px!important;height:47px!important;max-height:none!important;margin:0!important;
      padding:0 12px!important;border:1px solid #e0e5ef!important;border-radius:11px!important;
      background:#f5f7fb!important;color:#243650!important;
      font:700 12px/1 system-ui,-apple-system,sans-serif!important;letter-spacing:0!important;
      text-transform:none!important;white-space:nowrap!important;text-decoration:none!important;
      text-align:center!important;align-items:center!important;justify-content:center!important;
    }
    html body #authMenu#authMenu.header-tabs>.tab-btn.active{background:#153bff!important;border-color:#153bff!important;color:#fff!important}
    html body #authMenu .status-dot{display:none!important}
    html body #authMenu .tab-btn::before,html body #authMenu .tab-btn::after{content:none!important}
  }`;
  document.head.appendChild(style);
  function normalize(){
    const nav=document.getElementById("authMenu");if(!nav)return;
    for(const a of nav.querySelectorAll("a.tab-btn")){
      if(!old.has(a))old.set(a,a.textContent);
      const original=old.get(a);
      let href=(a.getAttribute("href")||"").split("?")[0].split("/").pop();
      try{href=decodeURIComponent(href).toLowerCase();}catch(e){href=href.toLowerCase();}
      const label=names[href]||(href==="#"&&/corp[oó]reos/i.test(original)?"Corpóreos":original.replace(/^[^\p{L}\p{N}]+/u,"").trim());
      const target=media.matches?label:original;
      if(a.textContent!==target)a.textContent=target;
    }
  }
  function init(){
    document.head.appendChild(style);
    const nav=document.getElementById("authMenu");if(!nav)return;
    const obs=new MutationObserver(normalize);
    obs.observe(nav,{childList:true,subtree:true,characterData:true});
    normalize();
    if(media.addEventListener)media.addEventListener("change",normalize);
    else if(media.addListener)media.addListener(normalize);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

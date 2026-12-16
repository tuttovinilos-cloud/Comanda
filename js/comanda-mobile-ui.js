/* Comanda Mobile UI 1.0 — gestión compartida del teclado. Sin acceso a datos. */
(function(){
  "use strict";
  if(window.ComandaMobileUI) return;
  const root=document.documentElement;
  const ua=navigator.userAgent||"";
  const ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const mobileQuery=window.matchMedia("(max-width:720px), (max-width:980px) and (pointer:coarse)");
  const meta=document.querySelector('meta[name="viewport"]');
  const originalViewport=meta?meta.content:"";
  const fields='input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="range"]):not([type="color"]),textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"]';
  const style=document.createElement("style");
  style.id="comanda-mobile-ui-global";
  style.textContent=`
    html[data-comanda-mobile-ui] { -webkit-text-size-adjust:100%;text-size-adjust:100%; }
    html[data-comanda-mobile-ui] body :is(#comandaMobileFocusGuard,input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="range"]):not([type="color"]),textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"]) {
      font-size:17px!important;
      -webkit-text-size-adjust:100%;text-size-adjust:100%;
      touch-action:manipulation;
    }
    html[data-comanda-mobile-ui] body [data-comanda-keyboard-overlay] {
      position:fixed!important;top:var(--comanda-visible-top,0px)!important;
      bottom:auto!important;height:var(--comanda-visible-height,100dvh)!important;
      max-height:var(--comanda-visible-height,100dvh)!important;
      box-sizing:border-box!important;overflow-y:auto!important;
      overscroll-behavior-y:contain;
    }
    html[data-comanda-mobile-ui] body [data-comanda-keyboard-panel] {
      max-height:calc(var(--comanda-visible-height,100dvh) - 24px)!important;
      overflow-y:auto!important;overscroll-behavior-y:contain;
    }
    html[data-comanda-mobile-ui][data-comanda-keyboard-open] {
      scroll-padding-bottom:16px;
    }
  `;
  document.head.appendChild(style);
  let frame=0, baseline=0, activeOverlay=null, activePanel=null;
  const changed=new Map();
  function isMobile(){return ios||mobileQuery.matches;}
  function isField(el){return !!(el&&el.matches&&el.matches(fields)&&!el.disabled&&!el.readOnly);}
  function syncMode(){
    const mobile=isMobile();
    root.toggleAttribute("data-comanda-mobile-ui",mobile);
    // iOS: evita ampliación automática al enfocar, sin user-scalable=no.
    // Algunos WebViews pueden también limitar el gesto de ampliación manual.
    if(meta&&ios){
      const target=mobile?"width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover":originalViewport;
      if(meta.content!==target)meta.content=target;
    }
    if(!mobile){
      changed.forEach((prev,el)=>{if(prev.value)el.style.setProperty("font-size",prev.value,prev.priority);else el.style.removeProperty("font-size");});
      changed.clear();clearOverlay();root.removeAttribute("data-comanda-keyboard-open");
    }
  }
  function guard(el){
    if(!isMobile()||!isField(el))return;
    if(parseFloat(getComputedStyle(el).fontSize)<16){
      if(!changed.has(el))changed.set(el,{value:el.style.getPropertyValue("font-size"),priority:el.style.getPropertyPriority("font-size")});
      el.style.setProperty("font-size","17px","important");
    }
  }
  function clearOverlay(){
    if(activeOverlay)activeOverlay.removeAttribute("data-comanda-keyboard-overlay");
    if(activePanel)activePanel.removeAttribute("data-comanda-keyboard-panel");
    activeOverlay=null;activePanel=null;
  }
  function applyOverlay(field,keyboard){
    const next=keyboard&&isField(field)?field.closest('.backdrop,.modal-backdrop,.supplier-modal-backdrop,[role="dialog"],dialog'):null;
    const overlay=next&&getComputedStyle(next).position==="fixed"&&!next.matches('dialog,[role="dialog"]')?next:null;
    const panel=overlay?overlay.querySelector('.modal,.modal-card,.supplier-modal,[role="dialog"]'):next;
    // Pedidos dispone de sus propias reglas de pantalla completa; no duplicarlas.
    const managed=overlay&&document.getElementById("mobileOrderCards")&&["orderBackdrop","pagoSimpleBackdrop"].includes(overlay.id);
    const o=managed?null:overlay,p=managed?null:panel;
    if(activeOverlay!==o||activePanel!==p){clearOverlay();activeOverlay=o;activePanel=p;
      if(o)o.setAttribute("data-comanda-keyboard-overlay","");
      if(p)p.setAttribute("data-comanda-keyboard-panel","");
    }
  }
  function update(){
    frame=0;if(!isMobile())return;
    const v=window.visualViewport;
    const field=document.activeElement, editing=isField(field)&&!field.matches("select");
    const scale=v?v.scale:1;
    // No corregir la escala de un usuario que amplía voluntariamente.
    if(Math.abs(scale-1)>0.05){clearOverlay();root.removeAttribute("data-comanda-keyboard-open");return;}
    const height=Math.round(v?v.height:window.innerHeight);
    const top=Math.round(v?v.offsetTop:0);
    if(!editing)baseline=height;
    if(!baseline)baseline=height;
    const keyboard=editing&&Math.max(window.innerHeight-height,baseline-height)>90;
    root.style.setProperty("--comanda-visible-height",height+"px");
    root.style.setProperty("--comanda-visible-top",top+"px");
    root.toggleAttribute("data-comanda-keyboard-open",keyboard);
    applyOverlay(field,keyboard);
    if(keyboard&&field&&field.getBoundingClientRect){
      const r=field.getBoundingClientRect();
      if(r.top<top+8||r.bottom>top+height-8){
        // Solo cuando el campo queda tapado; sin desplazar horizontalmente.
        field.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
      }
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  function beforeFocus(e){const el=e.target&&e.target.closest?e.target.closest(fields):null;guard(el);}
  document.addEventListener("pointerdown",beforeFocus,true);
  document.addEventListener("touchstart",beforeFocus,{capture:true,passive:true});
  document.addEventListener("focusin",e=>{guard(e.target);schedule();},true);
  document.addEventListener("focusout",schedule,true);
  window.addEventListener("resize",()=>{syncMode();schedule();});
  if(mobileQuery.addEventListener)mobileQuery.addEventListener("change",()=>{syncMode();schedule();});
  if(window.visualViewport){visualViewport.addEventListener("resize",schedule);visualViewport.addEventListener("scroll",schedule);}
  syncMode();schedule();
  window.ComandaMobileUI={version:"1.0",refresh:schedule};
})();

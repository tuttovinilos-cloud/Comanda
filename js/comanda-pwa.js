/* Comanda PWA v1: instalación aislada del sistema de autenticación. */
(function(){
  "use strict";
  if (!window.isSecureContext) return;
  let promptEvent=null;
  const standalone=()=>window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
  const update=()=>{
    const button=document.getElementById("pwaInstallButton");
    const status=document.getElementById("pwaInstallStatus");
    if(button)button.hidden=!promptEvent || standalone();
    if(status && standalone()) status.textContent="Comanda está abierta como aplicación.";
  };
  window.addEventListener("beforeinstallprompt",event=>{
    if(!document.getElementById("pwaInstallButton"))return;
    event.preventDefault();
    promptEvent=event;
    update();
  });
  window.addEventListener("appinstalled",()=>{promptEvent=null;update();const status=document.getElementById("pwaInstallStatus");if(status)status.textContent="Comanda instalada correctamente."});
  const ready=()=>{
    const button=document.getElementById("pwaInstallButton");
    if(button)button.addEventListener("click",async()=>{
      if(!promptEvent)return;
      const event=promptEvent;
      promptEvent=null;
      update();
      try{await event.prompt();await event.userChoice;}catch(e){console.warn("Instalación:",e);}
    });
    update();
    if("serviceWorker" in navigator){
      navigator.serviceWorker.register("./service-worker.js",{scope:"./"}).catch(error=>console.warn("PWA:",error));
    }
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready,{once:true});else ready();
})();

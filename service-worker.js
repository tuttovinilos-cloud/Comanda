/* Comanda PWA v1: solo navegación. No Cache Storage ni datos de negocio. */
const OFFLINE_HTML = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Comanda sin conexión</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#f3f5fa;font:17px system-ui;color:#17213b}main{max-width:380px;text-align:center}button{padding:14px 22px;background:#2346ec;color:white;font:600 17px system-ui;border:0;border-radius:12px}</style><main><h1>Sin conexión</h1><p>Conecta el dispositivo a internet para acceder a Comanda. No se guardan ni se muestran datos de trabajo sin conexión.</p><button onclick="location.reload()">Reintentar</button></main></html>';
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const scope = new URL(self.registration.scope);
  const target = new URL(request.url);
  if (target.origin !== scope.origin || !target.pathname.startsWith(scope.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(OFFLINE_HTML, {
    status:503, statusText:"Offline", headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}
  })));
});

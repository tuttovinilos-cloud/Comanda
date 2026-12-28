// Supabase connection (frontend-safe publishable key)
// Exposes window.supabaseClient and window.db for the rest of the app.

// Supabase limita las filas de cada respuesta (1000 por defecto). Esta función pide
// la tabla por bloques, de id mayor a menor, hasta traerla completa.
// Avanzar por id evita repetir o saltar filas si alguien crea un pedido durante la carga.
// Devuelve { data, error } igual que una consulta normal; si un bloque falla, no entrega
// una lista incompleta.
window.cargarTodasLasFilas = async function (tabla, columnas = "*") {
  const filas = [];
  let total = null;
  let ultimoId = null;

  while (total === null || filas.length < total) {
    let consulta = window.supabaseClient
      .from(tabla)
      .select(columnas, total === null ? { count: "exact" } : undefined)
      .order("id", { ascending: false });
    if (ultimoId !== null) consulta = consulta.lt("id", ultimoId);

    const { data, error, count } = await consulta;
    if (error) return { data: null, error };
    if (total === null) total = count ?? Infinity;
    if (!data || !data.length) break;

    for (const fila of data) filas.push(fila);
    ultimoId = data[data.length - 1].id;
  }

  return { data: filas, error: null };
};

(async function initSupabaseClient() {
  const SUPABASE_URL = "https://ujfdsabypflseijatxba.supabase.co";
  const SUPABASE_KEY = "sb_publishable_CiZo8xFKkaT7mdRrQUYxuQ_48F6Vx3w";

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  if (!window.supabase) {
    try {
      await loadScript(window.COMANDA_PASSKEY_OPT_IN === true ? "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0" : "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
    } catch (_e1) {
      try {
        await loadScript(window.COMANDA_PASSKEY_OPT_IN === true ? "https://unpkg.com/@supabase/supabase-js@2.105.0" : "https://unpkg.com/@supabase/supabase-js@2");
      } catch (_e2) {
        if (window.COMANDA_PASSKEY_OPT_IN === true) {
          // Conserva el PIN si el CDN de la versión con passkeys no está disponible.
          try { await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"); }
          catch (_e3) { console.error("Supabase SDK could not be loaded from CDN."); return; }
        } else {
          console.error("Supabase SDK could not be loaded from CDN.");
          return;
        }
      }
    }
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase SDK not available after loading attempts.");
    return;
  }

  // Passkeys se habilita exclusivamente en la pantalla de acceso que lo solicita.
  const options = window.COMANDA_PASSKEY_OPT_IN === true
    ? { auth: { persistSession: true, autoRefreshToken: true, experimental: { passkey: true } } }
    : undefined;
  window.supabaseClient = options
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, options)
    : window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.db = window.supabaseClient;
})();


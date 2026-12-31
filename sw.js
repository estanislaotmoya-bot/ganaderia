// ============================================================
// Guarda en el celular la pantalla de celular para que abra sin señal:
// la carga de datos del asesor (campo-celular.html).
// Con señal: siempre trae la versión nueva y la guarda. Sin señal: usa la guardada.
// Los datos cargados no pasan por acá: quedan en el aparato (localStorage e IndexedDB).
// Solo funciona publicada en internet (https) o en localhost.
// ============================================================
const GUARDADO = 'gg-cel-v38';
const ARCHIVOS = [
  "./", "index.html", "campo-celular.html",
  "comun/base.js", "comun/base.css", "comun/iconos.js", "comun/celular-datos.js", "comun/silos.js",
  "comun/agricultura.js", "comun/agricultura-lote.js", "comun/agricultura-cortes.js", "comun/agricultura-densidad.js", "comun/celular-agro.js", "comun/celular-recorrida.js", "comun/celular-guia.js", "comun/celular-pantalla.js",
  "comun/logo-cabeza.png", "comun/logo-cabeza-tambo.png", "comun/logo-cabeza-carne.png", "comun/icono-celular.png", "comun/letra/inter.woff2",
  "comun/fondos/tambo.jpg", "comun/fondos/feedlot.jpg", "comun/fondos/cria.jpg",
  "libs/chart.umd.min.js", "manifest.webmanifest"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GUARDADO).then(c => Promise.allSettled(ARCHIVOS.map(a => c.add(a)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== GUARDADO && k !== 'gg-recibido').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // Archivo mandado desde Google Drive u otra aplicación (share_target del manifest): se deja a mano y lo abre campo-celular.html
  if(r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/recibir')){
    e.respondWith((async () => {
      try { const f = (await r.formData()).get('archivo'); if(f) await (await caches.open('gg-recibido')).put('archivo', new Response(f)); } catch(_){}
      return Response.redirect('campo-celular.html?recibido=1', 303);
    })());
    return;
  }
  if(r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(resp => {
      if(resp.ok){ const copia = resp.clone(); caches.open(GUARDADO).then(c => c.put(r, copia)); }
      return resp;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(g => g || (r.mode === 'navigate' ? caches.match('campo-celular.html') : Response.error())))
  );
});

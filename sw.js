// ============================================================
// Guarda en el celular las dos pantallas de celular para que abran sin señal:
// la carga de datos del asesor (campo-celular.html) y los resultados del productor (productor.html).
// Con señal: siempre trae la versión nueva y la guarda. Sin señal: usa la guardada.
// Los datos cargados no pasan por acá: quedan en el aparato (localStorage e IndexedDB).
// Solo funciona publicada en internet (https) o en localhost.
// ============================================================
const GUARDADO = 'gg-cel-v3';
const ARCHIVOS = [
  "./", "index.html", "campo-celular.html", "productor.html",
  "comun/base.js", "comun/base.css", "comun/iconos.js", "comun/celular-datos.js",
  "comun/logo-cabeza.png", "comun/icono-512.png",
  "comun/fondos/tambo.jpg", "comun/fondos/feedlot.jpg", "comun/fondos/cria.jpg",
  "libs/chart.umd.min.js", "manifest.webmanifest", "manifest-productor.webmanifest"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GUARDADO).then(c => Promise.allSettled(ARCHIVOS.map(a => c.add(a)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== GUARDADO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(resp => {
      if(resp.ok){ const copia = resp.clone(); caches.open(GUARDADO).then(c => c.put(r, copia)); }
      return resp;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(g => g || (r.mode === 'navigate' ? caches.match('campo-celular.html') : Response.error())))
  );
});

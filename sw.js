// ============================================================
// Guarda la aplicación en el aparato para que abra sin señal (celular en el campo).
// Con señal: siempre trae la versión nueva y la guarda. Sin señal: usa la guardada.
// Los datos cargados no pasan por acá: quedan en el aparato (localStorage e IndexedDB).
// Solo funciona publicada en internet (https) o en localhost; abierta como archivo no hace nada.
// ============================================================
const GUARDADO = 'gg-app-v1';
const ARCHIVOS = [
  "./",
  "01-campo.html",
  "02-clima.html",
  "03-01-forraje.html",
  "03-02-pasturas.html",
  "04-02-rodeo-cria.html",
  "04-03-Rodeo.html",
  "04-04-rodeo-feedlot.html",
  "05-02-requerimientos-cria.html",
  "05-Nutricion%20V5.html",
  "06-02-balance-cria.html",
  "06-Balance.html",
  "07-02-administracion-cria.html",
  "07-03Economia.html",
  "08.03-Informes.html",
  "09-Seguimiento.html",
  "app.html",
  "campo-celular.html",
  "cargar-ejemplo-cria.html",
  "index.html",
  "comun/arriba.js",
  "comun/base.css",
  "comun/base.js",
  "comun/borrador.js",
  "comun/borrar.js",
  "comun/celular-datos.js",
  "comun/celular-revisar.js",
  "comun/control-lechero.js",
  "comun/copia.js",
  "comun/costo-alimento.js",
  "comun/cria-admin.js",
  "comun/cria-clima.js",
  "comun/cria-ndvi.js",
  "comun/cria-oferta.js",
  "comun/cria-pastoreo.js",
  "comun/cria-potreros.js",
  "comun/cria-req.js",
  "comun/cria-resumen.js",
  "comun/cria-rodeo.js",
  "comun/curva-tambo.js",
  "comun/ejemplo-feedlot.js",
  "comun/ejemplo.js",
  "comun/entrega.js",
  "comun/especies.js",
  "comun/feedlot-rodeo.js",
  "comun/flujo.js",
  "comun/graficos-nutricion.js",
  "comun/graficos.js",
  "comun/icono-512.png",
  "comun/iconos.js",
  "comun/importar.js",
  "comun/informe.js",
  "comun/lluvia.js",
  "comun/logo-cabeza.png",
  "comun/logo-datos.js",
  "comun/logo.png",
  "comun/mezcladora.js",
  "comun/plegar.js",
  "comun/rodeo-grupos.js",
  "comun/seguimiento.js",
  "comun/silos.js",
  "comun/tanque.js",
  "comun/transicion.js",
  "comun/visitas.js",
  "libs/chart.umd.min.js",
  "libs/images/layers-2x.png",
  "libs/images/layers.png",
  "libs/images/marker-icon-2x.png",
  "libs/images/marker-icon.png",
  "libs/images/marker-shadow.png",
  "libs/images/spritesheet-2x.png",
  "libs/images/spritesheet.png",
  "libs/images/spritesheet.svg",
  "libs/leaflet.css",
  "libs/leaflet.draw.css",
  "libs/leaflet.draw.js",
  "libs/leaflet.js",
  "libs/tesseract.min.js",
  "libs/togeojson.umd.js",
  "libs/xlsx.full.min.js",
  "comun/fondos/cria.jpg",
  "comun/fondos/feedlot.jpg",
  "comun/fondos/tambo.jpg",
  "manifest.webmanifest"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GUARDADO).then(c => Promise.allSettled(ARCHIVOS.map(a => c.add(a)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== GUARDADO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== location.origin) return; // mapas satelitales y clima van directo a internet
  e.respondWith(
    fetch(r).then(resp => {
      if(resp.ok){ const copia = resp.clone(); caches.open(GUARDADO).then(c => c.put(r, copia)); }
      return resp;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(g => g || (r.mode === 'navigate' ? caches.match('campo-celular.html') : Response.error())))
  );
});

// ============================================================
// Lo cargado en el campo con el celular (extensión del asesor).
// Se guarda en el aparato (IndexedDB, porque las fotos y audios no entran en localStorage).
// Cada registro: muestra (comedero, bosta, pasto, etc.) o potrero dibujado con GPS.
// Viaja a la notebook en un archivo; allí queda "sin revisar" hasta que el asesor lo revisa.
// ============================================================
const GGCelular = (function(){
  const BASE = 'gg_celular', TABLA = 'registros';
  let db = null;
  function abrir(){
    if(db) return Promise.resolve(db);
    return new Promise((ok, mal) => {
      const r = indexedDB.open(BASE, 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore(TABLA, { keyPath: 'id' }); s.createIndex('estId', 'estId'); };
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = () => mal(r.error);
    });
  }
  const pedido = (modo, fn) => abrir().then(d => new Promise((ok, mal) => {
    const t = d.transaction(TABLA, modo), s = t.objectStore(TABLA), r = fn(s);
    t.oncomplete = () => ok(r && 'result' in r ? r.result : undefined);
    t.onerror = () => mal(t.error);
  }));
  const todos = () => pedido('readonly', s => s.getAll()).then(l => (l || []).sort((a, b) => String(b.creado).localeCompare(String(a.creado))));
  const guardar = reg => pedido('readwrite', s => s.put(reg));
  const borrar = id => pedido('readwrite', s => s.delete(id));
  const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(36).slice(2));

  // Tipos de muestra: los campos que pide cada uno (todos llevan además texto, voz, foto y lugar)
  const TIPOS = {
    comedero: { nombre: 'Comedero', lugar: 'Corral', campos: [['lectura', 'Lectura del comedero (0 a 4)', 'num'], ['sobrante', 'Sobrante (%)', 'num']] },
    bosta:    { nombre: 'Bosta', lugar: 'Corral o lote', campos: [['score', 'Score de bosta (1 a 5)', 'num']] },
    cc:       { nombre: 'Condición corporal', lugar: 'Corral, lote o grupo', campos: [['cc', 'Condición corporal (1 a 5)', 'num'], ['cabezas', 'Animales mirados', 'num']] },
    pasto:    { nombre: 'Pasto', lugar: 'Potrero', campos: [['marco', 'Marco (m²)', 'num'], ['verde', 'Peso verde (g)', 'num'], ['seco', 'Peso seco (g)', 'num'], ['altura', 'Altura (cm)', 'num'], ['cobertura', 'Cobertura (%)', 'num']] },
    silo:     { nombre: 'Silo', lugar: 'Silo', campos: [['ancho', 'Ancho (m)', 'num'], ['alto', 'Alto (m)', 'num'], ['largo', 'Largo (m)', 'num']] },
    lluvia:   { nombre: 'Lluvia', lugar: 'Pluviómetro', campos: [['mm', 'Milímetros', 'num']] },
    agua:     { nombre: 'Agua', lugar: 'Bebedero o aguada', campos: [['estado', 'Cómo está (limpio, sucio, poca agua…)', 'txt']] },
    mixer:    { nombre: 'Lo que carga el mixer', lugar: 'Mixer o tanda', campos: [['alimento', 'Alimento', 'txt'], ['kg', 'Kilos cargados', 'num']] },
    pesada:   { nombre: 'Pesada del corral', lugar: 'Corral', campos: [['cabezas', 'Cabezas pesadas', 'num'], ['kgTotal', 'Kilos totales', 'num'], ['kgCab', 'Peso promedio (kg)', 'num']] },
    tacto:    { nombre: 'Tacto', lugar: 'Rodeo o lote', campos: [['tactadas', 'Vientres tactados', 'num'], ['prenadas', 'Preñadas', 'num'], ['cabeza', 'Cabeza (preñez temprana)', 'num'], ['cuerpo', 'Cuerpo', 'num'], ['cola', 'Cola', 'num']] },
    destete:  { nombre: 'Peso al destete', lugar: 'Rodeo o lote', campos: [['terneros', 'Terneros pesados', 'num'], ['kgCab', 'Peso promedio (kg)', 'num']] },
    aguada:   { nombre: 'Aguada', lugar: 'Aguada o represa', campos: [['estado', 'Cómo está (llena, baja, sucia…)', 'txt']] },
    nota:     { nombre: 'Nota libre', lugar: 'Dónde', campos: [] }
  };

  // Qué se carga en cada módulo de cada sistema ('potrero' = dibujar con GPS)
  const CARGAS = {
    tambo:   { otras: ['nota', 'pasto', 'lluvia', 'potrero'] }, // lo demás va por la recorrida (celular-recorrida.js)
    feedlot: { inicio: ['potrero', 'lluvia', 'nota'], forraje: ['silo', 'agua', 'nota'], rodeofeed: ['pesada', 'nota'], balance: ['mixer', 'comedero', 'bosta', 'nota'] },
    cria:    { inicio: ['potrero', 'pasto', 'lluvia', 'nota'], pasturas: ['aguada', 'nota'], rodeocria: ['cc', 'tacto', 'destete', 'nota'] }
  };
  const NOMBRE_POTRERO = { tambo: 'Dibujar lote o corral con GPS', feedlot: 'Dibujar corral con GPS', cria: 'Dibujar potrero con GPS' };

  // Superficie de un polígono de puntos GPS [lat, lon], en hectáreas (esfera, igual criterio que el mapa de Campo)
  function hectareas(p){
    if(!p || p.length < 3) return 0;
    const R = 6378137, rad = Math.PI / 180;
    let s = 0;
    for(let i = 0; i < p.length; i++){
      const a = p[i], b = p[(i + 1) % p.length];
      s += (b[1] - a[1]) * rad * (2 + Math.sin(a[0] * rad) + Math.sin(b[0] * rad));
    }
    return Math.abs(s * R * R / 2) / 10000;
  }
  function metros(a, b){
    const R = 6371000, rad = Math.PI / 180, dl = (b[0] - a[0]) * rad, dn = (b[1] - a[1]) * rad;
    const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Archivo para pasar a la notebook
  async function exportar(soloNuevos){
    const l = (await todos()).filter(r => !soloNuevos || !r.exportado);
    return { tipo: 'gg-celular', version: 1, creado: new Date().toISOString(), registros: l };
  }
  async function marcarExportados(ids){
    for(const r of await todos()) if(ids.includes(r.id)){ r.exportado = new Date().toISOString(); await guardar(r); }
  }
  // Agrega sin duplicar (mismo id = mismo registro). Devuelve cuántos entraron.
  async function importar(obj){
    if(!obj || obj.tipo !== 'gg-celular' || !Array.isArray(obj.registros)) throw new Error('No es un archivo del celular');
    const ya = Object.fromEntries((await todos()).map(r => [r.id, r]));
    let n = 0;
    for(const r of obj.registros){
      // Ya traído: entra de nuevo solo si se corrigió en el celular después
      if(!r || !r.id || (ya[r.id] && !(r.modificado && r.modificado > (ya[r.id].modificado || '')))) continue;
      r.corregido = !!ya[r.id]; if(ya[r.id] && ya[r.id].destino) r.destino = ya[r.id].destino;
      r.estado = 'sin revisar'; r.importado = new Date().toISOString(); await guardar(r); n++;
    }
    return n;
  }

  // Foto achicada (lado mayor 1280 px) para que no llene el celular
  function achicarFoto(archivo, lado = 1280){
    return new Promise((ok, mal) => {
      const img = new Image(), url = URL.createObjectURL(archivo);
      img.onload = () => {
        const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la foto')); };
      img.src = url;
    });
  }
  const aTexto = blob => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(blob); });

  return { TIPOS, CARGAS, NOMBRE_POTRERO, todos, guardar, borrar, nuevoId, hectareas, metros, exportar, marcarExportados, importar, achicarFoto, aTexto };
})();

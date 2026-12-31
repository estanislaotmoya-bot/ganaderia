// ============================================================
// Agricultura (tambo y feedlot): datos de cada lote. Acá se guardan y se calculan; la pantalla está en agricultura-pantalla.js.
// - Lo anotado: siembras, cortes, mediciones, análisis de suelo, riegos, labores y gastos (por lote y con fecha). La plata va en Rdo. económico: acá no se ve ni se carga.
// - Acá va la biomasa estimada por carros y el número de corte. Lo fino (aro, materia seca, análisis) va en Forrajes, y se copia solo a esta historia. Los cruza cortes-stock.js.
// - Clima y suelo del lugar: archivo de Open-Meteo. Lluvia y evapotranspiración, ERA5; suelo, ERA5-Land.
//   La misma serie para este año y los 10 anteriores, así se pueden comparar.
// Solo dato: nunca dice cuándo cortar ni cuándo sembrar.
// ============================================================
const GGAgro = (function(){
  const DIA = 864e5, est = () => GG.establecimiento(), hay = v => v !== undefined && v !== null && v !== '';
  const sumar = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dias = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / DIA);
  const hoy = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const prom = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : null;

  // ---------- Guardado, por campo ----------
  const leer = () => (GG.leer(CLAVES.AGRICULTURA) || {})[(est() || {}).id] || {};
  function cambiar(fn, id){
    const t = GG.leer(CLAVES.AGRICULTURA) || {}, k = id || est().id, c = t[k] = t[k] || {};
    fn(c);
    localStorage.setItem(CLAVES.AGRICULTURA, JSON.stringify(t));
  }

  // ---------- Lotes ----------
  // todos: también los que son infraestructura, para poder cambiarles el uso
  const todos = () => { const e = est(); return e ? ((GG.leer(CLAVES.CAMPO) || {}).lots || []).filter(l => l.establishmentId === e.id && (l.tipo || 'lote') === 'lote') : []; };
  const lotes = () => todos().filter(l => !/infraestructura/i.test(l.categoria || ''));
  const deForrajes = () => (((GG.leer(CLAVES.FORRAJE) || {}).byEstab || {})[(est() || {}).id] || {}).lotes || [];
  const enForrajes = l => deForrajes().find(x => String(x.m1Id || '') === String(l.id)) || null;

  // ---------- Lo anotado ----------
  const CULTIVOS = ['Alfalfa', 'Maíz para silo', 'Maíz para grano', 'Sorgo', 'Avena', 'Cebada', 'Raigrás', 'Trigo', 'Triticale', 'Moha', 'Gatton panic', 'Pastura mezcla', 'Otra pastura', 'Soja'];
  // [clave, texto, tipo, mínimo, máximo u opciones]
  const TIPOS = {
    corte: { nombre: 'Corte o cosecha', campos: [['nro', 'Número de corte', 'num', 1, 30], ['destino', 'Para qué', 'op', ['Verde', 'Silo', 'Rollo', 'Pastoreo', 'Grano']], ['flor', 'Floración al corte (%)', 'num', 0, 100], ['altura', 'Altura del rastrojo (cm)', 'num', 0, 100], ['ha', 'Hectáreas cortadas', 'num', 0, 5000], ['carros', 'Carros o rollos levantados', 'num', 0, 5000], ['carro', 'Cuál carro o rollo', 'carro'], ['verde', 'Tal cual (kg por hectárea)', 'num', 0, 150000], ['rollos', 'Rollos hechos', 'num', 0, 5000], ['fin', 'Con esto terminó el cultivo', 'si']] },
    medicion: { nombre: 'Medición a campo', campos: [['altura', 'Altura del cultivo (cm)', 'num', 0, 500], ['estado', 'Estado', 'txt'], ['plantas', 'Plantas por m²', 'num', 0, 2000], ['ts', 'Temperatura del suelo medida (°C)', 'num', -10, 60], ['prof', 'A qué profundidad (cm)', 'num', 0, 100]] },
    siembra: { nombre: 'Siembra', campos: [['cultivo', 'Cultivo', 'cultivo'], ['variedad', 'Variedad o híbrido', 'txt'], ['dosif', 'Tipo de dosificación', 'op', ['Placa mecánica', 'Neumática por vacío', 'Neumática por presión', 'Dedos', 'Rodillo acanalado', 'Rodillo dentado o chevrón', 'Neumática con cabezal', 'Al voleo']], ['cuerpos', 'Número de cuerpos o bajadas', 'num', 1, 200], ['hileras', 'Distancia entre cuerpos (cm)', 'num', 1, 200], ['vel', 'Velocidad de avance (km/h)', 'num', 0.5, 40], ['pmg', 'Peso de mil semillas (g)', 'num', 0.05, 1000], ['densidad', 'Densidad', 'num', 0, 1000000], ['unidad', 'Medida en', 'op', ['kg/ha', 'semillas/ha', 'semillas por metro']], ['profSem', 'Profundidad de la semilla (cm)', 'num', 0, 30], ['anterior', 'Cultivo anterior', 'txt'], ['aprox', 'La fecha de siembra es aproximada', 'si'], ['ts', 'Temperatura del suelo medida (°C)', 'num', -10, 60]] },
    suelo: { nombre: 'Análisis de suelo', campos: [['prof', 'Profundidad (cm)', 'txt'], ['ph', 'pH', 'num', 3, 11], ['mo', 'Materia orgánica (%)', 'num', 0, 30], ['p', 'Fósforo (ppm)', 'num', 0, 500], ['n', 'Nitrógeno de nitratos (ppm)', 'num', 0, 500], ['nt', 'Nitrógeno total (%)', 'num', 0, 5], ['k', 'Potasio (meq/100 g)', 'num', 0, 20], ['s', 'Azufre de sulfatos (ppm)', 'num', 0, 500], ['ce', 'Conductividad (dS/m)', 'num', 0, 50], ['textura', 'Textura', 'txt']] },
    aguaRiego: { nombre: 'Análisis de agua de riego', campos: [['de', 'De dónde es el agua', 'op', ['Pozo', 'Canal', 'Río o arroyo', 'Represa', 'Red']], ['origen', 'Cómo se supo', 'op', ['Laboratorio', 'Medido en el campo', 'Lo informó el productor']], ['ce', 'Conductividad (µS/cm)', 'num', 0, 50000], ['ph', 'pH', 'num', 3, 12], ['na', 'Sodio (meq/l)', 'num', 0, 500], ['ca', 'Calcio (meq/l)', 'num', 0, 500], ['mg', 'Magnesio (meq/l)', 'num', 0, 500], ['ras', 'RAS, si la da el laboratorio', 'num', 0, 200], ['bic', 'Bicarbonatos (meq/l)', 'num', 0, 100], ['cl', 'Cloruros (meq/l)', 'num', 0, 500], ['b', 'Boro (mg/l)', 'num', 0, 50]] },
    labor: { nombre: 'Riego, fertilización o labor', campos: [['que', 'Qué se hizo', 'op', ['Riego', 'Fertilización', 'Pulverización', 'Labranza', 'Otra']], ['producto', 'Producto', 'txt'], ['dosis', 'Dosis (kg o litros por hectárea)', 'num', 0, 50000], ['mm', 'Riego (mm)', 'num', 0, 500]] },
    gasto: { nombre: 'Otro gasto', campos: [['concepto', 'Concepto', 'txt'], ['monto', 'Monto ($ por hectárea)', 'num', 0, 1000000000], ['prev', 'Todavía no se pagó: es un gasto previsto', 'si']], aparte: true }, // se carga y se ve en Rdo. económico (costo-lote-pantalla.js)
    nota: { nombre: 'Observación', campos: [] },
    recorrida: { nombre: 'Recorrida', campos: [['ts', 'Temperatura del suelo medida (°C)', 'num', -10, 60], ['prof', 'A qué profundidad (cm)', 'num', 0, 100]], aparte: true } // con puntos: agricultura-lote.js
  };
  // Agua de riego: referencias de Ayers y Westcot, FAO 29, 1985 (sin restricción de uso, leve a moderada, severa). Cloruros y RAS, para riego por superficie.
  const RIEGO = { ce: 'menos de 700 sin restricción, 700 a 3.000 leve a moderada, más de 3.000 severa', ph: '6,5 a 8,4 es lo normal', ras: 'menos de 3 sin restricción, 3 a 9 leve a moderada, más de 9 severa', cl: 'menos de 4 sin restricción, 4 a 10 leve a moderada, más de 10 severa', b: 'menos de 0,7 sin restricción, 0,7 a 3 leve a moderada, más de 3 severa' };
  // RAS (relación de adsorción de sodio): la del laboratorio o sodio / raíz de (calcio + magnesio) / 2, en meq/l
  const ras = r => hay(r.ras) ? r.ras : hay(r.na) && hay(r.ca) && hay(r.mg) && r.ca + r.mg > 0 ? r.na / Math.sqrt((r.ca + r.mg) / 2) : null;
  // Kilos tal cual por hectárea de un corte o de lo medido en Forrajes: lo pesado o, si solo hay materia seca, los kilos secos con su porcentaje
  const talCual = r => { const ms = r.ms || (r.msFo || {}).v; return hay(r.verde) ? r.verde : hay(r.kg) && ms > 0 ? Math.round(r.kg / ms * 100) : null; };
  const registros = id => ((leer().regs || {})[id] || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
  // Un corte, una medición o el cultivo sembrado cambian el stock: las otras pantallas rehacen sus cuentas al abrirse. La plata no lo cambia.
  const pesa = r => r && r.tipo === 'siembra' ? r.cultivo + r.fecha : r && !r.deForrajes && ['corte', 'medicion'].includes(r.tipo) ? JSON.stringify(Object.entries(r).filter(x => !['cProd', 'cLab', 'obs', 'nro', 'flor', 'corral', 'corralN', 'msFo', 'kgSale'].concat(r.kgSale ? 'kg' : []).includes(x[0])).sort()) : '';
  const pedirCuentas = () => localStorage.setItem(GG.PENDIENTE, JSON.stringify(['03-01-forraje.html', '05-Nutricion V5.html', '06-Balance.html', '07-03Economia.html']));
  function avisar(lote, a, b){ if(pesa(a) !== pesa(b)) pedirCuentas(); }
  const uno = (lote, id) => ((leer().regs || {})[lote] || []).find(x => x.id === id);
  function guardar(lote, r){ avisar(lote, uno(lote, r.id), r); cambiar(c => { c.regs = c.regs || {}; c.regs[lote] = (c.regs[lote] || []).filter(x => x.id !== r.id).concat(r); }); }
  function borrar(lote, id){ avisar(lote, uno(lote, id), null); cambiar(c => { c.regs[lote] = c.regs[lote].filter(x => x.id !== id); }); }

  // Forrajes pisa la medición anterior: acá queda cada una con su fecha
  function traerMediciones(){
    const nuevas = [];
    lotes().forEach(l => {
      const f = enForrajes(l), fecha = f && (f.medPor && 'biomasaKgMsHa' in f.medPor ? f.medPor.biomasaKgMsHa : f.medFecha || f.msFecha); // la fecha de los kilos, no la de la materia seca
      const kg = Number(f && (hay(f.trasCorte) ? f.sinCortar : f.biomasaKgMsHa));
      if(!fecha || f.deAgro || !(kg > 0)) return;
      const r = { id: 'f_' + fecha, tipo: 'medicion', fecha, kg, deForrajes: true };
      if(Number(f.msPct) > 0) r.ms = Number(f.msPct);
      if(Number(f.standPlM2) > 0) r.plantas = Number(f.standPlM2);
      const ya = registros(l.id).find(x => x.id === r.id);
      if(!ya || JSON.stringify(ya) !== JSON.stringify(r)) nuevas.push([l.id, r]);
    });
    nuevas.forEach(([id, r]) => guardar(id, r));
  }

  // Qué hay en el lote: la última siembra anotada, hasta la cosecha que lo terminó. Si no hay, lo que diga Forrajes.
  function sembrado(l, fecha){
    const f = fecha || GG.fechaVisita(), rs = registros(l.id).filter(r => r.fecha <= f), s = rs.find(r => r.tipo === 'siembra' && r.cultivo), fin = rs.find(r => r.tipo === 'corte' && r.fin);
    if(fin && (!s || s.fecha <= fin.fecha)) return { nombre: 'Sin cultivo', desde: fin.fecha, libre: true };
    if(s) return { nombre: s.cultivo, siembra: s.fecha, variedad: s.variedad };
    return null;
  }
  // Forrajes trae los lotes del mapa con un pasto puesto de entrada: hasta que alguien lo mida o lo elija, no está confirmado
  const sinTocar = x => x.obs === 'Importado desde mapa Campo' && !x.medFecha && !x.msFecha && !(Number(x.biomasaKgMsHa) > 0) && !(x.muestras || []).length && x.calOrigen !== 'laboratorio';
  // Cultivo elegido de la lista de lotes, sin fecha de siembra ni ningún otro dato: AGRICULTURA > elegido[lote] = [{ c: cultivo o '', f: desde cuándo, tras: cosecha del mismo día }].
  // Manda una siembra anotada; después de una cosecha que terminó el cultivo vale solo lo elegido más tarde. No pasa nada a Forrajes.
  const elegidos = l => ((leer().elegido || {})[l.id] || []).slice().sort((a, b) => a.f.localeCompare(b.f));
  function elegido(l, f, libre){
    const es = elegidos(l), e = libre ? es.filter(x => x.f <= f && (x.f > libre || x.tras === libre)).pop() : es.filter(x => x.f <= f).pop() || es[0];
    return e && e.c ? { nombre: e.c, elegido: true } : null;
  }
  function elegir(l, c){
    const f = GG.fechaVisita(), s = sembrado(l, f), otros = elegidos(l).filter(x => x.f !== f), u = otros.filter(x => x.f < f).pop();
    // Si desde lo elegido antes no se anotó nada en el lote, es una corrección y no un cambio de cultivo
    const l2 = u && !registros(l.id).some(r => r.fecha >= u.f && r.fecha <= f) ? otros.filter(x => x !== u) : otros;
    if(c || l2.length) l2.push(Object.assign({ c, f }, s && s.libre && s.desde === f ? { tras: f } : {}));
    cambiar(x => { (x.elegido = x.elegido || {})[l.id] = l2; });
  }
  function cultivo(l, fecha){
    const s = sembrado(l, fecha); if(s && !s.libre) return s;
    const e = elegido(l, fecha || GG.fechaVisita(), s && s.desde); if(e || s) return e || s;
    const x = enForrajes(l), n = x && String(x.alimentoNombre || '').split(' — ')[0];
    return n && n !== 'Personalizado' ? Object.assign({ nombre: n, segun: 'Forrajes' }, sinTocar(x) ? { supuesto: true } : {}) : null;
  }

  // Cortes de un lote, del más viejo al más nuevo, con los días y la lluvia desde el anterior. No cruza de un cultivo a otro.
  // num: el número de corte. Se cuenta por año, desde el mes que se elige en cada campo (julio si no se eligió), y empieza de nuevo con otra siembra; si se anotó uno a mano, sigue desde ahí.
  const mesInicio = () => leer().inicioCortes || 7, ponerMesInicio = m => cambiar(c => { c.inicioCortes = m; });
  const campañaDe = (f, m = mesInicio()) => Number(f.slice(0, 4)) - (Number(f.slice(5, 7)) < m ? 1 : 0);
  function cortes(l){
    const todos = registros(l.id).slice().reverse(), r = [], m = mesInicio();
    let ant = null, num = 0, camp = null;
    todos.forEach(x => {
      if(x.tipo === 'siembra'){ ant = null; num = 0; }
      if(x.tipo !== 'corte') return;
      if(campañaDe(x.fecha, m) !== camp){ camp = campañaDe(x.fecha, m); num = 0; }
      // Carros del día: el mismo corte dura varios días. Con más de 10 días sin carros, ya es otro corte.
      const sigue = !!x.dia && r.length > 0 && !!r[r.length - 1].dia && !!ant && num > 0 && dias(ant, x.fecha) <= 10;
      num = x.nro || (sigue ? num : num + 1);
      r.push(Object.assign({}, x, { num, camp, sigue, dias: ant && !sigue ? dias(ant, x.fecha) : null, lluvia: ant && !sigue ? lluvia(ant, x.fecha) : null }));
      ant = x.fin ? null : x.fecha; if(x.fin) num = 0;
    });
    return r;
  }

  // ---------- Clima y suelo del lugar ----------
  let porDia = null, porDiaId = null;
  function mm(f){
    const id = est().id;
    if(porDiaId !== id){ porDia = GGLluvia.porDia(id); porDiaId = id; }
    const a = porDia[f], c = ((leer().clima || {}).dias || {})[f];
    return a && a.mm != null ? Number(a.mm) : c && c[0] != null ? c[0] : null; // lo anotado en Clima vale más
  }
  // Lluvia después de una fecha y hasta otra. null si falta más de 1 día de cada 10.
  function lluvia(desde, hasta){
    let t = 0, faltan = 0; const n = dias(desde, hasta);
    for(let i = 1; i <= n; i++){ const x = mm(sumar(desde, i)); if(x === null) faltan++; else t += x; }
    return n > 0 && faltan <= Math.max(1, n / 10) ? t : null;
  }
  const archivo = async (desde, hasta, vars, modelo, otra) => {
    const e = est(), r = await fetch('https://archive-api.open-meteo.com/v1/archive?latitude=' + e.lat + '&longitude=' + (e.lon ?? e.lng) + '&start_date=' + desde + '&end_date=' + hasta + '&daily=' + vars + '&models=' + modelo + '&timezone=auto');
    if(r.status === 429 && !otra){ await pausa(); return archivo(desde, hasta, vars, modelo, true); }
    if(!r.ok) throw new Error('clima');
    return (await r.json()).daily;
  };
  const SUELO = 'soil_temperature_0_to_7cm_mean,soil_moisture_0_to_7cm_mean,soil_moisture_7_to_28cm_mean', r1 = x => x == null ? null : Math.round(x * 10) / 10, pct = x => x == null ? null : Math.round(x * 1000) / 10;
  // Si el servicio está ocupado, espera un minuto y prueba una vez más
  const pausa = () => new Promise(r => setTimeout(r, 62000));
  const ubicado = () => { const e = est(); return !!e && Number(e.lat) && Number(e.lon ?? e.lng); };
  // Últimos 14 meses, una vez por día. dias[fecha] = [mm, evapotranspiración, °C suelo, % agua 0-7 cm, % agua 7-28 cm]
  async function traerClima(){
    if(!ubicado() || (leer().clima || {}).al === hoy()) return false;
    const id = est().id, desde = sumar(hoy(), -430);
    const [a, s] = await Promise.all([archivo(desde, hoy(), 'precipitation_sum,et0_fao_evapotranspiration', 'era5'), archivo(desde, hoy(), SUELO, 'era5_land')]);
    const d = {}, q = {};
    a.time.forEach((f, i) => { q[f] = [r1(a.precipitation_sum[i]), r1(a.et0_fao_evapotranspiration[i]), null, null, null]; });
    s.time.forEach((f, i) => { const x = q[f] = q[f] || [null, null]; x[2] = r1(s.soil_temperature_0_to_7cm_mean[i]); x[3] = pct(s.soil_moisture_0_to_7cm_mean[i]); x[4] = pct(s.soil_moisture_7_to_28cm_mean[i]); });
    Object.keys(q).forEach(f => { if(q[f].some(v => v != null)) d[f] = q[f]; });
    cambiar(c => { c.clima = { al: hoy(), dias: d }; }, id);
    return true;
  }
  // Los 10 años anteriores, por quincena (0 a 23): promedio, mínimo y máximo. Se trae una vez por año.
  const quincena = f => (Number(f.slice(5, 7)) - 1) * 2 + (Number(f.slice(8)) > 15 ? 1 : 0);
  async function traerHistoria(){
    const y = Number(hoy().slice(0, 4));
    if(!ubicado() || (leer().historia || {}).hasta === y - 1) return false;
    const id = est().id, tramos = [[y - 10, y - 6], [y - 5, y - 1]], a = {}, sumaQ = (k, f, v) => { if(v == null) return; const z = f.slice(0, 4) + '|' + quincena(f); (a[k] = a[k] || {}); (a[k][z] = a[k][z] || []).push(v); };
    // De a un pedido por vez: el servicio gratuito frena si se le pide todo junto
    for(const [d, h] of tramos){
      const x = await archivo(d + '-01-01', h + '-12-31', 'precipitation_sum', 'era5'); x.time.forEach((f, i) => sumaQ('mm', f, x.precipitation_sum[i]));
      const y = await archivo(d + '-01-01', h + '-12-31', 'soil_temperature_0_to_7cm_mean', 'era5_land'); y.time.forEach((f, i) => sumaQ('ts', f, y.soil_temperature_0_to_7cm_mean[i]));
    }
    const res = (k, fn) => Array.from({ length: 24 }, (_, i) => { const l = Object.keys(a[k] || {}).filter(z => z.endsWith('|' + i)).map(z => fn(a[k][z])); return l.length ? [r1(prom(l)), r1(Math.min(...l)), r1(Math.max(...l))] : null; });
    cambiar(c => { c.historia = { desde: y - 10, hasta: y - 1, mm: res('mm', l => l.reduce((s, v) => s + v, 0)), ts: res('ts', prom) }; }, id);
    return true;
  }
  // Campaña de julio a junio. Cada quincena: este año (de la misma serie que los anteriores) y los 10 años.
  function campaña(){
    const c = leer(), f = hoy(), y = Number(f.slice(0, 4)) - (Number(f.slice(5, 7)) < 7 ? 1 : 0), d = (c.clima || {}).dias || {}, filas = [];
    for(let i = 0; i < 24; i++){
      const q = (i + 12) % 24, año = q >= 12 ? y : y + 1, mes = String(Math.floor(q / 2) + 1).padStart(2, '0'), pre = año + '-' + mes, ds = Object.keys(d).filter(x => x.startsWith(pre) && quincena(x) === q);
      const largo = q % 2 ? new Date(Date.UTC(año, Math.floor(q / 2) + 1, 0)).getUTCDate() - 15 : 15, m = ds.map(x => d[x][0]).filter(v => v != null), t = ds.map(x => d[x][2]).filter(v => v != null);
      filas.push({ q, mes: Number(mes), segunda: q % 2 === 1, mm: m.length >= largo - 1 ? m.reduce((s, v) => s + v, 0) : null, ts: t.length >= 5 ? prom(t) : null, hmm: ((c.historia || {}).mm || [])[q] || null, hts: ((c.historia || {}).ts || [])[q] || null });
    }
    return { nombre: y + '/' + String(y + 1).slice(2), filas, historia: c.historia || null };
  }
  // Último dato de suelo y de lluvia guardado
  function suelo(){ const d = (leer().clima || {}).dias || {}, f = Object.keys(d).filter(x => d[x][2] != null).sort().pop(); return f ? { fecha: f, ts: d[f][2], h1: d[f][3], h2: d[f][4] } : null; }

  const conDibujo = l => l.geometry && l.geometry.type === 'Polygon';

  return { est, leer, cambiar, lotes, todos, enForrajes, sembrado, sinTocar, pedirCuentas, CULTIVOS, TIPOS, talCual, registros, guardar, borrar, traerMediciones, cultivo, elegir, cortes, campañaDe, mesInicio, ponerMesInicio, RIEGO, ras, mm, lluvia, olvidarLluvia: () => { porDiaId = null; }, traerClima, traerHistoria, campaña, suelo, conDibujo, dias, sumar, hoy, hay };
})();

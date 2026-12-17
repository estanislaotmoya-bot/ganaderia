// ============================================================
// Recorrida de la visita de tambo en el celular: qué se mide, en orden, y en qué corral, silo o ración.
// GGRecorrida: pasos, casilleros y lista del campo (la usan el celular y la notebook). No toca la pantalla.
// La lista del campo lleva solo nombres: se arma en Campo, "Preparar el celular".
// ============================================================
const GGRecorrida = (function(){
  const PASOS = [
    { k: 'comedero', nombre: 'Comederos', tipo: 'rcomedero', items: 'raciones', uno: 'corral' },
    { k: 'penn', nombre: 'Penn State', tipo: 'rpenn', items: 'raciones', uno: 'ración' },
    { k: 'mixer', nombre: 'Mixer y kilos entregados', tipo: 'rmixer', items: 'raciones', uno: 'corral' },
    { k: 'silo', nombre: 'Silos', tipo: 'rsilo', items: 'silos', uno: 'silo' },
    { k: 'lote', nombre: 'Materia seca de la pastura', tipo: 'rlote', items: 'lotes', uno: 'lote' },
    { k: 'guardado', nombre: 'Rollos, granos y balanceados', tipo: 'rguardado', items: 'guardado', uno: 'alimento' },
    { k: 'agua', nombre: 'Agua', tipo: 'ragua', items: 'aguas', uno: 'punto de agua' },
    { k: 'animal', nombre: 'Bosta, rumia y condición', tipo: 'ranimal', items: 'corrales', uno: 'corral' },
    { k: 'leche', nombre: 'Leche del tanque', tipo: 'rleche' }
  ];
  const esTipo = t => PASOS.some(p => p.tipo === t), pasoDe = t => PASOS.find(p => p.tipo === t);
  const TOMAN = [['ordene', 'Vacas en ordeñe'], ['prenadas', 'Preñadas o preparto'], ['secas', 'Secas'], ['guachera', 'Guachera'], ['recria', 'Recría'], ['toros', 'Toros']];

  // Casilleros de cada paso. t: num, op (elegir una), filas (varias muestras), multi, si, fecha
  function campos(tipo, item){
    item = item || {};
    const n = (k, nombre, min, max, mas) => Object.assign({ k, n: nombre, t: 'num', min, max }, mas);
    const kg = [n('total', 'Total entregado en el día, si tenés solo el total (kg)', 0, 200000), n('sobranteKg', 'Lo que sobró, pesado (kg)', 0, 100000)];
    const seco = { k: 'muestras', n: 'Muestras de materia seca, en gramos y sin el recipiente', t: 'filas', col: [['f', 'Fresco'], ['s', 'Seco']], uno: 'muestra', max: 5000 };
    const ms = n('ms', 'Materia seca, si ya la tenés (%)', 1, 99);
    switch(tipo){
      case 'rcomedero': return [
        { k: 'nota', n: 'Nota de comedero, antes de servir', t: 'op', op: [['0', '0. Limpio'], ['1', '1. Capa fina, menos de 10%'], ['2', '2. De 25 a 50%'], ['3', '3. Más de 50%'], ['4', '4. Sin tocar']] },
        n('sobrante', 'Sobrante, a ojo (%)', 0, 50)];
      case 'rpenn': return [n('t19', 'Más de 19 mm', 0, 5000), n('t8', '8 a 19 mm', 0, 5000), n('t4', '4 a 8 mm', 0, 5000), n('pan', 'Fondo', 0, 5000)];
      case 'rmixer': return (item.mezcla || []).map(x => n('kg:' + x.key, x.nombre + ' (kg en el día)', 0, 100000)).concat(kg);
      case 'rsilo': return [n('largo', 'Largo que queda, en el piso (m)', 0, 500), seco, ms, n('ph', 'pH', 0, 14), n('temp', 'Temperatura del frente (°C)', -5, 90), n('amb', 'Temperatura del ambiente (°C)', -15, 55)];
      case 'rlote': return [seco, ms];
      case 'rguardado': return [n('cantidad', 'Cuánto queda' + (item.unidad ? ' (' + item.unidad + ')' : ''), 0, 1000000)];
      case 'ragua': return [n('ce', 'Conductividad', 0, 100000), { k: 'unidad', n: 'Unidad del aparato', t: 'op', op: [['us', 'µS/cm'], ['ms', 'mS/cm'], ['ppm', 'ppm']], fijo: item.unidad || 'us', corto: true },
        n('ph', 'pH', 0, 14), n('temp', 'Temperatura (°C)', 0, 60),
        { k: 'donde', n: 'Dónde se midió', t: 'op', op: [['bebedero', 'Bebedero'], ['tanque', 'Tanque'], ['pozo', 'Salida del pozo'], ['represa', 'Represa'], ['rio', 'Río o canal'], ['red', 'Red o canilla']], fijo: item.donde || '', corto: true },
        { k: 'sol', n: 'Sol o sombra', t: 'op', op: [['sol', 'Al sol'], ['sombra', 'A la sombra']], corto: true },
        { k: 'toma', n: 'Quién la toma', t: 'multi', op: TOMAN, fijo: item.toma || [], corto: true },
        { k: 'algas', n: 'Algas o verdín a la vista', t: 'si' }, { k: 'sedimento', n: 'Sedimento o agua turbia', t: 'si' }];
      case 'ranimal': {
        const vacas = (k, nombre, min, max) => ({ k, n: nombre, t: 'filas', col: [['v', 'Valor'], ['car', 'Caravana (opcional)', 'txt']], uno: 'vaca', min, max });
        return [{ k: 'bosta', n: 'Nota de bosta', t: 'op', op: [['1', '1. Muy líquida'], ['2', '2. Blanda, sin forma'], ['3', '3. Torta de 3 a 4 cm'], ['4', '4. Firme'], ['5', '5. Muy dura']] },
          n('miradas', 'Vacas miradas para la rumia', 1, 5000), n('rumiando', 'De esas, cuántas rumiaban', 0, 5000), vacas('cc', 'Condición corporal (1 a 5), una por vaca', 1, 5)]
          .concat(item.preparto ? [vacas('orina', 'pH de orina, uno por vaca', 4, 9.5)] : []);
      }
      case 'rleche': return [{ k: 'dia', n: 'Día del vale', t: 'fecha' }, n('litros', 'Litros del tanque', 1, 500000), n('temp', 'Temperatura (°C)', 0, 40)];
    }
    return [];
  }

  const prom = l => l.reduce((s, v) => s + v, 0) / l.length, coma = (v, d) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: d ?? 2 });
  // Materia seca: cada muestra vale igual. Las que no tienen el peso seco quedan pendientes.
  function materiaSeca(v){
    const l = (v.muestras || []).filter(m => m.f > 0 && m.s > 0);
    if(l.length) return Number(prom(l.map(m => m.s / m.f * 100)).toFixed(2));
    return v.ms > 0 ? v.ms : null;
  }
  const faltaSeco = v => (v.muestras || []).some(m => m.f > 0 && !(m.s > 0));
  const rumia = v => v.miradas > 0 && v.rumiando !== undefined ? Math.round(v.rumiando / v.miradas * 100) : null;

  // Lo que no puede ser, antes de guardar. '' si está bien.
  function error(tipo, v){
    if(tipo === 'rpenn'){
      const k = ['t19', 't8', 't4', 'pan'];
      if(k.some(x => v[x] !== undefined) && k.some(x => v[x] === undefined)) return 'Faltan bandejas: cargá las cuatro. Si una quedó vacía, poné 0.';
      if(k.every(x => v[x] === 0)) return 'Las cuatro bandejas están en 0.';
    }
    if((v.muestras || []).some(m => m.s > m.f)) return 'El peso seco no puede ser mayor que el fresco.';
    if((v.muestras || []).some(m => m.s !== undefined && m.f === undefined)) return 'Hay una muestra con peso seco y sin peso fresco.';
    if(v.rumiando > v.miradas) return 'No pueden rumiar más vacas que las miradas.';
    if((v.rumiando !== undefined) !== (v.miradas !== undefined)) return 'Para la rumia hacen falta los dos números: las vacas miradas y cuántas rumiaban.';
    if(tipo === 'rleche' && v.litros === undefined && v.temp !== undefined) return 'Faltan los litros.';
    return '';
  }
  // La cuenta que se ve mientras se carga
  function cuenta(tipo, v){
    if(tipo === 'rpenn'){
      const k = ['t19', 't8', 't4', 'pan'], t = k.reduce((s, x) => s + (v[x] || 0), 0);
      return t > 0 && k.every(x => v[x] !== undefined) ? 'En % del total: ' + k.map(x => coma(v[x] / t * 100, 0)).join(' / ') + '.' : 'En gramos o en %, las cuatro bandejas.';
    }
    if(tipo === 'rsilo' || tipo === 'rlote'){ const m = materiaSeca(v); return (m !== null ? 'Materia seca: ' + coma(m, 1) + '%. ' : '') + (faltaSeco(v) ? 'Falta el peso seco: podés guardar y completarlo después.' : ''); }
    if(tipo === 'ranimal'){
      const r = rumia(v), l = (v.cc || []).map(x => x.v).filter(x => x > 0), o = (v.orina || []).map(x => x.v).filter(x => x > 0);
      return [r !== null && 'Rumiando: ' + r + '%.', l.length && 'Condición corporal: ' + coma(prom(l)) + ' en ' + l.length + (l.length === 1 ? ' vaca.' : ' vacas.'), o.length && 'pH de orina: ' + coma(prom(o), 1) + '.'].filter(Boolean).join(' ');
    }
    return '';
  }

  // Lo cargado, en palabras. Sirve en el celular y en la notebook.
  function texto(tipo, v, item){
    v = v || {};
    const l = campos(tipo, item), conocidas = new Set(l.map(c => c.k));
    if(tipo === 'rmixer') Object.keys(v.nombres || {}).forEach(k => { if(!conocidas.has('kg:' + k) && v['kg:' + k] !== undefined) l.unshift({ k: 'kg:' + k, n: v.nombres[k] + ' (kg en el día)', t: 'num' }); });
    if(tipo === 'ranimal' && v.orina && !conocidas.has('orina')) l.push({ k: 'orina', n: 'pH de orina', t: 'filas', col: [['v']] });
    const unidad = c => (c.k === 'ce' ? { us: ' µS/cm', ms: ' mS/cm', ppm: ' ppm' }[v.unidad || 'us'] : c.k === 'cantidad' && v.en ? ' ' + v.en : (c.n.match(/\((kg|m|%|°C)\b|\((%|°C)\)/) || ['', ''])[0].replace('(', ' ').replace(')', ''));
    return l.filter(c => v[c.k] !== undefined && c.k !== 'unidad').map(c => {
      const x = v[c.k], nom = c.n.replace(/ \(.*\)/, '').split(',')[0], elegido = k => (c.op.find(o => o[0] === k) || [])[1] || k;
      if(c.t === 'op') return nom + ': ' + elegido(x);
      if(c.t === 'multi') return x.length ? nom + ': ' + x.map(elegido).join(', ') : '';
      if(c.t === 'si') return x ? nom : '';
      if(c.t === 'fecha') return nom + ': ' + x.split('-').reverse().join('/');
      if(c.t === 'filas') return c.k === 'muestras' ? x.length + (x.length === 1 ? ' muestra' : ' muestras') + (faltaSeco(v) ? ', falta el peso seco' : ', materia seca ' + coma(materiaSeca(v), 1) + '%')
        : nom + ': ' + coma(prom(x.map(y => y.v))) + ' en ' + x.length + (x.length === 1 ? ' vaca' : ' vacas');
      if(c.k === 'miradas') return 'Rumiando: ' + rumia(v) + '% (' + v.rumiando + ' de ' + v.miradas + ')';
      if(c.k === 'rumiando') return '';
      return nom + ': ' + coma(x) + unidad(c);
    }).filter(Boolean);
  }

  // Lista del campo abierto, con los nombres que usa cada módulo. Sin cantidades ni resultados.
  function armarLista(){
    const est = GG.establecimiento();
    if(!est) return null;
    const suyo = x => !x.establishmentId || String(x.establishmentId) === String(est.id), r = GG.rodeo() || {};
    const b = ((GG.leer(CLAVES.FORRAJE) || {}).byEstab || {})[est.id] || {}, bal = GG.leer(CLAVES.BALANCE_PUENTE) || {};
    const puente = String(bal.establishmentId) === String(est.id) ? bal.corrales || {} : {};
    const grupos = (r.corrales || []).concat(r.corralesNRC || []).filter(c => (c.nombreCorral || c.nombre) && !/guachera|terner/i.test((c.categoria || '') + ' ' + (c.nombreCorral || c.nombre)));
    const pre = c => c.etapa === 'preparto' || /pre ?-?parto/i.test((c.categoria || '') + ' ' + (c.nombreCorral || c.nombre || ''));
    const corrales = grupos.map(c => ({ id: String(c.id), nombre: c.nombreCorral || c.nombre, preparto: pre(c) || undefined }));
    const raciones = ((GG.leer(CLAVES.NUTRICION) || {}).categorias || []).filter(c => suyo(c) && (c.ingredientes || []).some(i => i.alimentoKey))
      .map(c => ({ id: String(c.corralM4Id || c.id), nombre: c.nombre, mezcla: (puente[c.corralM4Id || c.id] || {}).mezcla || [] }));
    const UN = { tn_TC: 'toneladas', kg_TC: 'kg', tn_MS: 'toneladas de materia seca', kg_MS: 'kg de materia seca' };
    const aguas = {};
    (b.aguas || []).slice().sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).forEach(a => { aguas[a.punto] = { id: a.punto, nombre: a.punto, donde: a.donde || undefined, toma: a.toma || [] }; });
    const m1 = GG.leer(CLAVES.CAMPO) || {}, simple = l => (l || []).map(x => ({ id: String(x.id), nombre: x.nombre }));
    return {
      tipo: 'gg-lista', version: 1, creado: new Date().toISOString(), campo: { id: est.id, name: est.name || est.nombre, system: est.system || est.sistema || '' },
      corrales, raciones, silos: simple(b.silos), lotes: simple(b.lotes),
      guardado: (b.rollos || []).map(x => ({ id: String(x.id), nombre: x.nombre, unidad: (x.formato || 'rollo').toLowerCase() + 's' })).concat((b.granos || []).map(x => ({ id: String(x.id), nombre: x.nombre, unidad: UN[x.unidadCarga] || 'toneladas' }))),
      aguas: Object.values(aguas), potreros: (m1.lots || []).filter(l => l.establishmentId === est.id).map(l => l.name).filter(Boolean)
    };
  }
  const LISTAS = 'gg_celular_listas';
  const listas = () => GG.leer(LISTAS) || {};
  function guardarLista(x){
    if(!x || x.tipo !== 'gg-lista' || !x.campo || !x.campo.id) throw new Error('No es la lista de un campo');
    const t = listas(); t[x.campo.id] = x; localStorage.setItem(LISTAS, JSON.stringify(t));
  }
  return { PASOS, esTipo, pasoDe, campos, error, cuenta, texto, materiaSeca, faltaSeco, rumia, prom, armarLista, listas, guardarLista };
})();

// ============================================================
// Agricultura: datos iniciales del lote (se cargan una vez) y recorridas (cada vez que se va, con uno o más puntos).
// - Inicial: suelo y riego quedan en AGRICULTURA > inicial[lote]; cultivo, fecha y densidad son la siembra (la misma de la historia).
// - Recorrida: un registro más de la historia, tipo 'recorrida', con sus puntos. Los promedios se calculan acá.
// Solo dato medido: nunca dice qué hacer con el lote.
// ============================================================
const GGAgroLote = (function(){
  const A = GGAgro, hay = A.hay;
  const POR_LUGAR = 'Estimado por la ubicación'; // lo trae agricultura-suelo.js
  const SUELO = [
    ['textura', 'Tipo de suelo', 'op', ['Arenoso', 'Arenoso franco', 'Franco arenoso', 'Franco', 'Franco limoso', 'Limoso', 'Franco arcilloso', 'Franco arcillo limoso', 'Franco arcillo arenoso', 'Arcillo arenoso', 'Arcillo limoso', 'Arcilloso']],
    ['fuente', 'Cómo se supo el tipo de suelo', 'op', [POR_LUGAR, 'Al tacto', 'Análisis de laboratorio', 'Carta de suelos', 'Lo informó el productor']],
    ['prof', 'Profundidad del suelo (cm)', 'num', 0, 500],
    ['pend', 'Pendiente (%)', 'num', 0, 100],
    ['riego', 'Riego', 'op', ['Secano', 'Por surco o manto', 'Aspersión o pivote', 'Goteo']],
    ['limita', 'Problemas del suelo (sales, encharcamiento, piedras)', 'txt']
  ];
  const DE_SIEMBRA = ['anterior', 'cultivo', 'variedad', 'fecha', 'aprox', 'dosif', 'cuerpos', 'hileras', 'vel', 'pmg', 'densidad', 'unidad', 'profSem'];
  const PUNTO = [
    ['flor', 'Floración (%)', 'num', 0, 100],
    ['altura', 'Altura (cm)', 'num', 0, 500],
    ['rebrote', 'Rebrote basal (cm)', 'num', 0, 100],

    ['cuenta', 'Plantas contadas', 'num', 0, 5000],
    ['surco', 'En cuántos metros de surco', 'num', 0.1, 1000],
    ['marco', 'En qué marco (m²)', 'num', 0.01, 1000],
    ['semilla', 'Profundidad de la semilla (cm)', 'num', 0, 30],
    ['cultivo', 'Cubierto por el cultivo (%)', 'num', 0, 100],
    ['malezas', 'Cubierto por malezas (%)', 'num', 0, 100],
    ['cuales', 'Cuáles malezas, separadas con coma', 'malezas'],
    ['m2', 'Superficie cortada para pesar (m²)', 'num', 0.01, 1000],
    ['pesado', 'Pesado tal cual (kg)', 'num', 0.001, 20000],
    ['rastrojo', 'Cubierto por rastrojo (%)', 'num', 0, 100],
    ['desnudo', 'Suelo desnudo (%)', 'num', 0, 100]
  ];
  const MALEZAS = ['Gramón', 'Yuyo colorado', 'Sorgo de Alepo', 'Rama negra', 'Cebollín', 'Capín', 'Pasto cuaresma', 'Eleusine', 'Cuscuta', 'Verdolaga', 'Quinoa blanca', 'Nabo', 'Malva', 'Abrojo'];
  const COBERTURA = ['cultivo', 'malezas', 'rastrojo', 'desnudo'];

  // En surcos se cuenta por metro de surco; lo demás, con marco
  const enSurco = c => /ma[ií]z|sorgo|soja/i.test(c || '');
  // Alfalfa y tréboles: se anota floración y rebrote basal
  const conFlor = c => /alfalfa|tr[eé]bol|melilotus|pastura/i.test(c || '');
  const estados = c => /ma[ií]z/i.test(c || '') ? ['VE', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12', 'VT', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6'] : /alfalfa/i.test(c || '') ? ['Vegetativo', 'Botón floral', 'Inicio de floración', 'Plena floración', 'Semillazón'] : ['Vegetativo', 'Encañazón', 'Espigazón o panojamiento', 'Floración', 'Grano'];

  const inicial = l => (A.leer().inicial || {})[l.id] || {};
  // La siembra del cultivo que está en el lote (no la de uno ya cosechado)
  function siembra(l, fecha){
    const f = fecha || GG.fechaVisita(), c = A.cultivo(l, f);
    return c && c.siembra ? A.registros(l.id).find(r => r.tipo === 'siembra' && r.cultivo && r.fecha === c.siembra) || null : null;
  }
  // Uso y observaciones quedan con el lote, en Campo. Un lote marcado como infraestructura o monte no entra en Forrajes.
  const USOS = ['Cultivo o pastura', 'Monte natural', 'Reserva', 'Infraestructura'];
  const LOTE = [['uso', 'Uso del lote', 'op', USOS], ['notas', 'Observaciones del lote', 'txt']];
  const delLote = l => ({ uso: USOS.slice(1).includes(l.categoria) ? l.categoria : USOS[0], notas: l.notes || '' });
  function guardarLote(l, uso, notas){
    const c = GG.leer(CLAVES.CAMPO), x = c && (c.lots || []).find(y => y.id === l.id), v = delLote(l); if(!x || (v.uso === uso && v.notas === notas)) return;
    if(v.uso !== uso){ x.categoria = uso === USOS[0] ? '' : uso; A.pedirCuentas(); }
    x.notes = notas; localStorage.setItem(CLAVES.CAMPO, JSON.stringify(c));
  }
  function guardarInicial(l, suelo, siem){
    // Lo estimado por la ubicación vale mientras no se cambie el tipo de suelo ni cómo se supo
    const a = inicial(l);
    if(a.mapa && suelo.textura === a.textura && suelo.fuente === POR_LUGAR) suelo.mapa = a.mapa;
    else { delete suelo.mapa; if(suelo.fuente === POR_LUGAR) delete suelo.fuente; }
    A.cambiar(c => { (c.inicial = c.inicial || {})[l.id] = suelo; });
    if(siem) A.guardar(l.id, siem);
  }

  // Lo que se corta o se pastorea. Monte, reserva e infraestructura no llevan cultivo.
  const productivo = l => !USOS.slice(1).includes(l.categoria);
  // Qué falta de la situación inicial. Después de cosechado, el cultivo no falta.
  function falta(l){
    const q = inicial(l), s = siembra(l), c = A.cultivo(l);
    return [!q.textura && 'tipo de suelo', !q.riego && 'riego'].concat(c && c.libre ? [] : [!s && (c && c.elegido ? 'fecha de siembra' : 'cultivo y siembra'), s && !hay(s.densidad) && 'densidad']).filter(Boolean);
  }

  // Kilos tal cual por hectárea de un punto
  const talCual = p => hay(p.pesado) && p.m2 > 0 ? p.pesado / p.m2 * 10000 : null;
  // Plantas por m² de un punto
  function plantas(p, hileras){
    if(!hay(p.cuenta)) return null;
    if(hay(p.marco)) return p.cuenta / p.marco;
    return hay(p.surco) && hileras > 0 ? p.cuenta / (p.surco * hileras / 100) : null;
  }
  // Semillas sembradas por m². En kg/ha hace falta el peso de mil semillas.
  function semillas(s){
    if(!s || !hay(s.densidad)) return null;
    if(s.unidad === 'semillas/ha') return s.densidad / 10000;
    if(s.unidad === 'kg/ha') return s.pmg > 0 ? s.densidad * 100 / s.pmg : null;
    return s.unidad === 'semillas por metro' && s.hileras > 0 ? s.densidad / (s.hileras / 100) : null;
  }
  const prom = l => l.length ? l.reduce((t, x) => t + x, 0) / l.length : null;
  function calcular(l, r){
    const ps = r.puntos || [], s = siembra(l, r.fecha), sem = semillas(s), x = { n: ps.length, surco: enSurco((s || {}).cultivo || r.cultivo) };
    x.porPunto = ps.map(p => plantas(p, r.hileras));
    x.plantas = prom(x.porPunto.filter(v => v !== null));
    x.tcPunto = ps.map(talCual); x.tc = prom(x.tcPunto.filter(v => v !== null));
    ['flor', 'rebrote', 'altura', 'semilla'].concat(COBERTURA).forEach(k => { x[k] = prom(ps.filter(p => hay(p[k])).map(p => p[k])); });
    x.sembrado = sem; x.logro = sem && x.plantas !== null ? x.plantas / sem * 100 : null;
    const m = {}, medidos = ps.filter(conDato).length;
    ps.forEach(p => [...new Set(String(p.cuales || '').split(',').map(t => t.trim()).filter(Boolean).map(t => t.toLowerCase()))].forEach(t => { m[t] = (m[t] || 0) + 1; }));
    x.malezasCuales = Object.keys(m).sort((a, b) => m[b] - m[a]).map(t => t.charAt(0).toUpperCase() + t.slice(1) + (medidos > 1 ? ' (' + m[t] + ' de ' + medidos + ' puntos)' : ''));
    return x;
  }
  // ---------- Tamaño del aro, metros de surco y superficie cortada ----------
  // Iguales para toda la recorrida: se escriben una vez y cada punto guarda el suyo. Lo usan la planilla (agricultura-ficha.js) y el celular (celular-agro.js).
  const TAM = ['surco', 'marco', 'm2'];
  const tamanos = surco => [['surco', 'Metros de surco donde se cuenta', 'num', 0.1, 1000], ['marco', 'Tamaño del aro o marco (m²)', 'num', 0.01, 1000], ['m2', surco ? 'Superficie cortada para pesar (m²)' : 'Superficie cortada, si no es la del aro (m²)', 'num', 0.01, 1000]];
  // Lo que comparten los puntos, o null si no es igual en todos
  function fijoDe(ps, surco){
    const f = {};
    for(const k of TAM){ const v = [...new Set(ps.filter(p => hay(p[k])).map(p => p[k]))]; if(v.length > 1) return null; if(v.length) f[k] = v[0]; }
    if(hay(f.surco) && hay(f.marco)) return null;
    if(!surco && !hay(f.surco)){ if(!hay(f.marco) && hay(f.m2)) f.marco = f.m2; if(f.m2 === f.marco) delete f.m2; }
    return f;
  }
  function alPunto(p, f){
    TAM.forEach(k => { delete p[k]; });
    if(hay(p.cuenta)) ['surco', 'marco'].forEach(k => { if(hay(f[k])) p[k] = f[k]; });
    const m2 = hay(f.m2) ? f.m2 : f.marco; if(hay(p.pesado) && hay(m2)) p.m2 = m2;
  }

  // Qué está mal en un punto, o ''
  function error(p, hileras){
    if(hay(p.cuenta) && !hay(p.surco) && !hay(p.marco)) return 'falta en cuántos metros de surco o en qué marco se contaron las plantas';
    if(!hay(p.cuenta) && (hay(p.surco) || hay(p.marco))) return 'faltan las plantas contadas';
    if(hay(p.pesado) && !hay(p.m2)) return 'falta la superficie que se cortó para pesar';
    if(!hay(p.pesado) && hay(p.m2)) return 'faltan los kilos pesados';
    if(hay(p.surco) && !(hileras > 0)) return 'falta la distancia entre hileras';
    const t = COBERTURA.reduce((s, k) => s + (hay(p[k]) ? p[k] : 0), 0);
    return t > 100.5 ? 'lo cubierto y lo desnudo suman ' + String(Math.round(t * 10) / 10).replace('.', ',') + ' %, más de 100' : '';
  }
  // Deja la recorrida lista para guardar: el cultivo de ese día y el promedio de altura, que usan los gráficos y la lista
  function cerrar(l, r){
    const c = A.cultivo(l, r.fecha), h = calcular(l, r).altura;
    if(c && !c.libre) r.cultivo = c.nombre; else delete r.cultivo;
    if(h === null) delete r.altura; else r.altura = Math.round(h * 10) / 10;
    return r;
  }
  // Si en el punto se midió algo. El marco solo no es un dato. (kg: materia seca, de antes)
  const conDato = p => PUNTO.some(c => !['surco', 'marco', 'm2'].includes(c[0]) && hay(p[c[0]])) || hay(p.kg);
  // Puntos marcados para ir a medir, todavía sin nada anotado
  const sinMedir = r => !(r.puntos || []).some(conDato) && !['estado', 'plagas', 'obs', 'ts'].some(k => hay(r[k]));
  const recorridas = l => A.registros(l.id).filter(r => r.tipo === 'recorrida');
  // Marcada en el mapa y sin nada medido en ningún punto: es la que se lleva al celular
  const paraMedir = r => (r.puntos || []).some(p => hay(p.lat)) && !r.puntos.some(conDato);
  // El aro que se usó la última vez en el campo, en un cultivo que se mide igual
  function ultimoTamano(surco){
    const rs = A.lotes().flatMap(recorridas).filter(r => r.fecha <= GG.fechaVisita() && enSurco(r.cultivo) === surco).sort((a, b) => b.fecha.localeCompare(a.fecha));
    for(const r of rs){ const f = fijoDe(r.puntos || [], surco); if(f && Object.keys(f).length) return f; }
    return {};
  }

  return { USOS, LOTE, delLote, guardarLote, SUELO, POR_LUGAR, DE_SIEMBRA, PUNTO, MALEZAS, COBERTURA, enSurco, conFlor, cerrar, estados, inicial, siembra, guardarInicial, productivo, falta, talCual, plantas, calcular, TAM, tamanos, fijoDe, alPunto, ultimoTamano, error, conDato, sinMedir, paraMedir, recorridas };
})();

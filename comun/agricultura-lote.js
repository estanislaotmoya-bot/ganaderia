// ============================================================
// Agricultura: datos iniciales del lote (se cargan una vez) y recorridas (cada vez que se va, con uno o más puntos).
// - Inicial: suelo y riego quedan en AGRICULTURA > inicial[lote]; cultivo, fecha y densidad son la siembra (la misma de la historia).
// - Recorrida: un registro más de la historia, tipo 'recorrida', con sus puntos. Los promedios se calculan acá.
// Solo dato medido: nunca dice qué hacer con el lote.
// ============================================================
const GGAgroLote = (function(){
  const A = GGAgro, hay = A.hay;
  const SUELO = [
    ['textura', 'Tipo de suelo', 'op', ['Arenoso', 'Arenoso franco', 'Franco arenoso', 'Franco', 'Franco limoso', 'Franco arcilloso', 'Franco arcillo limoso', 'Franco arcillo arenoso', 'Arcillo limoso', 'Arcilloso']],
    ['fuente', 'Cómo se supo el tipo de suelo', 'op', ['Al tacto', 'Análisis de laboratorio', 'Carta de suelos', 'Lo informó el productor']],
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
    ['cultivo', 'Cubierto por el cultivo (%)', 'num', 0, 100],
    ['malezas', 'Cubierto por malezas (%)', 'num', 0, 100],
    ['cuales', 'Cuáles malezas, separadas con coma', 'malezas'],
    ['rastrojo', 'Cubierto por rastrojo (%)', 'num', 0, 100],
    ['desnudo', 'Suelo desnudo (%)', 'num', 0, 100]
  ];
  const MALEZAS = ['Gramón', 'Yuyo colorado', 'Sorgo de Alepo', 'Rama negra', 'Cebollín', 'Capín', 'Pasto cuaresma', 'Eleusine', 'Cuscuta', 'Verdolaga', 'Quinoa blanca', 'Nabo', 'Malva', 'Abrojo'];
  const COBERTURA = ['cultivo', 'malezas', 'rastrojo', 'desnudo'];

  // En surcos se cuenta por metro de surco; lo demás, con marco
  const enSurco = c => /ma[ií]z|sorgo|soja/i.test(c || '');
  // Alfalfa y tréboles: se anota floración y rebrote basal
  const conFlor = c => /alfalfa|tr[eé]bol|melilotus|pastura/i.test(c || '');
  const estados = c => /ma[ií]z/i.test(c || '') ? ['V2', 'V4', 'V6', 'V8', 'V10', 'V12', 'VT', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6'] : /alfalfa/i.test(c || '') ? ['Vegetativo', 'Botón floral', 'Inicio de floración', 'Plena floración', 'Semillazón'] : ['Vegetativo', 'Encañazón', 'Espigazón o panojamiento', 'Floración', 'Grano'];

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
    A.cambiar(c => { (c.inicial = c.inicial || {})[l.id] = suelo; });
    if(siem) A.guardar(l.id, siem);
  }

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
    ['flor', 'rebrote', 'altura'].concat(COBERTURA).forEach(k => { x[k] = prom(ps.filter(p => hay(p[k])).map(p => p[k])); });
    x.sembrado = sem; x.logro = sem && x.plantas !== null ? x.plantas / sem * 100 : null;
    const m = {};
    ps.forEach(p => [...new Set(String(p.cuales || '').split(',').map(t => t.trim()).filter(Boolean).map(t => t.toLowerCase()))].forEach(t => { m[t] = (m[t] || 0) + 1; }));
    x.malezasCuales = Object.keys(m).sort((a, b) => m[b] - m[a]).map(t => t.charAt(0).toUpperCase() + t.slice(1) + (ps.length > 1 ? ' (' + m[t] + ' de ' + ps.length + ' puntos)' : ''));
    return x;
  }
  // Qué está mal en un punto, o ''
  function error(p, hileras){
    if(hay(p.cuenta) && !hay(p.surco) && !hay(p.marco)) return 'falta en cuántos metros de surco o en qué marco se contaron las plantas';
    if(!hay(p.cuenta) && (hay(p.surco) || hay(p.marco))) return 'faltan las plantas contadas';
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
  const recorridas = l => A.registros(l.id).filter(r => r.tipo === 'recorrida');

  return { USOS, LOTE, delLote, guardarLote, SUELO, DE_SIEMBRA, PUNTO, MALEZAS, COBERTURA, enSurco, conFlor, cerrar, estados, inicial, siembra, guardarInicial, plantas, calcular, error, recorridas };
})();

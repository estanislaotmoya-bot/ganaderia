// ============================================================
// Agricultura en el celular (tambo y feedlot): situación inicial del lote, recorrida por puntos y cortes con carros.
// Los puntos marcados en la notebook (item.plan) llegan sin medir; cada uno lleva m: [latitud, longitud] de la marca y a: a cuántos metros se midió.
// Pide lo mismo que la pantalla Agricultura: los casilleros y las cuentas salen de agricultura.js, agricultura-lote.js, agricultura-cortes.js y agricultura-densidad.js.
// Lo usan celular-recorrida.js (casilleros, textos), celular-pantalla.js y, en la notebook, celular-pasar-agro.js. No toca la pantalla.
// ============================================================
const GGAgroCel = (function(){
  const A = GGAgro, X = GGAgroLote, D = GGAgroDensidad, K = GGAgroCortes, hay = A.hay;
  const n = (v, d) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: d ?? 0 }), dia = f => String(f).split('-').reverse().join('/');
  const PASOS = [
    { k: 'aginicial', m: 'Agricultura', nombre: 'Situación inicial del lote', tipo: 'rinicial', items: 'agro', uno: 'lote', solo: 'inicial' },
    { k: 'agrecorrida', m: 'Agricultura', nombre: 'Recorrida del lote, por puntos', tipo: 'rrecorrida', items: 'agro', uno: 'lote' },
    { k: 'agcorte', m: 'Agricultura', nombre: 'Corte con carros o rollos', tipo: 'rcorte', items: 'agro', uno: 'lote' }
  ];
  const es = t => PASOS.some(p => p.tipo === t);
  const pares = l => l.map(o => Array.isArray(o) ? o : [o, o]);
  // De la forma de Agricultura [clave, texto, tipo, mínimo u opciones, máximo] a la del celular
  const campo = ([k, tx, ti, a, b], mas) => Object.assign({ k, n: tx, t: ti === 'cultivo' ? 'lista' : ti }, ti === 'num' ? { min: a, max: b } : ti === 'op' ? { op: pares(a), corto: true } : ti === 'cultivo' ? { op: A.CULTIVOS, redibuja: true } : {}, mas);
  const deTipo = (t, k) => A.TIPOS[t].campos.find(c => c[0] === k);
  const cultivo = (v, item) => (v || {}).cultivo || (item || {}).cultivo || '';
  const MEDIDAS = K.MEDIDAS.map(([k, tx, a, b]) => ['c_' + k, tx, 'num', a, b]);

  function campos(tipo, item){
    const v = item._v || {}, c = cultivo(v, item), nuevo = !item.id;
    const ha = nuevo ? [{ k: 'loteHa', n: 'Superficie del lote, si la sabés (ha)', t: 'num', min: 0.01, max: 5000, fijo: item.ha }] : [];
    const pideCultivo = nuevo || !item.cultivo ? [campo(['cultivo', 'Cultivo', 'cultivo'], { fijo: item.cultivo })] : [];
    if(tipo === 'rinicial'){
      const L = { g: 'Lote' }, S = { g: 'Suelo y riego' }, C = { g: 'Cultivo' }, M = { g: 'Sembradora y densidad' }, siembra = (k, g) => k === 'fecha' ? Object.assign({ k, n: 'Fecha de siembra', t: 'fecha', libre: true }, g) : campo(deTipo('siembra', k), Object.assign({}, g, k === 'dosif' ? { redibuja: true } : {}));
      const formas = D.formas(c, v.dosif); if(v.forma && !formas.includes(v.forma)) formas.push(v.forma);
      const uno = { nsur: 1, xag: 1 };
      return ha.map(x => Object.assign(x, L)).concat(X.LOTE.map(x => campo(x, L)), X.SUELO.map(x => campo(x[0] === 'fuente' && v.fuente !== X.POR_LUGAR ? [x[0], x[1], x[2], x[3].filter(o => o !== X.POR_LUGAR)] : x, S)), ['anterior', 'cultivo', 'variedad', 'fecha', 'aprox'].map(k => siembra(k, C)), ['dosif', 'cuerpos', 'hileras', 'vel', 'pmg'].map(k => siembra(k, M)),
        { k: 'forma', n: 'Cómo se saca la densidad (si ya la sabés, no elijas ninguna)', t: 'op', op: formas.map(k => [k, D.METODOS[k].nombre]), redibuja: true, g: M.g },
        v.forma ? D.METODOS[v.forma].campos.map(([k, tx, a, b]) => campo(['d_' + k, tx, 'num', a, b], { g: M.g, fijo: uno[k] })) : ['densidad', 'unidad'].map(k => siembra(k, M)), siembra('profSem', M));
    }
    if(tipo === 'rrecorrida'){
      const surco = X.enSurco(c), flor = X.conFlor(c), usa = (k, otra) => otra || (v.puntos || []).some(p => hay(p[k]));
      const estados = X.estados(c); if(v.estado && !estados.includes(v.estado)) estados.push(v.estado);
      // Con puntos de la notebook, lo general queda plegado: primero se camina
      const G = (v.puntos || []).some(p => p.m) ? { g: 'Estado del cultivo, plagas y suelo' } : {}, aro = (item.aro || {})[surco ? 'surco' : 'marco'] || {};
      const tam = item._suelto ? [] : X.tamanos(surco).filter(c => c[0] === 'surco' ? surco || hay(v.a_surco) : c[0] === 'marco' ? !surco || hay(v.a_marco) : true).map(([k, tx, ti, a, b]) => campo(['a_' + k, tx, ti, a, b], { fijo: aro[k] }));
      return ha.concat(pideCultivo, surco || hay(v.hileras) ? [campo(['hileras', 'Distancia entre hileras (cm)', 'num', 1, 200], { fijo: item.hileras })] : [], tam,
        Object.assign({ k: 'estado', n: 'Estado del cultivo', t: 'op', op: pares(estados), corto: true }, G), Object.assign({ k: 'plagas', n: 'Plagas y enfermedades vistas', t: 'txt' }, G), A.TIPOS.recorrida.campos.map(c => campo(c, G)),
        { k: 'puntos', n: 'Puntos', t: 'puntos', sub: X.PUNTO.filter(p => item._suelto || !X.TAM.includes(p[0])).filter(p => p[0] === 'surco' ? usa('surco', surco) : p[0] === 'marco' ? usa('marco', !surco) : ['flor', 'rebrote'].includes(p[0]) ? usa(p[0], flor) : p[0] === 'semilla' ? usa('semilla', surco) : p[0] === 'rastrojo' ? usa('rastrojo', !flor) : true).map(p => p[2] === 'malezas' ? { k: p[0], n: p[1], t: 'lista', op: X.MALEZAS } : campo(p)) });
    }
    const de = k => campo(deTipo('corte', k)), O = { g: 'Carro o rollo que no está en la lista' }, carros = item.carros || [];
    return [{ k: 'dia', n: 'Día del corte', t: 'fecha' }].concat(ha, pideCultivo, ['destino', 'nro', 'flor', 'altura', 'ha', 'carros'].map(de),
      carros.length ? { k: 'carro', n: 'Cuál carro o rollo', t: 'op', op: carros.map(x => [x.id, x.nombre + (K.peso(x) ? ', ' + n(K.peso(x)) + ' kg' : '')]) } : [],
      campo(['c_nombre', 'Nombre', 'txt'], O), MEDIDAS.filter(m => m[0] === 'c_kilos').map(m => campo(m, O)), MEDIDAS.filter(m => m[0] !== 'c_kilos').map(m => campo(m, Object.assign({}, O, { n: 'Si no sabés los kilos: ' + m[1].charAt(0).toLowerCase() + m[1].slice(1) }))), campo(['c_fuente', 'Cómo se supo', 'op', K.FUENTES], O), de('fin'));
  }

  // ---------- Cuentas ----------
  // Densidad por la forma elegida. Tira el texto de lo que falta.
  function densidad(v){
    if(!v.forma) return null;
    const m = D.METODOS[v.forma], q = { f: v.forma }, s = { hileras: v.hileras || 0, vel: v.vel || 0 };
    m.campos.forEach(([k, t, , , libre]) => { const x = v['d_' + k]; if(hay(x)) q[k] = x; else if(!libre) throw 'Falta: ' + t.toLowerCase() + '.'; });
    m.usa.forEach(k => { if(!s[k]) throw 'Falta ' + D.DE_LA_MAQUINA[k] + '.'; });
    return Object.assign({ q }, D.resultado(m.cuenta(q, s), s));
  }
  const nuevoCarro = v => MEDIDAS.some(m => hay(v[m[0]])) || !!v.c_nombre;
  // El carro del corte: el cargado ahí mismo o el elegido, que viaja con sus datos
  const carro = v => nuevoCarro(v) ? Object.assign({ nombre: v.c_nombre }, Object.fromEntries(MEDIDAS.filter(m => hay(v[m[0]])).map(m => [m[0].slice(2), v[m[0]]])), v.c_fuente ? { fuente: v.c_fuente } : {}) : v.carroDat || null;
  const fresco = (v, ha) => { const p = K.peso(carro(v)); return hay(v.carros) && p ? { tn: v.carros * p / 1000, kgHa: ha > 0 ? v.carros * p / ha : null } : null; };
  // ---------- Recorrida ----------
  const AROS = X.TAM.map(k => 'a_' + k);
  // Al abrirla: los puntos de la notebook y el tamaño del aro, que es uno para todos salvo que se haya cargado distinto
  function abrir(v, item, hecha){
    if(!hecha && item.plan) v.puntos = item.plan.puntos.map(m => ({ m }));
    item.de = v.de || !hecha && (item.plan || {}).de || undefined;
    if(!hecha || AROS.some(k => hay(v[k]))) return;
    const f = X.fijoDe(v.puntos || [], X.enSurco(cultivo(v, item)));
    if(f) Object.keys(f).forEach(k => { v['a_' + k] = f[k]; }); else item._suelto = true;
  }
  // Los puntos con el tamaño del aro de toda la recorrida
  function conAro(v){
    const ps = v.puntos || [], f = Object.fromEntries(X.TAM.filter(k => hay(v['a_' + k])).map(k => [k, v['a_' + k]]));
    if(!Object.keys(f).length) return ps;
    return ps.map(p => { const q = Object.assign({}, p); X.alPunto(q, f); return q; });
  }
  const medidos = v => (v.puntos || []).filter(X.conDato).length, pendientes = v => (v.puntos || []).length - medidos(v);
  const promedios = v => X.calcular({ id: '' }, { puntos: conAro(v), hileras: v.hileras, cultivo: v.cultivo, fecha: A.hoy() });
  const siembraDe = v => X.DE_SIEMBRA.some(k => hay(v[k])) || !!v.forma;
  // Lo que viene puesto de antes no alcanza para decir que se midió
  const vacio = (tipo, v) => !Object.keys(v).some(k => k === 'puntos' ? medidos(v) > 0 : !(tipo === 'rinicial' ? ['loteHa'] : ['loteHa', 'cultivo', 'hileras', 'dia', 'carro', 'carroDat', 'prof', 'de'].concat(AROS)).includes(k));

  // Antes de guardar: deja la densidad calculada y lo que se sabe del lote, para que la notebook no dependa de la lista
  function cerrar(tipo, v, item){
    if(!hay(v.loteHa) && item.ha) v.loteHa = item.ha;
    if(tipo !== 'rinicial' && !v.cultivo && item.cultivo) v.cultivo = item.cultivo;
    if(tipo === 'rrecorrida' && v.puntos){ v.puntos = conAro(v); if(item.de) v.de = item.de; }
    if(v.forma) try { const d = densidad(v); v.densidad = d.v; v.unidad = d.u; } catch(e){ if(typeof e !== 'string') throw e; }
    if(v.carro){ const c = (item.carros || []).find(x => x.id === v.carro); if(c) v.carroDat = Object.assign({}, c); }
    return v;
  }
  // Solo lo que no puede ser. Lo que falta no frena: ver limpio.
  function error(tipo, v, item){
    if(tipo === 'rrecorrida') for(const [i, p] of conAro(v).entries()){ const e = X.error(p, v.hileras); if(e) return 'Punto ' + (i + 1) + ': ' + e + '.'; }
    const total = v.loteHa || (item || {}).ha;
    if(tipo === 'rcorte' && v.ha && total && v.ha > total * 1.05) return 'Cortaste ' + n(v.ha, 1) + ' ha y el lote tiene ' + n(total, 1) + '.';
    return '';
  }
  // Lo que ya sirve (v) y qué falta para usar el resto (faltan)
  function limpio(tipo, v0){
    const v = Object.assign({}, v0), faltan = [], sacar = (t, ks) => { faltan.push(t); ks.forEach(k => { delete v[k]; }); };
    if(tipo === 'rinicial' && siembraDe(v)){
      const f = [!v.cultivo && 'el cultivo', !v.fecha && 'la fecha de siembra'].filter(Boolean);
      // El cultivo solo ya sirve: pasa como el elegido de la lista de lotes
      const mas = X.DE_SIEMBRA.concat('forma').filter(k => k !== 'cultivo');
      if(v.cultivo && !v.fecha){ if(mas.some(k => hay(v[k]))) sacar(f.join(' y '), mas); }
      else if(f.length) sacar(f.join(' y '), X.DE_SIEMBRA.concat('forma'));
      else if(v.forma) try { densidad(v); } catch(e){ if(typeof e !== 'string') throw e; sacar('para la densidad' + e.replace(/^Falta/, '').replace(/^(?!:)/, ':').replace(/\.$/, ''), ['forma', 'densidad', 'unidad']); }
      else if(hay(v.densidad) && !v.unidad) sacar('en qué está medida la densidad', ['densidad']);
    }
    if(tipo === 'rcorte'){
      if(['Silo', 'Rollo'].includes(v.destino) && !v.cultivo) sacar('el cultivo: sin eso no se sabe a qué silo o rollos va', ['destino']);
      if(nuevoCarro(v)){
        if(!K.peso(carro(v))) sacar('los kilos del carro nuevo, o su largo, ancho, alto y kilos por m³', MEDIDAS.map(m => m[0]).concat('c_nombre', 'c_fuente'));
        else if(!v.c_nombre) v.c_nombre = 'Carro sin nombre';
      }
    }
    return { v, faltan };
  }

  // ---------- En palabras ----------
  const p100 = v => n(v) + ' %';
  function resumen(v){
    const x = promedios(v);
    return [x.plantas !== null && (x.surco ? 'Plantas por hectárea: ' + n(x.plantas * 10000) : 'Plantas por m²: ' + n(x.plantas, x.plantas < 10 ? 1 : 0)), hay(x.semilla) && 'Semilla a ' + n(x.semilla, 1) + ' cm', hay(x.flor) && 'Floración: ' + p100(x.flor), hay(x.altura) && 'Altura: ' + n(x.altura, 1) + ' cm', hay(x.rebrote) && 'Rebrote basal: ' + n(x.rebrote, 1) + ' cm', hay(x.cultivo) && 'Cultivo: ' + p100(x.cultivo), hay(x.malezas) && 'Malezas: ' + p100(x.malezas), x.malezasCuales.join(', '), hay(x.rastrojo) && 'Rastrojo: ' + p100(x.rastrojo), hay(x.desnudo) && 'Suelo desnudo: ' + p100(x.desnudo), x.tc !== null && 'Tal cual: ' + n(x.tc) + ' kg/ha'].filter(Boolean);
  }
  function textoFresco(v, ha){
    const f = fresco(v, ha); if(!f) return '';
    return 'Tal cual: ' + n(f.tn, 1) + ' tn' + (f.kgHa ? ', ' + n(f.kgHa) + ' kg por hectárea' : '');
  }
  // La cuenta que se ve mientras se carga
  function cuenta(tipo, v, item){
    if(tipo === 'rinicial'){
      if(!v.forma) return '';
      try { const d = densidad(v), t = [n(d.v, 1) + ' ' + d.u]; if(d.sm) t.push(n(d.sm, 1) + ' semillas por metro'); if(v.pmg && d.u === 'kg/ha') t.push(n(d.v * 100 / v.pmg) + ' semillas por m²'); return 'Densidad: ' + t.join(', ') + '.'; }
      catch(e){ if(typeof e !== 'string') throw e; return 'Para la densidad f' + e.slice(1); }
    }
    if(tipo === 'rrecorrida'){ const k = medidos(v), t = resumen(Object.assign({ cultivo: (item || {}).cultivo }, v)); return k ? (k === 1 ? '1 punto. ' : 'Promedio de ' + k + ' puntos. ') + t.join(' · ') : ''; }
    const ha = v.ha || v.loteHa || (item || {}).ha, t = textoFresco(v, ha);
    return t ? t + '.' + (ha ? '' : ' Para los kilos por hectárea falta la superficie.') : '';
  }
  function texto(tipo, v){
    if(tipo === 'rrecorrida') return [v.cultivo, v.estado].concat(resumen(v), hay(v.ts) && 'Temperatura del suelo: ' + n(v.ts, 1) + ' °C' + (hay(v.prof) ? ' a ' + n(v.prof, 1) + ' cm' : ''), v.plagas && 'Plagas y enfermedades: ' + v.plagas, (v.puntos || []).length > 1 && (pendientes(v) ? medidos(v) + ' de ' : '') + v.puntos.length + ' puntos').filter(Boolean);
    const uno = c => {
      const x = v[c.k]; if(!hay(x) || /^(d_|c_|forma$|unidad$|carro$)/.test(c.k)) return '';
      const un = (c.n.match(/ \(([^)]*)\)$/) || [])[1], nom = c.n.replace(/ \([^)]*\)$/, '').replace(', si la sabés', '');
      if(c.k === 'densidad') return 'Densidad: ' + n(x, 1) + ' ' + (v.unidad || '') + (v.forma ? ' (' + D.METODOS[v.forma].nombre.toLowerCase() + ')' : '');
      if(c.t === 'si') return nom;
      if(c.t === 'fecha') return nom + ': ' + dia(x);
      return nom + ': ' + (c.t === 'num' ? n(x, 2) + (un ? ' ' + un : '') : x);
    };
    // Con una forma elegida, Densidad no es un casillero: se agrega para mostrarla
    const l = campos(tipo, { _v: v }).concat(tipo === 'rinicial' && v.forma ? campo(deTipo('siembra', 'densidad')) : []), c = carro(v);
    return l.map(uno).concat(tipo === 'rcorte' ? [c && 'Carro: ' + c.nombre + (K.peso(c) ? ', ' + n(K.peso(c)) + ' kg' : ''), textoFresco(v, v.ha || v.loteHa)] : []).filter(Boolean);
  }

  // Lotes y carros del campo abierto, para la lista que se lleva al celular
  // La última recorrida con puntos marcados y sin medir viaja con el contorno del lote y sus sectores, para guiar sin señal
  const r6 = x => Math.round(x * 1e6) / 1e6;
  function plan(l){
    const r = X.recorridas(l).find(X.paraMedir); if(!r) return {};
    const p = (((A.leer().sat || {})[l.id] || {}).planos || {})[r.id];
    return { borde: A.conDibujo(l) ? l.geometry.coordinates[0].map(q => [r6(q[1]), r6(q[0])]) : undefined, plan: { de: r.id, fecha: r.fecha, puntos: r.puntos.filter(q => hay(q.lat)).map(q => [q.lat, q.lng]), plano: p } };
  }
  function lista(){
    return { aro: { surco: X.ultimoTamano(true), marco: X.ultimoTamano(false) }, agro: A.lotes().map(l => { const c = A.cultivo(l), s = X.siembra(l) || {}; return Object.assign({ id: String(l.id), nombre: l.name, ha: Number(l.surface) || undefined, cultivo: c && !c.libre && !c.supuesto ? c.nombre : undefined, hileras: s.hileras, inicial: !!s.id || Object.keys(X.inicial(l)).length > 0 || undefined }, plan(l)); }),
      carros: K.carros().map(c => Object.assign({}, c)) };
  }
  return { PASOS, es, campos, cerrar, error, limpio, cuenta, texto, vacio, densidad, siembraDe, carro, nuevoCarro, abrir, pendientes, AROS, lista };
})();

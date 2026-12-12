// ============================================================
// Secciones del informe. Usa las funciones de 08.03-Informes.html
// (esc, num, fmt, fmt2, kpiHTML, getM1, getM4, getLotesM1...).
// Regla: si un dato falta, el informe lo dice. Nunca inventa un número.
// ============================================================

function _idCampo(){ const e = GG.establecimiento(); return e ? String(e.id) : null; }
function _delCampo(x){
  if(!x) return false;
  const id = _idCampo(), suyo = x.establishmentId ?? x.establecimientoId ?? x.estId;
  return !id || !suyo || suyo === 'default' || String(suyo) === id;
}
function _seccion(titulo, cuerpo){
  return '<div class="seccion"><h1 class="numero">Sección 00</h1><h1>' + titulo + '</h1>' + cuerpo + '</div>';
}
function _falta(txt){ return '<div class="alerta">⚠️ ' + txt + '</div>'; }
function _tabla(cols, filas, total){
  let h = '<table><thead><tr>' + cols.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>';
  filas.forEach(f => { h += '<tr>' + f.map(c => '<td>' + c + '</td>').join('') + '</tr>'; });
  if(total) h += '<tr class="total">' + total.map(c => '<td>' + c + '</td>').join('') + '</tr>';
  return h + '</tbody></table>';
}
function _n1(v){ return Number(v).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function _hay(v){ return v !== null && v !== undefined && v !== '' && !isNaN(Number(v)); }
function _op(id){ const e = $(id); return !e || e.checked; }
function _limpio(nombre){ return esc(String(nombre || '').replace(/\s*\([\d.,]+% MS\)\s*$/i, '')); }

// ---------- Datos de cada pantalla, ya filtrados por campo ----------
function _economia(){ const e = GG.leer(CLAVES.ECONOMIA_PUENTE); return _delCampo(e) ? e : null; }
function _balance(){ const b = GG.leer(CLAVES.BALANCE_PUENTE); return _delCampo(b) ? b : null; }
function _stocks(){ const s = GG.leer(CLAVES.FORRAJE_STOCKS); return ((s && s.stocks) || []).filter(_delCampo); }
function _raciones(){
  return Object.values(GG.leer(CLAVES.NUTRICION_PUENTE) || {}).filter(r => r && _delCampo(r) && num(r.consumoObjetivoMS) > 0);
}
function _gruposRodeo(){
  const m4 = getM4(); if(!m4) return [];
  const g = [];
  (m4.corralesNRC || []).filter(_delCampo).forEach(c => {
    const cab = num(c.cantidad ?? c.cabezas);
    if(cab > 0) g.push({ nombre: c.nombreCorral || c.nombre, cat: c.categoria || '—', cab, peso: num(c.peso) });
  });
  const cats = { vaca_ordene:'Vaca en ordeñe', vaca_seca:'Vaca seca', vaca_preparto:'Vaca preparto', vaca_descarte:'Vaca descarte',
    vaquillona_pre:'Vaquillona preparto', vaquillona_serv:'Vaquillona servida', vaquillona_2:'Vaquillona recría 2',
    vaquillona_1:'Vaquillona recría 1', ternero_destete:'Ternero destete', ternero_mamando:'Ternero mamando', toro:'Toro' };
  const corr = m4.corrales || [], mapa = {};
  (m4.animales || []).filter(a => a.activo !== false).forEach(a => {
    const c = corr.find(x => x.id === a.corralId);
    if(c && !_delCampo(c)) return;
    const k = (c ? c.nombre : 'Sin corral') + '|' + (cats[a.categoriaKey] || 'Otra');
    mapa[k] = (mapa[k] || 0) + 1;
  });
  Object.keys(mapa).forEach(k => { const p = k.split('|'); g.push({ nombre: p[0], cat: p[1], cab: mapa[k], peso: 0 }); });
  return g;
}
function _alimentosSinPrecio(eco){
  return ((eco && eco.alimentos) || []).filter(a => num(a.consumoMS_dia) > 0 && !(num(a.costoKgMSActivo) > 0)).map(a => a.nombre);
}
function _estadoCostos(){
  const eco = _economia();
  if(GG.faltaPasarPorBalance()) return { eco: null, aviso: 'Las raciones cambiaron: abrí Balance y después Costos para actualizar los números.' };
  if(!eco || !(eco.corrales || []).some(c => num(c.entregadoMS) > 0)) return { eco: null, aviso: 'Falta abrir Costos con raciones cargadas.' };
  const sin = _alimentosSinPrecio(eco);
  if(sin.length) return { eco, completo: false, aviso: 'Costo incompleto: falta el precio de <b>' + sin.map(esc).join(', ') + '</b>.' };
  const sr = (eco.corrales || []).filter(c => num(c.cabezas) > 0 && !(num(c.entregadoMS) > 0)).map(c => esc(c.nombre));
  return { eco, completo: true, aviso: sr.length ? 'La comida de estos grupos todavía no está sumada, porque no tienen ración: <b>' + sr.join(', ') + '</b>.' : '' };
}

// ---------- Resumen ----------
function generarSeccionResumen(){
  const grupos = _gruposRodeo(), total = grupos.reduce((s, g) => s + g.cab, 0);
  const bal = _balance(), est = _estadoCostos(), eco = est.eco;
  let h = '<div class="kpi-grid">';
  if(GG.esFeedlot()){ // feedlot: cabezas encerradas, kilos producidos, conversión y costo del kilo producido
    const act = typeof GGFeedRodeo !== 'undefined' ? GGFeedRodeo.activos() : [], cab = act.reduce((s, r) => s + r.presentes, 0);
    const eng = eco ? eco.corrales.filter(c => c.esEngorde && num(c.kgGanadosDia) > 0) : [], kg = eng.reduce((s, c) => s + num(c.kgGanadosDia), 0);
    h += kpiHTML('Animales', cab ? fmt(cab) : 'Sin dato', 'cabezas encerradas', 'verde');
    h += kpiHTML('Kilos producidos', kg > 0 ? fmt(kg) : 'Sin dato', kg > 0 ? 'kg por día, con el aumento pesado' : 'faltan pesadas', 'verde');
    if(est.completo){
      h += kpiHTML('Costo de alimentación', formatearMonedaKPI(num(eco.costoAlimentacionDiario)), 'por día', 'amarillo');
      if(kg > 0) h += kpiHTML('Costo del kilo producido', '$ ' + fmt2(eng.reduce((s, c) => s + num(c.costoEntregadoDia), 0) / kg), _n1(eng.reduce((s, c) => s + num(c.consumidoMS), 0) / kg) + ' kg MS por kg ganado', 'amarillo');
    }
  }
  const ord = eco && !GG.esFeedlot() ? eco.corrales.filter(c => c.esOrdene) : [];
  if(!GG.esFeedlot()){
  h += kpiHTML('Animales', total ? fmt(total) : 'Sin dato', 'cabezas', 'verde');
  const litros = ord.reduce((s, c) => s + num(c.litrosDia), 0);
  const estimado = ord.some(c => c.litrosOrigen === 'estimado');
  h += kpiHTML('Leche', litros > 0 ? fmt(litros) : 'Sin dato', litros > 0 ? 'litros/día · ' + (estimado ? 'estimado' : ord.some(c => c.litrosOrigen === 'tanque') ? 'medido en el tanque' : 'control lechero') : '', 'verde');
  if(est.completo){
    const costo = num(eco.costoAlimentacionDiario), costoOrd = ord.reduce((s, c) => s + num(c.costoEntregadoDia), 0);
    h += kpiHTML('Costo de alimentación', formatearMonedaKPI(costo), est.aviso ? 'por día, grupos con ración' : 'por día, todo el rodeo', 'amarillo');
    if(litros > 0) h += kpiHTML('Costo por litro', '$ ' + fmt2(costoOrd / litros), 'comida del ordeñe', 'amarillo');
    if(litros > 0 && num(eco.precioNetoLeche) > 0){
      const iofc = ord.reduce((s, c) => s + num(c.iofcDia), 0);
      h += kpiHTML('Leche menos comida', formatearMonedaKPI(iofc), 'por día, ordeñe (IOFC)', iofc < 0 ? 'rojo' : 'verde');
    }
  }
  }
  h += '</div>';
  if(est.aviso) h += _falta(est.aviso);

  if(_op('optRecomendaciones')){
    const r = [];
    ((bal && bal.stockConsolidado) || []).filter(s => s.diasAutonomia !== null && s.diasAutonomia < 30)
      .sort((a, b) => a.diasAutonomia - b.diasAutonomia)
      .forEach(s => r.push(['<b>' + _limpio(s.nombre) + '</b> alcanza para <b>' + fmt(Math.floor(s.diasAutonomia)) + ' días</b> con la ración actual.', s.diasAutonomia < 15 ? 'danger' : '']));
    Object.values((bal && bal.corrales) || {}).forEach(c => {
      if(num(c.pctRechazo) > 5) r.push(['En <b>' + esc(c.nombre) + '</b> sobra el <b>' + _n1(c.pctRechazo) + '%</b> de lo entregado (referencia: 2 a 5%).', '']);
    });
    if(est.completo && num(eco.precioNetoLeche) > 0) ord.forEach(c => {
      if(num(c.iofcDia) < 0) r.push(['En <b>' + esc(c.nombre) + '</b> la comida cuesta más que la leche que produce.', 'danger']);
    });
    let sinRevisar = false;
    Object.values(GG.leer(CLAVES.NUTRICION_PUENTE) || {}).filter(c => c && _delCampo(c) && num(c.consumoObjetivoMS) > 0).forEach(c => {
      if(!Array.isArray(c.alertas)) sinRevisar = true;
      else c.alertas.forEach(a => r.push(['<b>' + esc(c.nombre) + '</b>: ' + esc(a.titulo) + '.', a.nivel === 'danger' ? 'danger' : '']));
    });
    if(sinRevisar) r.push(['Las raciones no están revisadas: abrí Nutrición y volvé a generar el informe.', '']);
    const m4 = GG.rodeo() || {}, conLeche = new Set((m4.registros || []).filter(x => x.tipo === 'leche').map(x => x.animalId));
    const vacas = (m4.animales || []).filter(a => a.activo !== false && a.categoriaKey === 'vaca_ordene'), sinMedir = vacas.filter(a => !conLeche.has(a.id)).length;
    if(sinMedir && sinMedir < vacas.length && !ord.some(c => c.litrosOrigen === 'tanque'))
      r.push(['Faltan medir <b>' + sinMedir + ' de ' + vacas.length + '</b> vacas en ordeñe: los litros y el costo por litro están incompletos.', '']);
    h += '<h3>Resumen de mediciones</h3>';
    h += r.length ? r.map(x => '<div class="alerta ' + x[1] + '">' + x[0] + '</div>').join('')
                  : '<p>Con los datos cargados no hay valores fuera de referencia.</p>';
  }
  return _seccion('Resumen', h);
}

// ---------- Campo ----------
function generarSeccionCampo(){
  const lotes = getLotesM1(), per = getPerimetroCampo();
  if(!lotes.length && !per) return _seccion('Esquema del campo', _falta('No hay lotes dibujados en Inicio / Campo.'));
  let h = '';
  const dib = dibujarCampo(lotes, per);
  if(dib) h += '<div class="esquema-campo">' + dib + '</div><p class="nota">Esquema orientativo, no es un plano de mensura.</p>';
  if(lotes.length){
    const sup = lotes.reduce((s, l) => s + num(l.surface), 0);
    h += _tabla(['Nombre', 'Tipo', 'Superficie (ha)'],
      lotes.map(l => ['<b>' + esc(l.name || 'Lote') + '</b>', l.tipo === 'corral' ? 'Corral' : 'Lote', fmt2(num(l.surface))]),
      ['Total', '', fmt2(sup)]);
  }
  return _seccion('Esquema del campo', h);
}
function dibujarCampo(lotes, per){
  const anillo = g => g.type === 'Polygon' ? g.coordinates[0] : (g.type === 'MultiPolygon' ? g.coordinates[0][0] : null);
  const fig = [];
  if(per && anillo(per)) fig.push({ pts: anillo(per), per: true });
  lotes.forEach(l => { if(l.geometry && anillo(l.geometry)) fig.push({ pts: anillo(l.geometry), nombre: l.name, ha: num(l.surface), corral: l.tipo === 'corral' }); });
  if(!fig.length) return '';
  const xs = [], ys = [];
  fig.forEach(f => f.pts.forEach(p => { xs.push(p[0]); ys.push(p[1]); }));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), an = Math.max((x1 - x0) * k, 1e-9), al = Math.max(y1 - y0, 1e-9);
  const esc_ = Math.min(820 / an, 480 / al), W = an * esc_ + 80, H = al * esc_ + 80;
  const P = p => [(40 + (p[0] - x0) * k * esc_).toFixed(1), (40 + (y1 - p[1]) * esc_).toFixed(1)];
  let s = '<svg viewBox="0 0 ' + W.toFixed(0) + ' ' + H.toFixed(0) + '" xmlns="http://www.w3.org/2000/svg">';
  fig.forEach(f => {
    const pts = f.pts.map(p => P(p).join(',')).join(' ');
    if(f.per){ s += '<polygon points="' + pts + '" fill="none" stroke="#1F3A2E" stroke-width="3" stroke-dasharray="8 4"/>'; return; }
    const col = f.corral ? '#B45309' : '#2F6B4F';
    s += '<polygon points="' + pts + '" fill="' + col + '" fill-opacity="0.2" stroke="' + col + '" stroke-width="2"/>';
    const c = P([f.pts.reduce((a, p) => a + p[0], 0) / f.pts.length, f.pts.reduce((a, p) => a + p[1], 0) / f.pts.length]);
    s += '<text x="' + c[0] + '" y="' + c[1] + '" text-anchor="middle" font-size="13" font-weight="700" fill="#1F2925">' + esc(f.nombre || 'Lote') + '</text>';
    s += '<text x="' + c[0] + '" y="' + (Number(c[1]) + 15) + '" text-anchor="middle" font-size="11" fill="#475569">' + _n1(f.ha) + ' ha</text>';
  });
  return s + '</svg>';
}

// ---------- Clima ----------
function generarSeccionClima(){
  const c = GG.leer(CLAVES.CLIMA_INFORME);
  if(!c || !_delCampo(c)) return _seccion('Clima', _falta('Falta guardar el clima para el informe desde la pantalla Clima.'));
  const b = c.balanceHidrico || {};
  let h = '<p>Datos guardados para la visita del <b>' + esc(c.fechaVisita || '—') + '</b>.</p><div class="kpi-grid">';
  if(b.mm30Bruto !== undefined) h += kpiHTML('Lluvia 30 días', _n1(b.mm30Bruto) + ' mm', 'registrada en Clima');
  if(b.balance30 !== undefined) h += kpiHTML('Balance de agua', _n1(b.balance30) + ' mm', 'estimado, 30 días', num(b.balance30) < -20 ? 'amarillo' : 'verde');
  h += '</div>';
  if(b.estadoPastura) h += '<p><b>Pasturas:</b> ' + esc(b.estadoPastura) + '. ' + esc(b.lecturaNutricional || '') + '</p>';
  return _seccion('Clima', h);
}

// ---------- Forraje ----------
function generarSeccionForrajero(){
  const st = _stocks().filter(s => num(s.netoKgMs) > 0 || num(s.netoKgTc) > 0);
  let h = '';
  if(!st.length) h += _falta('No hay alimentos cargados en Forrajes.');
  else {
    const dias = {}; ((_balance() || {}).stockConsolidado || []).forEach(x => { dias[String(x.idInsumo)] = x.diasAutonomia; });
    const orden = st.slice().sort((a, b) => String(a.categoria).localeCompare(String(b.categoria)));
    h += '<h3>Alimentos disponibles</h3>' + _tabla(['Alimento', 'Tipo', '% MS', 'Toneladas tal cual', 'Toneladas MS', 'Alcanza para'],
      orden.map(s => ['<b>' + esc(s.nombre) + '</b>', esc(s.categoria), _n1(num(s.msPct)), _n1(num(s.netoTnTc)), _n1(num(s.netoTnMs)),
        dias[String(s.id)] !== null && dias[String(s.id)] !== undefined ? fmt(Math.floor(dias[String(s.id)])) + ' días' : 'No se usa']),
      ['Total', '', '', _n1(st.reduce((t, s) => t + num(s.netoTnTc), 0)), _n1(st.reduce((t, s) => t + num(s.netoTnMs), 0)), '']);
    if(_op('optDatosTecnicos')){
      h += '<h3>Calidad</h3>' + _tabla(['Alimento', 'Energía (Mcal/kg MS)', 'Proteína %', 'Fibra FDN %', 'Valores de', 'pH', 'Temperatura'],
        orden.map(s => { const q = s.composicionMs || {}, i = s.indicadoresSilo || {};
          return ['<b>' + esc(s.nombre) + '</b>', q.emMcalKgMs ? fmt2(q.emMcalKgMs) : '—', q.pbPct ? _n1(q.pbPct) : '—', q.fdnPct ? _n1(q.fdnPct) : '—',
            q.origen === 'laboratorio' ? 'Laboratorio' + (q.fechaAnalisis ? ', ' + esc(q.fechaAnalisis.split('-').reverse().join('/')) : '') : q.origen === 'tabla' ? 'Tabla INTA' : q.origen === 'aportado' ? 'Aportado' : 'Sin aclarar',
            i.ph ? _n1(i.ph) : '—', i.tempC !== null && i.tempC !== undefined ? _n1(i.tempC) + ' °C' : '—']; }));
      h += '<p class="nota">Energía, proteína y fibra: la columna indica si vienen de laboratorio, si los aportó el establecimiento o si son de tabla. El resto de las mediciones se hizo en la visita.</p>';
    }
  }
  const inf = GG.leer(CLAVES.FORRAJE_INFORME) || {};
  const aguas = _delCampo(inf) ? (inf.aguas || []) : [];
  if(aguas.length){
    h += '<h3>Agua de bebida</h3>' + _tabla(['Punto', 'Fecha', 'Sales (ppm)', 'pH', 'Temperatura', 'Sulfatos (ppm)', 'Se vio'],
      aguas.map(a => ['<b>' + esc(a.punto) + '</b>', esc(a.fecha), 
        _hay(a.tds) ? fmt(num(a.tds)) : '—', _hay(a.ph) ? _n1(num(a.ph)) : '—', _hay(a.temp) ? _n1(num(a.temp)) + ' °C' : '—', _hay(a.sulfatos) ? fmt(num(a.sulfatos)) : '—',
        [a.algas ? 'algas' : '', a.sedimento ? 'sedimento' : ''].filter(Boolean).join(', ') || '—']));
  }
  return _seccion('Alimentos y agua', h);
}

// ---------- Rodeo ----------
function generarSeccionRodeo(){
  if(GG.esFeedlot() && typeof GGFeedRodeo !== 'undefined'){
    const hoy = GG.fechaVisita(), cs = GGFeedRodeo.datos().corrales.map(c => ({ c, r: GGFeedRodeo.cuentas(c, hoy) })).filter(x => x.r.presentes > 0);
    if(!cs.length) return _seccion('Rodeo', _falta('No hay corrales con animales en Rodeo.'));
    const f2 = v => v == null ? '—' : fmt2(v), fd = s => s ? s.split('-').reverse().join('/') : '—';
    return _seccion('Rodeo', _tabla(['Corral', 'Categoría', 'Ingreso', 'Días', 'Cabezas', 'Peso de ingreso', 'Peso a la fecha', 'Aumento diario', 'Mortandad'],
      cs.map(({ c, r }) => ['<b>' + esc(c.nombre || '') + '</b>' + (c.simulado ? ' (simulado)' : ''), esc(c.categoria || '—'), fd((c.ingreso || {}).fecha), fmt(r.diasEnc), fmt(r.presentes),
        r.pIng ? fmt(r.pIng) + ' kg' : '—', r.pesoHoy ? fmt(r.pesoHoy) + ' kg' + (r.pesoEstimado ? ' (estimado)' : '') : 'Sin pesar', r.adpv != null ? f2(r.adpv) + ' kg' : '—', r.mortandad != null ? _n1(r.mortandad) + '%' : '—']),
      ['Total', '', '', '', fmt(cs.reduce((s, x) => s + x.r.presentes, 0)), '', '', '', '']) +
      '<p class="nota">Aumento diario = (último peso − peso de ingreso) ÷ días. Pesos de balanza salvo que diga lo contrario.</p>');
  }
  const g = _gruposRodeo();
  if(!g.length) return _seccion('Rodeo', _falta('No hay animales cargados en Rodeo.'));
  let h = _tabla(['Corral', 'Categoría', 'Cabezas', 'Peso promedio'],
    g.map(x => ['<b>' + esc(x.nombre) + '</b>', esc(x.cat), fmt(x.cab), x.peso ? fmt(x.peso) + ' kg' : '—']),
    ['Total', '', fmt(g.reduce((s, x) => s + x.cab, 0)), '']);

  const tq = GGTanque.vigente(_idCampo());
  if(tq) h += '<h3>Leche del tanque</h3>' + _tabla(['Fecha', 'Litros por día', 'Grasa %', 'Proteína %', 'Células (miles/ml)', 'Urea (mg/dl)'],
    [[esc(tq.fecha), fmt(tq.litros), _hay(tq.grasa) ? fmt2(tq.grasa) : '—', _hay(tq.proteina) ? fmt2(tq.proteina) : '—', _hay(tq.ccs) ? fmt(tq.ccs) : '—', _hay(tq.urea) ? _n1(tq.urea) : '—']]);

  // Condición corporal: la última de cada animal, hasta 60 días antes de la visita
  const m4 = GG.rodeo() || {}, visita = GG.fechaVisita(), ult = {};
  (m4.registros || []).filter(x => x.tipo === 'cc' && x.fecha && x.fecha <= visita && (new Date(visita) - new Date(x.fecha)) / 864e5 <= 60)
    .forEach(x => { if(!ult[x.animalId] || x.fecha > ult[x.animalId].fecha) ult[x.animalId] = x; });
  const cats = { vaca_ordene: 'Vacas en ordeñe', vaca_seca: 'Vacas secas', vaca_preparto: 'Vacas preparto' };
  const filas = Object.keys(cats).map(k => {
    const todas = (m4.animales || []).filter(a => a.activo !== false && a.categoriaKey === k), v = todas.filter(a => ult[a.id]).map(a => num(ult[a.id].cc)).filter(x => x > 0);
    return v.length ? [cats[k], v.length + ' de ' + todas.length, fmt2(v.reduce((s, x) => s + x, 0) / v.length), fmt2(Math.min(...v)), fmt2(Math.max(...v))] : null;
  }).filter(Boolean);
  if(filas.length) h += '<h3>Condición corporal (1 a 5)</h3>' + _tabla(['Grupo', 'Vacas miradas', 'Promedio', 'La más flaca', 'La más gorda'], filas);
  // Preparto: sales aniónicas y pH de orina
  const pre = (m4.corrales || []).concat(m4.corralesNRC || []).filter(c => (c.sales || c.phOrina) && (c.etapa === 'preparto' || /pre ?-?parto/i.test((c.categoria || '') + ' ' + (c.nombre || ''))));
  if(pre.length) h += '<h3>Preparto: sales aniónicas y pH de orina</h3>' + _tabla(['Grupo', 'Sales aniónicas', 'pH de orina', 'Referencia'], pre.map(c => {
    const ph = num(c.phOrina);
    return [esc(c.nombreCorral || c.nombre), c.sales === 'si' ? 'Sí' + (c.salesG ? ', ' + fmt(c.salesG) + ' g por vaca' : '') : (c.sales === 'no' ? 'No' : 'Sin dato'), ph ? _n1(ph) + (c.phFecha && c.phFecha !== GG.fechaVisita() ? ' (medido el ' + c.phFecha.split('-').reverse().join('/') + ')' : '') : 'Sin medir',
      c.sales === 'si' ? 'Con sales: 6 a 7' : '—'];
  }));
  return _seccion('Rodeo', h);
}

// ---------- Raciones ----------
function generarSeccionDietas(){
  const rs = _raciones();
  if(!rs.length) return _seccion('Raciones', _falta('No hay raciones armadas en Nutrición.'));
  let h = _tabla(['Corral', 'Cabezas', 'kg MS por animal', 'Proteína %', 'Fibra FDN %', 'Fibra efectiva %', 'Energía (Mcal/kg MS)'],
    rs.map(r => ['<b>' + esc(r.nombre) + '</b>', fmt(r.cantAnimales), _n1(r.consumoObjetivoMS), _n1(num(r.pbPct)), _n1(num(r.fdnPctMS)),
      _n1(num(r.peFdnPctMS)) + (num(r.pefdnMinPct) && num(r.peFdnPctMS) < num(r.pefdnMinPct) ? ' (ref. ' + _n1(num(r.pefdnMinPct)) + ')' : ''), fmt2(num(r.medm))]));
  const nut = GG.leer(CLAVES.NUTRICION) || {};
  const conf = rs.map(r => [r, GG.racionConfirmada((nut.categorias || []).find(c => c.id === r.id), nut.balanceados)]).filter(x => x[1]);
  if(conf.length) h += '<h3>Confirmadas por el nutricionista del campo</h3>' + _tabla(['Corral', 'Nutricionista', 'Fecha'], conf.map(([r, c]) =>
    [esc(r.nombre), esc(c.quien), c.fecha.split('-').reverse().join('/') + (c.vigente ? '' : ' (la ración cambió después)')]));
  if(_op('optDatosTecnicos')) rs.forEach(r => {
    h += '<h3>' + esc(r.nombre) + '</h3>' + _tabla(['Alimento', 'kg tal cual por animal', 'kg MS por animal', '% de la ración'],
      (r.ingredientes || []).map(i => [_limpio(i.nombre), fmt2(num(i.kgTC_teorico_dia)), fmt2(num(i.kgMS_cabeza_dia)),
        _n1(num(i.kgMS_cabeza_dia) / r.consumoObjetivoMS * 100) + '%']),
      ['Total', fmt2((r.ingredientes || []).reduce((s, i) => s + num(i.kgTC_teorico_dia), 0)), fmt2(r.consumoObjetivoMS), '100%']);
  });
  const ids = new Set();
  rs.forEach(r => (r.ingredientes || []).forEach(i => { if(i.esBalanceado) ids.add(i.alimentoKey); }));
  const n5 = GG.leer(CLAVES.NUTRICION) || {};
  (n5.balanceados || []).filter(b => ids.has(b.id)).forEach(b => {
    const base = n5.baseAlimentos || {}, ing = (b.ingredientes || []).filter(i => i.alimentoKey && num(i.kgTalCual) > 0);
    const tot = ing.reduce((s, i) => s + num(i.kgTalCual), 0);
    if(tot > 0) h += '<h3>Fórmula: ' + esc(b.nombre) + '</h3>' + _tabla(['Ingrediente', '% tal cual'],
      ing.map(i => [_limpio((base[i.alimentoKey] || {}).nombre || i.alimentoKey), _n1(num(i.kgTalCual) / tot * 100) + '%']));
  });
  return _seccion('Raciones', h);
}

// ---------- Balance ----------
function generarSeccionBalance(){
  const b = _balance(), cs = Object.values((b && b.corrales) || {}).filter(c => num(c.consumoMS_corral_dia) > 0);
  if(!cs.length) return _seccion('Entrega y comederos', _falta('Falta abrir Balance con raciones cargadas.'));
  const r = b.resumenEstablecimiento || {}, score = x => x === '' || x === undefined ? 'Sin lectura' : 'Nota ' + esc(x);
  let h = _tabla(['Corral', 'Cabezas', 'Formulado, kg tal cual por día', 'Formulado, kg MS por día', 'Comedero (0 a 4)', 'Sobrante'],
    cs.map(c => ['<b>' + esc(c.nombre) + '</b>', fmt(c.cabezas), fmt(c.consumoTC_corral_dia), fmt(c.consumoMS_corral_dia), score(c.scoreComedero),
      c.pctRechazo === null || c.pctRechazo === undefined ? 'Sin medir' : _n1(c.pctRechazo) + '%']),
    ['Total', fmt(cs.reduce((s, c) => s + num(c.cabezas), 0)), fmt(r.totalCorralesTC_dia), fmt(r.totalCorralesMS_dia), '', '']);
  if(num(r.totalMixers_dia) > 0) h += '<p>Equivale a <b>' + _n1(r.totalMixers_dia) + ' cargas de mixer por día</b> (mixer de ' + fmt(r.capacidadUtilMixerKg) + ' kg útiles).</p>';
  // Lo observado en la visita
  const ops = GG.balance().operativaPorCorral || {}, rac = (GG.leer(CLAVES.NUTRICION) || {}).categorias || [];
  const bostas = { 1: '1, muy líquida', 2: '2, blanda', 3: '3, buena', 4: '4, firme', 5: '5, muy dura' };
  const vis = cs.map(c => ({ c, o: GG.operativaDeVisita(ops[c.id]) })), t = v => _hay(v) ? _n1(v) : '—';
  const conObs = vis.filter(x => x.o.scoreBosta || _hay(x.o.pctRumia) || num(x.o.frenteMetros) > 0);
  if(conObs.length) h += '<h3>Lo observado en el corral</h3>' + _tabla(['Corral', 'Bosta (1 a 5)', 'Rumiando', 'Comedero por animal'],
    conObs.map(x => ['<b>' + esc(x.c.nombre) + '</b>', bostas[x.o.scoreBosta] || '—', _hay(x.o.pctRumia) ? _n1(x.o.pctRumia) + '%' : '—',
      num(x.o.frenteMetros) > 0 && num(x.c.cabezas) > 0 ? fmt(num(x.o.frenteMetros) * 100 / num(x.c.cabezas)) + ' cm' : '—']));
  const tam = [];
  vis.forEach(x => {
    const r5 = rac.find(q => q && x.c.corralM5Id && (String(q.id) === String(x.c.corralM5Id) || String(q.corralM4Id) === String(x.c.id))), p = (r5 && (r5.pennPorFecha ? r5.pennPorFecha[GG.fechaVisita()] : r5.pennStateDieta)) || {};
    const ant = [x.o.psEntSup || p.t19, x.o.psEntMed || p.t8, x.o.psEntInf || p.t4, x.o.psEntFon || p.pan], des = [x.o.psPostSup, x.o.psPostMed, x.o.psPostInf, x.o.psPostFon];
    if(ant.some(_hay)) tam.push(['<b>' + esc(x.c.nombre) + '</b>', 'Recién servida'].concat(ant.map(t)));
    if(des.some(_hay)) tam.push(['<b>' + esc(x.c.nombre) + '</b>', 'Lo que quedó'].concat(des.map(t)));
  });
  if(tam.length) h += '<h3>Tamices (Penn State), % en cada bandeja</h3>' + _tabla(['Corral', 'Muestra', 'Más de 19 mm', '8 a 19 mm', '4 a 8 mm', 'Fondo'],
    tam.concat([['Buscado', 'Recién servida', '2 a 8', '30 a 50', '10 a 20', '30 a 40']]));

  const eco = _economia();
  const ce = ((eco && String(eco.fechaActualizacion || '') >= String(b.actualizadoEn || '') && eco.corrales) || []).filter(c => num(c.teoricoMS) > 0);
  if(ce.length){
    const porCab = (c, k) => _n1(num(c[k]) / Math.max(1, num(c.cabezas)));
    h += '<h3>De lo formulado a lo consumido</h3>' + _tabla(['Corral', 'Formulado', 'Entregado', 'Consumido', GG.esFeedlot() ? 'Kg de comida por kg ganado' : 'Litros por kg de comida'],
      ce.map(c => ['<b>' + esc(c.nombre) + '</b>', porCab(c, 'teoricoMS'), c.entrega ? porCab(c, 'entregadoMS') : 'Sin pesar',
        c.entrega && c.rechazoMedido ? porCab(c, 'consumidoMS') : 'Sin medir',
        c.esEngorde ? (c.conversion ? _n1(c.conversion) : 'Sin aumento pesado') : c.litrosPorKgMS ? fmt2(c.litrosPorKgMS) + (c.entrega && c.rechazoMedido ? '' : ' (según la ración)') : '—']));
    h += '<p class="nota">En kg de materia seca por animal y día. Entre lo formulado y lo entregado, la diferencia es nutricional; entre lo entregado y lo consumido, es de eficiencia. Lo entregado y lo que sobra son datos de la visita.</p>';
  }
  return _seccion('Entrega y comederos', h);
}

// ---------- Costos ----------
function generarSeccionEconomico(){
  const e = _estadoCostos(), eco = e.eco;
  if(!eco) return _seccion('Costos de alimentación', _falta(e.aviso));
  const $$ = v => num(v) > 0 ? '$ ' + fmt2(v) : 'Sin precio';
  let h = e.aviso ? _falta(e.aviso) : '';
  const al = (eco.alimentos || []).filter(a => num(a.consumoMS_dia) > 0);
  if(al.length) h += '<h3>Costo de cada alimento</h3>' + _tabla(['Alimento', 'Costo por kg MS', 'kg MS por día', 'Costo por día'],
    al.map(a => ['<b>' + esc(a.nombre) + '</b>', $$(a.costoKgMSActivo), fmt(a.consumoMS_dia), num(a.costoKgMSActivo) > 0 ? '$ ' + fmt(a.costoKgMSActivo * a.consumoMS_dia) : '—']));
  if(!e.completo) return _seccion('Costos de alimentación', h + '<p>Los costos por corral y por ' + (GG.esFeedlot() ? 'kilo producido' : 'litro') + ' se muestran cuando estén todos los precios.</p>');

  const cs = eco.corrales.filter(c => num(c.entregadoMS) > 0), precio = num(eco.precioNetoLeche);
  h += '<h3>Costo por corral</h3>' + _tabla(['Corral', 'Cabezas', 'Por animal y día', 'Por día', 'Por mes', GG.esFeedlot() ? 'Por kilo producido' : 'Por litro'],
    cs.map(c => ['<b>' + esc(c.nombre) + '</b>', fmt(c.cabezas), '$ ' + fmt(c.costoCabDia), '$ ' + fmt(c.costoEntregadoDia), '$ ' + fmt(c.costoEntregadoDia * 30.4),
      c.esEngorde ? (c.costoKgProducido ? '$ ' + fmt2(c.costoKgProducido) : 'Sin aumento pesado') : c.costoPorLitro ? '$ ' + fmt2(c.costoPorLitro) : '—']),
    ['Total', fmt(cs.reduce((s, c) => s + num(c.cabezas), 0)), '', '$ ' + fmt(eco.costoAlimentacionDiario), '$ ' + fmt(eco.costoAlimentacionDiario * 30.4), '']);

  const ord = cs.filter(c => c.esOrdene && num(c.litrosDia) > 0);
  if(ord.length && precio > 0){
    h += '<h3>Leche menos comida (ordeñe)</h3>' + _tabla(['Corral', 'Litros por día', 'Ingreso por leche', 'Comida', 'Queda por día'],
      ord.map(c => ['<b>' + esc(c.nombre) + '</b>', fmt(c.litrosDia) + (c.litrosOrigen === 'estimado' ? ' (estimado)' : ''), '$ ' + fmt(c.ingresoDia), '$ ' + fmt(c.costoEntregadoDia), '<b>$ ' + fmt(c.iofcDia) + '</b>']));
    h += '<p class="nota">Precio neto de la leche: $ ' + fmt2(precio) + ' por litro. Incluye solo costos de alimentación del ordeñe.</p>';
  } else if(!precio && !GG.esFeedlot()) h += _falta('Falta cargar el precio de la leche en Costos.');

  const b = (_balance() || {}).corrales || {};
  const medidos = cs.filter(c => b[c.id] && b[c.id].pctRechazo !== null && b[c.id].pctRechazo !== undefined);
  if(medidos.length) h += '<h3>Plata que queda en el comedero</h3>' + _tabla(['Corral', 'Sobrante', 'Por día', 'Por mes'],
    medidos.map(c => ['<b>' + esc(c.nombre) + '</b>', _n1(c.pctRechazo) + '%', '$ ' + fmt(c.costoDesperdicioDia), '$ ' + fmt(c.costoDesperdicioDia * 30.4)]));
  return _seccion('Costos de alimentación', h);
}

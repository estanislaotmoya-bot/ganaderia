// ============================================================
// Rodeo: vacas secas y de transición + gráficos del tambo.
// Transición = 3 semanas antes y 3 semanas después del parto.
// Usa las funciones y los datos de la pantalla Rodeo.
// ============================================================
(function(){
  const GESTACION = 283, TRANSICION = 21, DIAS_SECA = 60;
  const ETAPAS = {
    ordene:   { nombre: 'En ordeñe',               badge: 'success', cat: 'vaca_ordene' },
    seca:     { nombre: 'Seca',                    badge: 'gray',    cat: 'vaca_seca',     corral: 'Vacas secas' },
    preparto: { nombre: 'Preparto (3 sem. antes)', badge: 'yellow',  cat: 'vaca_preparto', corral: 'Preparto' },
    fresca:   { nombre: 'Fresca (3 sem. después)', badge: 'blue',    cat: 'vaca_ordene',   corral: 'Vacas frescas' }
  };
  const eventos = (id, sub) => data.registros.filter(r => r.animalId === id && r.tipo === 'evento' && r.subtipo === sub && r.fecha)
    .sort((x, y) => y.fecha.localeCompare(x.fecha));

  const partoProbable = a => GGControl.partoProbable(a, data.registros, getFechaVisita());

  function ficha(a){
    const hoy = getFechaVisita();
    const cat = a.categoriaKey;
    const pp = partoProbable(a);
    const falta = pp ? diffDiasHasta(hoy, pp.fecha) : null;
    const up = estimarFechaParto(a.id).fecha;
    const desde = up ? diffDiasHasta(up, hoy) : null;
    const est = estadoLactancia(a.id);
    const secado = eventos(a.id, 'secado').find(r => r.fecha <= hoy && (!up || r.fecha > up));
    let etapa = null;
    if(['vaca_descarte', 'toro', 'ternero_destete', 'ternero_mamando', 'vaquillona_1', 'vaquillona_2'].includes(cat)) etapa = null;
    else if(cat === 'vaquillona_serv' || cat === 'vaquillona_pre') etapa = (cat === 'vaquillona_pre' || (falta !== null && falta <= TRANSICION)) ? 'preparto' : null;
    else if(cat === 'vaca_seca' || cat === 'vaca_preparto' || est.estado === 'seca') etapa = (cat === 'vaca_preparto' || (falta !== null && falta <= TRANSICION)) ? 'preparto' : 'seca';
    else if(desde !== null && desde >= 0 && desde <= TRANSICION) etapa = 'fresca';
    else if(cat === 'vaca_ordene') etapa = 'ordene';

    const al = [];
    const av = (nivel, t) => al.push({ nivel, t });
    if(etapa === 'ordene' && falta !== null && falta <= DIAS_SECA && falta >= 0) av('red', `Parto probable en ${falta} días. Referencia de secado: ${DIAS_SECA}`);
    if(etapa === 'seca' && falta === null) av('yellow', 'Sin fecha probable de parto');
    if(etapa === 'preparto' && cat !== 'vaca_preparto' && cat !== 'vaquillona_pre') av('yellow', 'Está en fecha de preparto y figura en otro grupo');
    if((etapa === 'seca' || etapa === 'preparto') && falta !== null && falta < -7) av('red', `Se pasó ${-falta} días de la fecha: ¿ya parió?`);
    if((etapa === 'seca' || etapa === 'preparto') && secado && pp){
      const d = diffDiasHasta(secado.fecha, pp.fecha);
      if(d < 45) av('yellow', `Días de seca: ${d}. Referencia: 45 a 80`); else if(d > 80) av('yellow', `Días de seca: ${d}. Referencia: 45 a 80`);
    }
    const cc = getUltimoRegistro(a.id, 'cc');
    if(cc && cc.fecha && diffDiasHasta(cc.fecha, hoy) <= 60){
      if((etapa === 'seca' || etapa === 'preparto') && cc.cc > 3.75) av('yellow', `Condición ${cc.cc}. Referencia: 3 a 3,75`);
      if((etapa === 'seca' || etapa === 'preparto') && cc.cc < 3) av('yellow', `Condición ${cc.cc}. Referencia: 3 a 3,75`);
      if(etapa === 'fresca' && cc.cc < 2.5) av('red', `Condición ${cc.cc}. Referencia: 2,5 o más`);
    }
    if(etapa === 'fresca'){
      const u = getUltimoRegistro(a.id, 'leche');
      if(u && u.fecha >= up){
        if(u.grasa && u.proteina && u.grasa / u.proteina > 1.5) av('red', `Grasa/proteína: ${(u.grasa / u.proteina).toFixed(2).replace(".", ",")}. Referencia: hasta 1,5`);
        if(u.ccs && u.ccs > 200) av('red', `Células: ${fmt(u.ccs)} mil. Referencia: hasta 200 mil`);
      }
    }
    return { a, etapa, pp, falta, desde, al };
  }
  const todas = () => data.animales.filter(a => a.activo !== false).map(ficha).filter(f => f.etapa);

  // ---------- SECAS Y TRANSICIÓN ----------
  let soloCorral = '', abierta = false;
  window.verSecas = id => { soloCorral = id; abierta = true; renderTransicion(); $('trTabla').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const filasDe = (g, corral) => g.map(f => { const e = ETAPAS[f.etapa] || { badge: 'gray', nombre: '—' }; return `<tr><td class="caravana">${esc(f.a.caravanaVisual)}</td>
          <td><span class="badge ${e.badge}">${e.nombre}</span></td><td>${esc(corral(f.a.corralId))}</td>
          <td>${f.pp ? fmtDate(f.pp.fecha) + `<br><span class="muted" style="font-size:11px">${f.pp.fuente}</span>` : '—'}</td>
          <td>${f.etapa === 'fresca' ? `parió hace ${f.desde}` : (f.falta !== null ? (f.falta >= 0 ? `faltan ${f.falta}` : `pasada ${-f.falta}`) : '—')}</td>
          <td>${f.al.map(x => `<span class="badge ${x.nivel}" style="margin:1px">${esc(x.t)}</span>`).join(' ') || '<span class="muted">—</span>'}</td></tr>`; }).join('');
  const CABEZA = '<thead><tr><th>Caravana</th><th>Etapa</th><th>Corral</th><th>Parto probable</th><th>Días</th><th>Datos y referencias</th></tr></thead>';
  const nomCorral = id => (data.corrales.find(c => c.id === id) || {}).nombre || '—';
  window.renderFrescas = function(){
    const cont = $('t_frescas'); if(!cont) return;
    const sin = data.corrales.filter(corralSinOrdene).map(c => c.id);
    const g = todas().filter(f => (f.etapa === 'fresca' || (f.etapa === 'ordene' && f.al.length)) && !sin.includes(f.a.corralId)).sort((x, y) => (x.etapa === 'fresca' ? 0 : 1) - (y.etapa === 'fresca' ? 0 : 1));
    cont.innerHTML = g.length ? `<div class="card"><details><summary style="cursor:pointer;font-weight:700">Frescas y próximas al secado: ${g.length}</summary><div style="overflow-x:auto;margin-top:12px"><table class="tabla-animales">${CABEZA}<tbody>${filasDe(g, nomCorral)}</tbody></table></div></details></div>` : '';
  };
  window.renderTransicion = function(){
    const cont = $('t_transicion'); if(!cont) return;
    const fs = todas();
    const n = e => fs.filter(f => f.etapa === e).length;
    // Acá solo secas y preparto; las frescas y las que dan leche se ven en Tambo, Lactancia
    const sin = data.corrales.filter(corralSinOrdene).map(c => c.id);
    const grupo = data.animales.filter(a => a.activo !== false).map(ficha).filter(f => f.etapa === 'seca' || f.etapa === 'preparto' || sin.includes(f.a.corralId))
      .filter(f => !soloCorral || f.a.corralId === soloCorral);
    const orden = { preparto: 0, seca: 1 };
    grupo.sort((x, y) => (orden[x.etapa] ?? 2) - (orden[y.etapa] ?? 2) || (x.falta ?? 999) - (y.falta ?? 999));
    const alertas = grupo.reduce((s, f) => s + f.al.length, 0);
    const tarjeta = (t, v, u) => `<div class="metric-card"><div class="lbl">${t}</div><div class="val">${v}</div><div class="unit">${u}</div></div>`;

    cont.innerHTML = `<div class="card">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div style="flex:1;min-width:240px"><h2>Secas y preparto, con caravana</h2>
        <p class="note">El parto probable sale del servicio (+${GESTACION} días) o de la fecha que hayas cargado. La etapa se calcula a la fecha de visita.</p></div>
        <button id="btnArmarGrupos">🏠 Armar los grupos</button>
      </div>
      <div class="grid-4" style="margin:14px 0">
        ${tarjeta('Secas', n('seca'), 'más de 3 semanas al parto')}
        ${tarjeta('Preparto', n('preparto'), 'últimas 3 semanas')}
        ${tarjeta('Fuera de referencia', alertas, 'detalle abajo')}
      </div>
      ${Graf.grilla([Graf.caja('grPartos', 'Partos previstos por semana', 220), Graf.caja('grEtapas', 'Cuántas vacas hay en cada etapa', 220)])}
      <details id="trTabla" style="scroll-margin-top:70px"${abierta ? ' open' : ''} ontoggle="if(!this.open) cerrarSecas()"><summary style="cursor:pointer;font-weight:700">${soloCorral ? esc(nomCorral(soloCorral)) : 'Ver vaca por vaca'}: ${grupo.length}</summary>
      ${grupo.length ? `<div style="overflow-x:auto;margin-top:12px"><table class="tabla-animales">${CABEZA}<tbody>${filasDe(grupo, nomCorral)}</tbody></table></div>` : '<p class="note">No hay vacas secas ni preparto. Aparecen solas al cargar partos, servicios o secados.</p>'}</details>
    </div>`;

    const hoy = getFechaVisita(), sem = Array(13).fill(0);
    fs.forEach(f => { if(f.falta !== null && f.falta >= 0 && f.falta < 91) sem[Math.floor(f.falta / 7)]++; });
    Graf.dibujar('grPartos', 'bar', { labels: sem.map((_, i) => fmtDate(addDias(hoy, i * 7)).replace(/ de \d{4}$| \d{4}$/, '')), datasets: [{ label: 'Partos', data: sem, backgroundColor: Graf.UNO }] }, { ejeValor: 'vacas', ejeCat: 'semana que empieza' });
    const et = ['ordene', 'seca', 'preparto', 'fresca'];
    Graf.dibujar('grEtapas', 'bar', { labels: ['En ordeñe', 'Secas', 'Preparto', 'Frescas'], datasets: [{ label: 'Vacas', data: et.map(n), backgroundColor: Graf.UNO }] }, { horizontal: true, ejeValor: 'vacas' });
    $('btnArmarGrupos').onclick = armarGrupos;
  };

  window.cerrarSecas = () => { abierta = false; if(soloCorral){ soloCorral = ''; renderTransicion(); } };

  async function armarGrupos(){
    // Si ya hay un corral que cumple esa función, se usa ese (y conserva su ración).
    const fs = todas();
    ['seca', 'preparto', 'fresca'].forEach(et => {
      if(data.corrales.some(c => c.etapa === et)) return;
      const rx = { seca: /seca/i, preparto: /pre ?-?parto/i, fresca: /fresca|posparto|reci[eé]n parid/i }[et];
      const c = data.corrales.find(x => !x.etapa && rx.test(x.nombre));
      if(c) c.etapa = et;
    });
    const mover = fs.filter(f => ETAPAS[f.etapa].corral).map(f => ({ f, e: ETAPAS[f.etapa] }))
      .filter(({ f, e }) => { const c = data.corrales.find(x => x.id === f.a.corralId); return !(c && c.etapa === f.etapa) || f.a.categoriaKey !== e.cat; });
    if(!mover.length){ await agroAlert('Los grupos ya están armados.'); return; }
    const cuenta = {};
    mover.forEach(({ f, e }) => { const n = (data.corrales.find(x => x.etapa === f.etapa) || {}).nombre || e.corral; cuenta[n] = (cuenta[n] || 0) + 1; });
    if(!await agroConfirm(`Se van a mover ${mover.length} vacas a estos grupos: ${Object.entries(cuenta).map(([k, v]) => `${k} (${v})`).join(', ')}. ¿Seguimos?`)) return;
    mover.forEach(({ f, e }) => {
      let c = data.corrales.find(x => x.etapa === f.etapa);
      if(!c){
        c = { id: uid(), nombre: e.corral, etapa: f.etapa, corralM1Id: null, tipo: 'pastoreo', capacidad: null, superficie: null, notas: '', creado: new Date().toISOString() };
        data.corrales.push(c);
      }
      f.a.corralId = c.id;
      if(f.a.categoriaKey !== 'vaquillona_pre' && f.a.categoriaKey !== 'vaquillona_serv') f.a.categoriaKey = e.cat;
      else f.a.categoriaKey = f.etapa === 'preparto' ? 'vaquillona_pre' : f.a.categoriaKey;
    });
    save(); refrescarSelectores(); renderCorrales(); renderCorralesNRC();
    await agroAlert('Grupos armados. Ahora podés hacerles su ración en Nutrición.');
  }

  // ---------- GRÁFICOS DEL TAMBO ----------
  window.renderGraficosTambo = function(){
    const cont = $('t_graficos'); if(!cont) return;
    const vivas = data.animales.filter(a => a.activo !== false && !noEsVaca(a));
    const vacas = vivas.map(a => {
      const u = getUltimoRegistro(a.id, 'leche'), est = estadoLactancia(a.id);
      const l = est.estado !== 'seca' && u ? num(u.am) + num(u.pm) : 0;
      return { a, l, u, del: est.estado !== 'seca' && est.del >= 0 ? est.del : null, lact: Math.min(5, a.numLactancia || 1) };
    });
    const lech = vacas.filter(v => v.l > 0);
    if(!vivas.length){ cont.innerHTML = '<div class="card"><div class="empty"><div class="icon">📊</div><p>Cargá animales para ver los gráficos.</p></div></div>'; return; }
    const prom = xs => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;

    const fechas = {};
    data.registros.filter(r => r.tipo === 'leche' && r.fecha).forEach(r => (fechas[r.fecha] = fechas[r.fecha] || []).push(num(r.am) + num(r.pm)));
    const dias = Object.keys(fechas).sort().slice(-18);

    const cajas = [];
    if(lech.length) cajas.push(Graf.caja('gtLitros', 'Cuántas vacas hay en cada nivel de leche', 240), Graf.caja('gtLact', 'Litros promedio según número de parto', 240));
    if(vacas.some(v => v.del !== null)) cajas.push(Graf.caja('gtDel', 'Cuántas vacas hay según días en leche', 240));
    if(lech.some(v => v.del !== null)) cajas.push(Graf.caja('gtNube', 'Cada punto es una vaca: días en leche y litros', 240));
    const conCcs = lech.filter(v => v.u.ccs);
    if(conCcs.length) cajas.push(Graf.caja('gtCcs', 'Vacas según células somáticas (último control)', 240));
    if(dias.length > 1) cajas.push(Graf.caja('gtEvol', 'Litros por vaca en cada control', 240));
    cont.innerHTML = `<div class="card"><h2>📊 Gráficos del tambo</h2>${cajas.length ? Graf.grilla(cajas) : '<p class="note">Faltan controles lecheros o fechas de parto para poder graficar.</p>'}</div>`;

    const barra = (id, labels, vals, val, cat) => Graf.dibujar(id, 'bar', { labels, datasets: [{ label: val, data: vals, backgroundColor: Graf.UNO }] }, { ejeValor: val, ejeCat: cat });
    const maxL = Math.max(5, ...lech.map(v => v.l)), tr = Array(Math.floor(maxL / 5) + 1).fill(0);
    lech.forEach(v => tr[Math.floor(v.l / 5)]++);
    barra('gtLitros', tr.map((_, i) => `${i * 5} a ${i * 5 + 5}`), tr, 'vacas', 'litros por día');
    const ls = [1, 2, 3, 4, 5];
    barra('gtLact', ls.map(x => x === 5 ? '5° o más' : x + '°'), ls.map(x => +prom(lech.filter(v => v.lact === x).map(v => v.l)).toFixed(1)), 'litros por vaca', 'parto');
    const dd = Array(12).fill(0);
    vacas.forEach(v => { if(v.del !== null) dd[Math.min(11, Math.floor(v.del / 30))]++; });
    barra('gtDel', dd.map((_, i) => i === 11 ? '330+' : `${i * 30}-${i * 30 + 29}`), dd, 'vacas', 'días en leche');
    const grupos = [['1° parto', v => v.lact === 1], ['2° parto', v => v.lact === 2], ['3° o más', v => v.lact >= 3]];
    Graf.dibujar('gtNube', 'scatter', { datasets: grupos.map(([t, f], i) => ({ label: t, data: lech.filter(v => v.del !== null && f(v)).map(v => ({ x: v.del, y: +v.l.toFixed(1), c: v.a.caravanaVisual })),
      backgroundColor: ['#5B7C99', '#B08D57', '#2F6B4F'][i], pointStyle: ['circle', 'triangle', 'rect'][i], pointRadius: 4, pointHoverRadius: 7 })) },
      { ejeValor: 'litros', ejeCat: 'días en leche', texto: c => `Caravana ${c.raw.c}: ${c.raw.y} L a los ${c.raw.x} días` });
    const cc = [0, 0, 0, 0];
    conCcs.forEach(v => cc[v.u.ccs < 200 ? 0 : (v.u.ccs < 400 ? 1 : (v.u.ccs < 1000 ? 2 : 3))]++);
    barra('gtCcs', ['Menos de 200', '200 a 400', '400 a 1.000', 'Más de 1.000'], cc, 'vacas', 'miles de células por ml');
    Graf.dibujar('gtEvol', 'line', { labels: dias.map(fmtDate), datasets: [{ label: 'Litros por vaca', data: dias.map(d => +prom(fechas[d]).toFixed(1)), borderColor: Graf.UNO, backgroundColor: Graf.UNO, borderWidth: 2, pointRadius: 4 }] }, { ejeValor: 'litros por vaca' });
  };

  // ---------- GRÁFICO DE RODEO GENERAL ----------
  window.renderGraficosRodeo = function(){
    const cont = $('graficosRodeoGeneral'); if(!cont) return;
    const ls = lotesVista().filter(c => num(c.cantidad) > 0);
    if(!ls.length){ cont.innerHTML = ''; return; }
    if(ls.length < 2){ cont.innerHTML = ''; return; }
    cont.innerHTML = Graf.grilla([Graf.caja('grCab', 'Animales por grupo', 220), Graf.caja('grPeso', 'Peso actual y lo que falta al objetivo', 220)]);
    const nom = ls.map(c => c.nombreCorral);
    Graf.dibujar('grCab', 'bar', { labels: nom, datasets: [{ label: 'Cabezas', data: ls.map(c => num(c.cantidad)), backgroundColor: Graf.UNO }] }, { horizontal: true, ejeValor: 'cabezas' });
    Graf.dibujar('grPeso', 'bar', { labels: nom, datasets: [
      { label: 'Peso actual', data: ls.map(c => num(c.peso)), backgroundColor: Graf.UNO },
      { label: 'Falta al objetivo', data: ls.map(c => Math.max(0, num(c.pesoObjetivo) - num(c.peso))), backgroundColor: '#C7D0CA' }
    ] }, { horizontal: true, apilado: true, ejeValor: 'kg por cabeza' });
  };
})();

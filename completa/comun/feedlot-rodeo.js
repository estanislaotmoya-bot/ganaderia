// ============================================================
// Feedlot · Rodeo por corrales. Cada corral entra junto y sale junto (pesos y edades parejos).
// - Ingreso: fecha, cabezas, peso promedio (balanza o estimado).
// - Pesadas intermedias, bajas (muertes, ventas, traslados) y salida.
// - Cuentas con lo cargado: cabezas presentes, días de encierre, aumento diario, peso a la fecha de visita,
//   kilos producidos y mortandad. Solo dato: sin indicaciones.
// La conversión y el costo del kilo producido se calculan en Rdo. económico con este aumento diario.
// ============================================================
const GGFeedRodeo = (function(){
  const CATS = ['Ternero', 'Ternera', 'Novillito', 'Vaquillona', 'Novillo', 'Vaca de descarte', 'Toro de descarte'];
  const BAJAS = [['muerte', 'Muerte'], ['venta', 'Venta anticipada'], ['traslado', 'Traslado a otro corral']];
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fTxt = s => s ? s.split('-').reverse().join('/') : '—';
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const dias = (a, b) => a && b ? Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5) : null;
  const sumar = (f, n) => new Date(new Date(f + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const $id = id => document.getElementById(id);

  // ---------- Datos ----------
  function datos(){
    const e = GG.establecimiento(), t = GG.leer(CLAVES.FEEDLOT_RODEO) || {}, d = (e && t[e.id]) || {};
    return { corrales: Array.isArray(d.corrales) ? d.corrales : [], elegido: d.elegido || null };
  }
  function guardar(d){
    const e = GG.establecimiento(); if(!e) return;
    const t = GG.leer(CLAVES.FEEDLOT_RODEO) || {};
    t[e.id] = Object.assign({}, t[e.id], d);
    localStorage.setItem(CLAVES.FEEDLOT_RODEO, JSON.stringify(t));
  }

  // ---------- Cuentas de un corral a la fecha de visita ----------
  function cuentas(c, hoy){
    hoy = hoy || GG.fechaVisita();
    const ing = c.ingreso || {}, sal = c.salida || {};
    const cabIng = num(ing.cabezas), pIng = num(ing.peso);
    const cerrado = !!(sal.fecha && sal.fecha <= hoy && num(sal.cabezas) > 0);
    const hasta = cerrado ? sal.fecha : hoy;
    const bajas = (c.bajas || []).filter(b => b.fecha && b.fecha <= hasta);
    const muertes = bajas.filter(b => b.tipo === 'muerte').reduce((a, b) => a + (num(b.cabezas) || 0), 0);
    const otras = bajas.filter(b => b.tipo !== 'muerte').reduce((a, b) => a + (num(b.cabezas) || 0), 0);
    const presentes = cabIng == null ? null : cerrado ? 0 : Math.max(0, cabIng - muertes - otras);
    // Pesadas válidas hasta la fecha, en orden; la salida cuenta como la última pesada
    const pes = (c.pesadas || []).filter(p => p.fecha && num(p.peso) > 0 && p.fecha <= hasta && (!ing.fecha || p.fecha > ing.fecha))
      .map(p => ({ fecha: p.fecha, peso: num(p.peso), fuente: p.fuente || 'balanza' })).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    if(cerrado && num(sal.peso) > 0) pes.push({ fecha: sal.fecha, peso: num(sal.peso), fuente: sal.fuente || 'balanza', salida: true });
    const ult = pes[pes.length - 1] || null, ant = pes.length > 1 ? pes[pes.length - 2] : (ing.fecha && pIng ? { fecha: ing.fecha, peso: pIng } : null);
    const diasEnc = ing.fecha ? dias(ing.fecha, hasta) : null;
    const adpv = ult && pIng && ing.fecha && dias(ing.fecha, ult.fecha) > 0 ? (ult.peso - pIng) / dias(ing.fecha, ult.fecha) : null;
    const adpvTramo = ult && ant && dias(ant.fecha, ult.fecha) > 0 ? (ult.peso - ant.peso) / dias(ant.fecha, ult.fecha) : null;
    // Peso a la fecha: si la última pesada es anterior, se estima con el aumento de todo el encierre
    let pesoHoy = null, pesoEstimado = false;
    if(ult){ const dd = dias(ult.fecha, hasta); pesoHoy = ult.peso + (dd > 0 && adpv != null ? adpv * dd : 0); pesoEstimado = dd > 0; }
    else if(pIng && !(diasEnc > 0)) pesoHoy = pIng; // sin pesadas no se inventa el peso de hoy
    const cabKg = cerrado ? num(sal.cabezas) : presentes;
    const kgProd = pesoHoy != null && pIng != null && cabKg != null ? cabKg * (pesoHoy - pIng) : null;
    return { cabIng, pIng, presentes, muertes, otras, cerrado, hasta, diasEnc, pesadas: pes, ult, adpv, adpvTramo, pesoHoy, pesoEstimado,
      kgProd, mortandad: cabIng > 0 ? muertes / cabIng * 100 : null, salida: cerrado ? sal : null,
      fuenteIng: ing.fuente || 'balanza', sinPesar: !ult };
  }

  // Para otros módulos (Requerimientos, Balance, Costos): corrales con animales a la fecha de visita
  function activos(){
    return datos().corrales.map(c => Object.assign({ corral: c }, cuentas(c))).filter(r => r.presentes > 0);
  }

  // ---------- Pantalla ----------
  let caja = null, pestaña = 'resumen';
  function dibujar(destino, cual){
    caja = destino || caja; pestaña = cual || pestaña;
    const e = GG.establecimiento();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un feedlot en Campo (sistema productivo "Feedlot").</p></div>'; return; }
    const d = datos();
    if(pestaña === 'resumen') return dibResumen(d);
    return dibCorral(d);
  }

  const etiquetaFuente = f => f === 'estimado' ? ' <span class="muted">(a ojo)</span>' : '';
  const sim = c => c.simulado ? ' <span class="marca">Simulado</span>' : '';

  function dibResumen(d){
    const hoy = GG.fechaVisita();
    if(!d.corrales.length){
      caja.innerHTML = `<div class="card"><h2>Corrales</h2>
        <p class="note">Todavía no hay corrales cargados en este feedlot. Cada corral es un grupo que entró junto y sale junto.</p>
        <div class="row"><button type="button" id="frNuevo">Cargar el primer corral</button>
        <button type="button" class="secondary" id="frEjemplo">Cargar corrales de ejemplo (simulados)</button></div></div>`;
      $id('frNuevo').onclick = () => nuevo(d);
      $id('frEjemplo').onclick = () => { d.corrales = ejemplo(); d.elegido = d.corrales[0].id; guardar(d); dibujar(); };
      return;
    }
    const filas = d.corrales.map(c => ({ c, r: cuentas(c, hoy) }));
    const act = filas.filter(x => x.r.presentes > 0);
    const tot = act.reduce((a, x) => a + x.r.presentes, 0);
    const kgVivos = act.reduce((a, x) => a + (x.r.pesoHoy != null ? x.r.presentes * x.r.pesoHoy : 0), 0);
    const conAdpv = act.filter(x => x.r.adpv != null);
    const adpvProm = conAdpv.length ? conAdpv.reduce((a, x) => a + x.r.adpv * x.r.presentes, 0) / conAdpv.reduce((a, x) => a + x.r.presentes, 0) : null;
    const ingTot = filas.reduce((a, x) => a + (x.r.cabIng || 0), 0), muTot = filas.reduce((a, x) => a + x.r.muertes, 0);
    const haySim = d.corrales.some(c => c.simulado);
    caja.innerHTML = `<div class="card">
        <h2>Feedlot al ${fTxt(hoy)}</h2>
        <p class="note">Cuentas a la fecha de visita, con lo cargado en cada corral.${haySim ? ' Hay corrales <b>simulados</b> (de ejemplo).' : ''}</p>
        <div class="resumen">
          <div class="dato"><span>Cabezas encerradas</span><b>${fmt(tot)}</b><small>${act.length} corrales con animales</small></div>
          <div class="dato"><span>Kilos vivos</span><b>${fmt(kgVivos)}</b><small>a la fecha de visita${act.some(x => x.r.pesoHoy == null) ? '; sin contar corrales sin pesar' : ''}</small></div>
          <div class="dato"><span>Aumento diario promedio</span><b>${adpvProm == null ? '—' : fmt(adpvProm, 2) + ' kg'}</b><small>desde el ingreso, pesado por cabezas</small></div>
          <div class="dato"><span>Mortandad</span><b>${ingTot ? fmt(muTot / ingTot * 100, 1) + '%' : '—'}</b><small>${fmt(muTot)} muertes de ${fmt(ingTot)} ingresados</small></div>
        </div></div>
      <div class="card"><h2>Corrales</h2>
        <div style="overflow-x:auto"><table><thead><tr><th>Corral</th><th>Categoría</th><th>Ingreso</th><th class="der">Días</th><th class="der">Cabezas</th>
          <th class="der">Peso ingreso</th><th class="der">Último peso</th><th class="der">Peso a la fecha</th><th class="der">Aumento diario</th><th class="der">Kg producidos</th><th class="der">Mortandad</th></tr></thead><tbody>
          ${filas.map(({ c, r }) => `<tr data-ir="${c.id}" style="cursor:pointer">
            <td><b>${esc(c.nombre || 'Sin nombre')}</b>${sim(c)}${r.cerrado ? ' <span class="muted">(salió el ' + fTxt(r.salida.fecha) + ')</span>' : ''}</td>
            <td>${esc(c.categoria || '—')}</td><td>${fTxt((c.ingreso || {}).fecha)}</td><td class="der">${fmt(r.diasEnc)}</td>
            <td class="der">${r.cerrado ? fmt(num(r.salida.cabezas)) + ' <span class="muted">vendidas</span>' : fmt(r.presentes)}</td>
            <td class="der">${r.pIng == null ? '—' : fmt(r.pIng) + ' kg' + etiquetaFuente(r.fuenteIng)}</td>
            <td class="der">${r.ult ? fmt(r.ult.peso) + ' kg<br><span class="muted">' + fTxt(r.ult.fecha) + '</span>' + etiquetaFuente(r.ult.fuente) : '<span class="muted">Sin pesar</span>'}</td>
            <td class="der">${r.pesoHoy == null ? '—' : fmt(r.pesoHoy) + ' kg' + (r.pesoEstimado ? '<br><span class="muted">estimado</span>' : '')}</td>
            <td class="der">${r.adpv == null ? '—' : fmt(r.adpv, 2) + ' kg'}${r.adpvTramo != null && r.pesadas.length > 1 ? '<br><span class="muted">últ. tramo ' + fmt(r.adpvTramo, 2) + '</span>' : ''}</td>
            <td class="der">${fmt(r.kgProd)}</td>
            <td class="der">${r.mortandad == null ? '—' : fmt(r.mortandad, 1) + '%'}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="note" style="margin-top:10px">Aumento diario = (último peso − peso de ingreso) ÷ días entre las dos fechas. "Últ. tramo" = entre las dos últimas pesadas.
          Si la última pesada es anterior a la visita, el peso a la fecha se estima con el aumento diario de todo el encierre y se marca "estimado".
          La conversión (kilos de alimento por kilo ganado) aparece cuando estén cargados los kilos consumidos del corral en Balance.</p>
        <div class="row" style="margin-top:8px"><button type="button" id="frNuevo">Nuevo corral</button>
          ${haySim ? '<button type="button" class="secondary" id="frQuitarSim">Quitar corrales de ejemplo</button>' : ''}</div>
      </div>`;
    caja.querySelectorAll('[data-ir]').forEach(tr => { tr.onclick = () => { d.elegido = tr.dataset.ir; guardar(d); irA('corrales'); }; });
    $id('frNuevo').onclick = () => nuevo(d);
    if($id('frQuitarSim')) $id('frQuitarSim').onclick = () => {
      if(!confirm('¿Quitar los corrales de ejemplo? Los corrales cargados por vos no se tocan.')) return;
      d.corrales = d.corrales.filter(c => !c.simulado); d.elegido = null; guardar(d); dibujar();
    };
  }

  function irA(cual){
    document.querySelectorAll('.tab[data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === cual));
    dibujar(null, cual);
  }
  function nuevo(d){
    let n = d.corrales.length + 1;
    while(d.corrales.some(x => (x.nombre || '').trim().toLowerCase() === 'corral ' + n)) n++;
    const c = { id: nuevoId(), nombre: 'Corral ' + n, categoria: '', ingreso: { fecha: GG.fechaVisita(), fuente: 'balanza' }, pesadas: [], bajas: [], salida: {} };
    d.corrales.push(c); d.elegido = c.id; guardar(d); irA('corrales');
  }

  const inp = (k, v, tipo, ancho) => `<input ${tipo === 'date' ? 'type="date"' : tipo === 'text' ? '' : 'inputmode="decimal"'} data-k="${k}" value="${esc(v ?? '')}" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit;color:var(--text);width:${ancho || (tipo === 'date' ? '150px' : '110px')}">`;
  const lab = (t, html) => `<label style="display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--text-muted)">${t}${html}</label>`;
  const selFuente = (k, v) => `<select data-k="${k}" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit"><option value="balanza" ${v !== 'estimado' ? 'selected' : ''}>Balanza</option><option value="estimado" ${v === 'estimado' ? 'selected' : ''}>A ojo</option></select>`;

  function dibCorral(d){
    if(!d.corrales.length){ irA('resumen'); return; }
    const c = d.corrales.find(x => x.id === d.elegido) || d.corrales[0];
    const r = cuentas(c), ing = c.ingreso || {}, sal = c.salida || {};
    const avisos = [];
    if(r.cabIng != null && r.muertes + r.otras > r.cabIng) avisos.push('Las bajas cargadas (' + fmt(r.muertes + r.otras) + ') superan a las cabezas que ingresaron (' + fmt(r.cabIng) + '): revisá los números.');
    if(r.pIng != null && (r.pIng < 100 || r.pIng > 700)) avisos.push('El peso de ingreso (' + fmt(r.pIng) + ' kg) está fuera de lo común: revisá si es el peso por cabeza.');
    r.pesadas.forEach((p, i) => { const prev = i ? r.pesadas[i - 1] : (r.pIng ? { fecha: ing.fecha, peso: r.pIng } : null);
      if(prev && dias(prev.fecha, p.fecha) > 0){ const a = (p.peso - prev.peso) / dias(prev.fecha, p.fecha);
        if(a < -0.5 || a > 3) avisos.push('Entre el ' + fTxt(prev.fecha) + ' y el ' + fTxt(p.fecha) + ' da ' + fmt(a, 2) + ' kg por día: revisá esa pesada.'); } });
    (c.pesadas || []).forEach(p => { if(p.fecha && ing.fecha && p.fecha <= ing.fecha) avisos.push('La pesada del ' + fTxt(p.fecha) + ' es anterior o igual al ingreso: no se usa.'); });
    caja.innerHTML = `<div class="card">
        <div class="row" style="margin-bottom:14px">
          <label class="muted">Corral</label>
          <select id="frCorral" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit">${d.corrales.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nombre || 'Sin nombre')}${x.simulado ? ' (simulado)' : ''}</option>`).join('')}</select>
          <button type="button" class="secondary" id="frNuevo">Nuevo corral</button>
          <button type="button" class="secondary" id="frBorrar">Borrar este corral</button>
        </div>
        ${c.simulado ? '<p class="note"><span class="marca">Simulado</span> Corral de ejemplo con datos inventados.</p>' : ''}
        <div class="resumen" style="margin-top:0;margin-bottom:6px">
          <div class="dato"><span>Cabezas</span><b>${r.cerrado ? '0' : fmt(r.presentes)}</b><small>${r.cerrado ? 'salió el ' + fTxt(r.salida.fecha) : 'de ' + fmt(r.cabIng) + ' ingresadas'}</small></div>
          <div class="dato"><span>Días de encierre</span><b>${fmt(r.diasEnc)}</b><small>${r.cerrado ? 'hasta la salida' : 'a la fecha de visita'}</small></div>
          <div class="dato"><span>Aumento diario</span><b>${r.adpv == null ? '—' : fmt(r.adpv, 2) + ' kg'}</b><small>${r.adpvTramo != null && r.pesadas.length > 1 ? 'último tramo ' + fmt(r.adpvTramo, 2) + ' kg' : 'desde el ingreso'}</small></div>
          <div class="dato"><span>${r.cerrado ? 'Peso de salida' : 'Peso a la fecha'}</span><b>${r.pesoHoy == null ? '—' : fmt(r.pesoHoy) + ' kg'}</b><small>${r.pesoHoy == null ? (r.pIng == null ? 'falta el peso de ingreso' : 'sin pesar desde el ingreso') : r.pesoEstimado ? 'estimado' : 'pesado'}</small></div>
        </div>
        ${avisos.map(t => '<div class="aviso">' + esc(t) + '</div>').join('')}
      </div>
      <div class="card" data-g="datos"><h2>Corral e ingreso</h2>
        <div class="row" style="gap:14px">
          ${lab('Nombre o número', inp('nombre', c.nombre, 'text', '150px'))}
          ${lab('Categoría', `<select data-k="categoria" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit"><option value="">Elegir...</option>${CATS.map(x => `<option ${x === c.categoria ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
          ${lab('Origen o procedencia', inp('origen', c.origen, 'text', '170px'))}
        </div>
        <div class="row" style="gap:14px;margin-top:12px" data-g="ingreso">
          ${lab('Fecha de ingreso', inp('fecha', ing.fecha, 'date'))}
          ${lab('Cabezas', inp('cabezas', ing.cabezas))}
          ${lab('Peso promedio (kg)', inp('peso', ing.peso))}
          ${lab('Peso tomado con', selFuente('fuente', ing.fuente))}
        </div>
      </div>
      <div class="card"><h2>Pesadas</h2>
        <p class="note">Peso promedio por cabeza de cada pesada del corral, después del ingreso.</p>
        <table style="max-width:640px"><thead><tr><th>Fecha</th><th class="der">Cabezas pesadas</th><th class="der">Peso promedio (kg)</th><th>Con</th><th></th></tr></thead><tbody data-l="pesadas">
          ${(c.pesadas || []).map(p => `<tr data-id="${p.id}"><td>${inp('fecha', p.fecha, 'date')}</td><td class="num">${inp('cabezas', p.cabezas)}</td><td class="num">${inp('peso', p.peso)}</td><td>${selFuente('fuente', p.fuente)}</td><td><button type="button" class="secondary" data-quitar>Quitar</button></td></tr>`).join('')
            || '<tr><td colspan="5" class="muted">Sin pesadas después del ingreso.</td></tr>'}
        </tbody></table>
        <div class="row" style="margin-top:8px"><button type="button" class="secondary" data-agregar="pesadas">Agregar pesada</button></div>
      </div>
      <div class="card"><h2>Bajas</h2>
        <p class="note">Animales que salieron antes que el resto: muertes, ventas anticipadas o traslados.</p>
        <table style="max-width:760px"><thead><tr><th>Fecha</th><th>Tipo</th><th class="der">Cabezas</th><th>Causa u observación</th><th></th></tr></thead><tbody data-l="bajas">
          ${(c.bajas || []).map(b => `<tr data-id="${b.id}"><td>${inp('fecha', b.fecha, 'date')}</td>
            <td><select data-k="tipo" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit">${BAJAS.map(([k, n]) => `<option value="${k}" ${k === (b.tipo || 'muerte') ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
            <td class="num">${inp('cabezas', b.cabezas)}</td><td>${inp('causa', b.causa, 'text', '220px')}</td><td><button type="button" class="secondary" data-quitar>Quitar</button></td></tr>`).join('')
            || '<tr><td colspan="5" class="muted">Sin bajas.</td></tr>'}
        </tbody></table>
        <div class="row" style="margin-top:8px"><button type="button" class="secondary" data-agregar="bajas">Agregar baja</button></div>
      </div>
      <div class="card" data-g="salida"><h2>Salida del corral</h2>
        <p class="note">Se carga cuando sale la tropa. Mientras esté vacía, el corral cuenta como encerrado.</p>
        <div class="row" style="gap:14px">
          ${lab('Fecha de salida', inp('fecha', sal.fecha, 'date'))}
          ${lab('Cabezas', inp('cabezas', sal.cabezas))}
          ${lab('Peso promedio (kg)', inp('peso', sal.peso))}
          ${lab('Peso tomado con', selFuente('fuente', sal.fuente))}
          ${lab('Destino', inp('destino', sal.destino, 'text', '170px'))}
        </div>
      </div>
      <div class="card"><h2>Observaciones</h2>
        <textarea id="frObs" rows="3" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;font:inherit">${esc(c.obs || '')}</textarea>
      </div>`;

    const num0 = ['cabezas', 'peso'];
    const leerValor = (i, viejo) => {
      if(!num0.includes(i.dataset.k)) return i.value;
      if(i.value.trim() === '') return '';
      const v = num(i.value);
      return v >= 0 ? v : viejo;
    };
    $id('frCorral').onchange = e => { d.elegido = e.target.value; guardar(d); dibujar(); };
    $id('frNuevo').onclick = () => nuevo(d);
    $id('frBorrar').onclick = () => {
      if(!confirm('¿Borrar el corral "' + (c.nombre || '') + '" con sus pesadas y bajas?')) return;
      d.corrales = d.corrales.filter(x => x.id !== c.id); d.elegido = null; guardar(d);
      d.corrales.length ? dibujar() : irA('resumen');
    };
    caja.querySelector('[data-g="datos"]').querySelectorAll(':scope > .row:first-of-type [data-k]').forEach(i => { i.onchange = () => { c[i.dataset.k] = i.value; guardar(d); dibujar(); }; });
    ['ingreso', 'salida'].forEach(g => caja.querySelector('[data-g="' + g + '"]').querySelectorAll('[data-k]').forEach(i => { i.onchange = () => {
      c[g] = c[g] || {}; c[g][i.dataset.k] = leerValor(i, c[g][i.dataset.k]); guardar(d); dibujar();
    }; }));
    caja.querySelectorAll('[data-l]').forEach(tb => {
      const lista = tb.dataset.l;
      tb.querySelectorAll('tr[data-id]').forEach(tr => {
        const x = c[lista].find(y => y.id === tr.dataset.id);
        tr.querySelectorAll('[data-k]').forEach(i => { i.onchange = () => { x[i.dataset.k] = leerValor(i, x[i.dataset.k]); guardar(d); dibujar(); }; });
        tr.querySelector('[data-quitar]').onclick = () => { c[lista] = c[lista].filter(y => y.id !== x.id); guardar(d); dibujar(); };
      });
    });
    caja.querySelectorAll('[data-agregar]').forEach(b => { b.onclick = () => {
      const l = b.dataset.agregar; c[l] = c[l] || [];
      c[l].push(l === 'pesadas' ? { id: nuevoId(), fecha: GG.fechaVisita(), cabezas: r.presentes || '', peso: '', fuente: 'balanza' } : { id: nuevoId(), fecha: GG.fechaVisita(), tipo: 'muerte', cabezas: 1, causa: '' });
      guardar(d); dibujar();
    }; });
    $id('frObs').onchange = e => { c.obs = e.target.value; guardar(d); };
  }

  // ---------- Corrales de ejemplo (datos inventados, marcados como simulados) ----------
  function ejemplo(){
    const hoy = GG.fechaVisita();
    const hace = n => sumar(hoy, -n);
    const corral = (nombre, categoria, diasEnc, cab, peso, adpv, pesadasCada, bajas, salida) => {
      const c = { id: nuevoId(), simulado: true, nombre, categoria, origen: 'Simulado', ingreso: { fecha: hace(diasEnc), cabezas: cab, peso, fuente: 'balanza' }, pesadas: [], bajas: [], salida: {} };
      if(pesadasCada > 0) for(let dd = pesadasCada; dd < diasEnc; dd += pesadasCada) c.pesadas.push({ id: nuevoId(), fecha: hace(diasEnc - dd), cabezas: cab, peso: Math.round(peso + adpv * dd * (dd < 25 ? 0.7 : 1)), fuente: 'balanza' });
      (bajas || []).forEach(([dd, n, tipo, causa]) => c.bajas.push({ id: nuevoId(), fecha: hace(diasEnc - dd), tipo, cabezas: n, causa }));
      if(salida) c.salida = { fecha: hace(salida.hace), cabezas: salida.cabezas, peso: salida.peso, fuente: 'balanza', destino: 'Faena' };
      return c;
    };
    return [
      corral('Corral 1', 'Ternero', 18, 120, 162, 0.9, 0, [[6, 1, 'muerte', 'Neumonía']]),
      corral('Corral 2', 'Novillito', 64, 150, 215, 1.25, 30, [[20, 1, 'muerte', 'Acidosis'], [41, 2, 'venta', 'Venta anticipada']]),
      corral('Corral 3', 'Vaquillona', 95, 110, 245, 1.05, 30, []),
      corral('Corral 4', 'Novillo', 128, 140, 290, 1.35, 30, [[35, 1, 'muerte', 'Timpanismo']]),
      corral('Corral 6', 'Novillo', 150, 130, 300, 1.3, 30, [], { hace: 10, cabezas: 130, peso: 480 })
    ].map(c => { c.pesadas = c.pesadas.filter(p => p.fecha <= hoy); return c; });
  }

  return { dibujar, cuentas, activos, datos, ejemplo };
})();

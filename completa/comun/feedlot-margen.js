// ============================================================
// Feedlot · Margen bruto por tropa (pestaña de Rdo. económico). Cada corral lleva su propia cuenta.
// Método: manual 9.1 (Pena de Ladaga 2009; Bustamante y Frank 1998): margen bruto = ingreso neto − gastos directos;
//   ingreso neto = venta neta − compra neta. Sin amortizaciones, intereses ni estructura.
// - Compra: cabezas y kilos del ingreso (Rodeo) × precio pagado.
// - Venta: kilos a la fecha de visita × precio de venta de hoy (simulada). Si la tropa ya salió, precio real.
// - Comida hasta hoy: lo realmente gastado si se carga; si no, se estima desde la fecha de ingreso con la ración y
//   los precios de hoy, en proporción al peso que tenían los animales cada día.
// - Proyección: siguen comiendo los mismos kg de MS por día; el aumento diario sale de la conversión elegida.
// Solo dato: no indica cuándo vender. Los datos se guardan dentro de cada corral (CLAVES.FEEDLOT_RODEO, "margen").
// ============================================================
const GGMargenFeed = (function(){
  const MES = 30.4;
  const GASTOS = [['sanidad', 'Sanidad'], ['personal', 'Personal'], ['otros', 'Otros gastos directos']];
  const UNIDADES = [['cabdia', '$ por cabeza por día'], ['cabmes', '$ por cabeza por mes'], ['mes', '$ por mes, toda la tropa'], ['total', '$ en total, una sola vez']];
  const f = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Acepta 4.000, 4000, 4.000,50 y 1,31
  const numero = v => {
    let s = String(v ?? '').trim().replace(/[$\s]/g, '');
    if(s === '') return null;
    if(s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return isFinite(n) && n >= 0 ? n : null;
  };
  const dias = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
  let caja = null, filasEco = [], abierto = null, convElegida = {};

  // ---------- Datos ----------
  function leer(){
    const e = GG.establecimiento(), d = (e && (GG.leer(CLAVES.FEEDLOT_RODEO) || {})[e.id]) || {};
    return { corrales: Array.isArray(d.corrales) ? d.corrales : [], venta: Object.assign({ precios: {} }, d.venta) };
  }
  function cambiar(fn){
    const e = GG.establecimiento(); if(!e) return;
    const t = GG.leer(CLAVES.FEEDLOT_RODEO) || {}, d = t[e.id] = t[e.id] || {};
    d.venta = Object.assign({ precios: {} }, d.venta);
    fn(d);
    localStorage.setItem(CLAVES.FEEDLOT_RODEO, JSON.stringify(t));
  }

  // ---------- Cuentas de una tropa ----------
  // r: GGFeedRodeo.cuentas(corral) · m: datos de plata del corral · v: precios de venta del campo
  // comida: { costoCabDia, msCabDia } de la ración de hoy
  function cuenta(c, r, m, v, comida, conv){
    const faltan = [], sinCargar = [];
    const D = r.diasEnc, cab = r.cerrado ? numero((r.salida || {}).cabezas) : r.presentes;
    const pct = x => (x || 0) / 100;

    // Compra
    let compra = null;
    if(!(r.cabIng > 0) || !(r.pIng > 0) || D == null || D < 0) faltan.push('fecha, cabezas y peso de ingreso (Rodeo)');
    else if(!(m.compra > 0)) faltan.push('precio de compra');
    else compra = r.cabIng * r.pIng * m.compra * (1 + pct(m.gCompra)) * (m.coef > 0 ? m.coef : 1);

    // Precio de venta neto por kilo en pie
    const bruto = m.venta > 0 ? m.venta : r.cerrado ? null : v.precios[c.categoria || 'Sin categoría'];
    const neto = bruto > 0 ? bruto * (1 - pct(v.gVenta)) : null;
    if(neto == null) faltan.push(r.cerrado ? 'precio al que se vendió' : 'precio de venta de hoy');
    const kilosVenta = peso => cab * peso * (r.cerrado ? 1 : 1 - pct(v.desbaste));
    if(r.pesoHoy == null) faltan.push(r.cerrado ? 'peso de salida (Rodeo)' : 'una pesada después del ingreso (Rodeo)');
    let otrasVentas = 0;
    if(r.otras > 0){ if(m.parcial == null) faltan.push('lo cobrado por las ' + f(r.otras) + ' cabezas que salieron antes'); else otrasVentas = m.parcial; }

    // Días de cada animal en el corral (los que murieron o salieron antes cuentan hasta ese día)
    const grupos = r.cabIng > 0 && D >= 0 ? (c.bajas || []).filter(b => b.fecha && b.fecha <= r.hasta)
      .map(b => ({ n: numero(b.cabezas) || 0, d: Math.max(0, dias(c.ingreso.fecha, b.fecha)) })).concat({ n: cab || 0, d: D }) : [];
    const cabDias = grupos.reduce((a, g) => a + g.n * g.d, 0);

    // Comida
    let com = null, comEstimada = false;
    if(m.comida != null) com = m.comida;
    else if(!r.cerrado && comida && comida.costoCabDia > 0 && r.pesoHoy > 0 && r.pIng > 0){
      const g = D > 0 ? (r.pesoHoy - r.pIng) / D : 0;
      com = grupos.reduce((a, x) => a + x.n * (r.pIng * x.d + g * x.d * x.d / 2), 0) / r.pesoHoy * comida.costoCabDia;
      comEstimada = true;
    } else if(r.cerrado || !(comida && comida.costoCabDia > 0)) faltan.push(r.cerrado ? 'lo gastado en comida' : 'ración o precios de los alimentos');

    // Sanidad, personal y otros
    const gasto = (k, cd, d) => { const x = m[k] || {}; if(x.monto == null) return 0;
      return x.unidad === 'cabmes' ? x.monto * cd / MES : x.unidad === 'mes' ? x.monto * d / MES : x.unidad === 'total' ? x.monto : x.monto * cd; };
    const gastos = {};
    GASTOS.forEach(([k, n]) => { gastos[k] = gasto(k, cabDias, D || 0); if((m[k] || {}).monto == null) sinCargar.push(n.toLowerCase()); });

    const cerrar = (peso, comT, gas) => {
      const kg = kilosVenta(peso), venta = kg * neto + otrasVentas, otros = GASTOS.reduce((a, [k]) => a + gas[k], 0);
      const mb = venta - compra - comT - otros;
      return { peso, kg, venta, compra, comida: comT, gastos: gas, mb, porCab: cab > 0 ? mb / cab : null, ingreso: venta - compra,
        equilibrio: kg > 0 ? (compra + comT + otros - otrasVentas) / kg : null };
    };
    const hoy = faltan.length ? null : cerrar(r.pesoHoy, com, gastos);
    if(hoy){ hoy.dias = D;
      if(!(r.otras > 0)){ // kilos producidos a precio de venta y diferencia de precio sobre los kilos comprados
        const kgC = r.cabIng * r.pIng; hoy.porKilos = (hoy.kg - kgC) * neto; hoy.porPrecio = kgC * neto - compra; } }

    // Proyección
    const convMedida = !r.cerrado && comida && comida.msCabDia > 0 && r.adpv > 0 ? comida.msCabDia / r.adpv : null;
    const proyectar = cv => {
      if(!hoy || r.cerrado || !(cv > 0) || !(m.pesoSalida > r.pesoHoy) || !(comida && comida.costoCabDia > 0)) return null;
      const gd = comida.msCabDia / cv, d = (m.pesoSalida - r.pesoHoy) / gd, gas = {};
      GASTOS.forEach(([k]) => { gas[k] = gastos[k] + ((m[k] || {}).unidad === 'total' ? 0 : gasto(k, cab * d, d)); });
      return Object.assign(cerrar(m.pesoSalida, com + cab * comida.costoCabDia * d, gas), { dias: D + d, faltanDias: d, adpv: gd, conv: cv });
    };
    const cv = conv || convMedida;
    return { faltan, sinCargar, cab, hoy, comEstimada, com, gastos, compra, neto, bruto, convMedida, conv: cv, proy: proyectar(cv), proyectar };
  }

  function calcular(c, v){
    const r = GGFeedRodeo.cuentas(c), m = c.margen || {};
    const e = filasEco.find(x => x.id === c.id) || filasEco.find(x => x.nombre === c.nombre);
    return { c, r, m, e, x: cuenta(c, r, m, v, e ? { costoCabDia: e.costoCabDia, msCabDia: e.cmsCabCons } : null, convElegida[c.id]) };
  }

  // ---------- Pantalla ----------
  const texto = n => n == null ? '' : String(n).replace('.', ',');
  const campo = (rotulo, k, valor, ayuda) => `<div><label>${rotulo}</label><input data-k="${k}" inputmode="decimal" value="${esc(texto(valor))}">${ayuda ? `<div class="muted" style="font-size:11px;margin-top:3px">${ayuda}</div>` : ''}</div>`;
  const plata = n => n == null || !isFinite(n) ? '—' : (n < 0 ? '−$ ' : '$ ') + f(Math.abs(n));
  const tarjeta = (l, v, u) => `<div class="metric-card"><div class="lbl">${l}</div><div class="val">${v}</div><div class="unit">${u || ''}</div></div>`;

  function dibujar(destino, filas){
    caja = destino || caja; if(filas) filasEco = filas;
    if(!caja) return;
    const d = leer();
    if(!d.corrales.length){ caja.innerHTML = '<div class="card"><h2>Margen bruto por tropa</h2><p class="muted">Todavía no hay corrales cargados. Se cargan en Rodeo.</p></div>'; return; }
    const ts = d.corrales.map(c => calcular(c, d.venta));
    const cats = [...new Set(ts.filter(t => !t.r.cerrado).map(t => t.c.categoria || 'Sin categoría'))];
    const con = ts.filter(t => !t.r.cerrado && t.x.hoy), enc = ts.filter(t => !t.r.cerrado);
    caja.innerHTML = `
      <div class="card"><h2>Margen bruto por tropa</h2>
        <div class="grid-3">
          ${tarjeta('Margen si se vendiera hoy', con.length ? plata(con.reduce((a, t) => a + t.x.hoy.mb, 0)) : '—', con.length + ' de ' + enc.length + ' tropas encerradas con todos los datos')}
          ${tarjeta('Compra de esas tropas', con.length ? plata(con.reduce((a, t) => a + t.x.hoy.compra, 0)) : '—', 'con sus gastos de compra')}
          ${tarjeta('Gastado hasta hoy', con.length ? plata(con.reduce((a, t) => a + t.x.hoy.venta - t.x.hoy.compra - t.x.hoy.mb, 0)) : '—', 'comida, sanidad, personal y otros')}
        </div>
        <div class="table-wrap"><table class="tabla-item"><thead><tr><th>Tropa</th><th>Días</th><th>Cabezas</th><th>Kg hoy</th><th>Conversión</th><th>Margen a hoy</th><th>Por cabeza</th><th>Al peso de salida</th><th></th></tr></thead><tbody>
        ${ts.map(t => { const x = t.x; return `<tr><td style="text-align:left"><b>${esc(t.c.nombre)}</b>${t.c.simulado ? ' <span class="badge gray">Simulado</span>' : ''}<br><span class="muted">${esc(t.c.categoria || 'Sin categoría')}${t.r.cerrado ? ', vendida' : ''}</span></td>
          <td>${f(t.r.diasEnc)}</td><td>${f(x.cab)}</td><td>${f(t.r.pesoHoy)}</td><td>${x.convMedida ? f(x.convMedida, 1) + ' a 1' : '—'}</td>
          ${x.hoy ? `<td><b>${plata(x.hoy.mb)}</b></td><td>${plata(x.hoy.porCab)}</td><td>${x.proy ? plata(x.proy.mb) + '<br><span class="muted">' + f(t.m.pesoSalida) + ' kg, en ' + f(x.proy.faltanDias) + ' días</span>' : '—'}</td>`
            : `<td colspan="3" style="text-align:left" class="muted">Falta: ${esc(x.faltan.join('; '))}</td>`}
          <td><button type="button" class="small secondary" data-abrir="${esc(t.c.id)}">${abierto === t.c.id ? 'Cerrar' : 'Abrir'}</button></td></tr>`; }).join('')}
        </tbody></table></div></div>
      <div id="mfDetalle"></div>
      <details class="card" id="mfPrecios"${cats.some(k => !(d.venta.precios[k] > 0)) ? ' open' : ''}><summary style="cursor:pointer;font-weight:700">Precios de venta de hoy</summary>
        <div class="grid" style="margin-top:12px">
          ${cats.map(k => campo(esc(k) + ' ($/kg vivo)', 'precio:' + esc(k), d.venta.precios[k])).join('')}
          ${campo('Gastos de venta (%)', 'gVenta', d.venta.gVenta, 'comisión, flete, guías')}
          ${campo('Desbaste (%)', 'desbaste', d.venta.desbaste, 'kilos que se pierden hasta la balanza de venta')}
        </div></details>`;
    caja.querySelectorAll('[data-abrir]').forEach(b => { b.onclick = () => { abierto = abierto === b.dataset.abrir ? null : b.dataset.abrir; dibujar(); if(abierto) document.getElementById('mfDetalle').scrollIntoView({ block: 'start', behavior: 'smooth' }); }; });
    caja.querySelectorAll('#mfPrecios [data-k]').forEach(i => { i.onchange = () => { const k = i.dataset.k, n = numero(i.value);
      cambiar(x => { if(k.startsWith('precio:')) x.venta.precios[k.slice(7)] = n; else x.venta[k] = n != null && n < 100 ? n : null; }); dibujar(); }; });
    const t = ts.find(y => y.c.id === abierto);
    if(t) detalle(document.getElementById('mfDetalle'), t, d.venta);
  }

  function detalle(el, t, v){
    const { c, r, m, x, e } = t, h = x.hoy;
    const unidad = k => `<select data-u="${k}">${UNIDADES.map(([a, b]) => `<option value="${a}"${((m[k] || {}).unidad || 'cabdia') === a ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
    const datos = `<details${x.faltan.length || x.sinCargar.length ? ' open' : ''} style="margin-top:14px"><summary style="cursor:pointer;font-weight:700">Datos de plata de esta tropa</summary>
      <div class="grid" style="margin-top:12px">
        ${campo('Precio de compra ($/kg)', 'compra', m.compra)}
        ${campo('Gastos de compra (%)', 'gCompra', m.gCompra, 'comisión, flete, guías')}
        ${campo('Compra a pesos de hoy', 'coef', m.coef, 'índice de precios de hoy ÷ índice del mes de compra; vacío = sin ajustar')}
        ${campo(r.cerrado ? 'Precio al que se vendió ($/kg)' : 'Precio de venta propio ($/kg)', 'venta', m.venta, r.cerrado ? '' : 'solo si esta tropa vale distinto que su categoría')}
        ${r.cerrado ? '' : campo('Peso de salida (kg)', 'pesoSalida', m.pesoSalida)}
        ${campo('Comida gastada hasta ' + (r.cerrado ? 'la salida' : 'hoy') + ' ($)', 'comida', m.comida, r.cerrado ? '' : 'vacío = se estima con la ración')}
        ${r.otras > 0 ? campo('Cobrado por las que salieron antes ($)', 'parcial', m.parcial, f(r.otras) + ' cabezas; ya descontados los gastos') : ''}
      </div>
      <div class="grid" style="margin-top:12px">${GASTOS.map(([k, n]) => `<div><label>${n}</label><input data-g="${k}" inputmode="decimal" value="${esc(texto((m[k] || {}).monto))}" style="margin-bottom:6px">${unidad(k)}</div>`).join('')}</div></details>`;
    const p = x.proy, fila = (n, a, b, total) => `<tr${total ? ' class="total-row"' : ''}><td style="text-align:left">${n}</td><td>${a}</td>${r.cerrado ? '' : `<td>${b}</td>`}</tr>`;
    const pp = fn => p ? fn(p) : '—';
    const cuadro = !h ? `<p class="muted">Falta cargar: ${esc(x.faltan.join('; '))}.</p>` : `
      <div class="table-wrap"><table class="tabla-item"><thead><tr><th style="text-align:left">Toda la tropa</th><th>${r.cerrado ? 'Vendida' : 'Si se vende hoy'}</th>${r.cerrado ? '' : '<th>Al peso de salida</th>'}</tr></thead><tbody>
        ${fila('Días de encierre', f(h.dias), pp(q => f(q.dias)))}
        ${fila('Peso por cabeza', f(h.peso) + ' kg', pp(q => f(q.peso) + ' kg'))}
        ${fila('Venta neta, a ' + plata(x.neto) + '/kg', plata(h.venta), pp(q => plata(q.venta)))}
        ${fila('Compra neta', plata(-h.compra), pp(q => plata(-q.compra)))}
        ${fila('Ingreso neto', plata(h.ingreso), pp(q => plata(q.ingreso)), true)}
        ${fila('Comida acumulada' + (x.comEstimada ? ' <span class="badge warn">Estimado</span>' : ''), plata(-h.comida), pp(q => plata(-q.comida)))}
        ${GASTOS.map(([k, n]) => fila(n + ((m[k] || {}).monto == null ? ' <span class="muted">(sin cargar)</span>' : ''), plata(-h.gastos[k]), pp(q => plata(-q.gastos[k])))).join('')}
        ${fila('Margen bruto', plata(h.mb), pp(q => plata(q.mb)), true)}
        ${fila('Por cabeza vendida', plata(h.porCab), pp(q => plata(q.porCab)))}
        ${fila('Precio neto con el que el margen da cero', plata(h.equilibrio) + '/kg', pp(q => plata(q.equilibrio) + '/kg'))}
      </tbody></table></div>
      ${h.porKilos != null ? `<p class="muted" style="margin:8px 0 0">Ingreso neto de ${r.cerrado ? 'la venta' : 'hoy'}: por kilos producidos ${plata(h.porKilos)}; por diferencia entre precio de venta y de compra ${plata(h.porPrecio)}.</p>` : ''}`;
    const sim = !h || r.cerrado ? '' : !x.convMedida ? '<p class="muted">Sin proyección: falta el aumento diario o la ración.</p>'
      : !(m.pesoSalida > 0) ? '<p class="muted">Cargá el peso de salida para ver la proyección.</p>'
      : !(m.pesoSalida > r.pesoHoy) ? '<p class="muted">El peso de salida ya está alcanzado: no hay proyección.</p>' : `
      <div class="sub-box"><h3 style="margin:0 0 8px">Si cambia la conversión de acá en adelante</h3>
        <div class="row"><input type="range" id="mfConv" min="${Math.max(3, Math.floor(x.convMedida - 3))}" max="${Math.ceil(x.convMedida + 5)}" step="0.1" value="${x.conv.toFixed(1)}" aria-label="Conversión de acá en adelante" style="flex:1;min-width:200px">
          <b>${f(x.conv, 1)} a 1</b><button type="button" class="small secondary" id="mfMedida">Volver a la medida (${f(x.convMedida, 1)})</button></div>
        <div class="table-wrap"><table class="tabla-item"><thead><tr><th>Conversión</th><th>Aumento diario</th><th>Días que faltan</th><th>Margen bruto</th><th>Por cabeza</th></tr></thead><tbody>
        ${[x.conv - 1, x.conv, x.conv + 1].filter(q => q > 2).map(q => { const s = x.proyectar(q); return `<tr${q === x.conv ? ' class="total-row"' : ''}><td>${f(q, 1)} a 1</td><td>${f(s.adpv, 2)} kg</td><td>${f(s.faltanDias)}</td><td>${plata(s.mb)}</td><td>${plata(s.porCab)}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p class="muted" style="margin:8px 0 0">Conversión = kg de materia seca por kg ganado. Supone que comen siempre ${f(e.cmsCabCons, 1)} kg de materia seca por día, sin más muertes y a los precios de hoy. El aumento diario suele bajar al engordar: cuanto más lejos el peso de salida, menos segura es la cuenta.</p></div>`;
    el.innerHTML = `<div class="card"><h2>${esc(c.nombre)}</h2>
      <p class="muted" style="margin:0 0 10px">Ingreso ${c.ingreso && c.ingreso.fecha ? c.ingreso.fecha.split('-').reverse().join('/') : 'sin fecha'}: ${f(r.cabIng)} cabezas de ${f(r.pIng)} kg. Muertes: ${f(r.muertes)}. ${r.adpv ? 'Aumento diario ' + f(r.adpv, 2) + ' kg. ' : ''}${e && !r.cerrado ? 'Comida de hoy: ' + plata(e.costoCabDia) + ' por cabeza por día. ' : ''}${r.pesoEstimado ? 'El peso de hoy está estimado desde la última pesada.' : ''}</p>
      ${cuadro}${sim}${datos}
      <p class="muted" style="margin:12px 0 0">${x.comEstimada ? 'La comida se estima desde la fecha de ingreso con la ración y los precios de hoy, según el peso que tenían cada día. ' : ''}Margen bruto = venta neta − compra neta − gastos directos. No incluye amortizaciones, intereses ni gastos de estructura. Fuente del método: Pena de Ladaga (2009); Bustamante y Frank (1998).</p></div>`;
    const tocar = fn => { cambiar(d => { const y = d.corrales.find(q => q.id === c.id); if(y){ y.margen = y.margen || {}; fn(y.margen); } }); dibujar(); };
    el.querySelectorAll('[data-k]').forEach(i => { i.onchange = () => { const k = i.dataset.k;
      const n = k === 'coef' ? (parseFloat(i.value.replace(',', '.')) || null) : numero(i.value); tocar(y => { y[k] = n; }); }; });
    const g = k => ({ monto: numero(el.querySelector(`[data-g="${k}"]`).value), unidad: el.querySelector(`[data-u="${k}"]`).value });
    GASTOS.forEach(([k]) => el.querySelectorAll(`[data-g="${k}"],[data-u="${k}"]`).forEach(i => { i.onchange = () => { const n = g(k); tocar(y => { y[k] = n; }); }; }));
    const cv = document.getElementById('mfConv');
    if(cv) cv.onchange = () => { convElegida[c.id] = +cv.value; dibujar(); };
    const md = document.getElementById('mfMedida');
    if(md) md.onclick = () => { delete convElegida[c.id]; dibujar(); };
  }

  return { dibujar, cuenta };
})();

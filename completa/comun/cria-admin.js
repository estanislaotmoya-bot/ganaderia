// ============================================================
// Cría · Resultado económico (ingresos, gastos directos y resultados) por campaña de Rodeo.
// Montos en pesos, con el valor del dólar y del kg de novillo de la campaña para comparar.
// Solo dato medido: sin indicaciones.
// ============================================================
const GGAdmin = (function(){
  const VENTAS = ['Terneros', 'Terneras', 'Vacas de refugo', 'Vaquillonas', 'Toros', 'Otros'];
  const RUBROS = ['Alimentación', 'Sanidad', 'Personal', 'Reposición de toros', 'Comercialización', 'Otros'];
  const AYUDA = { 'Alimentación': 'suplemento, reservas, implantación y mantenimiento de pasturas', 'Sanidad': 'plan sanitario, vacunas, antiparasitarios, raspado de toros',
    'Personal': 'sueldos y cargas del personal del rodeo', 'Reposición de toros': 'compra de toros (o su amortización anual)', 'Comercialización': 'comisiones, fletes, guías', 'Otros': '' };
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const numSimple = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const $id = id => document.getElementById(id);
  let caja = null, pestaña = 'ingresos', elegida = null;

  // ---------- Datos ----------
  function todoCampo(){ const e = GG.establecimiento(), t = GG.leer(CLAVES.CRIA_ADMIN) || {}; return (e && t[e.id]) || {}; }
  function deCampaña(id){ const d = todoCampo()[id] || {}; return { ventas: d.ventas || [], gastos: d.gastos || [], dolar: d.dolar ?? '', novillo: d.novillo ?? '' }; }
  function guardar(id, d){
    const e = GG.establecimiento(); if(!e) return;
    const t = GG.leer(CLAVES.CRIA_ADMIN) || {};
    t[e.id] = Object.assign({}, t[e.id], { [id]: d });
    localStorage.setItem(CLAVES.CRIA_ADMIN, JSON.stringify(t));
  }
  const campañas = () => GGRodeo.datos().campañas;

  // ---------- Cuentas ----------
  function resultados(c, d){
    const r = GGRodeo.cuentas(c), x = GGRodeo.existencias() || {};
    const ingresos = d.ventas.reduce((a, v) => a + (numSimple(v.cabezas) || 0) * (numSimple(v.kg) || 0) * (numSimple(v.precio) || 0), 0);
    const porRubro = Object.fromEntries(RUBROS.map(k => [k, 0]));
    d.gastos.forEach(g => { porRubro[g.rubro] = (porRubro[g.rubro] || 0) + (numSimple(g.monto) || 0); });
    const gastos = Object.values(porRubro).reduce((a, b) => a + b, 0), mb = ingresos - gastos;
    const vacas = numSimple(x.vacas) || r.entoradas || 0;
    return { r, ingresos, gastos, mb, porRubro, vacas, ha: r.ha,
      kgVendidos: d.ventas.reduce((a, v) => a + (numSimple(v.cabezas) || 0) * (numSimple(v.kg) || 0), 0) };
  }

  // ---------- Pantalla ----------
  function dibujar(destino, cual){
    caja = destino || caja; pestaña = cual || pestaña;
    if(!GG.establecimiento()){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const cs = campañas();
    if(!cs.length){ caja.innerHTML = '<div class="card"><p class="note">Primero creá una campaña en Rodeo, pestaña Campaña: los ingresos y gastos se cargan por campaña.</p></div>'; return; }
    const c = cs.find(x => x.id === elegida) || cs[cs.length - 1]; elegida = c.id;
    const d = deCampaña(c.id);
    const cabecera = `<div class="card"><div class="row" style="gap:16px">
      <label class="muted">Campaña <select id="adCamp" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit">${cs.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
      <label class="muted">Dólar de la campaña ($) <input data-m="dolar" inputmode="decimal" style="width:100px" value="${esc(d.dolar)}"></label>
      <label class="muted">Kg de novillo de la campaña ($/kg) <input data-m="novillo" inputmode="decimal" style="width:100px" value="${esc(d.novillo)}"></label>
    </div><p class="note" style="margin:8px 0 0">Los dos valores sirven para comparar campañas sin el efecto de la inflación.</p></div>`;
    caja.innerHTML = cabecera + '<div id="adCuerpo"></div>';
    $id('adCamp').onchange = () => { elegida = $id('adCamp').value; dibujar(); };
    caja.querySelectorAll('[data-m]').forEach(i => { i.onchange = () => { const v = numSimple(i.value); d[i.dataset.m] = v > 0 ? v : ''; guardar(c.id, d); dibujar(); }; });
    const cuerpo = $id('adCuerpo');
    if(pestaña === 'ingresos') ingresos(cuerpo, c, d);
    else if(pestaña === 'gastos') gastos(cuerpo, c, d);
    else verResultados(cuerpo, c, d);
  }

  function ingresos(cuerpo, c, d){
    const r = GGRodeo.cuentas(c);
    cuerpo.innerHTML = `<div class="card">
      <h2>Ingresos por ventas</h2>
      <div style="overflow-x:auto"><table><thead><tr><th>Categoría</th><th>Detalle</th><th class="der">Cabezas</th><th class="der">kg por cabeza</th><th class="der">$ por kg</th><th class="der">Total $</th><th></th></tr></thead><tbody>
      ${d.ventas.map(v => `<tr data-id="${v.id}">
        <td><select data-k="cat">${VENTAS.map(x => `<option ${x === v.cat ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
        <td><input data-k="detalle" value="${esc(v.detalle || '')}"></td>
        <td class="num"><input data-k="cabezas" inputmode="numeric" value="${esc(v.cabezas ?? '')}"></td>
        <td class="num"><input data-k="kg" inputmode="decimal" value="${esc(v.kg ?? '')}"></td>
        <td class="num"><input data-k="precio" inputmode="decimal" value="${esc(v.precio ?? '')}"></td>
        <td class="der">${fmt((numSimple(v.cabezas) || 0) * (numSimple(v.kg) || 0) * (numSimple(v.precio) || 0))}</td>
        <td><button type="button" class="secondary" data-borrar>Borrar</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sin ventas cargadas.</td></tr>'}
      </tbody></table></div>
      <div class="row" style="margin-top:10px">
        <button type="button" class="secondary" id="adVenta">Agregar venta</button>
        ${r.destetados ? `<button type="button" class="secondary" id="adDestete">Agregar los terneros del destete (${fmt(r.destetados)} de ${fmt(r.peso)} kg)</button>` : ''}
      </div></div>`;
    filas(cuerpo, d.ventas, c, d, ['cabezas', 'kg', 'precio']);
    $id('adVenta').onclick = () => { d.ventas.push({ id: nuevoId(), cat: 'Terneros' }); guardar(c.id, d); dibujar(); };
    if($id('adDestete')) $id('adDestete').onclick = () => { d.ventas.push({ id: nuevoId(), cat: 'Terneros', detalle: 'Destete de la campaña', cabezas: r.destetados, kg: r.peso }); guardar(c.id, d); dibujar(); };
  }

  function gastos(cuerpo, c, d){
    cuerpo.innerHTML = `<div class="card">
      <h2>Gastos directos</h2>
      <p class="note">${RUBROS.filter(k => AYUDA[k]).map(k => '<b>' + k + '</b>: ' + AYUDA[k]).join(' · ')}.</p>
      <div style="overflow-x:auto"><table><thead><tr><th>Rubro</th><th>Detalle</th><th>Fecha</th><th class="der">Monto $</th><th></th></tr></thead><tbody>
      ${d.gastos.map(g => `<tr data-id="${g.id}">
        <td><select data-k="rubro">${RUBROS.map(x => `<option ${x === g.rubro ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
        <td><input data-k="detalle" value="${esc(g.detalle || '')}"></td>
        <td style="width:160px"><input type="date" data-k="fecha" value="${esc(g.fecha || '')}"></td>
        <td class="num"><input data-k="monto" inputmode="decimal" value="${esc(g.monto ?? '')}"></td>
        <td><button type="button" class="secondary" data-borrar>Borrar</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sin gastos cargados.</td></tr>'}
      </tbody></table></div>
      <button type="button" class="secondary" id="adGasto" style="margin-top:10px">Agregar gasto</button></div>`;
    filas(cuerpo, d.gastos, c, d, ['monto']);
    $id('adGasto').onclick = () => { d.gastos.push({ id: nuevoId(), rubro: 'Alimentación', fecha: new Date().toISOString().slice(0, 10) }); guardar(c.id, d); dibujar(); };
  }

  function filas(cuerpo, lista, c, d, numericos){
    cuerpo.querySelectorAll('tr[data-id]').forEach(tr => {
      const x = lista.find(y => y.id === tr.dataset.id);
      tr.querySelectorAll('[data-k]').forEach(i => { i.onchange = () => {
        const k = i.dataset.k;
        if(numericos.includes(k)){ const v = numSimple(i.value); if(i.value.trim() !== '' && !(v >= 0)){ i.value = x[k] ?? ''; return; } x[k] = i.value.trim() === '' ? null : v; }
        else x[k] = i.value;
        guardar(c.id, d); dibujar();
      }; });
      tr.querySelector('[data-borrar]').onclick = () => { if(!confirm('¿Borrar esta fila?')) return; lista.splice(lista.indexOf(x), 1); guardar(c.id, d); dibujar(); };
    });
  }

  function verResultados(cuerpo, c, d){
    const s = resultados(c, d), r = s.r, dol = numSimple(d.dolar), nov = numSimple(d.novillo);
    const f2 = v => fmt(v, v != null && v !== 0 && Math.abs(v) < 100 ? 2 : 0);
    const tres = v => `<td class="der">${f2(v)}</td><td class="der">${dol && v != null ? f2(v / dol) : '—'}</td><td class="der">${nov && v != null ? f2(v / nov) : '—'}</td>`;
    const fila = (n, v, nota) => `<tr><td>${n}${nota ? '<br><span class="muted" style="font-size:12px">' + nota + '</span>' : ''}</td>${tres(v)}</tr>`;
    const div = (a, b) => b > 0 ? a / b : null;
    cuerpo.innerHTML = `<div class="card">
      <h2>Resultado de la campaña ${esc(c.nombre)}</h2>
      <div style="overflow-x:auto"><table style="max-width:820px"><thead><tr><th></th><th class="der">$</th><th class="der">US$</th><th class="der">kg de novillo</th></tr></thead><tbody>
        ${fila('Ingresos', s.ingresos)}
        ${fila('Gastos directos', s.gastos)}
        ${fila('<b>Margen bruto</b>', s.mb)}
        ${fila('Margen bruto por hectárea', div(s.mb, s.ha), fmt(s.ha, 1) + ' ha ganaderas de Campo')}
        ${fila('Margen bruto por vaca', div(s.mb, s.vacas), fmt(s.vacas) + ' vacas (Rodeo)')}
        ${fila('Costo de alimentar una vaca por año', div(s.porRubro['Alimentación'], s.vacas), 'gasto de alimentación ÷ vacas')}
        ${fila('Costo de destetar un ternero', div(s.gastos, r.destetados), 'gastos directos ÷ ' + fmt(r.destetados) + ' terneros destetados')}
        ${fila('Costo por kg de ternero destetado', div(s.gastos, r.kg), 'gastos directos ÷ kg destetados')}
      </tbody></table></div></div>
      <div class="card">
        <h2>Producción (de Rodeo)</h2>
        <div class="resumen">
          <div class="dato"><span>% de destete</span><b>${r.entoradas && r.destetados != null ? fmt(r.destetados / r.entoradas * 100) + '%' : '—'}</b><small>destetados ÷ vientres entorados</small></div>
          <div class="dato"><span>kg de ternero por ha</span><b>${r.kg != null && s.ha ? fmt(r.kg / s.ha, 1) : '—'}</b><small>${r.kg != null ? fmt(r.kg) + ' kg destetados' : 'sin destete cargado'}</small></div>
          <div class="dato"><span>kg vendidos</span><b>${fmt(s.kgVendidos)}</b><small>de la pestaña Ingresos</small></div>
        </div></div>
      <div class="card">
        <h2>En qué se va el gasto</h2>
        <table style="max-width:620px"><thead><tr><th>Rubro</th><th class="der">$</th><th class="der">% del gasto</th><th class="der">$ por vaca</th></tr></thead><tbody>
        ${RUBROS.map(k => `<tr><td>${k}</td><td class="der">${fmt(s.porRubro[k])}</td><td class="der">${s.gastos ? fmt(s.porRubro[k] / s.gastos * 100) + '%' : '—'}</td><td class="der">${s.vacas ? fmt(s.porRubro[k] / s.vacas) : '—'}</td></tr>`).join('')}
        </tbody></table>
        <p class="note" style="margin-top:8px">Margen bruto = ingresos − gastos directos. No incluye amortizaciones de mejoras, estructura ni impuestos.</p></div>`;
  }

  return { dibujar, resultados };
})();

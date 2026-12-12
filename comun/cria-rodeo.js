// ============================================================
// Cría · Rodeo por grupos (sin caravana individual).
// - Existencias por categoría (las usan Balance y, después, Requerimientos).
// - Campañas: servicio, tacto (cabeza, cuerpo y cola), partos y destete.
// - Condición corporal por momento (escala 1 a 9), con fecha.
// - Índices calculados con lo cargado. Solo dato: sin indicaciones.
// ============================================================
const GGRodeo = (function(){
  const GESTACION = 283, CICLO = 21;
  const CATS = [['vacas', 'Vacas'], ['vaq1', 'Vaquillonas de 7 a 19 meses'], ['vaq2', 'Vaquillonas de 19 a 31 meses'], ['toros', 'Toros']];
  const MOMENTOS = [['servicio', 'Servicio'], ['tacto', 'Tacto'], ['parto', 'Parto'], ['destete', 'Destete']];
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const pct = (a, b) => a != null && b > 0 ? fmt(a / b * 100) + '%' : '—';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fTxt = s => s ? s.split('-').reverse().join('/') : '—';
  const sumar = (f, n) => new Date(new Date(f + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const $id = id => document.getElementById(id);

  // ---------- Datos ----------
  function datos(){
    const e = GG.establecimiento(), t = GG.leer(CLAVES.CRIA_RODEO) || {}, d = (e && t[e.id]) || {};
    return { existencias: d.existencias || {}, campañas: d.campañas || [], cc: d.cc || [], elegida: d.elegida || null };
  }
  function guardar(d){
    const e = GG.establecimiento(); if(!e) return;
    const t = GG.leer(CLAVES.CRIA_RODEO) || {};
    t[e.id] = Object.assign({}, t[e.id], d);
    localStorage.setItem(CLAVES.CRIA_RODEO, JSON.stringify(t));
  }
  // Para Balance: cabezas por categoría, o null si no se cargaron
  function existencias(){
    const x = datos().existencias;
    return CATS.some(([k]) => num(x[k]) > 0) || num(x.otrosEV) > 0 ? x : null;
  }
  function haGanaderas(){
    const e = GG.establecimiento(), c = GG.leer(CLAVES.CAMPO) || {};
    return (c.lots || []).filter(l => e && l.establishmentId === e.id && (l.tipo || 'lote') === 'lote' && !/agr[ií]cola|infraestructura/i.test(l.categoria || '')).reduce((a, l) => a + Number(l.surface || 0), 0);
  }

  // ---------- Cuentas de una campaña ----------
  function cuentas(c){
    const s = c.servicio || {}, t = c.tacto || {}, p = c.partos || {}, d = c.destete || {};
    const entoradas = (num(s.vacas) || 0) + (num(s.vaquillonas) || 0);
    const ccc = [num(t.cabeza), num(t.cuerpo), num(t.cola)], hayCcc = ccc.some(v => v != null);
    const preñadas = hayCcc ? ccc.reduce((a, v) => a + (v || 0), 0) : num(t.preñadas);
    const kg = num(d.terneros) != null && num(d.peso) != null ? num(d.terneros) * num(d.peso) : null, ha = haGanaderas();
    // Ventanas de parto estimadas desde el inicio del servicio (gestación 283 días, ciclos de 21)
    const v = s.inicio ? {
      cabeza: [sumar(s.inicio, GESTACION), sumar(s.inicio, GESTACION + CICLO - 1)],
      cuerpo: [sumar(s.inicio, GESTACION + CICLO), sumar(s.inicio, GESTACION + 2 * CICLO - 1)],
      cola: [sumar(s.inicio, GESTACION + 2 * CICLO), s.fin ? sumar(s.fin, GESTACION) : null]
    } : null;
    return { entoradas, preñadas, hayCcc, ccc, vacias: num(t.vacias), nacidos: num(p.nacidos), destetados: num(d.terneros), peso: num(d.peso), kg, ha, ventanas: v,
      diasServicio: s.inicio && s.fin ? Math.round((new Date(s.fin) - new Date(s.inicio)) / 864e5) + 1 : null };
  }

  // ---------- Pantalla ----------
  let caja = null, pestaña = 'existencias';
  function dibujar(destino, cual){
    caja = destino || caja; pestaña = cual || pestaña;
    const e = GG.establecimiento();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const d = datos();
    if(pestaña === 'existencias') return dibExistencias(d);
    if(pestaña === 'campana') return dibCampaña(d);
    if(pestaña === 'cc') return dibCC(d);
    return dibIndices(d);
  }
  const elegida = d => d.campañas.find(c => c.id === d.elegida) || d.campañas[d.campañas.length - 1] || null;

  function dibExistencias(d){
    const x = d.existencias;
    caja.innerHTML = `<div class="card">
      <h2>Existencias por categoría</h2>
      <p class="note">Cabezas que hay hoy en el campo. Las usa Balance para la demanda (y después Requerimientos).</p>
      <div class="row" style="margin:8px 0 12px"><label>Fecha del conteo <input type="date" data-x="fecha" value="${esc(x.fecha || '')}"></label></div>
      <table style="max-width:560px"><thead><tr><th>Categoría</th><th class="der">Cabezas</th></tr></thead><tbody>
        ${CATS.map(([k, n]) => `<tr><td>${n}</td><td class="num"><input data-x="${k}" inputmode="numeric" value="${esc(x[k] ?? '')}"></td></tr>`).join('')}
        <tr><td>Otros (en EV)<br><span class="muted">caballos, novillos, etc., ya pasados a EV</span></td><td class="num"><input data-x="otrosEV" inputmode="decimal" value="${esc(x.otrosEV ?? '')}"></td></tr>
      </tbody></table>
      <p class="note" style="margin-top:10px">Los terneros al pie no se cuentan aparte: van dentro de "Vacas" (vaca con ternero, como en Holgado y Ortega 2017).</p>
      <div class="aviso" id="roEstado" hidden></div></div>`;
    caja.querySelectorAll('[data-x]').forEach(i => { i.onchange = () => {
      const k = i.dataset.x;
      if(k === 'fecha') d.existencias.fecha = i.value;
      else { const v = num(i.value); if(i.value.trim() !== '' && !(v >= 0)){ i.value = d.existencias[k] ?? ''; return; } d.existencias[k] = i.value.trim() === '' ? '' : v; }
      guardar(d);
    }; });
  }

  function campo(obj, k, etiqueta, tipo){
    const v = obj && obj[k] != null ? obj[k] : '';
    return `<label style="display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--text-muted)">${etiqueta}
      <input ${tipo === 'date' ? 'type="date"' : 'inputmode="decimal"'} data-c="${k}" value="${esc(v)}" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit;color:var(--text);width:${tipo === 'date' ? '150px' : '110px'}"></label>`;
  }
  function dibCampaña(d){
    const c = elegida(d);
    const selector = `<div class="row" style="margin-bottom:14px">
      <label class="muted">Campaña</label>
      <select id="roCamp" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit">${d.campañas.map(x => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('') || '<option>Sin campañas</option>'}</select>
      <button type="button" class="secondary" id="roNueva">Nueva campaña</button>
      ${c ? '<button type="button" class="secondary" id="roBorrar">Borrar campaña</button>' : ''}</div>`;
    if(!c){ caja.innerHTML = '<div class="card">' + selector + '<p class="note">Una campaña va del servicio al destete de esos terneros. Creá la primera.</p></div>'; conectarCamp(d, c); return; }
    const r = cuentas(c), v = r.ventanas;
    caja.innerHTML = `<div class="card">${selector}
        <h2>Servicio</h2>
        <div class="row" data-g="servicio" style="gap:14px">${campo(c.servicio, 'inicio', 'Inicio', 'date')}${campo(c.servicio, 'fin', 'Fin', 'date')}${campo(c.servicio, 'vacas', 'Vacas en servicio')}${campo(c.servicio, 'vaquillonas', 'Vaquillonas en servicio')}${campo(c.servicio, 'toros', 'Toros')}</div>
        <p class="note" style="margin-top:8px">${r.diasServicio ? r.diasServicio + ' días de servicio · ' : ''}${fmt(r.entoradas)} vientres entorados${num((c.servicio || {}).toros) > 0 && r.entoradas ? ' · ' + fmt(num(c.servicio.toros) / r.entoradas * 100, 1) + '% de toros' : ''}.</p>
      </div>
      <div class="card">
        <h2>Tacto</h2>
        <div class="row" data-g="tacto" style="gap:14px">${campo(c.tacto, 'fecha', 'Fecha', 'date')}${campo(c.tacto, 'cabeza', 'Preñadas cabeza')}${campo(c.tacto, 'cuerpo', 'Preñadas cuerpo')}${campo(c.tacto, 'cola', 'Preñadas cola')}${campo(c.tacto, 'preñadas', 'Preñadas (si no se separó)')}${campo(c.tacto, 'vacias', 'Vacías')}</div>
        <p class="note" style="margin-top:8px">Cabeza = preñadas en los primeros 21 días de servicio; cuerpo = días 22 a 42; cola = después. ${r.hayCcc ? 'Se usan cabeza + cuerpo + cola.' : ''}${r.preñadas != null && r.entoradas ? ' Tactadas: ' + fmt(r.preñadas + (r.vacias || 0)) + ' de ' + fmt(r.entoradas) + ' vientres entorados' + (Math.round(r.preñadas + (r.vacias || 0)) !== Math.round(r.entoradas) ? ' (no coinciden: revisá el tacto o el servicio).' : '.') : ''}</p>
        ${v ? `<table style="max-width:620px;margin-top:6px"><thead><tr><th>Parición estimada</th><th>Desde</th><th>Hasta</th><th class="der">Preñadas</th></tr></thead><tbody>
          ${[['Cabeza', v.cabeza, r.ccc[0]], ['Cuerpo', v.cuerpo, r.ccc[1]], ['Cola', v.cola, r.ccc[2]]].map(([n, f, k]) => `<tr><td>${n}</td><td>${fTxt(f[0])}</td><td>${fTxt(f[1])}</td><td class="der">${fmt(k)}</td></tr>`).join('')}
          </tbody></table><p class="note" style="margin-top:6px">Fechas = inicio del servicio + ${GESTACION} días de gestación. Las usa Requerimientos.</p>` : ''}
      </div>
      <div class="card">
        <h2>Partos y destete</h2>
        <div class="row" data-g="partos" style="gap:14px">${campo(c.partos, 'nacidos', 'Terneros nacidos')}${campo(c.partos, 'muertos', 'Muertos hasta destete')}</div>
        <div class="row" data-g="destete" style="gap:14px;margin-top:12px">${campo(c.destete, 'fecha', 'Fecha de destete', 'date')}${campo(c.destete, 'terneros', 'Terneros destetados')}${campo(c.destete, 'peso', 'Peso promedio (kg)')}</div>
        ${[r.nacidos != null && r.preñadas != null && r.nacidos > r.preñadas ? 'Hay más terneros nacidos (' + fmt(r.nacidos) + ') que preñadas al tacto (' + fmt(r.preñadas) + '): revisá los números (¿mellizos o vacas compradas preñadas?).' : '',
           r.destetados != null && r.nacidos != null && r.destetados > r.nacidos ? 'Hay más terneros destetados que nacidos: revisá los números.' : '',
           r.peso != null && (r.peso < 80 || r.peso > 350) ? 'El peso al destete (' + fmt(r.peso) + ' kg) está fuera de lo común: revisá si es el peso por ternero.' : ''].filter(Boolean).map(t => '<div class="aviso">' + t + '</div>').join('')}
      </div>`;
    caja.querySelectorAll('[data-g]').forEach(g => g.querySelectorAll('[data-c]').forEach(i => { i.onchange = () => {
      const grupo = g.dataset.g, k = i.dataset.c;
      c[grupo] = c[grupo] || {};
      if(i.type === 'date') c[grupo][k] = i.value;
      else { const n = num(i.value); if(i.value.trim() !== '' && !(n >= 0)){ i.value = c[grupo][k] ?? ''; return; } c[grupo][k] = i.value.trim() === '' ? null : n; }
      if(grupo === 'servicio' && k === 'inicio' && i.value){ const a = +i.value.slice(0, 4), m = +i.value.slice(5, 7); c.nombre = m >= 7 ? a + '/' + String(a + 1).slice(2) : (a - 1) + '/' + String(a).slice(2); }
      guardar(d); dibCampaña(d);
    }; }));
    conectarCamp(d, c);
  }
  function conectarCamp(d, c){
    $id('roCamp').onchange = () => { d.elegida = $id('roCamp').value; guardar(d); dibCampaña(d); };
    $id('roNueva').onclick = () => { const a = new Date().getFullYear(); const n = { id: nuevoId(), nombre: 'Campaña ' + (d.campañas.length + 1) + ' (' + a + '/' + String(a + 1).slice(2) + ')', servicio: {}, tacto: {}, partos: {}, destete: {} };
      d.campañas.push(n); d.elegida = n.id; guardar(d); dibCampaña(d); };
    if($id('roBorrar')) $id('roBorrar').onclick = () => { if(!confirm('¿Borrar la campaña "' + c.nombre + '" con todo lo cargado?')) return;
      d.campañas = d.campañas.filter(x => x !== c); d.cc = d.cc.filter(x => x.campaña !== c.id); d.elegida = null; guardar(d); dibCampaña(d); };
  }

  function dibCC(d){
    const filas = d.cc.slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    caja.innerHTML = `<div class="card">
      <h2>Condición corporal</h2>
      <p class="note">Escala 1 a 9 (Condición corporal, cátedra de Cría). Momentos clave: servicio, parto y destete; también al tacto. Se carga el promedio del grupo y qué parte quedó debajo de un umbral.</p>
      <div style="overflow-x:auto"><table><thead><tr><th>Fecha</th><th>Momento</th><th>Campaña</th><th>Categoría</th><th class="der">Animales vistos</th><th class="der">CC promedio</th><th class="der">Debajo de</th><th class="der">% debajo</th><th></th></tr></thead><tbody>
      ${filas.map(r => `<tr data-id="${r.id}">
        <td><input type="date" data-k="fecha" value="${esc(r.fecha || '')}"></td>
        <td><select data-k="momento">${MOMENTOS.map(([k, n]) => `<option value="${k}" ${k === r.momento ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
        <td><select data-k="campaña"><option value="">—</option>${d.campañas.map(c => `<option value="${c.id}" ${c.id === r.campaña ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></td>
        <td><select data-k="categoria">${CATS.map(([k, n]) => `<option value="${k}" ${k === r.categoria ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
        <td class="num"><input data-k="n" inputmode="numeric" value="${esc(r.n ?? '')}"></td>
        <td class="num"><input data-k="promedio" inputmode="decimal" value="${esc(r.promedio ?? '')}"></td>
        <td class="num"><input data-k="umbral" inputmode="decimal" value="${esc(r.umbral ?? '')}"></td>
        <td class="num"><input data-k="pctBajo" inputmode="decimal" value="${esc(r.pctBajo ?? '')}"></td>
        <td><button type="button" class="secondary" data-borrar>Borrar</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Sin registros.</td></tr>'}
      </tbody></table></div>
      <button type="button" class="secondary" id="roCC" style="margin-top:10px">Agregar registro</button>
      <div class="aviso" id="roEstado" hidden></div></div>`;
    const avisar = t => { const x = $id('roEstado'); x.hidden = !t; x.textContent = t || ''; };
    $id('roCC').onclick = () => { const c = elegida(d); d.cc.push({ id: nuevoId(), fecha: new Date().toISOString().slice(0, 10), momento: 'servicio', campaña: c ? c.id : '', categoria: 'vacas', umbral: 4 }); guardar(d); dibCC(d); };
    caja.querySelectorAll('tr[data-id]').forEach(tr => {
      const r = d.cc.find(x => x.id === tr.dataset.id);
      tr.querySelectorAll('[data-k]').forEach(i => { i.onchange = () => {
        const k = i.dataset.k;
        if(['n', 'promedio', 'umbral', 'pctBajo'].includes(k)){
          const v = num(i.value), max = k === 'pctBajo' ? 100 : k === 'n' ? 1e6 : 9, min = k === 'n' || k === 'pctBajo' ? 0 : 1;
          if(i.value.trim() !== '' && !(v >= min && v <= max)){ i.value = r[k] ?? ''; avisar(k === 'pctBajo' ? 'El porcentaje va de 0 a 100.' : k === 'n' ? 'Animales: un número de 0 en adelante.' : 'La condición corporal va de 1 a 9.'); return; }
          r[k] = i.value.trim() === '' ? null : v;
        } else r[k] = i.value;
        avisar(''); guardar(d);
      }; });
      tr.querySelector('[data-borrar]').onclick = () => { if(!confirm('¿Borrar este registro de condición corporal?')) return; d.cc = d.cc.filter(x => x !== r); guardar(d); dibCC(d); };
    });
  }

  function dibIndices(d){
    if(!d.campañas.length){ caja.innerHTML = '<div class="card"><p class="note">Cargá una campaña en la pestaña Campaña para ver los índices.</p></div>'; return; }
    const cs = d.campañas.map(c => ({ c, r: cuentas(c) }));
    const fila = (nombre, f, nota) => `<tr><td>${nombre}${nota ? '<br><span class="muted" style="font-size:12px">' + nota + '</span>' : ''}</td>${cs.map(x => `<td class="der">${f(x.r, x.c)}</td>`).join('')}</tr>`;
    const ccDe = (c, m) => { const l = d.cc.filter(x => x.campaña === c.id && x.momento === m && x.promedio != null); if(!l.length) return '—';
      const n = l.reduce((a, x) => a + (num(x.n) || 1), 0); return fmt(l.reduce((a, x) => a + x.promedio * (num(x.n) || 1), 0) / n, 1); };
    caja.innerHTML = `<div class="card">
      <h2>Índices del rodeo</h2>
      <p class="note">Calculados con lo cargado en cada campaña. Base: vientres entorados (vacas + vaquillonas en servicio).</p>
      <div style="overflow-x:auto"><table><thead><tr><th>Índice</th>${cs.map(x => `<th class="der">${esc(x.c.nombre)}</th>`).join('')}</tr></thead><tbody>
        ${fila('Vientres entorados', r => fmt(r.entoradas))}
        ${fila('Días de servicio', r => fmt(r.diasServicio))}
        ${fila('% de preñez', r => pct(r.preñadas, r.entoradas), 'preñadas al tacto ÷ entorados')}
        ${fila('Preñez cabeza / cuerpo / cola', r => r.hayCcc && r.preñadas ? r.ccc.map(v => pct(v || 0, r.preñadas)).join(' / ') : '—', '% de las preñadas')}
        ${fila('% de parición', r => pct(r.nacidos, r.entoradas), 'terneros nacidos ÷ entorados')}
        ${fila('Pérdida preñez a parto', r => r.preñadas && r.nacidos != null ? pct(r.preñadas - r.nacidos, r.preñadas) : '—', '(preñadas − nacidos) ÷ preñadas')}
        ${fila('% de destete', r => pct(r.destetados, r.entoradas), 'terneros destetados ÷ entorados')}
        ${fila('Peso al destete', r => r.peso != null ? fmt(r.peso) + ' kg' : '—')}
        ${fila('kg destetados por vientre entorado', r => r.kg != null && r.entoradas ? fmt(r.kg / r.entoradas) : '—')}
        ${fila('kg de ternero por hectárea', r => r.kg != null && r.ha ? fmt(r.kg / r.ha, 1) : '—', 'hectáreas ganaderas de Campo: ' + fmt(haGanaderas(), 1) + ' ha')}
        ${MOMENTOS.map(([m, n]) => fila('CC al ' + n.toLowerCase() + ' (vacas y vaquillonas)', (r, c) => ccDe(c, m))).join('')}
      </tbody></table></div>
      <p class="note" style="margin-top:8px">Las referencias de cada índice se van a sumar cuando estén las fuentes confirmadas.</p></div>`;
  }

  return { dibujar, existencias, cuentas, datos, CATS };
})();

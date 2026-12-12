// ============================================================
// Cría · Forrajes · Pastoreo rotativo (opción B: según el pasto y la temperatura).
// - Lotes de hacienda (categoría y cabezas → EV del mes, Holgado y Ortega 2017).
// - Parcelas = potreros de Campo, que se pueden partir en franjas iguales.
// - Movimientos: entrada y salida de cada lote en cada parcela (registro real).
// - Ocupación: kg MS/ha (medido o estimado por NDVI) × ha × % aprovechado ÷ consumo diario del lote.
// - Descanso: grados día acumulados desde la última salida (temperaturas que guarda Clima)
//   contra el rebrote de referencia de la especie (base de especies).
// - Sin dato: días fijos de referencia, y se aclara.
// Todo es dato y referencia: la decisión de mover la hacienda no es de la aplicación.
// ============================================================
const GGPastoreo = (function(){
  const AJUSTES = { aprovecha: 50, kgEV: 9, ocupFija: 3, descFijo: 45 };
  const dia = 864e5;
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => d.toISOString().slice(0, 10);
  const hoy = () => { const d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); };
  const fTxt = s => s ? s.split('-').reverse().join('/') : '—';
  const entre = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / dia);
  const sumar = (f, n) => iso(new Date(new Date(f + 'T00:00:00Z').getTime() + Math.round(n) * dia));
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const $id = id => document.getElementById(id);
  let caja = null;

  // ---------- Datos ----------
  const est = () => GG.establecimiento();
  function datos(){
    const e = est(), t = GG.leer(CLAVES.CRIA_FORRAJES) || {}, p = (e && t[e.id] && t[e.id].pastoreo) || {};
    return { lotes: p.lotes || [], franjas: p.franjas || {}, mov: p.mov || [], ajustes: Object.assign({}, AJUSTES, p.ajustes) };
  }
  function guardar(p){
    const e = est(); if(!e) return;
    const t = GG.leer(CLAVES.CRIA_FORRAJES) || {};
    t[e.id] = Object.assign({}, t[e.id], { pastoreo: p });
    localStorage.setItem(CLAVES.CRIA_FORRAJES, JSON.stringify(t));
  }
  const campo = () => GG.leer(CLAVES.CAMPO) || {};
  function potreros(){
    const e = est(); if(!e) return [];
    return (campo().lots || []).filter(l => l.establishmentId === e.id && (l.tipo || 'lote') === 'lote' && !/agr[ií]cola|infraestructura/i.test(l.categoria || ''));
  }
  // Parcelas: cada potrero entero o partido en franjas iguales
  function parcelas(p){
    return potreros().flatMap(l => {
      const n = Math.max(1, Math.round(Number(p.franjas[l.id]) || 1)), ha = Number(l.surface || 0) / n;
      return Array.from({ length: n }, (_, k) => ({ id: n > 1 ? l.id + '#' + (k + 1) : l.id, pot: l, n, k: k + 1, ha,
        nombre: n > 1 ? l.name + ' · franja ' + (k + 1) : l.name }));
    });
  }

  // Pasto: último muestreo medido del potrero, o estimado por NDVI
  const msHa = m => { const a = parseFloat(String(m.marcoM2 ?? '').replace(',', '.')), s = parseFloat(String(m.secoG ?? '').replace(',', '.')); return a > 0 && isFinite(s) ? s / a * 10 : null; };
  function pastos(){
    const e = est(), ms = (campo().muestreos || []).filter(m => e && m.establishmentId === e.id && msHa(m) != null);
    const ndvi = typeof GGNdvi !== 'undefined' ? GGNdvi.estimados() : {};
    const out = {};
    potreros().forEach(l => {
      const del = ms.filter(m => m.lotId === l.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
      if(del.length){ const f = del[0].fecha, d = del.filter(m => m.fecha === f); out[l.id] = { kg: d.reduce((a, m) => a + msHa(m), 0) / d.length, fecha: f, origen: 'medido', n: d.length }; }
      if(ndvi[l.id] && (!out[l.id] || ndvi[l.id].fecha > out[l.id].fecha)) out[l.id] = { kg: ndvi[l.id].kg, fecha: ndvi[l.id].fecha, origen: 'NDVI', n: ndvi[l.id].n };
    });
    return out;
  }

  // EV del lote en un mes
  // kg MS por día del lote: energía que necesita (vacas: Requerimientos NASEM; resto: EV × 18,5 Mcal) ÷ EM del pasto del mes.
  // Sin la pantalla Requerimientos, EV × kg MS fijo por EV.
  const hayReq = () => typeof GGReq !== 'undefined';
  function mcalLote(lote, mes){
    const pv = hayReq() ? GGReq.porVaca() : null;
    return lote.categoria === 'vacas' && pv ? (Number(lote.cabezas) || 0) * pv[mes] : evLote(lote, mes) * 18.545;
  }
  function kgLote(lote, mes, p){ return hayReq() ? mcalLote(lote, mes) / GGReq.emPasto()[mes] : evLote(lote, mes) * p.ajustes.kgEV; }
  function evLote(lote, mes){
    const c = (typeof GGOferta !== 'undefined' ? GGOferta.CATEGORIAS : []).find(x => x.id === lote.categoria);
    return (Number(lote.cabezas) || 0) * (c ? c.ev[mes] : 1);
  }

  // Temperaturas guardadas por Clima (reanálisis + pronóstico) → Map fecha → {tx, tn}
  function temperaturas(){
    const e = est(); if(!e) return new Map();
    const t = (GG.leer(CLAVES.CRIA_TEMPERATURAS) || {})[e.id], out = new Map();
    if(t && t.desde && Array.isArray(t.tx)){
      const d0 = new Date(t.desde + 'T00:00:00Z').getTime();
      t.tx.forEach((x, i) => { if(x != null && t.tn[i] != null) out.set(iso(new Date(d0 + i * dia)), { tx: x, tn: t.tn[i] }); });
    }
    const p = (GG.leer(CLAVES.CLIMA) || {}).ultimoPronostico, pd = p && p.diario;
    if(pd && Array.isArray(pd.time) && (!p.estId || p.estId === e.id)) pd.time.forEach((f, i) => {
      const x = pd.temperature_2m_max && pd.temperature_2m_max[i], n = pd.temperature_2m_min && pd.temperature_2m_min[i];
      if(!out.has(f) && x != null && n != null && f <= hoy()) out.set(f, { tx: Number(x), tn: Number(n) });
    });
    return out;
  }
  // Grados día desde una fecha hasta hoy; null si faltan más de 3 días de temperatura
  function gradosDia(temps, desde, tb){
    let s = 0, faltan = 0;
    for(let f = sumar(desde, 1); f <= hoy(); f = sumar(f, 1)){
      const d = temps.get(f);
      if(d) s += Math.max(0, (d.tx + d.tn) / 2 - tb); else faltan++;
    }
    return faltan > 3 ? null : s;
  }

  // ---------- Estado de cada parcela ----------
  function calcular(){
    const p = datos(), pars = parcelas(p), pas = pastos(), temps = temperaturas(), h = hoy(), mes = new Date().getMonth();
    const filas = pars.map(par => {
      const esp = par.pot.cria && par.pot.cria.especie, e = esp && GGEspecies.buscar(esp);
      const movs = p.mov.filter(m => m.parcela === par.id).sort((a, b) => a.entrada.localeCompare(b.entrada));
      const abierto = movs.find(m => !m.salida), ultimaSalida = movs.filter(m => m.salida).map(m => m.salida).sort().pop() || null;
      const pasto = pas[par.pot.id] || null, r = { par, esp, e, pasto, abierto, ultimaSalida };
      if(abierto){
        const lote = p.lotes.find(l => l.id === abierto.loteId), ev = lote ? evLote(lote, mes) : 0, kgDia = lote ? kgLote(lote, mes, p) : 0;
        r.lote = lote; r.diasDentro = entre(abierto.entrada, h);
        if(pasto && ev > 0){ r.diasPlan = pasto.kg * par.ha * p.ajustes.aprovecha / 100 / kgDia; r.planDe = pasto.origen; }
        else { r.diasPlan = p.ajustes.ocupFija; r.planDe = 'fijo'; }
        r.cambio = sumar(abierto.entrada, Math.max(1, Math.round(r.diasPlan)));
      } else if(ultimaSalida){
        r.diasDesc = entre(ultimaSalida, h);
        const gd = e && e.gdRebrote ? gradosDia(temps, ultimaSalida, e.tbase) : null;
        if(gd != null){ r.gd = gd; r.ref = e.gdRebrote; r.avance = gd / e.gdRebrote; r.descDe = 'gd'; }
        else { r.avance = r.diasDesc / p.ajustes.descFijo; r.descDe = 'fijo'; }
      }
      return r;
    });
    return { p, filas };
  }

  // ---------- Pantalla ----------
  function dibujar(destino){
    caja = destino;
    const e = est();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const { p, filas } = calcular(), h = hoy(), mañana = sumar(h, 1), mes = new Date().getMonth();
    const cats = typeof GGOferta !== 'undefined' ? GGOferta.CATEGORIAS : [];
    const ocupadas = filas.filter(f => f.abierto), libres = filas.filter(f => !f.abierto);
    const dentro = l => filas.find(f => f.abierto && f.abierto.loteId === l.id);

    // Avisos (dato y referencia)
    const avisos = [];
    ocupadas.forEach(f => {
      const quien = f.lote ? esc(f.lote.nombre) : 'Lote borrado';
      if(f.cambio <= h) avisos.push(`<b>${esc(f.par.nombre)}</b>: ${quien} lleva ${f.diasDentro} día${f.diasDentro === 1 ? '' : 's'}; los días calculados (${fmt(f.diasPlan, 1)}) se cumplieron el ${fTxt(f.cambio)}.`);
      else if(f.cambio === mañana) avisos.push(`<b>${esc(f.par.nombre)}</b>: mañana ${quien} cumple los días calculados (${fmt(f.diasPlan, 1)}).`);
    });
    libres.filter(f => f.avance >= 1).forEach(f => avisos.push(`<b>${esc(f.par.nombre)}</b> completó el descanso de referencia: ${f.descDe === 'gd' ? fmt(f.gd) + ' de ' + fmt(f.ref) + ' °C·día' : f.diasDesc + ' de ' + p.ajustes.descFijo + ' días (fijo)'}.`));

    const pastoTxt = f => f.pasto ? `${fmt(f.pasto.kg)} <span class="muted">${f.pasto.origen === 'medido' ? 'medido' : 'estimado NDVI'} ${fTxt(f.pasto.fecha)}</span>` : '<span class="muted">Sin dato</span>';
    const estadoTxt = f => {
      if(f.abierto) return `<b>Ocupada</b> por ${f.lote ? esc(f.lote.nombre) : 'lote borrado'} desde ${fTxt(f.abierto.entrada)} (día ${f.diasDentro})<br><span class="muted">Alcanza para ${fmt(f.diasPlan, 1)} días ${f.planDe === 'fijo' ? '(fijo: falta pasto medido o hacienda)' : 'según el pasto ' + (f.planDe === 'medido' ? 'medido' : 'estimado por NDVI')} · hasta el ${fTxt(f.cambio)}</span>`;
      if(f.ultimaSalida) return `Descansando desde ${fTxt(f.ultimaSalida)} (${f.diasDesc} días)<br><span class="muted">${f.descDe === 'gd' ? fmt(f.gd) + ' de ' + fmt(f.ref) + ' °C·día de rebrote' : 'Sin rebrote de referencia o sin temperaturas: ' + f.diasDesc + ' de ' + p.ajustes.descFijo + ' días (fijo)'}</span>`;
      return '<span class="muted">Sin pastoreos registrados</span>';
    };
    const barra = f => f.avance == null ? '' : `<div style="height:6px;background:var(--border);border-radius:3px;margin-top:4px;width:140px"><div style="height:6px;border-radius:3px;background:${f.avance >= 1 ? 'var(--green)' : '#9AA5AE'};width:${Math.min(100, f.avance * 100)}%"></div></div>`;
    const lotesLibres = p.lotes.filter(l => !dentro(l));
    const accion = f => f.abierto
      ? `<input type="date" data-fecha="${f.par.id}" value="${h}" style="width:140px"> <button type="button" class="secondary" data-sale="${f.abierto.id}">Registrar salida</button>`
      : p.lotes.length ? `<select data-lote="${f.par.id}" style="width:auto;max-width:200px">${p.lotes.map(l => `<option value="${l.id}">${esc(l.nombre)}${dentro(l) ? ' (sale de ' + esc(dentro(l).par.nombre) + ')' : ''}</option>`).join('')}</select>
         <input type="date" data-fecha="${f.par.id}" value="${h}" style="width:140px"> <button type="button" class="secondary" data-entra="${f.par.id}">Registrar entrada</button>` : '<span class="muted">Cargá un lote de hacienda</span>';

    // Orden de las parcelas libres por descanso acumulado (dato, no indicación)
    const orden = libres.filter(f => f.avance != null).sort((a, b) => b.avance - a.avance);

    caja.innerHTML = `
      <div class="card">
        <h2>Avisos de hoy (${fTxt(h)})</h2>
        ${avisos.length ? '<ul style="margin:6px 0 0 18px;line-height:1.7">' + avisos.map(a => '<li>' + a + '</li>').join('') + '</ul>' : '<p class="note">Sin avisos: ninguna parcela ocupada llegó a sus días calculados y ninguna libre completó su descanso de referencia.</p>'}
        <p class="note" style="margin-top:8px">Son referencias calculadas con los datos cargados. Cuándo mover la hacienda lo decide quien maneja el campo.</p>
      </div>

      <div class="card">
        <h2>Parcelas</h2>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Parcela</th><th>Especie</th><th class="der">ha</th><th class="der">kg MS/ha</th><th>Estado</th><th>Movimiento</th></tr></thead>
          <tbody>${filas.length ? filas.map(f => `<tr><td style="white-space:nowrap">${esc(f.par.nombre)}</td><td style="white-space:nowrap">${esc(f.esp || '—')}</td><td class="der">${fmt(f.par.ha, 1)}</td>
            <td class="der" style="white-space:nowrap">${pastoTxt(f)}</td><td>${estadoTxt(f)}${barra(f)}</td><td style="white-space:nowrap">${accion(f)}</td></tr>`).join('')
            : '<tr><td colspan="6" class="muted">No hay potreros en Campo.</td></tr>'}</tbody></table></div>
        ${orden.length ? `<p class="note" style="margin-top:8px">Parcelas libres de mayor a menor descanso acumulado: ${orden.map(f => esc(f.par.nombre) + ' (' + fmt(f.avance * 100) + '%)').join(', ')}.</p>` : ''}
      </div>

      <div class="card">
        <h2>Lotes de hacienda</h2>
        <p class="note">${hayReq() ? 'Consumo del lote = energía que necesita ÷ EM del pasto del mes. Vacas: requerimientos NASEM de la pantalla Requerimientos (cabeza, cuerpo, cola y vacías); demás categorías: EV de Holgado y Ortega 2017 × 18,5 Mcal. La EM del pasto es la cargada en Requerimientos.' : 'EV del mes por cabeza: Holgado y Ortega 2017, cuadro 6. Consumo del lote = EV × kg MS que come 1 EV por día (abajo, en Referencias).'}</p>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Lote</th><th>Categoría</th><th class="der">Cabezas</th><th class="der">EV este mes</th><th class="der">kg MS/día</th><th>Dónde está</th><th></th></tr></thead>
          <tbody>${p.lotes.map(l => { const ev = evLote(l, mes), d = dentro(l); return `<tr>
            <td><input data-li="${l.id}" data-k="nombre" value="${esc(l.nombre)}"></td>
            <td><select data-li="${l.id}" data-k="categoria">${cats.map(c => `<option value="${c.id}" ${c.id === l.categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></td>
            <td class="num" style="width:100px"><input data-li="${l.id}" data-k="cabezas" inputmode="numeric" value="${esc(l.cabezas)}"></td>
            <td class="der">${fmt(ev, 1)}</td><td class="der">${fmt(kgLote(l, mes, p))}</td><td>${d ? esc(d.par.nombre) : '<span class="muted">Sin parcela</span>'}</td>
            <td><button type="button" class="secondary" data-quitar="${l.id}">Quitar</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">Sin lotes.</td></tr>'}</tbody></table></div>
        <button type="button" class="secondary" id="paAgregar" style="margin-top:10px">Agregar lote</button>
      </div>

      <div class="card">
        <h2>Franjas</h2>
        <p class="note">Si un potrero se parte con eléctrico en franjas iguales, poné cuántas. 1 = el potrero entero.</p>
        <div class="row" style="flex-wrap:wrap;gap:14px;margin-top:8px">${potreros().map(l => `<label style="display:flex;gap:6px;align-items:center">${esc(l.name)} <input data-franjas="${l.id}" inputmode="numeric" style="width:60px" value="${Math.max(1, Math.round(Number(p.franjas[l.id]) || 1))}"></label>`).join('') || '<span class="muted">Sin potreros.</span>'}</div>
      </div>

      <div class="card">
        <h2>Referencias del cálculo</h2>
        <div class="row" style="flex-wrap:wrap;gap:16px;margin-top:6px">
          <label>Pasto que se aprovecha (%) <input data-aj="aprovecha" inputmode="decimal" style="width:70px" value="${p.ajustes.aprovecha}"></label>
          ${hayReq() ? '' : `<label>kg MS que come 1 EV por día <input data-aj="kgEV" inputmode="decimal" style="width:70px" value="${p.ajustes.kgEV}"></label>`}
          <label>Ocupación fija (días) <input data-aj="ocupFija" inputmode="decimal" style="width:70px" value="${p.ajustes.ocupFija}"></label>
          <label>Descanso fijo (días) <input data-aj="descFijo" inputmode="decimal" style="width:70px" value="${p.ajustes.descFijo}"></label>
        </div>
        <p class="note" style="margin-top:8px">Los días fijos se usan solo cuando falta el pasto medido, el rebrote de referencia de la especie (Forrajes, Base de especies) o las temperaturas (se traen en Clima).</p>
      </div>

      <div class="card">
        <h2>Registro de movimientos</h2>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Lote</th><th>Parcela</th><th>Entrada</th><th>Salida</th><th class="der">Días</th><th></th></tr></thead>
          <tbody>${p.mov.slice().sort((a, b) => b.entrada.localeCompare(a.entrada)).map(m => { const l = p.lotes.find(x => x.id === m.loteId), par = filas.find(f => f.par.id === m.parcela);
            return `<tr><td>${l ? esc(l.nombre) : '<span class="muted">Lote borrado</span>'}</td><td>${par ? esc(par.par.nombre) : '<span class="muted">Parcela que ya no existe</span>'}</td><td>${fTxt(m.entrada)}</td><td>${m.salida ? fTxt(m.salida) : 'Adentro'}</td><td class="der">${entre(m.entrada, m.salida || h)}</td>
            <td><button type="button" class="secondary" data-borrarmov="${m.id}">Borrar</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Sin movimientos.</td></tr>'}</tbody></table></div>
        <div class="aviso" id="paEstado"></div>
      </div>`;

    conectar(p);
  }

  function conectar(p){
    const rehacer = () => { guardar(p); dibujar(caja); };
    const avisar = t => { const x = $id('paEstado'); if(x) x.textContent = t; };
    caja.querySelectorAll('[data-entra]').forEach(b => { b.onclick = () => {
      const par = b.dataset.entra, loteId = caja.querySelector(`[data-lote="${par}"]`).value, f = caja.querySelector(`[data-fecha="${par}"]`).value;
      if(!f){ avisar('Poné la fecha de entrada.'); return; }
      const prev = p.mov.find(m => m.loteId === loteId && !m.salida);
      if(prev){ if(f < prev.entrada){ alert('La fecha es anterior a la entrada del lote en su parcela actual.'); return; } prev.salida = f; }
      p.mov.push({ id: nuevoId(), loteId, parcela: par, entrada: f, salida: null });
      rehacer();
    }; });
    caja.querySelectorAll('[data-sale]').forEach(b => { b.onclick = () => {
      const m = p.mov.find(x => x.id === b.dataset.sale), f = caja.querySelector(`[data-fecha="${m.parcela}"]`).value;
      if(!f || f < m.entrada){ alert('La salida tiene que ser el día de entrada o después.'); return; }
      m.salida = f; rehacer();
    }; });
    caja.querySelectorAll('[data-borrarmov]').forEach(b => { b.onclick = () => {
      if(!confirm('¿Borrar este movimiento del registro?')) return;
      p.mov = p.mov.filter(m => m.id !== b.dataset.borrarmov); rehacer();
    }; });
    $id('paAgregar').onclick = () => { p.lotes.push({ id: nuevoId(), nombre: 'Lote ' + (p.lotes.length + 1), categoria: 'vacas', cabezas: '' }); rehacer(); };
    caja.querySelectorAll('[data-li]').forEach(x => { x.onchange = () => {
      const l = p.lotes.find(y => y.id === x.dataset.li), k = x.dataset.k;
      if(k === 'cabezas'){ const v = parseInt(x.value, 10); l.cabezas = isFinite(v) && v >= 0 ? v : ''; } else l[k] = x.value.trim();
      rehacer();
    }; });
    caja.querySelectorAll('[data-quitar]').forEach(b => { b.onclick = () => {
      const l = p.lotes.find(y => y.id === b.dataset.quitar);
      if(!confirm('¿Quitar el lote "' + l.nombre + '"? Sus movimientos quedan en el registro.')) return;
      p.lotes = p.lotes.filter(y => y !== l);
      p.mov.forEach(m => { if(m.loteId === l.id && !m.salida) m.salida = hoy(); });
      rehacer();
    }; });
    caja.querySelectorAll('[data-franjas]').forEach(x => { x.onchange = () => {
      const v = parseInt(x.value, 10), id = x.dataset.franjas;
      if(!(v >= 1 && v <= 60)){ x.value = p.franjas[id] || 1; avisar('Las franjas van de 1 a 60.'); return; }
      if(p.mov.some(m => !m.salida && m.parcela.split('#')[0] === id)){ x.value = p.franjas[id] || 1; avisar('Hay hacienda adentro de ese potrero: registrá la salida antes de cambiar las franjas.'); return; }
      p.franjas[id] = v; rehacer();
    }; });
    caja.querySelectorAll('[data-aj]').forEach(x => { x.onchange = () => {
      const v = parseFloat(x.value.replace(',', '.')), k = x.dataset.aj, max = k === 'aprovecha' ? 100 : 400;
      if(!(v > 0 && v <= max)){ x.value = p.ajustes[k]; avisar('Ese valor tiene que ser mayor que 0' + (k === 'aprovecha' ? ' y hasta 100.' : '.')); return; }
      p.ajustes[k] = v; rehacer();
    }; });
  }

  return { dibujar, calcular };
})();

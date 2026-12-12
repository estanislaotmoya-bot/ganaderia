// ============================================================
// Campo (notebook): "Lo cargado con el celular".
// Trae el archivo que arma campo-celular.html y lo muestra para revisar.
// Nada entra solo a los módulos: el asesor revisa y decide (potrero → lote; pasto → muestreo).
// Usa lo de Campo (index.html): data, save, esc, agroAlert, agroConfirm.
// ============================================================
(function(){
  if(typeof GGCelular === 'undefined') return;
  const NOMBRES = { potrero: 'Potrero (GPS)' };
  const nombreTipo = r => NOMBRES[r.tipo] || (GGCelular.TIPOS[r.tipo] || {}).nombre || r.tipo;
  const fechaAr = f => String(f || '').split('-').reverse().join('/');
  const coma = v => String(v).replace('.', ',');

  function caja(){
    const sec = document.getElementById('est');
    if(!sec) return null;
    let d = document.getElementById('celCaja');
    if(d) return d;
    d = document.createElement('details');
    d.id = 'celCaja'; d.className = 'card'; d.style.cssText = 'padding:14px 18px;margin-top:14px';
    d.innerHTML = `<summary style="cursor:pointer;font-weight:600">Lo cargado con el celular <span id="celCuenta" style="font-weight:400;color:var(--text-muted)"></span></summary>
      <p class="note" style="margin-top:10px">En el celular abrí <b>campo-celular.html</b> (Cargar en el campo) y usá "Pasar a la notebook". Acá traés ese archivo; lo ya traído no se repite. Nada pasa a los módulos sin que lo revises.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
        <label class="btn small" style="cursor:pointer">Traer archivo del celular<input type="file" id="celArchivo" accept=".json,application/json" hidden></label>
        <button class="small secondary" id="celVerTodo" type="button">Ver también lo revisado</button>
      </div>
      <div id="celLista"></div>`;
    sec.appendChild(d);
    document.getElementById('celArchivo').onchange = traer;
    document.getElementById('celVerTodo').onclick = () => { verTodo = !verTodo; dibujar(); };
    return d;
  }
  let verTodo = false;

  async function traer(e){
    const f = e.target.files[0]; e.target.value = '';
    if(!f) return;
    let obj;
    try { obj = JSON.parse(await f.text()); } catch(_){ return agroAlert('El archivo no se pudo leer.'); }
    // Lo que viene de un campo que no está en esta notebook (o sin campo) va al campo abierto, avisando
    const ids = new Set((data.establishments || []).map(x => x.id)), activo = (data.establishments || []).find(x => x.id === data.activeEstId);
    const sueltos = (obj.registros || []).filter(r => !ids.has(r.estId));
    if(sueltos.length){
      if(!activo) return agroAlert('Primero creá o elegí el campo en esta pantalla.');
      const nombres = [...new Set(sueltos.map(r => r.estNombre || 'sin nombre'))].join(', ');
      if(!await agroConfirm(sueltos.length + ' cargas son de un campo que no está en esta notebook (' + nombres + '). ¿Las pongo en "' + activo.name + '"?')) return;
      sueltos.forEach(r => { r.estNombreCelular = r.estNombre; r.estId = activo.id; r.estNombre = activo.name; });
    }
    try {
      const n = await GGCelular.importar(obj);
      await agroAlert(n ? 'Entraron ' + n + ' cargas nuevas del celular.' : 'Ese archivo ya estaba traído: no hay nada nuevo.');
    } catch(err){ return agroAlert('Ese archivo no es del celular.'); }
    document.getElementById('celCaja').open = true;
    dibujar();
  }

  function valoresTexto(r){
    if(r.tipo === 'potrero') return coma(r.ha) + ' ha · ' + r.puntos.length + ' puntos';
    const t = GGCelular.TIPOS[r.tipo] || { campos: [] };
    return t.campos.filter(([c]) => r.valores && c in r.valores).map(([c, n]) => esc(n) + ': <b>' + esc(coma(r.valores[c])) + '</b>').join(' · ');
  }
  async function dibujar(){
    const d = caja(); if(!d) return;
    const todos = (await GGCelular.todos()).filter(r => r.estId === data.activeEstId);
    const sin = todos.filter(r => r.estado !== 'revisado'), l = verTodo ? todos : sin;
    document.getElementById('celCuenta').textContent = sin.length ? '· ' + sin.length + ' sin revisar' : todos.length ? '· todo revisado' : '';
    document.getElementById('celVerTodo').textContent = verTodo ? 'Ver solo lo sin revisar' : 'Ver también lo revisado';
    const lotes = (data.lots || []).filter(x => x.establishmentId === data.activeEstId);
    document.getElementById('celLista').innerHTML = l.length ? l.map(r => {
      const lote = lotes.find(x => (x.name || '').trim().toLowerCase() === (r.lugar || '').trim().toLowerCase());
      const accion = r.tipo === 'potrero' ? (r.loteId ? '<span class="note">Ya está en Campo como lote.</span>' : `<button class="small" data-lote="${esc(r.id)}">Agregar a Campo como lote</button>`)
        : r.tipo === 'pasto' ? (r.muestreoId ? '<span class="note">Ya está en el muestreo del potrero.</span>' : `<button class="small" data-muestreo="${esc(r.id)}" ${lote ? '' : 'disabled title="El lugar no coincide con un potrero de Campo"'}>Pasar al muestreo${lote ? ' de ' + esc(lote.name) : ''}</button>`) : '';
      return `<div style="border-top:1px solid var(--border);padding:12px 0;display:flex;gap:12px;flex-wrap:wrap">
        <div style="flex:1;min-width:240px">
          <b>${esc(nombreTipo(r))}</b>${r.lugar ? ' · ' + esc(r.lugar) : ''} <span class="note">${fechaAr(r.fecha)} ${esc(r.hora || '')}${r.estado === 'revisado' ? ' · revisado' : ''}${r.estNombreCelular ? ' · en el celular: ' + esc(r.estNombreCelular) : ''}</span>
          ${valoresTexto(r) ? '<div style="margin-top:4px">' + valoresTexto(r) + '</div>' : ''}
          ${r.texto ? '<div style="margin-top:4px"><i>' + esc(r.texto) + '</i></div>' : ''}
          ${r.audio ? '<audio controls src="' + r.audio + '" style="margin-top:6px;max-width:100%"></audio>' : ''}
          ${r.gps ? '<div class="note" style="margin-top:4px">Lugar: ' + r.gps.lat.toFixed(5) + ', ' + r.gps.lon.toFixed(5) + ' (precisión ' + r.gps.prec + ' m)</div>' : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${accion}
            ${r.estado === 'revisado' ? '' : `<button class="small secondary" data-revisado="${esc(r.id)}">Marcar revisado</button>`}
            <button class="small secondary" data-borrar="${esc(r.id)}">Borrar</button></div>
        </div>
        ${(r.fotos || []).map(f => `<a href="${f}" target="_blank"><img src="${f}" alt="" style="width:110px;height:110px;object-fit:cover;border-radius:8px"></a>`).join('')}
      </div>`;
    }).join('') : '<p class="note">' + (todos.length ? 'Todo lo del celular de este campo está revisado.' : 'Todavía no trajiste nada del celular para este campo.') + '</p>';
    const L = document.getElementById('celLista'), buscar = id => todos.find(r => r.id === id);
    L.querySelectorAll('[data-revisado]').forEach(b => b.onclick = async () => { const r = buscar(b.dataset.revisado); r.estado = 'revisado'; await GGCelular.guardar(r); dibujar(); });
    L.querySelectorAll('[data-borrar]').forEach(b => b.onclick = async () => { if(await agroConfirm('¿Borrar esta carga del celular de la notebook?')){ await GGCelular.borrar(b.dataset.borrar); dibujar(); } });
    L.querySelectorAll('[data-lote]').forEach(b => b.onclick = () => aLote(buscar(b.dataset.lote)));
    L.querySelectorAll('[data-muestreo]').forEach(b => b.onclick = () => aMuestreo(buscar(b.dataset.muestreo), lotes));
  }

  async function aLote(r){
    const anillo = r.puntos.map(p => [p[1], p[0]]); anillo.push(anillo[0]);
    const lote = { id: crypto.randomUUID(), establishmentId: r.estId, name: r.lugar, tipo: 'lote', surface: r.ha, geometry: { type: 'Polygon', coordinates: [anillo] }, categoria: '', notes: 'Dibujado con GPS en el celular, ' + fechaAr(r.fecha) };
    data.lots.push(lote); save();
    r.loteId = lote.id; r.estado = 'revisado'; await GGCelular.guardar(r);
    await agroAlert('"' + r.lugar + '" quedó como lote de ' + coma(r.ha) + ' ha. Se vuelve a abrir Campo para verlo en el mapa.');
    location.reload();
  }
  async function aMuestreo(r, lotes){
    const l = lotes.find(x => (x.name || '').trim().toLowerCase() === (r.lugar || '').trim().toLowerCase());
    const v = r.valores || {};
    if(!l) return;
    if(!(Number(v.marco) > 0)) return agroAlert('Falta el marco (m²) en esa muestra. Cargalo a mano en Potreros y muestreo.');
    if(v.seco != null && v.verde != null && v.seco > v.verde) return agroAlert('En esa muestra el peso seco es mayor que el verde. Revisalo antes de pasarlo.');
    if(!r.gps) return agroAlert('Esa muestra no tiene lugar de GPS. Cargala a mano en Potreros y muestreo.');
    data.muestreos = Array.isArray(data.muestreos) ? data.muestreos : [];
    const id = crypto.randomUUID(), s = x => x == null ? '' : String(x);
    data.muestreos.push({ id, establishmentId: r.estId, lotId: l.id, marcoM2: s(v.marco), verdeG: s(v.verde), secoG: s(v.seco), fecha: r.fecha, lat: r.gps.lat, lon: r.gps.lon,
      alturaCm: s(v.altura), coberturaPct: s(v.cobertura), fenologia: '', obs: [r.texto, 'Cargado con el celular'].filter(Boolean).join('. ') });
    save();
    r.muestreoId = id; r.estado = 'revisado'; await GGCelular.guardar(r);
    await agroAlert('Pasó al muestreo de ' + l.name + '.' + (v.seco == null ? ' Falta el peso seco: cargalo cuando lo tengas.' : ''));
    dibujar();
  }

  document.addEventListener('DOMContentLoaded', () => { if(caja()) dibujar(); });
  window.addEventListener('gg-campo-cambio', dibujar);
})();

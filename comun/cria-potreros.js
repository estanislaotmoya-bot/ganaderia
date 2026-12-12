// ============================================================
// Cría · Campo · Potreros y muestreo.
// Cada potrero lleva especie, estado y año de implantación (en lot.cria).
// Cada punto de muestreo se guarda con su fecha y su lugar (en data.muestreos), para
// compararlo después con la imagen satelital. Solo dato medido: nada de recomendaciones.
// Usa lo de Campo (index.html): data, save, $, esc, agroAlert, agroConfirm, activeLots, activeEst, L.
// ============================================================
(function(){
  if(!GG.esCria()) return;

  const especies = () => GGEspecies.lista().map(e => e.nombre).concat('Otra'); // de la base de especies (Forrajes)
  const ESTADOS = ['En pastoreo', 'En descanso', 'Diferido', 'Recién implantado', 'Sin uso'];
  const FENOLOGIA = ['Vegetativo', 'Encañazón', 'Floración', 'Semillazón', 'Seco o latente'];

  // Palabras de cría en las pantallas de Campo
  const poner = (sel, txt) => { const x = document.querySelector(sel); if(x) x.textContent = txt; };
  poner('.tab[data-tab="mapa"]', 'Edición, potreros y corrales');
  poner('#drawLot', 'Dibujar potrero');
  poner('.filter-btn[data-filter="lote"]', 'Potreros');
  poner('#mapa .card:last-child h2', 'Potreros y corrales del establecimiento');
  $('tabPotreros').hidden = false;
  // Campo de ejemplo de cría (página aparte que no toca los demás campos)
  if($('geoBtn') && !$('ejemploBtn')){
    const b = document.createElement('button'); b.className = 'secondary'; b.id = 'ejemploBtn'; b.type = 'button'; b.textContent = 'Cargar campo de ejemplo';
    b.onclick = () => { window.top.location.href = 'cargar-ejemplo-cria.html'; };
    $('geoBtn').after(b);
  }
  if(!$('esys').value) $('esys').value = 'Cria bovina'; // campo nuevo desde cría

  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const f1 = (n, d = 0) => n == null ? 'Sin medir' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const fechaTxt = f => f ? f.split('-').reverse().join('/') : '—';
  const muestreos = () => (data.muestreos = Array.isArray(data.muestreos) ? data.muestreos : []);
  const esPotrero = l => (l.tipo || 'lote') === 'lote' && !/agr[ií]cola|infraestructura/i.test(l.categoria || '');
  const potreros = () => activeLots().filter(esPotrero);
  const puntosDe = id => muestreos().filter(p => p.lotId === id && p.establishmentId === data.activeEstId);

  // Cuentas de un punto: todo sale de lo pesado en el marco
  function cuentas(p){
    const marco = num(p.marcoM2), verde = num(p.verdeG), seco = num(p.secoG);
    return {
      verdeHa: marco && verde != null ? verde / marco * 10 : null,
      msHa: marco && seco != null ? seco / marco * 10 : null,
      pctMS: verde && seco != null ? seco / verde * 100 : null
    };
  }
  // Resumen de una fecha: promedio, variación entre puntos y cuántos puntos tienen peso seco
  function resumen(puntos){
    const v = puntos.map(p => cuentas(p).msHa).filter(x => x != null);
    const alt = puntos.map(p => num(p.alturaCm)).filter(x => x != null);
    if(!v.length) return { n: puntos.length, conPeso: 0, prom: null, cv: null, altura: alt.length ? alt.reduce((a, b) => a + b, 0) / alt.length : null };
    const prom = v.reduce((a, b) => a + b, 0) / v.length;
    const de = v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - prom) ** 2, 0) / (v.length - 1)) : null;
    return { n: puntos.length, conPeso: v.length, prom, cv: de != null && prom ? de / prom * 100 : null,
      altura: alt.length ? alt.reduce((a, b) => a + b, 0) / alt.length : null };
  }
  const porFecha = puntos => {
    const g = {};
    puntos.forEach(p => { (g[p.fecha] = g[p.fecha] || []).push(p); });
    return Object.keys(g).sort().reverse().map(f => [f, g[f]]);
  };

  let abierto = null, mapa = null, capaPuntos = null, marcando = false, editando = null;
  let lugar = null, ponerLugar = null; // lugar del punto que se está cargando

  // ---------- Tabla de potreros ----------
  function dibujarResumen(){
    const lista = potreros();
    if(!activeEst()){ $('potResumen').innerHTML = '<div class="muted">Elegí o cargá un establecimiento de cría.</div>'; return; }
    if(!lista.length){ $('potResumen').innerHTML = '<div class="muted">Todavía no hay potreros dibujados en este campo.</div>'; return; }
    const ha = lista.reduce((a, l) => a + Number(l.surface || 0), 0);
    $('potResumen').innerHTML = `
      <div class="grid-4" style="margin-bottom:12px">
        <div class="dato-mini"><div class="d-lbl">Potreros</div><div class="d-val">${lista.length}</div></div>
        <div class="dato-mini"><div class="d-lbl">Superficie</div><div class="d-val">${f1(ha, 1)} ha</div></div>
        <div class="dato-mini"><div class="d-lbl">Con muestreo</div><div class="d-val">${lista.filter(l => puntosDe(l.id).length).length}</div></div>
        <div class="dato-mini"><div class="d-lbl">Puntos de muestreo</div><div class="d-val">${lista.reduce((a, l) => a + puntosDe(l.id).length, 0)}</div></div>
      </div>
      <div style="overflow-x:auto"><table class="gg-tabla" style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="text-align:left;color:var(--text-muted)">
          <th style="padding:6px">Potrero</th><th>ha</th><th>Especie</th><th>Estado</th><th>Último muestreo</th>
          <th style="text-align:right">kg MS/ha</th><th style="text-align:right">Puntos</th><th></th></tr></thead>
        <tbody>${lista.map(l => {
          const c = l.cria || {}, fechas = porFecha(puntosDe(l.id)), ult = fechas[0], r = ult ? resumen(ult[1]) : null;
          return `<tr style="border-top:1px solid var(--border)${abierto === l.id ? ';background:var(--bg-alt)' : ''}">
            <td style="padding:6px"><b>${esc(l.name)}</b></td>
            <td>${f1(Number(l.surface || 0), 1)}</td>
            <td>${esc(c.especie || '—')}${c.uso === 'diferido' ? ' <span class="muted">(diferido)</span>' : ''}</td>
            <td>${esc(c.estado || '—')}</td>
            <td>${ult ? fechaTxt(ult[0]) : 'Sin muestrear'}</td>
            <td style="text-align:right">${r ? f1(r.prom) : '—'}</td>
            <td style="text-align:right">${ult ? r.n : 0}</td>
            <td style="text-align:right"><button class="small secondary" data-abrir="${l.id}">${abierto === l.id ? 'Abierto' : 'Abrir'}</button></td>
          </tr>`; }).join('')}</tbody></table></div>
      <p class="note" style="margin-top:8px">kg MS/ha: promedio de los puntos de la última fecha que tienen peso seco. Es lo medido en los puntos, no todo el potrero.</p>`;
    $('potResumen').querySelectorAll('[data-abrir]').forEach(b => { b.onclick = () => abrir(b.dataset.abrir); });
  }

  // ---------- Ficha de un potrero ----------
  function abrir(id){
    abierto = id; editando = null; marcando = false;
    dibujarResumen(); dibujarDetalle();
    $('potDetalle').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const opciones = (lista, valor) => '<option value="">—</option>' + lista.map(x => `<option ${x === valor ? 'selected' : ''}>${esc(x)}</option>`).join('');

  function dibujarDetalle(){
    const caja = $('potDetalle'), l = data.lots.find(x => x.id === abierto);
    if(!l || !esPotrero(l) || l.establishmentId !== data.activeEstId){ caja.hidden = true; abierto = null; if(mapa){ mapa.remove(); mapa = null; } return; }
    caja.hidden = false;
    const c = l.cria || {}, hoy = GG.fechaVisita(), p = editando ? muestreos().find(x => x.id === editando) || {} : { fecha: hoy, marcoM2: '0.25' };
    caja.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <h2 style="margin:0">${esc(l.name)} <span class="muted" style="font-weight:400;font-size:14px">· ${f1(Number(l.surface || 0), 1)} ha</span></h2>
        <button class="small secondary" id="potCerrar">Cerrar</button>
      </div>
      <div class="grid-4" style="margin-top:12px">
        <div><label>Especie</label><select id="potEspecie">${opciones(especies(), c.especie)}</select></div>
        <div><label>Uso</label><select id="potUso"><option value="directo">Pastoreo en la estación de crecimiento</option><option value="diferido" ${c.uso === 'diferido' ? 'selected' : ''}>Diferido (se cierra y se come en invierno)</option></select></div>
        <div><label>Estado</label><select id="potEstado">${opciones(ESTADOS, c.estado)}</select></div>
        <div><label>Año de implantación</label><input id="potAnio" inputmode="numeric" placeholder="Ej. 2019" value="${esc(c.implantacion || '')}"></div>
        <div><label>Observaciones</label><input id="potNotas" value="${esc(c.notas || '')}"></div>
      </div>

      <h3 style="margin-top:18px">Puntos de muestreo</h3>
      <div id="potMapa" class="map-box" style="height:320px;margin-top:8px"></div>
      <div id="potMapaNota" class="note" style="margin-top:6px">Los puntos guardados se ven en el mapa.</div>

      <div class="card" style="margin-top:12px;background:var(--bg-alt)">
        <h3 style="margin-top:0">${editando ? 'Corregir punto' : 'Nuevo punto'}</h3>
        <div class="row">
          <button class="secondary small" id="ptGPS">Tomar ubicación del GPS</button>
          <button class="secondary small" id="ptMarcar">Marcar en el mapa</button>
          <span class="note" id="ptLugar">${p.lat != null ? 'Lugar: ' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5) : 'Sin lugar todavía'}</span>
        </div>
        <div class="grid-4" style="margin-top:10px">
          <div><label>Fecha</label><input type="date" id="ptFecha" value="${esc(p.fecha || hoy)}"></div>
          <div><label>Marco (m²)</label><input id="ptMarco" inputmode="decimal" value="${esc(p.marcoM2 ?? '')}"></div>
          <div><label>Peso verde (g)</label><input id="ptVerde" inputmode="decimal" value="${esc(p.verdeG ?? '')}"></div>
          <div><label>Peso seco (g)</label><input id="ptSeco" inputmode="decimal" value="${esc(p.secoG ?? '')}"></div>
          <div><label>Altura (cm)</label><input id="ptAltura" inputmode="decimal" value="${esc(p.alturaCm ?? '')}"></div>
          <div><label>Cobertura (%)</label><input id="ptCobertura" inputmode="decimal" value="${esc(p.coberturaPct ?? '')}"></div>
          <div><label>Estado del pasto</label><select id="ptFeno">${opciones(FENOLOGIA, p.fenologia)}</select></div>
          <div><label>Observaciones</label><input id="ptObs" value="${esc(p.obs || '')}"></div>
        </div>
        <div class="note" id="ptCuenta" style="margin-top:8px"></div>
        <div class="row" style="justify-content:flex-end;margin-top:8px">
          ${editando ? '<button class="secondary" id="ptCancelar">Cancelar</button>' : ''}
          <button id="ptGuardar">${editando ? 'Guardar cambios' : 'Guardar punto'}</button>
        </div>
      </div>
      <div id="potPuntos" style="margin-top:12px"></div>`;

    $('potCerrar').onclick = () => { abierto = null; dibujarResumen(); dibujarDetalle(); };
    const guardarPotrero = () => {
      l.cria = { especie: $('potEspecie').value, uso: $('potUso').value, estado: $('potEstado').value, implantacion: $('potAnio').value.trim(), notas: $('potNotas').value.trim() };
      save(); dibujarResumen();
    };
    ['potEspecie', 'potEstado', 'potAnio', 'potNotas'].forEach(i => { $(i).onchange = guardarPotrero; });

    lugar = p.lat != null ? { lat: Number(p.lat), lon: Number(p.lon) } : null;
    ponerLugar = (lat, lon, como) => {
      lugar = { lat, lon };
      $('ptLugar').textContent = 'Lugar: ' + lat.toFixed(5) + ', ' + lon.toFixed(5) + (como ? ' (' + como + ')' : '') + (dentro(l, lat, lon) ? '' : ' · queda fuera del potrero');
      marcar(false); dibujarPuntos(l, lugar);
    };
    const marcar = si => { marcando = si; $('ptMarcar').textContent = si ? 'Tocá el mapa…' : 'Marcar en el mapa'; $('potMapa').style.cursor = si ? 'crosshair' : ''; };
    $('ptMarcar').onclick = () => marcar(!marcando);
    $('ptGPS').onclick = () => {
      if(!navigator.geolocation){ agroAlert('Este equipo no tiene GPS disponible.'); return; }
      $('ptLugar').textContent = 'Buscando ubicación…';
      navigator.geolocation.getCurrentPosition(
        g => ponerLugar(g.coords.latitude, g.coords.longitude, 'GPS ±' + Math.round(g.coords.accuracy) + ' m'),
        () => { $('ptLugar').textContent = 'No se pudo tomar la ubicación.'; },
        { enableHighAccuracy: true, timeout: 20000 });
    };

    const leer = () => ({ marcoM2: $('ptMarco').value.trim(), verdeG: $('ptVerde').value.trim(), secoG: $('ptSeco').value.trim() });
    const mostrarCuenta = () => {
      const k = cuentas(leer());
      $('ptCuenta').textContent = k.msHa != null
        ? `Materia seca: ${f1(k.msHa)} kg MS/ha${k.pctMS != null ? ' · ' + f1(k.pctMS, 1) + '% MS' : ''}${k.verdeHa != null ? ' · ' + f1(k.verdeHa) + ' kg verde/ha' : ''}`
        : k.verdeHa != null ? `Verde: ${f1(k.verdeHa)} kg/ha · materia seca sin medir (falta el peso seco)` : '';
    };
    ['ptMarco', 'ptVerde', 'ptSeco'].forEach(i => { $(i).oninput = mostrarCuenta; });
    mostrarCuenta();

    if($('ptCancelar')) $('ptCancelar').onclick = () => { editando = null; dibujarDetalle(); };
    $('ptGuardar').onclick = async () => {
      if(!lugar){ agroAlert('Falta el lugar del punto: tomalo con el GPS o marcalo en el mapa.'); return; }
      const fecha = $('ptFecha').value;
      if(!fecha){ agroAlert('Falta la fecha del muestreo.'); return; }
      // Control de tipeo: no cambia nada, solo pide revisar
      const pv = leer(), mc = num(pv.marcoM2), vd = num(pv.verdeG), sc = num(pv.secoG);
      if(!(mc > 0)){ agroAlert('El marco tiene que ser mayor que 0 m².'); return; }
      if(vd != null && sc != null && sc > vd){ agroAlert('El peso seco no puede ser mayor que el peso verde. Revisá los dos pesos.'); return; }
      const kgPunto = sc != null ? sc / mc * 10 : null;
      if(kgPunto != null && kgPunto > 15000 && !await agroConfirm('Este punto da ' + Math.round(kgPunto).toLocaleString('es-AR') + ' kg MS/ha, un valor muy alto. ¿Están bien el marco (' + pv.marcoM2 + ' m²) y el peso seco (' + pv.secoG + ' g)?\n\n¿Guardar igual?')) return;
      const valores = Object.assign(leer(), {
        fecha, lat: lugar.lat, lon: lugar.lon, alturaCm: $('ptAltura').value.trim(), coberturaPct: $('ptCobertura').value.trim(),
        fenologia: $('ptFeno').value, obs: $('ptObs').value.trim()
      });
      if(editando){ Object.assign(muestreos().find(x => x.id === editando), valores); }
      else muestreos().push(Object.assign({ id: crypto.randomUUID(), establishmentId: data.activeEstId, lotId: l.id }, valores));
      editando = null; save(); dibujarResumen(); dibujarDetalle();
    };

    dibujarMapa(l, lugar);
    dibujarTabla(l);
  }

  // ¿El punto cae dentro del polígono del potrero?
  function dentro(l, lat, lon){
    const anillo = l.geometry && l.geometry.type === 'Polygon' ? l.geometry.coordinates[0] : null;
    if(!anillo) return true;
    let si = false;
    for(let i = 0, j = anillo.length - 1; i < anillo.length; j = i++){
      const [xi, yi] = anillo[i], [xj, yj] = anillo[j];
      if((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) si = !si;
    }
    return si;
  }

  function dibujarMapa(l, lugar){
    if(mapa){ mapa.remove(); mapa = null; }
    const est = activeEst();
    mapa = L.map('potMapa').setView(est && est.lat != null ? [est.lat, est.lon] : [-24.78, -65.41], 15);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri' }).addTo(mapa);
    if(l.geometry){
      const capa = L.geoJSON(l.geometry, { style: { color: '#F2C14E', weight: 3, fillOpacity: 0.05 } }).addTo(mapa);
      mapa.fitBounds(capa.getBounds(), { padding: [20, 20] });
    }
    capaPuntos = L.layerGroup().addTo(mapa);
    mapa.on('click', e => { if(marcando && ponerLugar) ponerLugar(e.latlng.lat, e.latlng.lng, 'marcado en el mapa'); });
    dibujarPuntos(l, lugar);
  }

  function dibujarPuntos(l, lugar){
    if(!capaPuntos || !l) return;
    capaPuntos.clearLayers();
    puntosDe(l.id).forEach(p => {
      const k = cuentas(p);
      L.circleMarker([p.lat, p.lon], { radius: 6, color: '#1F3A2E', weight: 2, fillColor: '#2F6B4F', fillOpacity: 0.9 })
        .bindTooltip(fechaTxt(p.fecha) + ' · ' + (k.msHa != null ? f1(k.msHa) + ' kg MS/ha' : 'sin peso seco')).addTo(capaPuntos);
    });
    if(lugar) L.circleMarker([lugar.lat, lugar.lon], { radius: 8, color: '#B08D57', weight: 3, fillOpacity: 0 }).addTo(capaPuntos);
  }

  function dibujarTabla(l){
    const grupos = porFecha(puntosDe(l.id)), ha = Number(l.surface || 0);
    if(!grupos.length){ $('potPuntos').innerHTML = '<div class="muted">Todavía no hay puntos en este potrero.</div>'; return; }
    $('potPuntos').innerHTML = grupos.map(([fecha, ps]) => {
      const r = resumen(ps);
      return `<div style="margin-top:12px">
        <div class="row" style="justify-content:space-between;align-items:baseline">
          <b>${fechaTxt(fecha)}</b>
          <span class="note">${r.n} punto${r.n === 1 ? '' : 's'} · promedio ${f1(r.prom)} kg MS/ha${r.cv != null ? ' · variación entre puntos ' + f1(r.cv) + '%' : ''}${r.altura != null ? ' · altura ' + f1(r.altura) + ' cm' : ''}</span>
        </div>
        ${r.prom != null && ha ? `<div class="note">Pasto en el potrero, estimado con ${r.conPeso} punto${r.conPeso === 1 ? '' : 's'}: ${f1(r.prom * ha / 1000, 1)} t MS en ${f1(ha, 1)} ha.</div>` : ''}
        <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:4px">
          <thead><tr style="text-align:left;color:var(--text-muted)"><th style="padding:4px">Lugar</th><th style="text-align:right">kg MS/ha</th><th style="text-align:right">% MS</th>
            <th style="text-align:right">Altura</th><th style="text-align:right">Cobertura</th><th>Estado</th><th>Obs.</th><th></th></tr></thead>
          <tbody>${ps.map(p => { const k = cuentas(p); return `<tr style="border-top:1px solid var(--border)">
            <td style="padding:4px">${Number(p.lat).toFixed(5)}, ${Number(p.lon).toFixed(5)}${dentro(l, p.lat, p.lon) ? '' : ' <span class="badge">fuera</span>'}</td>
            <td style="text-align:right">${f1(k.msHa)}</td><td style="text-align:right">${k.pctMS != null ? f1(k.pctMS, 1) : '—'}</td>
            <td style="text-align:right">${num(p.alturaCm) != null ? f1(num(p.alturaCm)) + ' cm' : '—'}</td>
            <td style="text-align:right">${num(p.coberturaPct) != null ? f1(num(p.coberturaPct)) + '%' : '—'}</td>
            <td>${esc(p.fenologia || '—')}</td><td>${esc(p.obs || '')}</td>
            <td style="text-align:right;white-space:nowrap"><button class="small secondary" data-editar="${p.id}">Corregir</button>
              <button class="small danger" data-borrar="${p.id}">Borrar</button></td></tr>`; }).join('')}</tbody></table></div></div>`;
    }).join('');
    $('potPuntos').querySelectorAll('[data-editar]').forEach(b => { b.onclick = () => { editando = b.dataset.editar; dibujarDetalle(); $('ptFecha').scrollIntoView({ block: 'center' }); }; });
    $('potPuntos').querySelectorAll('[data-borrar]').forEach(b => { b.onclick = async () => {
      if(!await agroConfirm('¿Borrar este punto de muestreo?')) return;
      data.muestreos = muestreos().filter(x => x.id !== b.dataset.borrar);
      save(); dibujarResumen(); dibujarDetalle();
    }; });
  }

  window.GGPotreros = {
    dibujar(){
      if($('potreros').classList.contains('hidden')) return;
      dibujarResumen();
      if(abierto) dibujarDetalle();
    }
  };
})();

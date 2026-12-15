// ============================================================
// Cría · Forrajes · Muestreo y NDVI.
// Imágenes Sentinel-2 del servicio público de Esri (sin cuenta; guarda los últimos 14 meses).
// - NDVI promedio de cada potrero en la imagen elegida.
// - NDVI de cada punto de muestreo en la imagen más cercana a su fecha.
// - Relación kilos medidos / NDVI propia del campo, y con ella una estimación de los potreros.
// Lo calculado queda guardado por campo (CRIA_FORRAJES) para verlo sin internet o cuando la imagen ya no esté.
// Solo dato y referencia.
// ============================================================
const GGNdvi = (function(){
  const SERVICIO = 'https://sentinel.arcgis.com/arcgis/rest/services/Sentinel2/ImageServer';
  const NUBES_MAX = 0.2, DIAS_PUNTO = 20, MIN_PUNTOS = 3;
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fTxt = s => s ? s.split('-').reverse().join('/') : '—';
  const dia = 864e5;
  let mapa = null, capaNdvi = null, grafico = null, caja = null, ocupado = false;

  // ---------- Datos del campo ----------
  const est = () => GG.establecimiento();
  const campo = () => GG.leer(CLAVES.CAMPO) || {};
  function potreros(){
    const e = est(); if(!e) return [];
    return (campo().lots || []).filter(l => l.establishmentId === e.id && (l.tipo || 'lote') === 'lote' && l.geometry && l.geometry.type === 'Polygon' && !/agr[ií]cola|infraestructura/i.test(l.categoria || ''));
  }
  function puntos(){
    const e = est(); if(!e) return [];
    return (campo().muestreos || []).filter(p => p.establishmentId === e.id);
  }
  const msHa = p => { const m = parseFloat(String(p.marcoM2 ?? '').replace(',', '.')), s = parseFloat(String(p.secoG ?? '').replace(',', '.')); return m > 0 && isFinite(s) ? s / m * 10 : null; };
  function guardado(){ const e = est(), t = GG.leer(CLAVES.CRIA_FORRAJES) || {}; return (e && t[e.id]) || {}; }
  function guardar(cambio){
    const e = est(); if(!e) return;
    const t = GG.leer(CLAVES.CRIA_FORRAJES) || {};
    t[e.id] = Object.assign({}, t[e.id], cambio);
    localStorage.setItem(CLAVES.CRIA_FORRAJES, JSON.stringify(t));
  }

  // ---------- Servicio ----------
  async function pedir(ruta, params){
    const u = new URL(SERVICIO + ruta);
    Object.entries(Object.assign({ f: 'json' }, params)).forEach(([k, v]) => u.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v)));
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
    try {
      const r = await fetch(u, { signal: ctl.signal });
      if(!r.ok) throw new Error('servicio');
      const j = await r.json();
      if(j.error) throw new Error(j.error.message || 'servicio');
      return j;
    } finally { clearTimeout(t); }
  }
  function caja4326(){
    const pts = potreros().flatMap(l => l.geometry.coordinates[0]);
    const e = est();
    if(!pts.length) return e && e.lat != null ? [e.lon - 0.01, e.lat - 0.01, e.lon + 0.01, e.lat + 0.01] : null;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), mx = (Math.max(...xs) - Math.min(...xs)) * 0.05 + 0.002, my = (Math.max(...ys) - Math.min(...ys)) * 0.05 + 0.002;
    return [Math.min(...xs) - mx, Math.min(...ys) - my, Math.max(...xs) + mx, Math.max(...ys) + my];
  }
  // Imágenes con pocas nubes sobre el campo, agrupadas por día (un día puede tener varias tiras)
  async function imagenes(){
    const b = caja4326(); if(!b) return [];
    const j = await pedir('/query', {
      where: 'cloudcover<' + NUBES_MAX, geometry: { xmin: b[0], ymin: b[1], xmax: b[2], ymax: b[3], spatialReference: { wkid: 4326 } },
      geometryType: 'esriGeometryEnvelope', spatialRel: 'esriSpatialRelIntersects', outFields: 'objectid,acquisitiondate,cloudcover',
      orderByFields: 'acquisitiondate DESC', returnGeometry: false, resultRecordCount: 200
    });
    const dias = {};
    (j.features || []).forEach(f => {
      const a = f.attributes, d = new Date(a.acquisitiondate).toISOString().slice(0, 10);
      (dias[d] = dias[d] || { fecha: d, ids: [], nubes: 0 }).ids.push(a.objectid);
      dias[d].nubes = Math.max(dias[d].nubes, a.cloudcover || 0);
    });
    return Object.values(dias).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  const fijar = ids => ({ mosaicMethod: 'esriMosaicLockRaster', lockRasterIds: ids });
  async function ndviPotrero(l, img){
    const j = await pedir('/computeStatisticsHistograms', {
      geometry: { rings: l.geometry.coordinates, spatialReference: { wkid: 4326 } }, geometryType: 'esriGeometryPolygon',
      renderingRule: { rasterFunction: 'NDVI Raw' }, mosaicRule: fijar(img.ids), pixelSize: { x: 10, y: 10, spatialReference: { wkid: 3857 } }
    });
    const s = j.statistics && j.statistics[0];
    return s && s.count ? { media: s.mean, de: s.standardDeviation, pixeles: s.count } : null;
  }
  async function ndviPunto(p, img){
    const j = await pedir('/identify', {
      geometry: { x: p.lon, y: p.lat, spatialReference: { wkid: 4326 } }, geometryType: 'esriGeometryPoint',
      renderingRule: { rasterFunction: 'NDVI Raw' }, mosaicRule: fijar(img.ids), returnCatalogItems: false, returnGeometry: false
    });
    const v = parseFloat(j.value);
    return isFinite(v) ? v : null;
  }
  function urlImagen(img, b){
    const ancho = Math.min(1400, Math.max(400, Math.round((b[2] - b[0]) * 111000 * Math.cos(b[1] * Math.PI / 180) / 10)));
    const alto = Math.round(ancho * (b[3] - b[1]) / ((b[2] - b[0]) * Math.cos(b[1] * Math.PI / 180)));
    const u = new URL(SERVICIO + '/exportImage');
    Object.entries({ bbox: b.join(','), bboxSR: 4326, imageSR: 4326, size: ancho + ',' + Math.min(1400, alto), format: 'png',
      renderingRule: JSON.stringify({ rasterFunction: 'NDVI Colormap' }), mosaicRule: JSON.stringify(fijar(img.ids)), f: 'image' })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    return u.toString();
  }

  // ---------- Relación kilos / NDVI (recta por mínimos cuadrados) ----------
  function relacion(pares){
    const n = pares.length;
    if(n < MIN_PUNTOS) return { n };
    const mx = pares.reduce((a, p) => a + p.x, 0) / n, my = pares.reduce((a, p) => a + p.y, 0) / n;
    const sxx = pares.reduce((a, p) => a + (p.x - mx) ** 2, 0), sxy = pares.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0), syy = pares.reduce((a, p) => a + (p.y - my) ** 2, 0);
    if(!sxx) return { n };
    const b = sxy / sxx, a = my - b * mx;
    return { n, a, b, r2: syy ? (sxy * sxy) / (sxx * syy) : null, xmin: Math.min(...pares.map(p => p.x)), xmax: Math.max(...pares.map(p => p.x)) };
  }
  function pares(){
    const g = guardado().ndviPuntos || {};
    return puntos().map(p => ({ p, y: msHa(p), v: g[p.id] })).filter(x => x.y != null && x.v && x.v.valor != null).map(x => ({ x: x.v.valor, y: x.y, p: x.p, fechaImg: x.v.fecha }));
  }

  // ---------- Pantalla ----------
  function dibujar(destino){
    caja = destino;
    const e = est();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const g = guardado(), lista = g.ndviImagenes || [], elegida = g.ndviElegida && lista.find(i => i.fecha === g.ndviElegida) || lista[0] || null;
    const res = elegida && g.ndviPotreros && g.ndviPotreros[elegida.fecha] || {};
    const pots = potreros(), rel = relacion(pares());
    const conDato = pots.map(l => ({ l, ha: Number(l.surface || 0), s: res[l.id] })).filter(x => x.s);
    const haT = conDato.reduce((a, x) => a + x.ha, 0), prom = haT ? conDato.reduce((a, x) => a + x.s.media * x.ha, 0) / haT : null;
    const ultimo = id => { const ps = puntos().filter(p => p.lotId === id && msHa(p) != null).sort((a, b) => b.fecha.localeCompare(a.fecha)); if(!ps.length) return null;
      const del = ps.filter(p => p.fecha === ps[0].fecha); return { fecha: ps[0].fecha, kg: del.reduce((a, p) => a + msHa(p), 0) / del.length, n: del.length }; };

    caja.innerHTML = `
      <div class="card">
        <div class="row" style="justify-content:space-between">
          <h2 style="margin:0">NDVI del campo</h2>
          <div class="row">
            <label class="muted" for="ndFecha">Imagen</label>
            <select id="ndFecha" style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font:inherit">${lista.length ? lista.map(i => `<option value="${i.fecha}" ${elegida && i.fecha === elegida.fecha ? 'selected' : ''}>${fTxt(i.fecha)} · nubes ${fmt(i.nubes * 100)}%</option>`).join('') : '<option>Sin buscar</option>'}</select>
            <button type="button" class="secondary" id="ndBuscar">${lista.length ? 'Buscar imágenes nuevas' : 'Buscar imágenes'}</button>
            <button type="button" id="ndCalcular" ${elegida ? '' : 'disabled'}>Calcular NDVI</button>
          </div>
        </div>
        <div id="ndEstado" class="note" style="margin-top:8px">${lista.length ? '' : 'Buscá las imágenes del campo (hace falta internet). Se listan las que tienen menos de ' + fmt(NUBES_MAX * 100) + '% de nubes en los últimos 14 meses.'}</div>
        <div id="ndMapa" style="height:460px;border-radius:10px;border:1px solid var(--border);margin-top:8px"></div>
        <div class="row" style="margin-top:6px;font-size:12px" aria-label="Escala de NDVI">
          <span class="muted">NDVI bajo</span><span style="display:inline-block;width:160px;height:10px;border-radius:5px;background:linear-gradient(90deg,#8c2d04,#e8c66a,#a6d96a,#1a9641,#004d1a)"></span><span class="muted">alto</span>
          <span class="muted" style="margin-left:12px">Imagen Sentinel-2 (Copernicus) servida por Esri. Puntos = muestreos.</span>
        </div>
      </div>

      <div class="card">
        <h2>Potreros en la imagen del ${elegida ? fTxt(elegida.fecha) : '—'}</h2>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Potrero</th><th>Especie</th><th class="der">ha</th><th class="der">NDVI medio</th><th class="der">Variación</th><th class="der">Respecto del campo</th><th class="der">kg MS/ha estimado</th><th>Último muestreo medido</th></tr></thead>
          <tbody>${pots.length ? pots.map(l => {
            const s = res[l.id], u = ultimo(l.id), d = s && prom ? (s.media - prom) / prom * 100 : null;
            const est = s && rel.b != null ? rel.a + rel.b * s.media : null, fuera = est != null && (s.media < rel.xmin || s.media > rel.xmax);
            return `<tr><td>${esc(l.name)}</td><td>${esc(l.cria && l.cria.especie || '—')}</td><td class="der">${fmt(Number(l.surface || 0), 1)}</td>
              <td class="der">${s ? fmt(s.media, 2) : 'Sin calcular'}</td><td class="der">${s ? '± ' + fmt(s.de, 2) : '—'}</td>
              <td class="der">${d == null ? '—' : (d > 0 ? '+' : '') + fmt(d) + '%'}</td>
              <td class="der">${est == null ? '—' : fmt(Math.max(0, est)) + (fuera ? ' <span class="muted" title="NDVI fuera del rango de los puntos medidos">*</span>' : '')}</td>
              <td>${u ? fmt(u.kg) + ' kg MS/ha el ' + fTxt(u.fecha) + ' (' + u.n + ' punto' + (u.n === 1 ? '' : 's') + ')' : 'Sin muestrear'}</td></tr>`; }).join('')
            : '<tr><td colspan="8" class="muted">No hay potreros dibujados en Campo.</td></tr>'}</tbody></table></div>
        <p class="note" style="margin-top:8px">Respecto del campo: diferencia con el NDVI promedio de los potreros (pesado por hectáreas). kg MS/ha estimado: sale de la relación de abajo, no está medido${rel.b != null ? '' : ' (todavía no hay relación)'}. * NDVI fuera del rango de los puntos medidos: la estimación es menos firme.</p>
      </div>

      <div class="card">
        <h2>Relación entre kilos medidos y NDVI en este campo</h2>
        <p class="note">Cada punto de muestreo con peso seco, comparado con el NDVI de la imagen más cercana a su fecha (hasta ${DIAS_PUNTO} días). ${rel.b != null
          ? `Con ${rel.n} puntos: kg MS/ha = ${fmt(rel.a)} ${rel.b >= 0 ? '+' : '−'} ${fmt(Math.abs(rel.b))} × NDVI · r² = ${fmt(rel.r2, 2)} (1 es una relación perfecta; cerca de 0, no hay relación).`
          : `Hacen falta al menos ${MIN_PUNTOS} puntos con peso seco y NDVI (hay ${rel.n}).`}</p>
        <button type="button" class="secondary" id="ndPuntos">Buscar el NDVI de los puntos de muestreo</button>
        <div style="height:260px;margin-top:10px"><canvas id="ndGrafico"></canvas></div>
      </div>`;

    $id('ndFecha').onchange = () => { guardar({ ndviElegida: $id('ndFecha').value }); dibujar(caja); };
    $id('ndBuscar').onclick = buscar;
    $id('ndCalcular').onclick = () => calcular(elegida);
    $id('ndPuntos').onclick = calcularPuntos;
    dibujarMapa(elegida);
    dibujarGrafico(rel);
  }
  const $id = id => document.getElementById(id);
  const estado = t => { const x = $id('ndEstado'); if(x) x.textContent = t; };

  function dibujarMapa(img){
    if(mapa){ mapa.remove(); mapa = null; }
    const b = caja4326(), e = est();
    mapa = L.map('ndMapa').setView(e && e.lat != null ? [e.lat, e.lon] : [-24.78, -65.41], 13);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri' }).addTo(mapa);
    if(b) mapa.fitBounds([[b[1], b[0]], [b[3], b[2]]]);
    if(img && b && navigator.onLine) capaNdvi = L.imageOverlay(urlImagen(img, b), [[b[1], b[0]], [b[3], b[2]]], { opacity: 0.75 }).addTo(mapa);
    potreros().forEach(l => L.geoJSON(l.geometry, { style: { color: '#FFFFFF', weight: 2, fillOpacity: 0 } }).bindTooltip(esc(l.name)).addTo(mapa));
    puntos().forEach(p => { const k = msHa(p);
      L.circleMarker([p.lat, p.lon], { radius: 5, color: '#1F2925', weight: 2, fillColor: '#FFFFFF', fillOpacity: 1 })
        .bindTooltip(fTxt(p.fecha) + (k != null ? ' · ' + fmt(k) + ' kg MS/ha' : ' · sin peso seco')).addTo(mapa); });
  }

  function dibujarGrafico(rel){
    if(grafico) grafico.destroy();
    if(!window.Chart) return;
    const ps = pares(), sets = [{ type: 'scatter', label: 'Puntos medidos', data: ps.map(p => ({ x: p.x, y: Math.round(p.y) })), backgroundColor: '#2B3E50', pointRadius: 5 }];
    if(rel.b != null) sets.push({ type: 'line', label: 'Relación del campo', data: [{ x: rel.xmin, y: rel.a + rel.b * rel.xmin }, { x: rel.xmax, y: rel.a + rel.b * rel.xmax }], borderColor: '#B08D57', borderWidth: 2, pointRadius: 0 });
    grafico = new Chart($id('ndGrafico'), { data: { datasets: sets }, options: { maintainAspectRatio: false, animation: false,
      scales: { x: { type: 'linear', title: { display: true, text: 'NDVI' } }, y: { beginAtZero: true, title: { display: true, text: 'kg MS/ha medidos' } } } } });
  }

  // ---------- Acciones ----------
  async function buscar(){
    if(ocupado) return; ocupado = true;
    estado('Buscando imágenes del campo…');
    try {
      const l = await imagenes();
      guardar({ ndviImagenes: l, ndviElegida: l[0] ? l[0].fecha : null });
      dibujar(caja);
      estado(l.length ? l.length + ' imágenes con pocas nubes. Elegí una y tocá "Calcular NDVI".' : 'No hay imágenes con pocas nubes en los últimos 14 meses.');
    } catch(_) { estado('No se pudo consultar el servicio de imágenes. Revisá la conexión y probá de nuevo.'); }
    ocupado = false;
  }
  async function calcular(img){
    if(ocupado || !img) return; ocupado = true;
    const pots = potreros(), r = {};
    for(let i = 0; i < pots.length; i++){
      estado('Calculando el NDVI de ' + pots[i].name + ' (' + (i + 1) + ' de ' + pots.length + ')…');
      try { const s = await ndviPotrero(pots[i], img); if(s) r[pots[i].id] = s; } catch(_) {}
    }
    const todo = Object.assign({}, guardado().ndviPotreros, { [img.fecha]: r });
    guardar({ ndviPotreros: todo });
    ocupado = false;
    dibujar(caja);
    estado(Object.keys(r).length + ' de ' + pots.length + ' potreros con NDVI en la imagen del ' + fTxt(img.fecha) + '.');
  }
  async function calcularPuntos(){
    if(ocupado) return;
    const imgs = guardado().ndviImagenes || [];
    if(!imgs.length){ estado('Primero buscá las imágenes del campo.'); return; }
    ocupado = true;
    const g = Object.assign({}, guardado().ndviPuntos), ps = puntos().filter(p => msHa(p) != null);
    let ok = 0, sin = 0;
    for(let i = 0; i < ps.length; i++){
      const p = ps[i], t = new Date(p.fecha + 'T00:00:00Z').getTime();
      const cerca = imgs.map(im => ({ im, d: Math.abs(new Date(im.fecha + 'T00:00:00Z').getTime() - t) / dia })).filter(x => x.d <= DIAS_PUNTO).sort((a, b) => a.d - b.d)[0];
      if(!cerca){ sin++; continue; }
      if(g[p.id] && g[p.id].fecha === cerca.im.fecha){ ok++; continue; }
      estado('NDVI del punto ' + (i + 1) + ' de ' + ps.length + '…');
      try { const v = await ndviPunto(p, cerca.im); if(v != null){ g[p.id] = { fecha: cerca.im.fecha, valor: v }; ok++; } else sin++; } catch(_) { sin++; }
    }
    guardar({ ndviPuntos: g });
    ocupado = false;
    dibujar(caja);
    estado(ok + ' puntos con NDVI' + (sin ? '; ' + sin + ' sin imagen a menos de ' + DIAS_PUNTO + ' días de su fecha' : '') + '.');
  }

  // kg MS/ha estimados por NDVI en la última imagen calculada (para Pastoreo rotativo)
  function estimados(){
    const g = guardado(), fechas = Object.keys(g.ndviPotreros || {}).sort().reverse(), rel = relacion(pares());
    if(!fechas.length || rel.b == null) return {};
    const out = {}, r = g.ndviPotreros[fechas[0]];
    Object.entries(r).forEach(([id, s]) => { out[id] = { kg: Math.max(0, rel.a + rel.b * s.media), fecha: fechas[0], n: rel.n }; });
    return out;
  }

  return { dibujar, relacion, estimados };
})();

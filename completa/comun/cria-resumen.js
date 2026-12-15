// ============================================================
// Cría · Forrajes · Resumen (opción A: mapa grande con números al costado).
// Junta lo que calculan las otras pestañas; no agrega datos ni indicaciones.
// ============================================================
const GGResumen = (function(){
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fTxt = s => s ? s.split('-').reverse().join('/') : '—';
  const ORDEN = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5], MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const ESCALA = [[0, '#F3EEDC'], [500, '#D9E3B0'], [1000, '#A9C77E'], [2000, '#6E9F57'], [3000, '#3F7344'], [4500, '#1F4A2E']];
  const color = kg => ESCALA.reduce((c, [v, col]) => kg >= v ? col : c, ESCALA[0][1]);
  let mapa = null, grafico = null;

  function dibujar(caja){
    const e = GG.establecimiento();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const { filas } = GGPastoreo.calcular(), of = GGOferta.calcular(), hoy = new Date().toISOString().slice(0, 10), mes = new Date().getMonth();
    // Un dato por potrero (las franjas comparten el pasto del potrero)
    const pots = {};
    filas.forEach(f => { pots[f.par.pot.id] = pots[f.par.pot.id] || { l: f.par.pot, pasto: f.pasto }; });
    const lista = Object.values(pots);
    const med = lista.filter(p => p.pasto && p.pasto.origen === 'medido'), estm = lista.filter(p => p.pasto && p.pasto.origen !== 'medido');
    const t = ps => ps.reduce((a, p) => a + p.pasto.kg * Number(p.l.surface || 0), 0) / 1000;
    const sinDato = lista.filter(p => !p.pasto);
    const campo = GG.leer(CLAVES.CAMPO) || {}, muestras = (campo.muestreos || []).filter(m => m.establishmentId === e.id).map(m => m.fecha).sort();
    const g = (GG.leer(CLAVES.CRIA_FORRAJES) || {})[e.id] || {}, imgs = Object.keys(g.ndviPotreros || {}).sort();

    caja.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px;align-items:start">
        <div class="card" style="margin:0">
          <h2>Pasto en el campo</h2>
          <div id="reMapa" style="height:520px;border-radius:10px;border:1px solid var(--border)"></div>
          <div class="row" style="margin-top:6px;font-size:12px;flex-wrap:wrap;gap:6px">
            <span class="muted">kg MS/ha:</span>${ESCALA.map(([v, c], i) => `<span style="display:inline-flex;align-items:center;gap:4px"><span style="width:14px;height:10px;background:${c};border:1px solid #888;display:inline-block"></span>${i < ESCALA.length - 1 ? fmt(v) + '–' + fmt(ESCALA[i + 1][0]) : 'más de ' + fmt(v)}</span>`).join('')}
            <span style="display:inline-flex;align-items:center;gap:4px"><span style="width:14px;height:10px;border:1px dashed #fff;background:repeating-linear-gradient(45deg,#777 0 2px,transparent 2px 5px);display:inline-block"></span>sin dato</span>
          </div>
        </div>
        <div>
          <div class="dato" style="margin-bottom:10px"><span>Pasto total</span><b>${med.length || estm.length ? fmt(t(med) + t(estm)) + ' t MS' : 'Sin dato'}</b>
            <small>${fmt(t(med))} t medidas · ${fmt(t(estm))} t estimadas por NDVI${sinDato.length ? ' · ' + sinDato.length + ' potrero' + (sinDato.length === 1 ? '' : 's') + ' sin dato' : ''}</small></div>
          <div class="dato" style="margin-bottom:10px"><span>Oferta de ${MESES[mes].toLowerCase()}</span><b>${fmt(of.oferta[mes])} raciones</b>
            <small>Alcanza para ${fmt(of.oferta[mes] / new Date(new Date().getFullYear(), mes + 1, 0).getDate())} EV ese mes · ${fmt(of.haConDato, 1)} de ${fmt(of.haTotal, 1)} ha con raciones</small></div>
          <div class="dato"><span>Últimos datos</span><b style="font-size:15px">Muestreo: ${fTxt(muestras[muestras.length - 1])}</b><small>Imagen NDVI calculada: ${fTxt(imgs[imgs.length - 1])}</small></div>
        </div>
      </div>
      <div class="card" style="margin-top:16px">
        <h2>Oferta forrajera del año (raciones)</h2>
        <div style="height:220px"><canvas id="reGrafico"></canvas></div>
        <p class="note">El detalle está en "Oferta forrajera". La demanda de la hacienda y el balance están en el módulo Balance.</p>
      </div>`;

    if(mapa){ mapa.remove(); mapa = null; }
    mapa = L.map('reMapa').setView(e.lat != null ? [e.lat, e.lon] : [-24.78, -65.41], 13);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri' }).addTo(mapa);
    const capas = [];
    lista.filter(p => p.l.geometry).forEach(p => {
      const estilo = p.pasto ? { color: '#FFFFFF', weight: 2, fillColor: color(p.pasto.kg), fillOpacity: 0.75 } : { color: '#FFFFFF', weight: 2, dashArray: '6 4', fillColor: '#777', fillOpacity: 0.35 };
      const c = L.geoJSON(p.l.geometry, { style: estilo }).addTo(mapa);
      c.bindTooltip(`<b>${esc(p.l.name)}</b><br>${p.pasto ? fmt(p.pasto.kg) + ' kg MS/ha · ' + (p.pasto.origen === 'medido' ? 'medido' : 'estimado NDVI') + ' ' + fTxt(p.pasto.fecha) : 'Sin dato'}`);
      capas.push(c);
    });
    if(capas.length) mapa.fitBounds(L.featureGroup(capas).getBounds(), { padding: [20, 20] });

    if(grafico) grafico.destroy();
    if(window.Chart) grafico = new Chart(document.getElementById('reGrafico'), {
      data: { labels: ORDEN.map(m => MESES[m]), datasets: [
        { type: 'bar', label: 'Oferta', data: ORDEN.map(m => Math.round(of.oferta[m])), backgroundColor: '#7F98AD', order: 2 }] },
      options: { maintainAspectRatio: false, animation: false, scales: { y: { beginAtZero: true } } } });
  }
  return { dibujar };
})();

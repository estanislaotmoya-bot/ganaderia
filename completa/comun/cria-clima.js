// ============================================================
// Cría · Clima · Grados día por especie.
// Temperaturas diarias del punto del campo (Open-Meteo: archivo histórico + pronóstico ya guardado en Clima).
// Grados día de un día = máximo entre 0 y ((T máx + T mín) / 2 − temperatura base de la especie).
// La temperatura base sale de la base de especies (Forrajes). Solo dato y referencia.
// ============================================================
(function(){
  if(!GG.esCria()) return;
  const MESES = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];
  const AÑO_INI = 2015, AÑO_FIN = 2024; // años completos para el promedio
  const dia = 864e5, iso = d => d.toISOString().slice(0, 10), fecha = s => new Date(s + 'T00:00:00Z');
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const fTxt = s => s.split('-').reverse().join('/');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let grafico = null;

  // ---------- Temperaturas: se guardan por campo para poder ver sin internet ----------
  function guardadas(est){
    const t = (GG.leer(CLAVES.CRIA_TEMPERATURAS) || {})[est.id];
    return t && t.lat === est.lat && t.lon === est.lon ? t : null;
  }
  async function traer(est){
    const hasta = iso(new Date(Date.now() - 6 * dia)); // el archivo llega hasta unos días atrás
    const url = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + est.lat + '&longitude=' + est.lon +
      '&start_date=' + AÑO_INI + '-01-01&end_date=' + hasta + '&daily=temperature_2m_max,temperature_2m_min&timezone=auto';
    const r = await fetch(url);
    if(!r.ok) throw new Error('archivo');
    const j = await r.json(), d = j.daily;
    const t = { lat: est.lat, lon: est.lon, desde: d.time[0], hasta: d.time[d.time.length - 1], consultado: iso(new Date()),
      tx: d.temperature_2m_max.map(v => v == null ? null : Math.round(v * 10) / 10),
      tn: d.temperature_2m_min.map(v => v == null ? null : Math.round(v * 10) / 10) };
    const todo = GG.leer(CLAVES.CRIA_TEMPERATURAS) || {};
    todo[est.id] = t;
    localStorage.setItem(CLAVES.CRIA_TEMPERATURAS, JSON.stringify(todo));
    return t;
  }
  // Días reales (archivo) y días del pronóstico de Clima que siguen después
  function dias(t, est){
    const out = new Map(), d0 = fecha(t.desde).getTime();
    t.tx.forEach((x, i) => { if(x != null && t.tn[i] != null) out.set(iso(new Date(d0 + i * dia)), { tx: x, tn: t.tn[i], pron: false }); });
    const p = (GG.leer(CLAVES.CLIMA) || {}).ultimoPronostico, pd = p && p.diario;
    if(pd && Array.isArray(pd.time) && (!p.estId || p.estId === est.id)){
      pd.time.forEach((f, i) => {
        const x = pd.temperature_2m_max && pd.temperature_2m_max[i], n = pd.temperature_2m_min && pd.temperature_2m_min[i];
        if(!out.has(f) && x != null && n != null) out.set(f, { tx: Number(x), tn: Number(n), pron: f > iso(new Date()) });
      });
    }
    return out;
  }
  const gd = (d, tb) => Math.max(0, (d.tx + d.tn) / 2 - tb);

  // ---------- Cuentas de una campaña (julio a junio) ----------
  function cuentas(serie, tb){
    const visita = GG.fechaVisita(), y = Number(visita.slice(0, 4)), m = Number(visita.slice(5, 7));
    const ini = (m >= 7 ? y : y - 1) + '-07-01';
    const camp = Array(12).fill(0), campPron = Array(12).fill(0), diasMes = Array(12).fill(0);
    let ultimoReal = null, acum = 0;
    const curva = [];
    for(let f = fecha(ini).getTime(), k = 0; k < 366; f += dia, k++){
      const s = iso(new Date(f)), d = serie.get(s);
      if(s.slice(5) === '07-01' && k > 0) break;
      const mi = (Number(s.slice(5, 7)) + 5) % 12;
      if(d){
        const v = gd(d, tb);
        if(d.pron) campPron[mi] += v; else { camp[mi] += v; diasMes[mi]++; ultimoReal = s; acum += v; }
        curva.push({ s, acum: d.pron ? null : acum });
      } else curva.push({ s, acum: null });
    }
    // Promedio de los años completos, mes a mes y acumulado día a día de campaña
    const prom = Array(12).fill(0), promCurva = [];
    let campañas = 0;
    for(let a = AÑO_INI; a < AÑO_FIN; a++){
      let ac = 0, ok = true;
      const c = [];
      for(let f = fecha(a + '-07-01').getTime(); iso(new Date(f)) < (a + 1) + '-07-01'; f += dia){
        const s = iso(new Date(f)), d = serie.get(s);
        if(!d || d.pron){ ok = false; break; }
        const v = gd(d, tb);
        ac += v; c.push(ac);
      }
      if(!ok) continue;
      campañas++;
      c.forEach((v, i) => { promCurva[i] = (promCurva[i] || 0) + v; });
      for(let f = fecha(a + '-07-01').getTime(); iso(new Date(f)) < (a + 1) + '-07-01'; f += dia){
        const s = iso(new Date(f));
        prom[(Number(s.slice(5, 7)) + 5) % 12] += gd(serie.get(s), tb);
      }
    }
    const promMes = prom.map(v => campañas ? v / campañas : null);
    const pc = promCurva.map(v => campañas ? v / campañas : null);
    const idx = ultimoReal ? Math.round((fecha(ultimoReal) - fecha(ini)) / dia) : -1;
    const promAFecha = idx >= 0 ? pc[Math.min(idx, pc.length - 1)] : null;
    return { ini, camp, campPron, diasMes, ultimoReal, acum, curva, promMes, pc, promAFecha, campañas };
  }

  // ---------- Pantalla ----------
  function especiesDelCampo(est){
    const campo = GG.leer(CLAVES.CAMPO) || {};
    const usadas = new Set((campo.lots || []).filter(l => l.establishmentId === est.id && l.cria && l.cria.especie).map(l => l.cria.especie));
    const base = GGEspecies.lista();
    const del = base.filter(e => usadas.has(e.nombre));
    return { lista: del.length ? del : base, propias: !!del.length };
  }

  function armar(){
    const sec = document.getElementById('graficos');
    if(!sec || document.getElementById('gdCaja')) return;
    const caja = document.createElement('div');
    caja.className = 'card'; caja.id = 'gdCaja'; caja.style.marginTop = '16px';
    caja.innerHTML = '<h2>Grados día por especie</h2><div id="gdCuerpo" class="note">Preparando…</div>';
    sec.append(caja);
    mostrar();
  }

  async function mostrar(forzar){
    const cuerpo = document.getElementById('gdCuerpo'), est = GG.establecimiento();
    if(!est || est.lat == null){ cuerpo.innerHTML = 'Falta el lugar del campo: marcalo en Campo con el pin del mapa.'; return; }
    let t = guardadas(est), aviso = '';
    const vieja = !t || (Date.now() - fecha(t.consultado)) > 3 * dia;
    if(vieja || forzar){
      cuerpo.textContent = 'Buscando las temperaturas del campo desde ' + AÑO_INI + '…';
      try { t = await traer(est); }
      catch(_){ aviso = t ? 'Sin conexión: se muestran las temperaturas guardadas el ' + fTxt(t.consultado) + '.' : ''; }
    }
    if(!t){ cuerpo.innerHTML = 'No se pudieron traer las temperaturas (hace falta internet la primera vez). <button type="button" class="secondary" id="gdReintentar">Reintentar</button>';
      document.getElementById('gdReintentar').onclick = () => mostrar(true); return; }
    dibujar(est, dias(t, est), t, aviso);
  }

  function dibujar(est, serie, t, aviso){
    const cuerpo = document.getElementById('gdCuerpo'), { lista, propias } = especiesDelCampo(est);
    const elegida = cuerpo.dataset.especie && lista.some(e => e.nombre === cuerpo.dataset.especie) ? cuerpo.dataset.especie : lista[0].nombre;
    const filas = lista.map(e => ({ e, c: cuentas(serie, Number(e.tbase)) }));
    const sel = filas.find(f => f.e.nombre === elegida), c = sel.c;
    const dif = c.promAFecha ? (c.acum - c.promAFecha) / c.promAFecha * 100 : null;
    const campTxt = c.ini.slice(0, 4) + '/' + String(Number(c.ini.slice(0, 4)) + 1).slice(2);

    cuerpo.innerHTML = `
      <p class="note">${propias ? 'Especies cargadas en los potreros de este campo.' : 'Todavía no hay especies cargadas en los potreros: se muestran todas las de la base.'}
        Temperatura base de cada especie: base de especies, en Forrajes.</p>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="text-align:left;color:var(--text-muted)"><th style="padding:6px">Especie</th><th style="text-align:right">T base</th>
          <th style="text-align:right">Campaña ${campTxt} al ${c.ultimoReal ? fTxt(c.ultimoReal) : '—'}</th><th style="text-align:right">Promedio a la misma fecha</th><th style="text-align:right">Diferencia</th><th>Fuente de la T base</th></tr></thead>
        <tbody>${filas.map(({ e, c: k }) => {
          const d = k.promAFecha ? (k.acum - k.promAFecha) / k.promAFecha * 100 : null;
          return `<tr style="border-top:1px solid var(--border);cursor:pointer${e.nombre === elegida ? ';background:var(--bg-alt)' : ''}" data-esp="${esc(e.nombre)}">
            <td style="padding:6px"><b>${esc(e.nombre)}</b></td><td style="text-align:right">${fmt(Number(e.tbase), 1)} °C</td>
            <td style="text-align:right">${fmt(k.acum)} °C·día</td><td style="text-align:right">${fmt(k.promAFecha)} °C·día</td>
            <td style="text-align:right">${d == null ? '—' : (d > 0 ? '+' : '') + fmt(d) + '%'}</td><td class="muted">${esc(e.fuente || '—')}</td></tr>`; }).join('')}</tbody></table></div>

      <h3 style="margin:18px 0 6px;font-size:14px">${esc(elegida)}: mes a mes (°C·día)</h3>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="color:var(--text-muted)"><th style="padding:6px;text-align:left"></th>${MESES.map(m => `<th style="text-align:right">${m}</th>`).join('')}</tr></thead>
        <tbody>
          <tr style="border-top:1px solid var(--border)"><td style="padding:6px">Campaña ${campTxt}</td>${c.camp.map((v, i) => {
            const completo = !c.ultimoReal || i !== (Number(c.ultimoReal.slice(5, 7)) + 5) % 12;
            return `<td style="text-align:right">${c.diasMes[i] ? fmt(v) + (completo ? '' : '<span class="muted">*</span>') : '—'}</td>`; }).join('')}</tr>
          <tr style="border-top:1px solid var(--border)"><td style="padding:6px">Pronóstico</td>${c.campPron.map(v => `<td style="text-align:right" class="muted">${v ? fmt(v) : ''}</td>`).join('')}</tr>
          <tr style="border-top:1px solid var(--border)"><td style="padding:6px">Promedio ${AÑO_INI}–${AÑO_FIN}</td>${c.promMes.map(v => `<td style="text-align:right">${fmt(v)}</td>`).join('')}</tr>
        </tbody></table></div>
      <p class="note" style="margin-top:6px">* Mes incompleto: llega hasta el último día con dato. Diferencia de la campaña: ${dif == null ? '—' : (dif > 0 ? '+' : '') + fmt(dif) + '%'} respecto del promedio a la misma fecha (${c.campañas} campañas completas).</p>
      <div style="height:240px;margin-top:10px"><canvas id="gdGrafico"></canvas></div>
      <p class="note" style="margin-top:8px">Temperaturas del aire a 2 m en el punto del campo (Open-Meteo, reanálisis), del ${fTxt(t.desde)} al ${fTxt(t.hasta)}, más el pronóstico guardado en Clima.
        Grados día de cada día = (T máx + T mín) / 2 − T base, y 0 si da negativo. ${aviso ? '<b>' + esc(aviso) + '</b>' : ''}
        <button type="button" class="secondary" id="gdActualizar" style="margin-left:6px">Actualizar temperaturas</button></p>`;
    cuerpo.dataset.especie = elegida;
    cuerpo.querySelectorAll('[data-esp]').forEach(tr => { tr.onclick = () => { cuerpo.dataset.especie = tr.dataset.esp; dibujar(est, serie, t, aviso); }; });
    document.getElementById('gdActualizar').onclick = () => mostrar(true);

    if(grafico) grafico.destroy();
    if(window.Chart){
      const etiquetas = c.pc.map((_, i) => { const d = new Date(fecha(c.ini).getTime() + i * dia); return d.getUTCDate() === 1 ? MESES[(d.getUTCMonth() + 6) % 12] : ''; });
      grafico = new Chart(document.getElementById('gdGrafico'), {
        type: 'line',
        data: { labels: etiquetas, datasets: [
          { label: 'Campaña ' + campTxt, data: c.curva.map(x => x.acum), borderColor: '#2B3E50', backgroundColor: '#2B3E50', pointRadius: 0, borderWidth: 2, spanGaps: false },
          { label: 'Promedio ' + AÑO_INI + '–' + AÑO_FIN, data: c.pc, borderColor: '#9AA5AE', backgroundColor: '#9AA5AE', pointRadius: 0, borderWidth: 2, borderDash: [5, 4] }
        ] },
        options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
          scales: { x: { ticks: { autoSkip: false, maxRotation: 0 }, grid: { display: false } }, y: { title: { display: true, text: '°C·día acumulados' } } },
          plugins: { tooltip: { callbacks: { title: it => fTxt(iso(new Date(fecha(c.ini).getTime() + it[0].dataIndex * dia))) } } } }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', armar);
})();

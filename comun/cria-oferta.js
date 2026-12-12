// ============================================================
// Cría · Forrajes · Oferta y bache, por raciones y equivalente vaca (Holgado y Ortega 2017, INTA Salta).
// 1 EV = 18,545 Mcal EM/día. 1 ración = lo que come 1 EV en un día. 1 EV pide 365 raciones al año.
// Oferta: hectáreas de cada potrero × raciones/ha del mes de su especie (base de especies).
// Demanda: cabezas de cada categoría × EV/cab del mes × días del mes.
// Solo dato y referencia: muestra dónde falta o sobra, no qué hacer.
// ============================================================
const GGOferta = (function(){
  const ORDEN = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5]; // se muestra de julio a junio
  const DIAS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const FUENTE_EV = 'Holgado y Ortega 2017, cuadro 6 (parición oct-dic, destete en abril)';
  // EV por cabeza en cada mes, de enero a diciembre
  const CATEGORIAS = [
    { id: 'vacas', nombre: 'Vacas (con su ternero al pie)', ev: [1.13, 1.17, 1.25, 1.3, 0.75, 0.75, 0.8, 0.85, 0.9, 1, 1.03, 1.07] },
    { id: 'vaq1',  nombre: 'Vaquillonas de 7 a 19 meses',   ev: [0.69, 0.71, 0.73, 0.78, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.65, 0.67] },
    { id: 'vaq2',  nombre: 'Vaquillonas de 19 a 31 meses',  ev: [0.86, 0.87, 0.89, 0.92, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.82, 0.83] },
    { id: 'toros', nombre: 'Toros',                         ev: Array(12).fill(1.2) }
  ];
  const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let grafico = null;

  // Lo de cada campo (hacienda cargada para el balance)
  function delCampo(){
    const est = GG.establecimiento(), todo = GG.leer(CLAVES.CRIA_FORRAJES) || {};
    return (est && todo[est.id]) || {};
  }
  function guardarCampo(d){
    const est = GG.establecimiento(); if(!est) return;
    const todo = GG.leer(CLAVES.CRIA_FORRAJES) || {};
    todo[est.id] = d;
    localStorage.setItem(CLAVES.CRIA_FORRAJES, JSON.stringify(todo));
  }
  function potreros(){
    const est = GG.establecimiento(), campo = GG.leer(CLAVES.CAMPO) || {};
    if(!est) return [];
    return (campo.lots || []).filter(l => l.establishmentId === est.id && (l.tipo || 'lote') === 'lote' && !/agr[ií]cola|infraestructura/i.test(l.categoria || ''));
  }

  // Aprovechamiento del pasto crecido (%): cobertura 70% × eficiencia de uso 60% = 42%, planilla El Quebrachal 2022
  const APROV = 42, FUENTE_APROV = 'cobertura 70% × eficiencia de uso 60%, Planificación Forrajera El Quebrachal 2022 (cátedra)';
  const aprov = () => { const v = Number(delCampo().aprov); return v > 0 && v <= 100 ? v : APROV; };
  function calcular(){
    const pots = potreros().map(l => {
      const esp = l.cria && l.cria.especie ? GGEspecies.buscar(l.cria.especie) : null, ha = Number(l.surface || 0);
      const uso = l.cria && l.cria.uso === 'diferido' ? 'diferido' : 'directo', x = GGEspecies.racionesHa(esp, uso, aprov() / 100), ok = !!x;
      return { l, ha, esp, ok, uso, metodo: x && x.metodo, fuente: x && x.fuente, rac: ok ? x.rac.map(v => v * ha) : null };
    });
    const oferta = Array(12).fill(0);
    pots.filter(p => p.ok).forEach(p => p.rac.forEach((v, m) => { oferta[m] += v; }));
    const rod = typeof GGRodeo !== 'undefined' ? GGRodeo.existencias() : null;
    const hac = rod || delCampo().hacienda || {};
    const demanda = Array(12).fill(0);
    // Vacas: requerimientos NASEM (pantalla Requerimientos) cuando hay Rodeo; si no, EV del cuadro 6
    const rq = rod && typeof GGReq !== 'undefined' ? GGReq.racionesVacas() : null;
    CATEGORIAS.forEach(c => {
      if(c.id === 'vacas' && rq){ rq.forEach((r, m) => { demanda[m] += r * DIAS[m]; }); return; }
      const n = Number(hac[c.id]) || 0; c.ev.forEach((ev, m) => { demanda[m] += n * ev * DIAS[m]; });
    });
    const extra = Number(hac.otrosEV) || 0;
    if(extra) demanda.forEach((_, m) => { demanda[m] += extra * DIAS[m]; });
    const total = oferta.reduce((a, b) => a + b, 0), pedido = demanda.reduce((a, b) => a + b, 0);
    return { pots, oferta, demanda, total, pedido, hac, deRodeo: !!rod, vacasNasem: !!rq, haTotal: pots.reduce((a, p) => a + p.ha, 0), haConDato: pots.filter(p => p.ok).reduce((a, p) => a + p.ha, 0) };
  }

  // modo "oferta" (Forrajes): solo el pasto. modo "balance" (Balance): oferta contra demanda y hacienda.
  function dibujar(caja, modo){
    const est = GG.establecimiento();
    if(!est){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const r = calcular(), M = GGEspecies.MESES;
    const sinDato = r.pots.filter(p => !p.ok);
    const balance = r.oferta.map((o, m) => o - r.demanda[m]);
    const bal = modo === 'balance', hayHacienda = bal && r.pedido > 0;

    caja.innerHTML = `
      <div class="card">
        <h2>${bal ? 'Balance forrajero en raciones' : 'Oferta forrajera en raciones'}</h2>
        <p class="note">1 ración = lo que come 1 equivalente vaca (EV) en un día (18,5 Mcal EM). Método de Holgado y Ortega (INTA, 2017). Con crecimiento y digestibilidad en la base: raciones = kg MS crecidos × aprovechamiento × EM ÷ 18,5. Potreros diferidos: lo crecido en el año se ofrece repartido de junio a octubre.</p>
        ${bal ? '' : `<div class="row" style="margin:6px 0 10px"><label class="muted">Aprovechamiento del pasto crecido (%) <input id="ofAprov" inputmode="decimal" style="width:70px" value="${aprov()}"></label> <span class="muted" style="font-size:12px">De partida ${APROV}%: ${FUENTE_APROV}. Solo cuenta para especies con crecimiento en la base.</span></div>`}
        <div class="resumen">
          <div class="dato"><span>Superficie de potreros</span><b>${fmt(r.haTotal, 1)} ha</b><small>${fmt(r.haConDato, 1)} ha con datos en la base</small></div>
          <div class="dato"><span>Oferta del año</span><b>${fmt(r.total)} raciones</b><small>${r.haConDato ? fmt(r.total / r.haConDato) + ' raciones/ha con dato' : ''}</small></div>
          <div class="dato"><span>Alcanza para</span><b>${fmt(r.total / 365)} EV</b><small>${r.haConDato ? fmt(r.total / 365 / r.haConDato, 2) + ' EV/ha con dato' : ''}</small></div>
          ${bal ? `          <div class="dato"><span>Pide la hacienda</span><b>${hayHacienda ? fmt(r.pedido) + ' raciones' : 'Sin cargar'}</b><small>${hayHacienda ? fmt(r.pedido / 365) + ' EV promedio' : 'Cargala en Rodeo'}</small></div>
` : ''}
        </div>
        ${sinDato.length ? `<div class="aviso">Sin crecimiento ni raciones en la base, no entran en la oferta: ${sinDato.map(p => esc(p.l.name) + ' (' + (p.l.cria && p.l.cria.especie ? esc(p.l.cria.especie) : 'sin especie') + ', ' + fmt(p.ha, 1) + ' ha)').join(', ')}. Las especies se cargan en Campo, Potreros y muestreo; el crecimiento o las raciones, en Forrajes, Base de especies.</div>` : ''}
        <div style="height:260px;margin-top:14px"><canvas id="ofGrafico"></canvas></div>
        <div style="overflow-x:auto;margin-top:12px"><table>
          <thead><tr><th></th>${ORDEN.map(m => `<th class="der">${M[m]}</th>`).join('')}<th class="der">Año</th></tr></thead>
          <tbody>
            <tr><td>Oferta (raciones)</td>${ORDEN.map(m => `<td class="der">${fmt(r.oferta[m])}</td>`).join('')}<td class="der"><b>${fmt(r.total)}</b></td></tr>
${bal ? `            <tr><td>Demanda (raciones)</td>${ORDEN.map(m => `<td class="der">${hayHacienda ? fmt(r.demanda[m]) : '—'}</td>`).join('')}<td class="der"><b>${hayHacienda ? fmt(r.pedido) : '—'}</b></td></tr>
            <tr><td>Diferencia</td>${ORDEN.map(m => `<td class="der" style="${hayHacienda && balance[m] < 0 ? 'color:var(--danger);font-weight:600' : ''}">${hayHacienda ? fmt(balance[m]) : '—'}</td>`).join('')}<td class="der"><b>${hayHacienda ? fmt(r.total - r.pedido) : '—'}</b></td></tr>
` : ''}          </tbody></table></div>
        ${hayHacienda ? `<p class="note" style="margin-top:8px">Meses con diferencia negativa (más demanda que oferta): ${ORDEN.filter(m => balance[m] < 0).map(m => M[m]).join(', ') || 'ninguno'}.
          La diferencia del año no cubre los meses en falta: el pasto de un mes no pasa solo al siguiente.</p>` : ''}
      </div>

${bal ? `      <div class="card">
        <h2>Hacienda para el balance</h2>
        <p class="note">Cabezas de cada categoría. ${r.vacasNasem ? 'Vacas: requerimientos NASEM 2016 de la pantalla Requerimientos (cabeza, cuerpo y cola); los EV de la fila de vacas no se usan. Las demás categorías: ' : ''}EV por cabeza mes a mes: ${FUENTE_EV}. ${r.deRodeo ? '<b>Sale de Rodeo, Existencias</b>' + (r.hac.fecha ? ' (conteo del ' + r.hac.fecha.split('-').reverse().join('/') + ')' : '') + ': se cambia allá.' : 'Todavía no hay existencias en Rodeo: cargalas allá, o acá de forma provisoria.'}</p>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Categoría</th><th class="der">Cabezas</th>${ORDEN.map(m => `<th class="der">${M[m]}</th>`).join('')}<th class="der">EV/cab año</th></tr></thead>
          <tbody>${CATEGORIAS.map(c => `<tr><td>${c.nombre}</td>
            <td class="der"><input ${r.deRodeo ? 'disabled ' : ''}data-cat="${c.id}" inputmode="numeric" value="${esc(r.hac[c.id] ?? '')}" style="width:80px;text-align:right"></td>
            ${ORDEN.map(m => `<td class="der muted">${fmt(c.ev[m], 2)}</td>`).join('')}
            <td class="der">${fmt(c.ev.reduce((a, b) => a + b, 0) / 12, 2)}</td></tr>`).join('')}
            <tr><td>Otros (en EV, todo el año)</td><td class="der"><input ${r.deRodeo ? 'disabled ' : ''}data-cat="otrosEV" inputmode="decimal" value="${esc(r.hac.otrosEV ?? '')}" style="width:80px;text-align:right"></td><td colspan="13" class="muted">Por ejemplo caballos o novillos, ya pasados a EV.</td></tr>
          </tbody></table></div>
      </div>

` : ''}${bal ? '' : `      <div class="card">
        <h2>Oferta por potrero</h2>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Potrero</th><th>Especie</th><th class="der">ha</th>${ORDEN.map(m => `<th class="der">${M[m]}</th>`).join('')}<th class="der">Año</th><th>Cómo se calcula</th></tr></thead>
          <tbody>${r.pots.length ? r.pots.map(p => `<tr><td>${esc(p.l.name)}</td><td>${esc(p.l.cria && p.l.cria.especie || 'Sin especie')}${p.uso === 'diferido' ? ' <span class="muted">(diferido)</span>' : ''}</td><td class="der">${fmt(p.ha, 1)}</td>
            ${ORDEN.map(m => `<td class="der">${p.ok ? fmt(p.rac[m]) : '—'}</td>`).join('')}
            <td class="der">${p.ok ? fmt(p.rac.reduce((a, b) => a + b, 0)) : 'Sin dato'}</td><td class="muted">${p.ok ? esc(p.fuente) : ''}</td></tr>`).join('')
            : `<tr><td colspan="17" class="muted">Todavía no hay potreros: se dibujan en Campo.</td></tr>`}</tbody></table></div>
      </div>`}`;

    const ia = document.getElementById('ofAprov');
    if(ia) ia.onchange = () => { const v = parseFloat(ia.value.replace(',', '.')); if(!(v > 0 && v <= 100)) { ia.value = aprov(); return; } const d = delCampo(); d.aprov = v; guardarCampo(d); dibujar(caja, modo); };
    caja.querySelectorAll('[data-cat]').forEach(i => { i.onchange = () => {
      const d = delCampo(), v = parseFloat(i.value.replace(',', '.'));
      d.hacienda = Object.assign({}, d.hacienda, { [i.dataset.cat]: isFinite(v) && v >= 0 ? v : '' });
      guardarCampo(d); dibujar(caja, modo);
    }; });

    if(grafico) grafico.destroy();
    if(window.Chart){
      grafico = new Chart(document.getElementById('ofGrafico'), {
        data: { labels: ORDEN.map(m => M[m]), datasets: [
          { type: 'bar', label: 'Oferta (raciones)', data: ORDEN.map(m => Math.round(r.oferta[m])), backgroundColor: '#7F98AD', borderRadius: 3, order: 2 },
          ...(hayHacienda ? [{ type: 'line', label: 'Demanda (raciones)', data: ORDEN.map(m => Math.round(r.demanda[m])), borderColor: '#B08D57', backgroundColor: '#B08D57', borderWidth: 2, pointRadius: 3, order: 1 }] : [])
        ] },
        options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true, title: { display: true, text: 'raciones por mes' } } } }
      });
    }
  }

  return { CATEGORIAS, calcular, dibujar };
})();

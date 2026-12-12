// ============================================================
// Cría · Requerimientos de energía de la vaca (NASEM 2016), como en la clase
// "Requerimientos de un rodeo de cría", Manejo de Sistemas Ganaderos, UNSa 2026.
// - Mantenimiento ENm = 0,077 × peso^0,75.
// - Lactancia: ENm por mes desde el parto (curva de la clase, pico 5 L), escalada al pico cargado; termina al destete.
// - Gestación: ENm por mes antes del parto (tabla de la clase, ternero de 30 kg).
// - EM = ENm ÷ km; km según la EM del pasto del mes (fórmula NASEM/NRC). 1 ración = 18,545 Mcal EM.
// Cabeza, cuerpo y cola: fechas de parto desde Rodeo (inicio del servicio + 283 días, ciclos de 21).
// Vaquillonas y toros: por ahora con los EV de Holgado y Ortega 2017.
// ============================================================
const GGReq = (function(){
  const FUENTE = 'NASEM 2016, según "Requerimientos de un rodeo de cría" (Manejo de Sistemas Ganaderos, UNSa 2026)';
  const LECHE_ENM = [3.12, 3.76, 3.40, 2.73, 2.06, 1.49, 1.05, 0.72];   // mes 1 a 8 de lactancia, pico 5 L
  const LECHE_L = [4.1, 5.0, 4.5, 3.6, 2.7, 2.0, 1.4, 1.0];
  const GEST_ENM = [3.46, 2.19, 1.31, 0.73, 0.44, 0.22, 0.11, 0.05, 0.02]; // último mes antes del parto, anteúltimo, ...
  const EM_CLASE = [2.16, 2.16, 1.98, 1.98, 1.98, 1.80, 1.80, 1.80, 1.80, 1.80, 1.80, 2.16]; // ene a dic: gatton 60/55/50% DMS × 3,608
  const POR_DEFECTO = { peso: 400, pico: 5, em: EM_CLASE.slice() };
  const MCAL_EV = 18.545, MES = 30.4375, dia = 864e5;
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const ORDEN = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];
  const DIAS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const fmt = (n, d = 1) => n == null || !isFinite(n) ? '—' : n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const km = em => (1.37 * em - 0.138 * em * em + 0.0105 * em ** 3 - 1.12) / em;
  let grafico = null, caja = null;

  // ---------- Datos ----------
  function todo(){ return GG.leer(CLAVES.CRIA_RODEO) || {}; }
  function delCampo(){ const e = GG.establecimiento(); return (e && todo()[e.id]) || {}; }
  // EM del pasto de cada mes a partir de la base de especies: promedio de los potreros del campo
  // pesado por hectáreas (DMS de su especie × 3,608). Meses sin dato en la base: valor de la clase.
  function emBase(){
    if(typeof GGEspecies === 'undefined') return null;
    const est = GG.establecimiento(), campo = GG.leer(CLAVES.CAMPO) || {};
    if(!est) return null;
    const pots = (campo.lots || []).filter(l => l.establishmentId === est.id && (l.tipo || 'lote') === 'lote' && !/agr[ií]cola|infraestructura/i.test(l.categoria || ''));
    const ha = Array(12).fill(0), suma = Array(12).fill(0), usadas = new Set(), sin = new Set();
    pots.forEach(l => {
      const e = l.cria && l.cria.especie ? GGEspecies.buscar(l.cria.especie) : null, s = Number(l.surface || 0);
      const d = e && e.mensual && e.mensual.dms;
      if(!s) return;
      if(!d){ sin.add(l.cria && l.cria.especie || 'sin especie'); return; }
      d.v.forEach((v, m) => { if(v != null){ ha[m] += s; suma[m] += s * GGEspecies.em(v); } });
      usadas.add(e.nombre);
    });
    if(!usadas.size) return null;
    return { em: suma.map((x, m) => ha[m] ? Math.round(x / ha[m] * 100) / 100 : EM_CLASE[m]), especies: [...usadas], sin: [...sin] };
  }
  function ajustes(){
    const r = delCampo().req || {}, b = emBase(), manual = r.emManual && Array.isArray(r.em) && r.em.length === 12;
    return { peso: r.peso ?? POR_DEFECTO.peso, pico: r.pico ?? POR_DEFECTO.pico, em: manual ? r.em : b ? b.em : EM_CLASE.slice(),
      emManual: !!manual, base: b };
  }
  function guardarAjustes(a){
    const e = GG.establecimiento(); if(!e) return;
    const t = todo(), r = { peso: a.peso, pico: a.pico }; if(a.emManual){ r.em = a.em; r.emManual = true; } t[e.id] = Object.assign({}, t[e.id], { req: r });
    localStorage.setItem(CLAVES.CRIA_RODEO, JSON.stringify(t));
  }
  // Última campaña con inicio de servicio: de ahí salen partos, destete y la división cabeza/cuerpo/cola
  function campaña(){
    const cs = (delCampo().campañas || []).filter(c => c.servicio && c.servicio.inicio);
    return cs.sort((a, b) => a.servicio.inicio.localeCompare(b.servicio.inicio)).pop() || null;
  }

  // ---------- Cálculo ----------
  // Día del año (0-364) de una fecha
  const dda = f => { const d = new Date(f + 'T00:00:00Z'); return Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / dia) % 365; };
  const medio = (a, b) => b ? (dda(a) + ((dda(b) - dda(a) + 365) % 365) / 2) % 365 : dda(a);
  function grupos(){
    const c = campaña(), r = c ? GGRodeo.cuentas(c) : null;
    // Por defecto, la clase: servicio enero a marzo, parición octubre a diciembre, destete 1 de junio
    const v = r && r.ventanas ? r.ventanas : { cabeza: ['2026-10-10', '2026-10-30'], cuerpo: ['2026-10-31', '2026-11-20'], cola: ['2026-11-21', '2026-12-20'] };
    const destete = c && c.destete && c.destete.fecha ? dda(c.destete.fecha) : dda('2026-06-01');
    const t = c && c.tacto || {}, partes = [num(t.cabeza), num(t.cuerpo), num(t.cola), num(t.vacias)];
    const conTacto = partes.slice(0, 3).some(x => x != null);
    const suma = partes.reduce((a, x) => a + (x || 0), 0);
    const fr = conTacto && suma ? partes.map(x => (x || 0) / suma) : [1 / 3, 1 / 3, 1 / 3, 0];
    return { c, destete, conTacto, fr, lista: [['cabeza', 'Cabeza', v.cabeza], ['cuerpo', 'Cuerpo', v.cuerpo], ['cola', 'Cola', v.cola]].map(([id, n, f], i) => ({ id, nombre: n, parto: medio(f[0], f[1]), desde: f[0], hasta: f[1], fr: fr[i] })) };
  }
  // Requerimiento de una vaca que pare el día "parto" del año, en cada mes (a mitad de mes)
  function vaca(parto, destete, preñada, a){
    // Promedio de todos los días del mes (así cabeza, cuerpo y cola se separan aunque paran en el mismo mes)
    const INI = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
    const lactaDias = (destete - parto + 365) % 365;
    return MESES.map((_, m) => {
      let leche = 0, litros = 0, gest = 0;
      const n = INI[m + 1] - INI[m];
      for(let hoy = INI[m]; hoy < INI[m + 1]; hoy++){
        const desdeParto = (hoy - parto + 365) % 365, im = Math.floor(desdeParto / MES);
        if(desdeParto < lactaDias && im < LECHE_ENM.length){ leche += LECHE_ENM[im] * a.pico / 5; litros += LECHE_L[im] * a.pico / 5; }
        const ig = Math.floor(((parto - hoy + 365) % 365) / MES);
        if(preñada && ig < GEST_ENM.length) gest += GEST_ENM[ig];
      }
      leche /= n; litros /= n; gest /= n;
      const mant = 0.077 * a.peso ** 0.75, enm = mant + leche + gest, k = km(a.em[m]);
      return { mant, leche, litros, gest, enm, km: k, em: enm / k };
    });
  }
  function calcular(){
    const a = ajustes(), g = grupos();
    g.lista.forEach(x => { x.meses = vaca(x.parto, g.destete, true, a); });
    const vacia = vaca(0, 0, false, a);   // sin ternero ni preñez: solo mantenimiento
    const x = typeof GGRodeo !== 'undefined' ? GGRodeo.existencias() : null, vacas = x ? num(x.vacas) || 0 : 0;
    // Mcal EM por día de todas las vacas, mes a mes
    const totalVacas = MESES.map((_, m) => vacas * (g.lista.reduce((s, y) => s + y.fr * y.meses[m].em, 0) + g.fr[3] * vacia[m].em));
    return { a, g, vacia, vacas, totalVacas, existencias: x };
  }
  // Para Balance: raciones por día de las vacas en cada mes (null si no hay vacas en Rodeo)
  function racionesVacas(){ const r = calcular(); return r.vacas ? r.totalVacas.map(v => v / MCAL_EV) : null; }

  // ---------- Pantalla ----------
  function dibujar(destino){
    caja = destino || caja;
    const e = GG.establecimiento();
    if(!e){ caja.innerHTML = '<div class="card"><p class="note">Elegí o cargá un establecimiento de cría en Campo.</p></div>'; return; }
    const r = calcular(), { a, g } = r, cats = typeof GGOferta !== 'undefined' ? GGOferta.CATEGORIAS.filter(c => c.id !== 'vacas') : [];
    const otros = MESES.map((_, m) => cats.reduce((s, c) => s + (num(r.existencias && r.existencias[c.id]) || 0) * c.ev[m] * MCAL_EV, 0) + (num(r.existencias && r.existencias.otrosEV) || 0) * MCAL_EV);
    const fTxt = s => s ? s.split('-').reverse().slice(0, 2).join('/') : '—';
    const filaG = (y, k, d) => `<tr><td>${y.nombre}</td>${ORDEN.map(m => `<td class="der">${fmt(y.meses[m][k], d)}</td>`).join('')}</tr>`;

    caja.innerHTML = `
      <div class="card">
        <h2>Requerimiento de energía por vaca (Mcal EM por día)</h2>
        <p class="note">${FUENTE}. ${g.c ? 'Partos según la campaña ' + esc(g.c.nombre) + ' de Rodeo' : 'Sin campaña en Rodeo: se usan las fechas de la clase (servicio enero a marzo, parición octubre a diciembre, destete 1 de junio)'}.</p>
        <div style="overflow-x:auto"><table>
          <thead><tr><th>Grupo · parto</th>${ORDEN.map(m => `<th class="der">${MESES[m]}</th>`).join('')}</tr></thead>
          <tbody>${g.lista.map(y => `<tr><td style="white-space:nowrap"><b>${y.nombre}</b> <span class="muted">${fTxt(y.desde)} a ${fTxt(y.hasta)}</span></td>${ORDEN.map(m => `<td class="der"><b>${fmt(y.meses[m].em)}</b></td>`).join('')}</tr>`).join('')}
            <tr><td>Vaca vacía <span class="muted">(solo mantenimiento)</span></td>${ORDEN.map(m => `<td class="der">${fmt(r.vacia[m].em)}</td>`).join('')}</tr></tbody></table></div>
        <div style="height:260px;margin-top:12px"><canvas id="rqGrafico"></canvas></div>
      </div>

      <div class="card">
        <h2>Desglose en energía neta de mantenimiento (Mcal ENm por día)</h2>
        <div style="overflow-x:auto"><table>
          <thead><tr><th></th>${ORDEN.map(m => `<th class="der">${MESES[m]}</th>`).join('')}</tr></thead>
          <tbody>
            <tr><td>Mantenimiento (todas)</td>${ORDEN.map(m => `<td class="der">${fmt(g.lista[0].meses[m].mant, 2)}</td>`).join('')}</tr>
            <tr><th colspan="13" style="text-align:left">Lactancia</th></tr>${g.lista.map(y => filaG(y, 'leche', 2)).join('')}
            <tr><th colspan="13" style="text-align:left">Litros de leche por día</th></tr>${g.lista.map(y => filaG(y, 'litros', 1)).join('')}
            <tr><th colspan="13" style="text-align:left">Gestación</th></tr>${g.lista.map(y => filaG(y, 'gest', 2)).join('')}
            <tr><td>km (eficiencia de uso para mantenimiento)</td>${ORDEN.map(m => `<td class="der">${fmt(g.lista[0].meses[m].km * 100, 1)}%</td>`).join('')}</tr>
          </tbody></table></div>
        <p class="note" style="margin-top:8px">EM = ENm ÷ km. km sale de la EM del pasto de cada mes (abajo).</p>
      </div>

      <div class="card">
        <h2>Requerimiento del rodeo (Mcal EM por día)</h2>
        <p class="note">${r.vacas ? `${r.vacas} vacas de Rodeo, Existencias, repartidas como el tacto${g.conTacto ? '' : ' (sin tacto cargado: tercios iguales, sin vacías)'}: cabeza ${fmt(g.fr[0] * 100, 0)}%, cuerpo ${fmt(g.fr[1] * 100, 0)}%, cola ${fmt(g.fr[2] * 100, 0)}%, vacías ${fmt(g.fr[3] * 100, 0)}%.` : 'Sin vacas en Rodeo, Existencias.'} Vaquillonas, toros y otros: EV de Holgado y Ortega 2017 × 18,5 Mcal.</p>
        <div style="overflow-x:auto"><table>
          <thead><tr><th></th>${ORDEN.map(m => `<th class="der">${MESES[m]}</th>`).join('')}</tr></thead>
          <tbody>
            <tr><td>Vacas</td>${ORDEN.map(m => `<td class="der">${fmt(r.totalVacas[m], 0)}</td>`).join('')}</tr>
            <tr><td>Vaquillonas, toros y otros</td>${ORDEN.map(m => `<td class="der">${fmt(otros[m], 0)}</td>`).join('')}</tr>
            <tr><td><b>Total</b></td>${ORDEN.map(m => `<td class="der"><b>${fmt(r.totalVacas[m] + otros[m], 0)}</b></td>`).join('')}</tr>
            <tr><td>En raciones por día</td>${ORDEN.map(m => `<td class="der">${fmt((r.totalVacas[m] + otros[m]) / MCAL_EV, 0)}</td>`).join('')}</tr>
          </tbody></table></div>
        <p class="note" style="margin-top:8px">Esta demanda es la que usa Balance (1 ración = 18,5 Mcal EM).</p>
      </div>

      <div class="card">
        <h2>Datos del cálculo</h2>
        <div class="row" style="gap:18px">
          <label>Peso de la vaca adulta (kg) <input data-a="peso" inputmode="decimal" style="width:80px" value="${a.peso}"></label>
          <label>Pico de leche (litros por día) <input data-a="pico" inputmode="decimal" style="width:80px" value="${a.pico}"></label>
          <button type="button" class="secondary" id="rqClase">Volver a los valores de partida</button>
        </div>
        <p class="note" style="margin-top:12px">EM del pasto que comen las vacas (Mcal EM/kg MS). ${a.emManual ? 'Corregida a mano por vos para este campo.' : a.base ? 'Sale de la base de especies (Forrajes): digestibilidad de cada mes × 3,608, promediando los potreros del campo según sus hectáreas. Especies usadas: ' + a.base.especies.join(', ') + '.' + (a.base.sin.length ? ' Sin digestibilidad en la base, no entran: ' + a.base.sin.join(', ') + '.' : '') : 'Ningún potrero tiene una especie con digestibilidad mensual en la base: se usa gatton de la clase (60% DMS dic-feb, 55% mar-may, 50% jun-nov, × 3,608).'} Si la corregís a mano, deja de seguir a la base.</p>
        <div style="overflow-x:auto"><table><thead><tr>${ORDEN.map(m => `<th class="der">${MESES[m]}</th>`).join('')}</tr></thead>
          <tbody><tr>${ORDEN.map(m => `<td class="rac"><input data-em="${m}" inputmode="decimal" value="${a.em[m]}"></td>`).join('')}</tr></tbody></table></div>
        <div class="aviso" id="rqEstado" hidden></div>
      </div>`;

    const avisar = t => { const x = document.getElementById('rqEstado'); x.hidden = !t; x.textContent = t || ''; };
    caja.querySelectorAll('[data-a]').forEach(i => { i.onchange = () => {
      const k = i.dataset.a, v = num(i.value), ok = k === 'peso' ? v >= 150 && v <= 900 : v >= 0 && v <= 30;
      if(!ok){ i.value = a[k]; avisar(k === 'peso' ? 'El peso va de 150 a 900 kg.' : 'El pico de leche va de 0 a 30 litros.'); return; }
      a[k] = v; guardarAjustes(a); dibujar();
    }; });
    caja.querySelectorAll('[data-em]').forEach(i => { i.onchange = () => {
      const v = num(i.value);
      if(!(v >= 1.2 && v <= 3.2)){ i.value = a.em[i.dataset.em]; avisar('La EM del pasto va de 1,2 a 3,2 Mcal/kg MS.'); return; }
      a.em = a.em.slice(); a.emManual = true; a.em[i.dataset.em] = v; guardarAjustes(a); dibujar();
    }; });
    document.getElementById('rqClase').onclick = () => { guardarAjustes({ peso: POR_DEFECTO.peso, pico: POR_DEFECTO.pico }); dibujar(); };

    if(grafico) grafico.destroy();
    if(window.Chart) grafico = new Chart(document.getElementById('rqGrafico'), {
      type: 'line',
      data: { labels: ORDEN.map(m => MESES[m]), datasets: [['#2B3E50', []], ['#7F98AD', [6, 4]], ['#B08D57', [2, 3]]].map(([col, dash], i) => ({
        label: g.lista[i].nombre, data: ORDEN.map(m => +g.lista[i].meses[m].em.toFixed(2)), borderColor: col, backgroundColor: col, borderDash: dash, borderWidth: 2, pointRadius: 3 })) },
      options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
        scales: { y: { title: { display: true, text: 'Mcal EM por vaca por día' } } } } });
  }

  // Para Pastoreo: Mcal EM por día de una vaca promedio del rodeo (mezcla del tacto) y EM del pasto de cada mes
  function porVaca(){
    const a = ajustes(), g = grupos(), v = vaca(0, 0, false, a);
    g.lista.forEach(x => { x.meses = vaca(x.parto, g.destete, true, a); });
    return MESES.map((_, m) => g.lista.reduce((s, y) => s + y.fr * y.meses[m].em, 0) + g.fr[3] * v[m].em);
  }
  const emPasto = () => ajustes().em;

  return { dibujar, calcular, racionesVacas, porVaca, emPasto, FUENTE };
})();

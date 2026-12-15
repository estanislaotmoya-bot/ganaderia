// ============================================================
// Seguimiento: la evolución del tambo, visita a visita.
// datos() arma todo sin tocar la pantalla: es la base de la futura vista para el productor.
// Regla: solo lo medido en cada fecha. Lo que no se midió dice "Sin medir". Nunca aconseja.
// ============================================================
const GGSeguimiento = (function(){
  const CERCA = 10; // una medición cuenta para una visita si está a 10 días o menos
  const num = v => v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v);
  const dif = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
  const prom = l => l.reduce((s, x) => s + x, 0) / l.length;
  const PENN = [['Penn State, más de 19 mm, %', '2 a 8', 0], ['Penn State, 8 a 19 mm, %', '30 a 50', 1], ['Penn State, 4 a 8 mm, %', '10 a 20', 2], ['Penn State, fondo, %', '30 a 40', 3]];

  // En qué etapa estaba la vaca ese día, según sus partos (no según dónde está hoy).
  function etapa(a, regs, f){
    const partos = regs.filter(r => r.animalId === a.id && r.tipo === 'evento' && r.subtipo === 'parto' && r.fecha).map(r => r.fecha).concat(a.fechaParto || []).sort();
    const antes = partos.filter(p => p <= f).pop(), despues = partos.find(p => p > f);
    const pp = despues || (GGControl.partoProbable(a, regs.filter(r => !r.fecha || r.fecha <= f), f) || {}).fecha;
    const d = antes ? dif(antes, f) : null, falta = pp ? dif(f, pp) : null;
    if(d !== null && d <= 21) return 'Recién paridas (0 a 21 días)';
    if(d !== null && d <= 60) return 'De 22 a 60 días de leche';
    if(falta !== null && falta >= 0 && falta <= 21) return 'Preparto (últimos 21 días)';
    if(falta !== null && falta < 0) return 'Parto vencido, sin anotar';
    const seco = regs.some(r => r.animalId === a.id && r.tipo === 'evento' && r.subtipo === 'secado' && r.fecha && r.fecha <= f && (!antes || r.fecha > antes));
    return seco ? 'Secas' : null;
  }

  function datos(){
    const est = GG.establecimiento();
    if(!est) return null;
    const suyo = x => !x.establishmentId || String(x.establishmentId) === String(est.id);
    const rod = GG.rodeo() || {}, regs = rod.registros || [], cats = ((GG.leer(CLAVES.NUTRICION) || {}).categorias || []).filter(suyo);
    const visitas = GGVisitas.del(est.id);
    const transicion = [], comederos = [], tambo = [];
    const fila = (donde, grupo, nombre, ref, dec, puntos) => {
      const p = puntos.map(x => Object.assign({}, x, { v: num(x.v) })).filter(x => x.v !== null);
      if(p.length) donde.push({ grupo, nombre, ref, dec, puntos: p });
    };

    // Preparto: pH de orina y sales
    const esPre = c => c.etapa === 'preparto' || /pre ?-?parto/i.test((c.categoria || '') + ' ' + (c.nombre || ''));
    (rod.corrales || []).concat(rod.corralesNRC || []).forEach(c => {
      const m = Object.entries(c.mediciones || {}), n = c.nombreCorral || c.nombre;
      if(esPre(c)){
        fila(transicion, n, 'pH de orina', '6 a 7, con sales', 1, m.map(([fecha, x]) => ({ fecha, v: x.phOrina })));
        fila(transicion, n, 'Sales aniónicas, g por vaca', '', 0, m.map(([fecha, x]) => ({ fecha, v: x.sales === 'no' ? 0 : x.salesG })));
      }
      fila(transicion, n, 'Condición corporal del grupo', esPre(c) || /seca/i.test(c.categoria || '') ? '3 a 3,75' : '', 2, m.map(([fecha, x]) => ({ fecha, v: x.cc })));
    });

    // Condición corporal por vaca, según la etapa en que estaba ese día
    const cc = {}, vacas = {};
    (rod.animales || []).forEach(a => { vacas[a.id] = a; });
    regs.filter(r => r.tipo === 'cc' && r.fecha && num(r.cc) > 0 && vacas[r.animalId]).forEach(r => {
      const e = etapa(vacas[r.animalId], regs, r.fecha);
      if(!e) return;
      const x = cc[e] = cc[e] || {};
      (x[r.fecha] = x[r.fecha] || []).push(num(r.cc));
    });
    [['Secas', '3 a 3,75'], ['Preparto (últimos 21 días)', '3 a 3,75'], ['Recién paridas (0 a 21 días)', '2,5 o más'], ['De 22 a 60 días de leche', ''], ['Parto vencido, sin anotar', '']].forEach(([e, ref]) =>
      fila(transicion, 'Condición corporal, por vaca', e, ref, 2, Object.entries(cc[e] || {}).map(([fecha, l]) => ({ fecha, v: prom(l), n: l.length }))));

    // Penn State de cada ración
    const orden = { vaca_preparto: 0, vaca_fresca: 1 };
    cats.slice().sort((a, b) => (orden[a.istate] ?? 2) - (orden[b.istate] ?? 2)).forEach(c => {
      const pf = Object.entries(c.pennPorFecha || {}).map(([fecha, t]) => {
        const v = [t.t19, t.t8, t.t4, t.pan].map(num), tot = v.reduce((s, x) => s + (x || 0), 0);
        return { fecha, v: tot > 0 && v.every(x => x !== null) ? v.map(x => x / tot * 100) : null };
      }).filter(x => x.v);
      PENN.forEach(([n, ref, i]) => fila(c.istate in orden ? transicion : comederos, c.nombre, n, ref, 0, pf.map(x => ({ fecha: x.fecha, v: x.v[i] }))));
    });

    // Comederos
    Object.entries(GG.balance().operativaPorCorral || {}).forEach(([id, op]) => {
      const c = cats.find(x => String(x.corralM4Id || x.id) === id) || {}, n = c.nombre || ((rod.corrales || []).find(x => x.id === id) || {}).nombre;
      if(!n) return;
      const pf = Object.assign({}, op.porFecha);
      if(op.fecha) pf[op.fecha] = op;
      const ent = op.entregas || {}, fechas = [...new Set(Object.keys(pf).concat(Object.keys(ent)))];
      fila(comederos, n, 'Sobrante en el comedero, %', '2 a 5', 1, fechas.map(fecha => ({ fecha, v: num((ent[fecha] || {}).pctSobrante) ?? num((pf[fecha] || {}).pctRechazo) })));
      const campo = (t, ref, k, d) => fila(comederos, n, t, ref, d, Object.entries(pf).map(([fecha, x]) => ({ fecha, v: x[k] })));
      campo('Nota de comedero (0 a 4)', '1', 'scoreComedero', 1);
      campo('Nota de bosta (1 a 5)', '3', 'scoreBosta', 0);
      campo('Vacas rumiando, %', 'más de 50', 'pctRumia', 0);
    });

    // Números guardados de cada visita. La comida guardada que quedó idéntica no se volvió a medir.
    GGVisitas.FILAS.forEach(([k, n, d]) => {
      let ant;
      const p = visitas.map(x => {
        const v = num(x.valores[k]), repite = ['siloTn', 'comidaTn', 'diasMin'].includes(k) && x.valores.comidaTn !== undefined && x.valores.comidaTn === ant;
        ant = x.valores.comidaTn ?? ant;
        const estimado = (k === 'litros' && x.valores.lecheEstimada) || (['msVaca', 'litrosKg'].includes(k) && x.valores.comidaEstimada);
        return { fecha: x.fecha, v: repite ? null : v, estimado };
      });
      fila(tambo, GG.esFeedlot() ? 'Números del feedlot' : 'Números del tambo', n, '', d, p);
    });

    // Las filas del mismo grupo van juntas
    [transicion, comederos].forEach(l => { const g = l.map(r => r.grupo); l.sort((a, b) => g.indexOf(a.grupo) - g.indexOf(b.grupo)); });

    // Columnas: las visitas guardadas, más las fechas con mediciones que no estén cerca de ninguna
    const anclas = visitas.map(x => x.fecha), todas = transicion.concat(comederos, tambo);
    const cerca = f => anclas.length ? anclas.reduce((m, a) => Math.abs(dif(a, f)) < Math.abs(dif(m, f)) ? a : m) : null;
    const lejos = f => { const c = cerca(f); return !c || Math.abs(dif(c, f)) > CERCA; };
    [GG.fechaVisita()].concat([...new Set(todas.flatMap(r => r.puntos.map(p => p.fecha)))].sort().reverse())
      .forEach(f => { if(lejos(f) && todas.some(r => r.puntos.some(p => Math.abs(dif(p.fecha, f)) <= CERCA))) anclas.push(f); });
    anclas.sort();
    todas.forEach(r => {
      r.celdas = {};
      r.puntos.forEach(p => {
        if(lejos(p.fecha)) return;
        const c = cerca(p.fecha), y = r.celdas[c];
        if(!y || Math.abs(dif(c, p.fecha)) < Math.abs(dif(c, y.fecha))) r.celdas[c] = p;
      });
    });
    return { campo: est.name || est.nombre, fechas: anclas, transicion, comederos, tambo };
  }

  // ---------- Pantalla ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n = (v, d) => Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dia = f => f.split('-').reverse().join('/');
  function tabla(filas, fechas){
    if(!filas.length) return '<p class="note">Todavía no hay mediciones guardadas.</p>';
    const varias = fechas.length > 1;
    let g = null, h = '<div style="overflow-x:auto"><table><thead><tr><th>Medición</th><th>Referencia</th>' + fechas.map(f => '<th class="der">' + dia(f) + '</th>').join('') + (varias ? '<th class="der">Cambio desde la anterior</th>' : '') + '</tr></thead><tbody>';
    filas.forEach(r => {
      if(r.grupo !== g){ g = r.grupo; h += '<tr class="grupo"><td colspan="' + (fechas.length + 3) + '">' + esc(g) + '</td></tr>'; }
      const u = r.celdas[fechas[fechas.length - 1]], a = fechas.slice(0, -1).reverse().map(f => r.celdas[f]).find(Boolean), k = Math.pow(10, r.dec);
      const x = u && a ? Math.round(u.v * k) / k - Math.round(a.v * k) / k : null;
      h += '<tr><td>' + esc(r.nombre) + '</td><td class="muted">' + esc(r.ref || '—') + '</td>' + fechas.map(f => {
        const c = r.celdas[f];
        if(!c) return '<td class="der muted">Sin medir</td>';
        return '<td class="der">' + n(c.v, r.dec) + (c.n ? ' <span class="muted">(' + c.n + (c.n === 1 ? ' vaca' : ' vacas') + ')</span>' : '') + (c.estimado ? ' <span class="muted">(estimado)</span>' : '') + '</td>';
      }).join('') + (varias ? '<td class="der"><b>' + (x === null ? '—' : (x > 0 ? '+' : '') + n(x, r.dec)) + '</b></td>' : '') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function dibujar(){
    const caja = document.getElementById('seguimiento'), d = datos();
    const tarjeta = (t, s, c) => '<div class="card"><h2>' + t + '</h2>' + (s ? '<p class="note">' + s + '</p>' : '') + c + '</div>';
    if(!d){ caja.innerHTML = tarjeta('Seguimiento', '', '<p class="note">Primero cargá un campo.</p>'); return; }
    document.getElementById('segCampo').textContent = d.campo;
    const f = d.fechas.slice(-12), col = r => f.map(x => r.celdas[x] ? Number(r.celdas[x].v.toFixed(2)) : null);
    const ph = d.transicion.filter(r => r.nombre === 'pH de orina'), cc = d.transicion.filter(r => r.grupo === 'Condición corporal, por vaca');
    const cajas = [];
    if(f.length > 1 && ph.length) cajas.push(Graf.caja('sgPh', 'pH de orina en preparto', 220, 'Referencia con sales aniónicas: 6 a 7.'));
    if(f.length > 1 && cc.length) cajas.push(Graf.caja('sgCc', 'Condición corporal según la etapa', 220));
    caja.innerHTML = (GG.esFeedlot() ? '' : tarjeta('Vaca de transición', 'De seca a las primeras semanas de leche.', (cajas.length ? Graf.grilla(cajas) : '') + tabla(d.transicion, f))) +
      tarjeta('Comida y comederos', '', tabla(d.comederos, f)) +
      tarjeta('Producción, comida y costos', 'Los números que guardás al terminar cada visita, con Terminar visita, en Campo.', tabla(d.tambo, f)) +
      '<p class="note">Cada medición se pone en la visita más cercana, hasta ' + CERCA + ' días. Las referencias son orientativas: la decisión es del nutricionista o del veterinario.</p>';
    const linea = (id, rs, nombre, min, max) => {
      Graf.dibujar(id, 'line', { labels: f.map(dia), datasets: rs.map((r, i) => ({ label: nombre(r), data: col(r), spanGaps: true, borderColor: Graf.COLORES[i % 8], backgroundColor: Graf.COLORES[i % 8], borderWidth: 2, pointRadius: 4 })) });
      const g = Graf.vivos[id];
      if(!g) return;
      Object.assign(g.options.scales.y, { beginAtZero: false, suggestedMin: min, suggestedMax: max });
      g.options.scales.y.ticks.precision = undefined;
      g.update();
    };
    linea('sgPh', ph, r => r.grupo, 5, 8);
    linea('sgCc', cc, r => r.nombre, 2, 4);
  }
  return { datos, dibujar };
})();

// ---------- Archivo para el productor ----------
// Lo arma el asesor después de revisar: solo lo medido, con su referencia. Lo abre productor.html en el celular.
GGSeguimiento.paraProductor = function(){
  const d = GGSeguimiento.datos();
  if(!d) return null;
  const f = d.fechas.slice(-12);
  const grupo = (titulo, filas) => ({ titulo, filas: filas.map(r => ({ nombre: r.nombre, sub: r.grupo, ref: r.ref || '', dec: r.dec,
    valores: f.filter(x => r.celdas[x]).map(x => ({ fecha: x, v: Number(r.celdas[x].v.toFixed(r.dec + 1)), estimado: !!r.celdas[x].estimado, n: r.celdas[x].n || null })) })).filter(r => r.valores.length) });
  const grupos = [];
  if(!GG.esFeedlot()) grupos.push(grupo('Vaca de transición', d.transicion));
  grupos.push(grupo('Comida y comederos', d.comederos), grupo(GG.esFeedlot() ? 'Números del feedlot' : 'Números del tambo', d.tambo));
  return { tipo: 'gg-productor', version: 1, campo: d.campo, sistema: GG.sistema(), generado: new Date().toISOString(), fechas: f, grupos: grupos.filter(g => g.filas.length) };
};

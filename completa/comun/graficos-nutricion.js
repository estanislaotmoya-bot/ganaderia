// ============================================================
// Nutrición: gráficos de las raciones. Usa las funciones de esa pantalla.
// ============================================================
window.renderGraficosNutricion = function(){
  const cont = $('graficosNutricion');
  if(!cont) return;
  const { id: estId } = getEstablecimientoActivo();
  const cats = data.categorias.filter(c => !c.establishmentId || estId === 'default' || c.establishmentId === estId)
    .map(c => ({ c, d: calcularDieta(c) })).filter(x => x.d.totales.kgMS > 0);
  if(!cats.length){ cont.innerHTML = ''; return; }
  const nom = cats.map(x => x.c.nombre);
  cont.innerHTML = Graf.grilla([
    Graf.caja('gnComp', 'De qué está hecha cada ración (kg MS por cabeza)', 260),
    Graf.caja('gnCumple', 'Cuánto cubre la ración de lo que necesita ' + (GG.esFeedlot() ? 'el animal' : 'la vaca'), 260, '100% = cubre justo el requerimiento.'),
    Graf.caja('gnForr', 'Forraje y concentrado en cada ración (% de la MS)', 260),
    Graf.caja('gnFibra', 'Fibra efectiva (peFDN) frente al mínimo', 260)
  ]);

  // Composición: máximo 7 ingredientes con color propio, el resto junto.
  const mapa = new Map();
  cats.forEach((x, i) => (x.c.ingredientes || []).forEach(g => {
    const a = calcularAporteIngrediente(g);
    if(!a || a.kgMS <= 0) return;
    const b = getAlimentoBase(g.alimentoKey) || data.balanceados.find(z => z.id === g.alimentoKey) || {};
    const k = String(b.nombre || g.alimentoKey).replace(/\s*\([^)]*\)/g, '');
    if(!mapa.has(k)) mapa.set(k, Array(cats.length).fill(0));
    mapa.get(k)[i] += a.kgMS;
  }));
  const suma = v => v.reduce((s, n) => s + n, 0);
  const ord = [...mapa.entries()].sort((a, b) => suma(b[1]) - suma(a[1]));
  const ds = ord.slice(0, 7).map(([k, v], i) => ({ label: k, data: v.map(n => +n.toFixed(2)), backgroundColor: Graf.COLORES[i] }));
  if(ord.length > 7) ds.push({ label: 'Otros', data: cats.map((_, i) => +ord.slice(7).reduce((s, o) => s + o[1][i], 0).toFixed(2)), backgroundColor: Graf.OTROS });
  Graf.dibujar('gnComp', 'bar', { labels: nom, datasets: ds }, { horizontal: true, apilado: true, ejeValor: 'kg MS por cabeza por día' });

  const cubre = cats.map(({ c, d }) => {
    const r = calcularRequerimientosFase1({ istate: c.istate, lw: c.pv, milk: c.litros, pfat: c.grasa, ilact: c.numLactancia, pdays: c.diasGestacion,
      lwGrow: c.pv, lwgGrow: c.lwgGrow, itype: c.itype, pesoFinal: c.pesoFinal, nemDieta: d.nemdm, aplicarITH: c.aplicarITH });
    const t = d.totales, pc = (x, y) => y > 0 ? Math.round(x / y * 100) : 0;
    const em = emNecesaria(c, d, r);
    return [pc(t.kgMS, r.dmiEst), pc(t.em, em), pc(t.pb, r.pbGramosMeta)];
  });
  Graf.dibujar('gnCumple', 'bar', { labels: nom, datasets: ['Consumo de MS', 'Energía', 'Proteína'].map((l, i) => ({ label: l, data: cubre.map(x => x[i]), backgroundColor: Graf.COLORES[i] })) },
    { ejeValor: '% del requerimiento', max: 120 });

  const forr = cats.map(x => Math.round(x.d.totales.kgMSForraje / x.d.totales.kgMS * 100));
  Graf.dibujar('gnForr', 'bar', { labels: nom, datasets: [
    { label: 'Forraje', data: forr, backgroundColor: Graf.COLORES[0] }, { label: 'Concentrado', data: forr.map(v => 100 - v), backgroundColor: Graf.COLORES[1] }
  ] }, { horizontal: true, apilado: true, ejeValor: '% de la MS' });
  Graf.dibujar('gnFibra', 'bar', { labels: nom, datasets: [
    { label: 'peFDN de la ración', data: cats.map(x => +x.d.peFdnPctMS.toFixed(1)), backgroundColor: Graf.COLORES[0] },
    { label: 'Mínimo', data: cats.map(x => +x.d.pefdnMinPct.toFixed(1)), backgroundColor: '#C7D0CA' }
  ] }, { ejeValor: '% de la MS' });
};

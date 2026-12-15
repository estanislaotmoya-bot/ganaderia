// Rodeo: foto del último control y curva real del tambo y de cada vaca.
(function(){
  let elegida = null;
  const colores = ['#5B7C99', '#B08D57', '#2F6B4F'];

  window.dibujarVaca = function(id, vacas){
    const v = vacas.find(x => x.id === id), p = document.getElementById('cvTexto');
    if(!v) return;
    elegida = id;
    const t = [v.pico ? `Pico: <b>${v.pico.l.toFixed(1)} L</b> a los ${v.pico.d} días` : 'Pico: no se sabe (hace falta medirla desde antes de los 60 días y que ya haya bajado)',
      v.caida !== null ? `Cambio por mes después de los 60 días: <b>${v.caida > 0 ? 'baja' : 'sube'} ${Math.abs(v.caida).toFixed(1)}%</b>` : 'Caída: faltan controles seguidos después de los 60 días'];
    p.innerHTML = t.join('<br>');
    Graf.dibujar('cvVaca', 'scatter', { datasets: [{ label: v.car, data: v.cs.map(c => ({ x: c.d, y: +c.l.toFixed(1) })), showLine: true, borderColor: Graf.UNO, backgroundColor: Graf.UNO, borderWidth: 2, pointRadius: 5 }] },
      { ejeValor: 'litros por día', ejeCat: 'días en leche', texto: c => `${c.raw.y} L a los ${c.raw.x} días` });
  };

  window.renderCurvaTambo = function(animales){
    const cont = document.getElementById('graficosResumen'); if(!cont) return;
    const c = GGControl.curva(animales, data.registros), tabla = GGControl.foto(animales, data.registros);
    const con2 = c.vacas.filter(v => v.cs.length >= 2).sort((a, b) => String(a.car).localeCompare(String(b.car), 'es', { numeric: true }));
    const caja = (t, h) => `<div class="card" style="padding:16px;margin:16px 0 0"><h3>${t}</h3>${h}</div>`;
    cont.innerHTML =
      caja('Foto del último control', tabla ? `<p class="note" style="margin:0 0 8px">Cuánto da cada vaca hoy. Son vacas distintas: los puntos no forman una curva.</p>
        <div style="position:relative;height:280px"><canvas id="cvFoto"></canvas></div><div style="overflow-x:auto;margin-top:12px">${tabla}</div>` : '<p class="note">Faltan controles de los últimos 45 días o fechas de parto.</p>') +
      caja('Curva del tambo', `<div style="overflow-x:auto">${GGControl.resumenCurva(c)}</div>`) +
      (con2.length ? caja('Curva de una vaca', `<div style="max-width:260px"><label for="cvSel">Caravana</label><select id="cvSel">${con2.map(v => `<option value="${esc(v.id)}">${esc(v.car)} (parto ${v.lact}, ${v.cs.length} controles)</option>`).join('')}</select></div>
        <div style="position:relative;height:240px;margin-top:12px"><canvas id="cvVaca"></canvas></div><p class="note" id="cvTexto"></p>`) : '');
    const vs = c.vacas.map(v => ({ v, u: v.cs[v.cs.length - 1] })).filter(x => GGControl.vigente({ fecha: x.u.f }));
    if(tabla) Graf.dibujar('cvFoto', 'scatter', { datasets: [['1er parto', 1], ['2do parto', 2], ['3 o más', 3]].map(([t, n], i) => ({ label: t,
      data: vs.filter(x => Math.min(3, x.v.lact) === n).map(x => ({ x: x.u.d, y: +x.u.l.toFixed(1), c: x.v.car })),
      backgroundColor: colores[i], pointStyle: ['circle', 'triangle', 'rect'][i], pointRadius: 4, pointHoverRadius: 7 })) },
      { ejeValor: 'litros por día', ejeCat: 'días en leche', texto: p => `Caravana ${p.raw.c}: ${p.raw.y} L a los ${p.raw.x} días` });
    const sel = document.getElementById('cvSel');
    if(sel){
      sel.value = con2.some(v => v.id === elegida) ? elegida : con2.reduce((m, v) => v.cs.length > m.cs.length ? v : m).id;
      sel.onchange = () => dibujarVaca(sel.value, c.vacas);
      dibujarVaca(sel.value, c.vacas);
    }
  };

  // Una fila por vaca con todos los motivos.
  window.renderRevisar = function(vacas, tol, minL){
    const cont = document.getElementById('listaRevisar'); if(!cont) return;
    const hoy = getFechaVisita(), ids = new Set(vacas.map(v => v.animal.id));
    const golpe = GGControl.curva(data.animales, data.registros).golpe.filter(v => ids.has(v.id));
    const filas = vacas.filter(v => v.animal.categoriaKey === 'vaca_ordene' && v.est.estado !== 'seca').map(v => {
      const m = [], s = GGControl.secado(v.animal, data.registros, hoy), g = golpe.find(x => x.id === v.animal.id), u = getUltimoRegistro(v.animal.id, 'leche');
      if(s && s.ya) m.push([1, `Parto probable: ${fmtDate(s.parto)}. Referencia de secado: 60 días antes`]);
      if(g) m.push([2, `Cayó de ${g.ultima.de.toFixed(1)} a ${g.ultima.a.toFixed(1)} L entre los dos últimos controles`]);
      if(v.litros > 0 && u && +u.ccs >= 400) m.push([3, `Células: ${fmt(u.ccs)} mil. Referencia: menos de 400 mil`]);
      if(v.del > 305 && !(s && s.ya)) m.push([4, s ? `${v.del} días en leche` : `${v.del} días en leche y sin preñez cargada`]);
      if(v.litros > 0 && v.litros < minL) m.push([5, `Litros por debajo de ${minL}`]);
      else if(v.litros > 0 && v.esperado && v.eficiencia < tol) m.push([6, 'Da mucho menos que sus compañeras']);
      return { v, m };
    }).filter(x => x.m.length).sort((a, b) => a.m[0][0] - b.m[0][0]);
    cont.innerHTML = filas.length ? `<div style="overflow-x:auto"><table><thead><tr><th>Caravana</th><th>Partos</th><th>Días en leche</th><th>Litros</th><th>Dato</th></tr></thead><tbody>${filas.map(({ v, m }) =>
      `<tr><td><b>${esc(v.animal.caravanaVisual)}</b></td><td>${v.lact}</td><td>${v.del ?? '—'}</td><td>${v.litros > 0 ? v.litros.toFixed(1) : '—'}</td><td>${m.map(x => x[1]).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="note">Ninguna vaca fuera de referencia con los datos cargados.</p>';
  };
})();

// Control lechero: cuentas que usan Rodeo e Informes, para que digan lo mismo.
const GGControl = (() => {
  const GESTACION = 283, DIAS_SECA = 60, VIGENCIA = 45, MINIMO = 8;
  const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const sumar = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  // Un control sirve para la visita si no es posterior ni tiene más de 45 días.
  function vigente(r){
    if(!r || !r.fecha) return false;
    const d = dias(r.fecha, GG.fechaVisita());
    return d >= 0 && d <= VIGENCIA;
  }

  // Nivel del tambo: cada vaca contra la curva a sus días y partos; se toma la del medio,
  // así una o dos vacas raras no mueven el resultado.
  function nivel(vacas, curva){
    const x = vacas.filter(v => v.litros > 0 && v.del >= 5 && v.del <= 305).map(v => v.litros / curva(v.del, v.lact)).sort((a, b) => a - b);
    if(x.length < MINIMO) return { factor: null, n: x.length };
    const m = Math.floor(x.length / 2);
    return { factor: x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2, n: x.length };
  }

  const eventos = (a, regs, sub) => regs.filter(r => r.animalId === a.id && r.tipo === 'evento' && r.subtipo === sub && r.fecha).sort((x, y) => y.fecha.localeCompare(x.fecha));
  const vacia = r => r.resultado === 'vacia' || (!r.resultado && /vac[ií]a|negativ|no pre/i.test(r.notas || ''));

  function partoProbable(a, regs, hoy){
    const p = (eventos(a, regs, 'parto')[0] || {}).fecha, ult = [a.fechaParto, p].filter(Boolean).sort().pop() || '';
    if(ult && ult > hoy) return { fecha: ult, fuente: 'cargada' };
    if(a.fechaPartoProb && (!ult || dias(ult, a.fechaPartoProb) > 200)) return { fecha: a.fechaPartoProb, fuente: 'cargada' };
    const s = eventos(a, regs, 'servicio').find(r => r.fecha > ult && r.fecha <= hoy);
    if(!s) return null;
    const tactos = eventos(a, regs, 'tacto').filter(r => r.fecha > s.fecha);
    if((tactos[0] && vacia(tactos[0])) || eventos(a, regs, 'aborto').some(r => r.fecha > s.fecha)) return null;
    return { fecha: sumar(s.fecha, GESTACION), fuente: tactos.length ? 'servicio + tacto' : 'servicio sin tacto' };
  }

  // Cuándo secar: 60 días antes del parto. Si no hay preñez cargada, no se sabe.
  function secado(a, regs, hoy){
    const pp = partoProbable(a, regs, hoy);
    if(!pp) return null;
    const falta = dias(hoy, pp.fecha);
    return { parto: pp.fecha, fuente: pp.fuente, falta, secar: sumar(pp.fecha, -DIAS_SECA), ya: falta >= 0 && falta <= DIAS_SECA };
  }

  // ---------- CURVA ----------
  // La caída solo se mide en la MISMA vaca: con un control suelto se comparan vacas de distinta
  // genética y no se puede hablar de curva ni de persistencia.
  const MIN_GRUPO = 5;
  const n1 = x => x.toFixed(1).replace('.', ',');
  const prom = x => x.reduce((s, v) => s + v, 0) / x.length;
  const medio = x => { const y = [...x].sort((a, b) => a - b), m = Math.floor(y.length / 2); return y.length % 2 ? y[m] : (y[m - 1] + y[m]) / 2; };

  function curva(animales, regs){
    const hoy = GG.fechaVisita(), porVaca = {};
    regs.forEach(r => { if(r.tipo === 'leche' && r.fecha && r.fecha <= hoy) (porVaca[r.animalId] = porVaca[r.animalId] || {})[r.fecha] = (+r.am || 0) + (+r.pm || 0); });
    const vacas = [];
    animales.forEach(a => {
      if(a.activo === false || a.categoriaKey !== 'vaca_ordene') return;
      const p = (eventos(a, regs, 'parto')[0] || {}).fecha, parto = [a.fechaParto, p].filter(f => f && f <= hoy).sort().pop();
      if(!parto) return;
      const cs = Object.entries(porVaca[a.id] || {}).filter(([f, l]) => f > parto && l > 0).sort((x, y) => x[0].localeCompare(y[0])).map(([f, l]) => ({ f, d: dias(parto, f), l }));
      if(!cs.length) return;
      const v = { id: a.id, car: a.caravanaVisual, lact: a.numLactancia || 1, cs, pico: null, caida: null, ultima: null };
      const max = cs.reduce((m, c) => c.l > m.l ? c : m);
      // El pico vale si se la empezó a medir antes de los 60 días y después ya bajó
      if(cs.length >= 3 && cs[0].d <= 60 && max !== cs[cs.length - 1]) v.pico = max;
      const pares = [];
      for(let i = 1; i < cs.length; i++){
        const x = cs[i - 1], y = cs[i], t = y.d - x.d;
        if(t < 20 || t > 50) continue;
        const c = (1 - Math.pow(y.l / x.l, 30 / t)) * 100;
        if(x.d >= 60 && y.d <= 305) pares.push(c);
        if(i === cs.length - 1 && x.d >= 30 && y.d <= 305 && dias(y.f, hoy) <= VIGENCIA) v.ultima = { c, de: x.l, a: y.l };
      }
      if(pares.length) v.caida = prom(pares);
      vacas.push(v);
    });
    const grupo = (nombre, f) => {
      const g = vacas.filter(f), pk = g.filter(v => v.pico), ca = g.filter(v => v.caida !== null);
      return { nombre, pico: pk.length >= MIN_GRUPO ? prom(pk.map(v => v.pico.l)) : null, nPico: pk.length, caida: ca.length >= MIN_GRUPO ? prom(ca.map(v => v.caida)) : null, nCaida: ca.length };
    };
    const ult = vacas.filter(v => v.ultima);
    const general = ult.length >= MIN_GRUPO ? medio(ult.map(v => v.ultima.c)) : null;
    const golpe = general === null ? [] : ult.filter(v => v.ultima.c >= 20 && v.ultima.c - general >= 15);
    return { vacas, general, golpe, hay: vacas.filter(v => v.caida !== null).length >= MIN_GRUPO,
      grupos: [grupo('1er parto', v => v.lact === 1), grupo('2 o más partos', v => v.lact >= 2)] };
  }

  // Foto del control: litros por etapa y partos, sin suponer ninguna curva.
  function foto(animales, regs){
    const hoy = GG.fechaVisita();
    const vs = curva(animales, regs).vacas.map(v => ({ lact: v.lact, c: v.cs[v.cs.length - 1] })).filter(v => dias(v.c.f, hoy) <= VIGENCIA);
    const et = [['Hasta 60', 0, 60], ['61 a 120', 61, 120], ['121 a 200', 121, 200], ['201 a 305', 201, 305], ['Más de 305', 306, 9999]];
    const celda = l => l.length ? `<b>${n1(prom(l))} L</b> (${l.length} ${l.length === 1 ? 'vaca' : 'vacas, de ' + n1(Math.min(...l)) + ' a ' + n1(Math.max(...l))})` : '—';
    const filas = et.map(([t, a, b]) => {
      const g = vs.filter(v => v.c.d >= a && v.c.d <= b);
      return g.length ? `<tr><td>${t}</td><td>${celda(g.filter(v => v.lact === 1).map(v => v.c.l))}</td><td>${celda(g.filter(v => v.lact >= 2).map(v => v.c.l))}</td></tr>` : '';
    }).join('');
    return filas ? `<table><thead><tr><th>Días en leche</th><th>1er parto</th><th>2 o más partos</th></tr></thead><tbody>${filas}</tbody></table>` : '';
  }

  // Pico y caída por grupo, o el motivo por el que todavía no se pueden calcular.
  function resumenCurva(c){
    if(!c.hay) return `<p class="note nota">Todavía no hay curva. Un control muestra cuánto da cada vaca hoy, pero son vacas distintas y no dice si caen o se sostienen. Para eso hace falta medir las mismas vacas todos los meses: con dos controles seguidos se ve la caída y con tres o más, desde el parto, el pico.</p>`;
    const d = (v, n, u) => v === null ? `Faltan vacas (${n} de ${MIN_GRUPO})` : `<b>${n1(v)}${u}</b> (${n} vacas)`;
    const aviso = c.general >= 12 ? `<p class="note nota"><b>En el último mes bajó casi todo el rodeo (${n1(c.general)}%).</b> Cuando bajan todas juntas, primero mirá la ración, el calor o un cambio de manejo.</p>` : '';
    return `<table><thead><tr><th>Grupo</th><th>Litros en el pico</th><th>Caída por mes, después de los 60 días</th></tr></thead><tbody>${c.grupos.map(g =>
      `<tr><td>${g.nombre}</td><td>${d(g.pico, g.nPico, ' L')}</td><td>${d(g.caida, g.nCaida, '%')}</td></tr>`).join('')}</tbody></table>
      <p class="note nota">Cada vaca se compara con ella misma, de un control al siguiente de la misma lactancia; después se promedia.</p>${aviso}`;
  }

  return { vigente, nivel, partoProbable, secado, curva, foto, resumenCurva, MINIMO };
})();

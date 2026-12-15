// Costo por kilo de materia seca de cada alimento, propio o comprado.
// Propio: lo que cuesta una hectárea dividido lo que esa hectárea rinde. No depende
// de cuánto queda hoy ni de que el lote siga en el mapa.
const GGCosto = (() => {
  const n = v => { const x = parseFloat(v); return Number.isFinite(x) && x > 0 ? x : 0; };
  const f = (v, d = 0) => Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const FORMAS = {
    pastura_verdeo: [['implantacion', 'Implantación (se reparte en los años)'], ['anio', 'Por hectárea y año'], ['corte', 'Por hectárea, en cada corte']],
    rollo_alfalfa: [['implantacion', 'Implantación (se reparte en los años)'], ['anio', 'Por hectárea y año'], ['corte', 'Por hectárea, en cada corte'], ['rollo', 'Por rollo'], ['tn', 'Por tonelada']],
    silo_reserva: [['anio', 'Por hectárea'], ['implantacion', 'Implantación (por hectárea)'], ['tn', 'Por tonelada verde'], ['total', 'Por todo el silo']],
    concentrado: [['anio', 'Por hectárea'], ['tn', 'Por tonelada']]
  };
  const forma = (l, tipo) => {
    const x = l.forma || (l.esImplantacion ? 'implantacion' : 'anio');
    return (FORMAS[tipo] || FORMAS.silo_reserva).some(o => o[0] === x) ? x : 'anio';
  };
  const tnLleno = a => n(a.tnLleno) || n(a.kgTcLleno) / 1000;

  // Devuelve { u: $/kg MS, falta: texto, estimado, pasos: [textos] }
  function calcular(a){
    const ms = Math.max(0.01, n(a.msPct) / 100), tipo = a.tipo, pasos = [];
    const sin = falta => ({ u: 0, falta, estimado: false, pasos });

    if(!a.esPropio){
      const precio = n(a.precioCompraTn), flete = n(a.fletePorTn), modo = a.modoCompra || 'tn';
      if(!precio) return sin('Falta el precio');
      const fl = flete / (1000 * ms);
      if(tipo === 'pastura_verdeo' && modo === 'ha'){
        const kg = n(a.kgMsCorteHa) || n(a.kgMsHaM3);
        if(!kg) return sin('Faltan los kilos de MS por hectárea');
        pasos.push(`$${f(precio)} por ha ÷ ${f(kg)} kg MS por ha`);
        return { u: precio / kg + fl, falta: '', estimado: !n(a.kgMsCorteHa), pasos };
      }
      let tn = precio;
      if(tipo === 'rollo_alfalfa' && modo === 'rollo'){
        if(!n(a.pesoRollo)) return sin('Falta el peso del rollo');
        tn = precio / (n(a.pesoRollo) / 1000);
        pasos.push(`$${f(precio)} por rollo de ${f(n(a.pesoRollo))} kg = $${f(tn)} por tonelada`);
      }
      pasos.push(`$${f(tn)} + flete $${f(flete)} por tonelada, con ${f(ms * 100, 1)}% de MS`);
      return { u: tn / (1000 * ms) + fl, falta: '', estimado: false, pasos };
    }

    const s = { implantacion: 0, anio: 0, corte: 0, tn: 0, rollo: 0, total: 0 };
    (a.labores || []).forEach(l => { const k = forma(l, tipo); s[k] += n(l.costoHa) * (k === 'anio' ? Math.max(1, n(l.vecesAnio)) : 1); });
    const silo = tipo === 'silo_reserva', grano = tipo === 'concentrado';
    const vida = Math.max(1, n(a.vidaUtilAnios)), cortes = Math.max(1, n(a.cortesAnio));
    const campo = n(a.arriendoHa) + n(a.costoMantenimientoHa);
    const porHa = s.implantacion / (silo ? vida * cortes : vida) + s.anio + s.corte * cortes + campo;
    if(!(porHa + s.tn + s.rollo + s.total > 0)) return sin('Faltan los costos');

    let u = 0, estimado = false;
    if(porHa > 0){
      let kg = 0;
      if(tipo === 'pastura_verdeo'){
        const c = n(a.kgMsCorteHa) || n(a.kgMsHaM3); estimado = !n(a.kgMsCorteHa); kg = c * cortes;
        if(!kg) return sin('Faltan los kilos por corte');
        pasos.push(`${f(c)} kg MS por corte × ${f(cortes)} cortes = ${f(kg)} kg MS por ha y año`);
      } else if(tipo === 'rollo_alfalfa'){
        kg = n(a.rollosHaCorte) * n(a.pesoRollo) * ms * cortes;
        if(!kg) return sin('Faltan rollos por hectárea o peso del rollo');
        pasos.push(`${f(n(a.rollosHaCorte), 1)} rollos por corte × ${f(cortes)} cortes = ${f(kg)} kg MS por ha y año`);
      } else {
        let r = n(a.rindeTnHa);
        if(!r && silo && n(a.ha)){ r = tnLleno(a) / n(a.ha); estimado = true; }
        if(!r) return sin(silo ? 'Faltan las hectáreas o el rinde' : 'Falta el rinde');
        kg = r * 1000 * ms;
        pasos.push(`${f(r, 1)} tn ${silo ? 'verdes ' : ''}por ha = ${f(kg)} kg MS por ha`);
      }
      pasos.unshift(`$${f(porHa)} por ha` + (s.implantacion > 0 && !grano && vida > 1 ? ` (implantación $${f(s.implantacion)} repartida en ${f(vida)} años)` : ''));
      u += porHa / kg;
    }
    if(s.tn){ u += s.tn / (1000 * ms); pasos.push(`más $${f(s.tn)} por tonelada`); }
    if(s.rollo){
      if(!n(a.pesoRollo)) return sin('Falta el peso del rollo');
      u += s.rollo / (n(a.pesoRollo) * ms); pasos.push(`más $${f(s.rollo)} por rollo`);
    }
    if(s.total){
      if(!tnLleno(a)) return sin('Faltan las toneladas del silo lleno');
      estimado = estimado || !n(a.tnLleno);
      u += s.total / (tnLleno(a) * 1000 * ms); pasos.push(`más $${f(s.total)} por todo el silo`);
    }
    const perdida = silo || tipo === 'rollo_alfalfa' ? Math.min(60, n(a.perdidaPct)) : 0;
    if(perdida){ u /= 1 - perdida / 100; pasos.push(`menos ${f(perdida, 1)}% de pérdida`); }
    return { u, falta: '', estimado, pasos };
  }

  // Ficha para cargar los datos de cada alimento
  function ficha(a, lotes){
    const id = esc(a.id), tipo = a.tipo;
    const num = (campo, tit, o = {}) => `<div><label>${tit}</label><input type="number" min="0" step="any" value="${n(a[campo]) || ''}" placeholder="${o.ph || ''}" onchange="setCampoAlim('${id}','${campo}',this.value)"></div>`;
    const nota = t => `<p class="muted" style="font-size:12px;margin:8px 0 0">${t}</p>`;
    const grilla = (...x) => `<div class="grid-4" style="margin-top:12px">${x.join('')}</div>`;
    const kgPh = n(a.kgMsHaM3) ? f(n(a.kgMsHaM3)) + ' (Forrajes)' : '';

    if(!a.esPropio){
      const modos = tipo === 'pastura_verdeo' ? [['tn', 'Por tonelada'], ['ha', 'Por hectárea y corte']] : tipo === 'rollo_alfalfa' ? [['tn', 'Por tonelada'], ['rollo', 'Por rollo']] : [];
      const m = modos.some(x => x[0] === a.modoCompra) ? a.modoCompra : 'tn';
      return grilla(
        modos.length ? `<div><label>Se compra</label><select onchange="setCampoAlim('${id}','modoCompra',this.value)">${modos.map(x => `<option value="${x[0]}" ${x[0] === m ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div>` : '',
        num('precioCompraTn', m === 'ha' ? 'Precio ($ por hectárea)' : m === 'rollo' ? 'Precio ($ por rollo)' : 'Precio ($ por tonelada)'),
        num('fletePorTn', 'Flete ($ por tonelada)'),
        m === 'ha' ? num('kgMsCorteHa', 'Kg de MS por hectárea', { ph: kgPh }) : '',
        m === 'rollo' ? num('pesoRollo', 'Peso del rollo (kg)') : '',
        num('tnCompradas', 'Toneladas compradas'));
    }

    const lote = tipo === 'pastura_verdeo' || tipo === 'silo_reserva'
      ? `<div><label>Lote de Campo (opcional)</label><select onchange="vincularLote('${id}',this.value)"><option value="">Sin lote</option>${lotes.map(l => `<option value="${esc(l.id)}" ${a.fuenteHa === `Campo (${l.nombre})` ? 'selected' : ''}>${esc(l.nombre)} (${f(l.ha, 1)} ha)</option>`).join('')}</select></div>` : '';
    if(tipo === 'pastura_verdeo') return grilla(lote,
      num('vidaUtilAnios', 'Años que dura la pastura'), num('cortesAnio', 'Cortes o pastoreos por año'),
      num('kgMsCorteHa', 'Kg de MS por corte y ha (promedio)', { ph: kgPh }), num('arriendoHa', 'Alquiler del campo ($/ha por año)'))
      + nota('En kilos por corte poné el promedio del año, ya aprovechado. Si queda vacío se usa lo medido en Forrajes, que es un solo momento.');
    if(tipo === 'rollo_alfalfa') return grilla(
      num('vidaUtilAnios', 'Años que dura la pastura'), num('cortesAnio', 'Cortes por año'),
      num('rollosHaCorte', 'Rollos por hectárea y corte'), num('pesoRollo', 'Peso del rollo (kg)'),
      num('perdidaPct', 'Pérdida guardado (%)'), num('arriendoHa', 'Alquiler del campo ($/ha por año)'));
    if(tipo === 'silo_reserva') return grilla(lote,
      num('ha', 'Hectáreas picadas'), num('rindeTnHa', 'Rinde (toneladas verdes por ha)'),
      num('tnLleno', 'Toneladas del silo lleno', { ph: n(a.kgTcLleno) ? f(a.kgTcLleno / 1000, 1) + ' (Forrajes)' : '' }),
      num('perdidaPct', 'Pérdida en el silo (%)'), num('arriendoHa', 'Alquiler del campo ($/ha)'),
      num('vidaUtilAnios', 'Años que dura el cultivo'), num('cortesAnio', 'Picados por año'))
      + nota('Si no se sabe el rinde, se estima con las toneladas del silo lleno y las hectáreas. Si ya estaba empezado, corregí las toneladas. En maíz y sorgo: 1 año y 1 picado.');
    return grilla(num('rindeTnHa', 'Rinde (toneladas por ha)'), num('arriendoHa', 'Alquiler del campo ($/ha)'))
      + nota('Si es un balanceado mezclado en el campo, no hace falta cargar nada: se calcula con su fórmula de Nutrición.');
  }

  function labores(a){
    const id = esc(a.id), tipo = a.tipo;
    return `<div style="margin-top:12px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius);padding:12px">
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><b>Costos de producirlo</b><button type="button" class="mini secondary" onclick="addLabor('${id}')">Agregar costo</button></div>
      <div class="table-wrap" style="margin-top:0"><table class="tabla-item"><thead><tr><th style="text-align:left">Concepto</th><th>Cómo se cobra</th><th>$</th><th>Veces</th><th></th></tr></thead><tbody>
      ${(a.labores || []).map((l, i) => { const k = forma(l, tipo); return `<tr>
        <td style="text-align:left"><input type="text" value="${esc(l.concepto)}" onchange="setLabor('${id}',${i},'concepto',this.value)"></td>
        <td><select onchange="setLabor('${id}',${i},'forma',this.value)">${(FORMAS[tipo] || FORMAS.silo_reserva).map(o => `<option value="${o[0]}" ${o[0] === k ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></td>
        <td><input type="number" step="any" min="0" value="${n(l.costoHa) || ''}" onchange="setLabor('${id}',${i},'costoHa',this.value)"></td>
        <td>${k === 'anio' ? `<input type="number" step="1" min="1" value="${Math.max(1, n(l.vecesAnio))}" onchange="setLabor('${id}',${i},'vecesAnio',this.value)">` : '—'}</td>
        <td><button type="button" class="mini danger" onclick="delLabor('${id}',${i})">Quitar</button></td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }

  return { calcular, ficha, labores };
})();

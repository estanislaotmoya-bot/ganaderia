// ============================================================
// Balance: formulado, entregado y consumido por corral.
//   Formulado -> entregado: problema nutricional (lo que come no es lo que se calculó).
//   Entregado -> consumido: problema de eficiencia (se paga comida que no se come).
// Lo pesado se guarda por fecha de visita. Lo que no se pesó NO se inventa: queda marcado.
// Usa las funciones y los datos de la pantalla Balance.
// ============================================================
(function(){
  const valido = v => v !== undefined && v !== null && v !== '' && !isNaN(Number(v)) && Number(v) >= 0;
  const dato = id => (getOperativaCorral(id).entregas || {})[getFechaVisita()] || { kg: {} };

  function calcular(c){
    const op = getOperativaCorral(c.id), d = dato(c.id), kg = d.kg || {};
    const f = getFactorOperativoMixerCorral(c.id).factorAplicadoMixer;
    const lineas = (c.lineasMixer || []).map(l => {
      const ms = getMsEfectivoInsumo(l.key, l.msPct, l.ordenGrupo.paso).ms;
      const fMS = l.consumoCorralMS * f;
      return { key: l.key, nombre: l.nombre, orden: l.ordenGrupo.paso, ms, fMS, fTC: ms > 0 ? fMS / (ms / 100) : l.consumoCorralTC * f, pesado: valido(kg[l.key]) };
    }).sort((a, b) => a.orden - b.orden);
    const suma = (l, k) => l.reduce((t, x) => t + x[k], 0);
    const pesadas = lineas.filter(l => l.pesado), resto = lineas.filter(l => !l.pesado);
    const sumPes = pesadas.reduce((t, l) => t + Number(kg[l.key]), 0), hayTotal = valido(d.total) && Number(d.total) > 0;
    let factorResto = 1, error = '', totalSirve = false;
    if(hayTotal && resto.length){
      const queda = Number(d.total) - sumPes, plan = suma(resto, 'fTC');
      if(queda < 0) error = 'El total cargado es menor que la suma de los alimentos pesados. No se usa el total.';
      else if(plan > 0){ factorResto = queda / plan; totalSirve = true; }
    } else if(hayTotal && lineas.length && Math.abs(Number(d.total) - sumPes) > Math.max(1, sumPes * 0.02))
      error = 'El total no coincide con la suma de los alimentos (' + fmt(sumPes, 0) + ' kg). Se usa la suma.';
    lineas.forEach(l => {
      l.eTC = l.pesado ? Number(kg[l.key]) : l.fTC * factorResto;
      l.eMS = l.eTC * l.ms / 100;
      l.razon = l.fTC > 0 ? l.eTC / l.fTC : 1;
    });
    const estado = !lineas.length ? null : pesadas.length === lineas.length ? 'completo' : pesadas.length ? 'parcial' : totalSirve ? 'total' : null;
    const r = { lineas, estado, error, totalSirve, fecha: getFechaVisita(), fTC: suma(lineas, 'fTC'), fMS: suma(lineas, 'fMS'), eTC: suma(lineas, 'eTC'), eMS: suma(lineas, 'eMS') };

    // Sobrante: los kilos pesados valen más que el porcentaje a ojo
    r.pctRechazo = null;
    if(valido(d.sobrante) && r.eTC > 0){
      const p = Number(d.sobrante) / r.eTC * 100;
      if(p > 50) r.error = (r.error ? r.error + ' ' : '') + 'El sobrante es más de la mitad de lo entregado: revisá los kilos. No se usa.';
      else { r.pctRechazo = p; r.sobranteOrigen = estado ? 'pesado' : 'pesado, sobre lo formulado'; }
    }
    if(r.pctRechazo === null && valido(op.pctRechazo)){
      r.pctRechazo = Math.min(50, Number(op.pctRechazo)); r.sobranteOrigen = 'porcentaje cargado';
    }
    r.cMS = r.pctRechazo === null ? null : r.eMS * (1 - r.pctRechazo / 100);

    // Un alimento puede ir suelto y también adentro de un balanceado: cada parte con su diferencia
    const razon = Object.fromEntries(lineas.map(l => [l.key, l.razon]));
    r.razonAlimento = l => {
      const p = Object.entries(l.partes || {}), t = p.reduce((s, x) => s + x[1], 0);
      return t > 0 ? p.reduce((s, x) => s + x[1] * (razon[x[0]] ?? 1), 0) / t : 1;
    };
    return r;
  }

  // Composición de la mezcla, por kg de materia seca. Si a un alimento le falta el dato, no se informa.
  function composicion(c, razon, nut){
    let ms = 0, pb = 0, fdn = 0, em = 0, completo = true;
    const ings = (c.dietaM5 && c.dietaM5.ingredientes) || [];
    c.lineasDieta.forEach(l => {
      const base = nut.baseAlimentos[l.alimentoKey] || {}, i = ings.find(x => x.alimentoKey === l.alimentoKey) || {};
      const v = k => { const x = i['p_' + k] ?? base[k]; if(!valido(x)){ completo = false; return 0; } return Number(x); };
      const m = l.kgMSCab * razon(l);
      ms += m; pb += m * v('pb') / 10; fdn += m * v('fdn') / 10; em += m * v('em');
    });
    return ms > 0 && completo ? { pb: pb / ms, fdn: fdn / ms, em: em / ms } : null;
  }

  let firma = '';
  function dibujar(c, modelo){
    const box = $('entregaCaja');
    if(!box) return;
    box.hidden = !(c.lineasMixer || []).length;
    if(box.hidden){ firma = ''; return; }
    const r = calcular(c), d = dato(c.id), kg = d.kg || {};
    const nueva = JSON.stringify([c.id, r.fecha, d, r.lineas.map(l => [l.key, l.nombre, Math.round(l.fTC)])]);
    if(nueva !== firma || !$('entregaResultado')){
      firma = nueva;
      const campo = (k, v, et) => `<input type="number" min="0" step="1" data-ent="${esc(k)}" value="${esc(v ?? '')}" aria-label="${esc(et)}" style="max-width:130px;text-align:right">`;
      box.innerHTML = `<h2>Formulado, entregado y consumido</h2>
        <p class="muted" style="margin-top:0">Kilos tal cual de todo el corral en el día, pesados en la visita del ${esc(r.fecha.split('-').reverse().join('/'))}. Si un alimento se olvidó, poné 0. Lo que no pesaste, dejalo vacío.</p>
        <div style="overflow-x:auto"><table><thead><tr><th>Alimento</th><th class="num">Formulado (kg)</th><th class="num">Entregado (kg)</th></tr></thead><tbody>
        ${r.lineas.map(l => `<tr><td>${esc(l.nombre)}</td><td class="num">${fmt(l.fTC, 0)}</td><td class="num">${campo('kg:' + l.key, kg[l.key], 'Kilos entregados de ' + l.nombre)}</td></tr>`).join('')}
        <tr><td>Total, si solo tenés el total de la balanza</td><td class="num"><b>${fmt(r.fTC, 0)}</b></td><td class="num">${campo('total', d.total, 'Total entregado')}</td></tr>
        <tr><td>Sobrante en el comedero</td><td class="num">—</td><td class="num">${campo('sobrante', d.sobrante, 'Kilos que sobraron')}</td></tr>
        </tbody></table></div><div id="entregaResultado" style="margin-top:14px"></div>`;
      box.querySelectorAll('[data-ent]').forEach(inp => inp.onchange = () => {
        const op = getOperativaCorral(c.id), entregas = Object.assign({}, op.entregas), x = Object.assign({ kg: {} }, entregas[r.fecha]), k = inp.dataset.ent;
        x.kg = Object.assign({}, x.kg);
        const v = inp.value === '' ? undefined : Math.max(0, Number(inp.value));
        if(k.startsWith('kg:')){ if(v === undefined) delete x.kg[k.slice(3)]; else x.kg[k.slice(3)] = v; }
        else if(v === undefined) delete x[k]; else x[k] = v;
        entregas[r.fecha] = x;
        stateM6.operativaPorCorral[c.id] = Object.assign({}, op, { entregas });
        saveStateM6();
        const m = construirModeloIntegrado(); // también actualiza lo que lee Costos
        const cc = m.corrales.find(y => y.id === c.id) || c;
        // Para el seguimiento queda el porcentaje que sobró ese día
        const z = calcular(cc);
        if(z.estado && z.sobranteOrigen === "pesado") x.pctSobrante = Math.round(z.pctRechazo * 10) / 10; else delete x.pctSobrante;
        saveStateM6();
        // Se marca como ya dibujado: así no se pierde el lugar al pasar al casillero siguiente
        firma = JSON.stringify([c.id, r.fecha, x, calcular(cc).lineas.map(l => [l.key, l.nombre, Math.round(l.fTC)])]);
        resultado(cc, m);
      });
    }
    resultado(c, modelo);
  }

  const signo = (v, dec) => (v > 0 ? '+' : '') + fmt(v, dec);
  function resultado(c, modelo){
    const box = $('entregaResultado');
    if(!box) return;
    const r = calcular(c), cab = c.cabezas || 1, nut = leerNutricionM5(modelo.estId);
    const como = { completo: 'pesado', parcial: 'pesado en parte', total: 'solo el total pesado' };
    const tarjeta = (t, v, s) => `<div class="kpi-mini"><div class="k-lbl">${t}</div><div class="k-val">${v}</div><div class="k-sub">${s}</div></div>`;
    let h = r.error ? `<div class="alerta-card warn"><div class="info"><p>${esc(r.error)}</p></div></div>` : '';
    h += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px">
      ${tarjeta('Formulado', fmt(r.fMS / cab, 1) + ' kg MS', 'por animal')}
      ${tarjeta('Entregado', r.estado ? fmt(r.eMS / cab, 1) + ' kg MS' : 'Sin pesar', r.estado ? 'por animal, ' + como[r.estado] : 'Costos usa lo formulado')}
      ${tarjeta('Consumido', r.estado && r.cMS !== null ? fmt(r.cMS / cab, 1) + ' kg MS' : 'Sin medir', !r.estado ? 'falta pesar lo entregado' : r.cMS === null ? 'falta el sobrante' : 'sobra ' + fmt(r.pctRechazo, 1) + '%, ' + r.sobranteOrigen)}
    </div>`;

    // 1. Problema nutricional
    h += '<h3 style="margin-top:16px">De lo formulado a lo entregado: nutrición</h3>';
    if(!r.estado) h += '<p class="muted">Cargá los kilos pesados para ver si ' + (GG.esFeedlot() ? 'el corral' : 'la vaca') + ' recibe lo que se calculó.</p>';
    else {
      const dif = r.fMS > 0 ? (r.eMS / r.fMS - 1) * 100 : 0;
      const filas = [['Comida, kg MS por animal', r.fMS / cab, r.eMS / cab, 1]];
      const a = r.estado === 'total' ? null : composicion(c, () => 1, nut), b = a && composicion(c, r.razonAlimento, nut);
      if(a && b) filas.push(['Proteína, % de la MS', a.pb, b.pb, 1], ['Fibra FDN, % de la MS', a.fdn, b.fdn, 1], ['Energía, Mcal por kg MS', a.em, b.em, 2]);
      h += `<div style="overflow-x:auto"><table><thead><tr><th></th><th class="num">Formulado</th><th class="num">Entregado</th><th class="num">Diferencia</th></tr></thead><tbody>${
        filas.map(f => `<tr><td>${f[0]}</td><td class="num">${fmt(f[1], f[3])}</td><td class="num">${fmt(f[2], f[3])}</td><td class="num">${signo(f[2] - f[1], f[3])}</td></tr>`).join('')}</tbody></table></div>`;
      if(r.estado === 'total') h += '<p class="muted">Con el total solo no se sabe si la mezcla está bien: hay que pesar cada alimento.</p>';
      if(r.estado === 'parcial') h += '<p class="muted">Sin pesar: ' + r.lineas.filter(l => !l.pesado).map(l => esc(l.nombre)).join(', ') + '. Para eso se usa ' + (r.totalSirve ? 'lo que queda del total' : 'lo formulado') + '.</p>';
      const mal = r.lineas.filter(l => l.pesado && l.fTC > 0 && Math.abs(l.razon - 1) >= 0.05).sort((x, y) => Math.abs(y.razon - 1) - Math.abs(x.razon - 1));
      mal.forEach(l => { const p = (l.razon - 1) * 100;
        h += `<div class="alerta-card ${Math.abs(p) >= 10 ? 'danger' : 'warn'}"><div class="info"><h4>${esc(l.nombre)}: ${l.eTC === 0 ? 'no se cargó' : fmt(Math.abs(p), 0) + '% de ' + (p > 0 ? 'más' : 'menos')}</h4><p>Formulado ${fmt(l.fTC, 0)} kg, entregado ${fmt(l.eTC, 0)} kg.</p></div><div class="valor">${signo(p, 0)}%</div></div>`; });
      if(!mal.length && r.estado === 'completo') h += `<p>La carga coincide con lo formulado (${signo(dif, 1)}% de comida).</p>`;
    }

    // 2. Problema de eficiencia
    h += '<h3 style="margin-top:16px">De lo entregado a lo consumido: eficiencia</h3>';
    if(r.pctRechazo === null) h += '<p class="muted">Cargá el sobrante, en kilos acá o en porcentaje más abajo. Sin ese dato no se sabe cuánto come.</p>';
    else {
      const p = r.pctRechazo, cls = p > 10 ? 'danger' : p > 5 || p < 2 ? 'warn' : 'ok';
      h += `<div class="alerta-card ${cls}"><div class="info"><h4>Sobrante en el comedero</h4>
        <p>Queda en el comedero el ${fmt(p, 1)}% de lo entregado. Referencia: 2 a 5%. Son ${fmt(r.eMS * p / 100, 0)} kg de MS por día${r.estado ? '' : ', calculado sobre lo formulado porque no se pesó la entrega'}.</p></div><div class="valor">${fmt(p, 1)}%</div></div>`;
      if(r.sobranteOrigen.startsWith('pesado')) h += '<p class="muted">Se usan los kilos pesados, no el porcentaje de más abajo.</p>';
    }
    box.innerHTML = h;
  }

  window.GGEntrega = { calcular, dibujar };
})();

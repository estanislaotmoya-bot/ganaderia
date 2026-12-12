// ============================================================
// Balance: la mezcladora de balanceado (paso previo al mixer).
// Ingredientes del stock -> tanda de balanceado -> mixer.
// Usa las funciones y los datos de la pantalla Balance.
// ============================================================
(function(){
  const clave = (estId, balId) => estId + '|' + balId;
  const idStock = k => String(k || '').replace(/^campo_(lote|reserva|grano)_/, '');
  const hechoKg = (estId, balId) => Math.max(0, num(stateM6.mezcladora[clave(estId, balId)]?.hechoKg, 0));

  // Fórmula del balanceado: cuánto lleva de cada cosa (fracción en kg tal cual).
  function formula(bal, nut, inv){
    const subs = (bal.ingredientes || []).filter(s => s && s.alimentoKey && num(s.kgTalCual, 0) > 0);
    const tot = subs.reduce((s, x) => s + num(x.kgTalCual, 0), 0);
    return subs.map(s => {
      const base = nut.baseAlimentos[s.alimentoKey] || {};
      const rec = resolverRecursoM3(base.nombre || s.alimentoKey, base.idInsumo || idStock(s.alimentoKey), inv);
      return { id: rec ? rec.id : idStock(s.alimentoKey), rec, nombre: rec ? rec.nombre : (base.nombre || s.alimentoKey), frac: num(s.kgTalCual, 0) / tot, ms: num(s.p_ms ?? base.ms ?? rec?.msPct, 88) };
    });
  }

  // kg MS de un insumo que ya están dentro de balanceado hecho (siguen siendo stock).
  window.msEnBalanceadoHecho = function(idInsumo, estId, nut, inv){
    return nut.balanceados.reduce((s, b) => {
      const kg = hechoKg(estId, b.id);
      if(!kg) return s;
      return s + formula(b, nut, inv).filter(x => x.id === idInsumo).reduce((t, x) => t + kg * x.frac * x.ms / 100, 0);
    }, 0);
  };

  function precios(estId){
    const eco = GG.leer(CLAVES.ECONOMIA) || {};
    const pe = eco.porEstablecimiento || {};
    const al = (pe[estId] || Object.values(pe)[0] || eco).alimentos || [];
    return (id, nombre) => {
      const a = al.find(x => String(x.id) === String(id)) || al.find(x => norm(x.nombre) === norm(nombre));
      if(a && a.esPropio && typeof GGCosto !== "undefined") return GGCosto.calcular(a).u * num(a.msPct, 88) / 100; // grano propio
      return a ? (num(a.precioCompraTn, 0) + num(a.fletePorTn, 0)) / 1000 : 0;
    };
  }

  // Suma o resta kg tal cual al stock de un grano de Forrajes. Devuelve false si no es un grano cargado ahí.
  function moverStock(estId, id, deltaTC){
    let hallado = false;
    const toca = g => {
      if(!g || String(g.id) !== String(id)) return;
      hallado = true;
      const ms = num(g.msPct, 88) / 100;
      const tc = Math.max(0, num(g.netoKgTc, 0) + deltaTC);
      g.netoKgTc = tc; g.netoKgMs = tc * ms;
      if('netoTnTc' in g){ g.netoTnTc = tc / 1000; g.netoTnMs = tc * ms / 1000; }
      if(g.cantidad !== undefined && g.unidadCarga){
        const u = { tn_TC: 1 / 1000, kg_TC: 1, tn_MS: ms / 1000, kg_MS: ms }[g.unidadCarga];
        if(u) g.cantidad = Math.max(0, num(g.cantidad, 0) + deltaTC * u);
      }
    };
    [CLAVES.FORRAJE, CLAVES.FORRAJE_V23].forEach(k => {
      const st = GG.leer(k);
      if(!st) return;
      const b = st.byEstab && st.byEstab[estId];
      [b && b.granos, st.granos, st.stocksNormalizados].forEach(l => Array.isArray(l) && l.forEach(toca));
      localStorage.setItem(k, JSON.stringify(st));
    });
    const s1 = GG.leer(CLAVES.FORRAJE_STOCKS);
    if(s1 && Array.isArray(s1.stocks)){ s1.stocks.forEach(toca); localStorage.setItem(CLAVES.FORRAJE_STOCKS, JSON.stringify(s1)); }
    return hallado;
  }

  // Kg por día (tal cual) de cada balanceado, por corral.
  function uso(modelo){
    const m = {};
    modelo.corrales.forEach(c => (c.lineasMixer || []).filter(l => l.balId).forEach(l => {
      const kg = l.consumoCorralTC * getFactorOperativoMixerCorral(c.id).factorAplicadoMixer;
      (m[l.balId] = m[l.balId] || []).push({ corral: c.nombre, kg, cab: kg / Math.max(1, c.cabezas) });
    }));
    return m;
  }

  window.textoMezcladora = function(){
    const modelo = window.__modeloMezcla;
    if(!modelo) return [];
    const nut = leerNutricionM5(modelo.estId), u = uso(modelo);
    return nut.balanceados.filter(b => u[b.id]).map(b => {
      const tanda = num(stateM6.mezcladora[clave(modelo.estId, b.id)]?.tandaKg, 1000);
      return `\n🧪 *Mezcladora — ${b.nombre}* (tanda de ${fmt(tanda, 0)} kg)\n` + formula(b, nut, modelo.inventarioM3).map(x => `  • ${x.nombre}: *${fmt(tanda * x.frac, 0)} kg*`).join('\n');
    });
  };

  window.renderMezcladora = function(modelo){
    const box = $('mezcladoraBox');
    if(!box) return;
    window.__modeloMezcla = modelo;
    const est = modelo.estId, nut = leerNutricionM5(est), u = uso(modelo), precio = precios(est);
    const bals = nut.balanceados.filter(b => formula(b, nut, modelo.inventarioM3).length && (u[b.id] || hechoKg(est, b.id) > 0));
    if(!bals.length){ box.innerHTML = '<p class="muted">Ninguna ración usa balanceado propio. La fórmula se arma en Nutrición y se agrega a la ración de un corral.</p>'; return; }

    box.innerHTML = bals.map(b => {
      const k = clave(est, b.id), cfg = stateM6.mezcladora[k] || {};
      const tanda = Math.max(1, num(cfg.tandaKg, 1000));
      const f = formula(b, nut, modelo.inventarioM3);
      const dia = (u[b.id] || []).reduce((s, x) => s + x.kg, 0);
      const costos = f.map(x => precio(x.id, x.nombre));
      const falta = f.filter((x, i) => costos[i] <= 0);
      const costoKg = f.reduce((s, x, i) => s + x.frac * costos[i], 0);
      const posibles = Math.min(...f.map(x => x.rec ? x.rec.kgTC / (tanda * x.frac) : 0));
      const limita = f.slice().sort((x, y) => (x.rec ? x.rec.kgTC / x.frac : 0) - (y.rec ? y.rec.kgTC / y.frac : 0))[0];
      const hecho = hechoKg(est, b.id);
      const dato = (t, v, s) => `<div style="border:1px solid var(--border);border-radius:8px;padding:10px 12px"><div class="muted" style="font-size:11px">${t}</div><div style="font-size:18px;font-weight:700">${v}</div><div class="muted" style="font-size:11px">${s}</div></div>`;
      const tandas = stateM6.tandas.filter(t => t.clave === k).slice(-5).reverse();

      return `<div style="border:1px solid var(--border);border-radius:10px;padding:14px;margin-top:12px">
        <div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:10px">
          <h3 style="margin:0">🧪 ${esc(b.nombre)}</h3>
          <div class="row" style="gap:10px;align-items:flex-end">
            <div><label>Tamaño de la tanda (kg)</label><input type="number" min="1" step="50" style="width:130px" value="${tanda}" data-mz="tandaKg" data-k="${esc(k)}"></div>
            <div><label>Ya hecho, en el galpón (kg)</label><input type="number" min="0" step="10" style="width:130px" value="${Math.round(hecho)}" data-mz="hechoKg" data-k="${esc(k)}"></div>
          </div>
        </div>
        <div class="grid-2" style="align-items:start">
          <div><b>1. A la mezcladora (una tanda)</b>
            <div style="overflow-x:auto"><table><thead><tr><th>Ingrediente</th><th class="num">Cargar</th><th class="num">Parte</th><th class="num">Stock</th></tr></thead><tbody>
            ${f.map(x => `<tr><td>${esc(x.nombre)}</td><td class="num"><b>${fmt(tanda * x.frac, 0)} kg</b></td><td class="num">${fmt(x.frac * 100, 1)}%</td><td class="num">${x.rec ? fmt(x.rec.kgTC, 0) + ' kg' : 'sin stock'}</td></tr>`).join('')}
            <tr><td><b>Total</b></td><td class="num"><b>${fmt(tanda, 0)} kg</b></td><td class="num">100%</td><td></td></tr></tbody></table></div>
          </div>
          <div><b>2. Del balanceado hecho, al mixer (por día)</b>
            <div style="overflow-x:auto"><table><thead><tr><th>Corral</th><th class="num">Por vaca</th><th class="num">Al mixer</th></tr></thead><tbody>
            ${(u[b.id] || []).map(x => `<tr><td>${esc(x.corral)}</td><td class="num">${fmt(x.cab, 1)} kg</td><td class="num"><b>${fmt(x.kg, 0)} kg</b></td></tr>`).join('') || '<tr><td colspan="3" class="muted">Hoy ninguna ración lo usa.</td></tr>'}
            <tr><td><b>Total</b></td><td></td><td class="num"><b>${fmt(dia, 0)} kg</b></td></tr></tbody></table></div>
          </div>
        </div>
        <div class="grid-4" style="margin-top:12px">
          ${dato('Una tanda alcanza para', dia > 0 ? fmt(tanda / dia, 1) + ' días' : '—', dia > 0 ? fmt(dia * 7 / tanda, 1) + ' tandas por semana' : '')}
          ${dato('Lo ya hecho alcanza para', dia > 0 ? fmt(hecho / dia, 1) + ' días' : '—', fmt(hecho, 0) + ' kg en el galpón')}
          ${dato('Con el stock se pueden hacer', fmt(Math.floor(posibles), 0) + ' tandas', limita ? 'primero se acaba: ' + esc(limita.nombre) : '')}
          ${dato('Costo del balanceado', falta.length ? '—' : '$' + fmt(costoKg, 0) + '/kg', falta.length ? 'falta precio en Costos: ' + falta.map(x => esc(x.nombre)).join(', ') : '$' + fmt(costoKg * tanda, 0) + ' la tanda')}
        </div>
        <div class="row" style="margin-top:12px"><button type="button" data-tanda="${esc(b.id)}">✅ Hice una tanda (baja el stock)</button></div>
        ${tandas.length ? `<details style="margin-top:10px"><summary>Últimas tandas</summary>${tandas.map(t => `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border)"><span>${esc(t.fecha)} · ${fmt(t.kg, 0)} kg${t.costoKg ? ' · $' + fmt(t.costoKg, 0) + '/kg' : ''}</span><button type="button" class="secondary small" data-deshacer="${t.id}">Deshacer</button></div>`).join('')}</details>` : ''}
      </div>`;
    }).join('');

    box.querySelectorAll('[data-mz]').forEach(i => i.onchange = () => {
      const c = stateM6.mezcladora[i.dataset.k] = stateM6.mezcladora[i.dataset.k] || {};
      c[i.dataset.mz] = Math.max(i.dataset.mz === 'tandaKg' ? 1 : 0, num(i.value, 0));
      saveStateM6(); renderTodo();
    });
    box.querySelectorAll('[data-tanda]').forEach(bt => bt.onclick = async () => {
      const b = bals.find(x => x.id === bt.dataset.tanda), k = clave(est, b.id);
      const cfg = stateM6.mezcladora[k] = stateM6.mezcladora[k] || {};
      const kg = Math.max(1, num(cfg.tandaKg, 1000));
      const f = formula(b, nut, modelo.inventarioM3);
      const corto = f.filter(x => x.rec && x.rec.kgTC < kg * x.frac - 0.01);
      if(corto.length){ await agroModal({ type: 'alert', message: `No alcanza el stock para esta tanda: ${corto.map(x => `${x.nombre} (hay ${fmt(x.rec.kgTC, 0)} kg y hacen falta ${fmt(kg * x.frac, 0)})`).join(', ')}.` }); return; }
      const ok = await agroModal({ type: 'confirm', message: `Se descuentan del stock ${f.map(x => `${fmt(kg * x.frac, 0)} kg de ${x.nombre}`).join(' y ')}, y quedan ${fmt(kg, 0)} kg más de ${b.nombre}. ¿Confirmás?` });
      if(!ok) return;
      const items = f.map(x => ({ id: x.id, nombre: x.nombre, kg: kg * x.frac, bajado: moverStock(est, x.id, -kg * x.frac) }));
      cfg.hechoKg = hechoKg(est, b.id) + kg;
      const pr = f.map(x => precio(x.id, x.nombre));
      stateM6.tandas.push({ id: uid(), clave: k, balId: b.id, fecha: getFechaVisita(), kg, items, costoKg: pr.every(p => p > 0) ? f.reduce((s, x, i) => s + x.frac * pr[i], 0) : null });
      saveStateM6(); renderTodo();
      const sin = items.filter(x => !x.bajado);
      if(sin.length) await agroModal({ type: 'alert', message: `No pude descontar ${sin.map(x => x.nombre).join(', ')}: no está cargado en Forrajes como grano o subproducto.` });
    });
    box.querySelectorAll('[data-deshacer]').forEach(bt => bt.onclick = async () => {
      const t = stateM6.tandas.find(x => x.id === bt.dataset.deshacer);
      if(!t || !await agroModal({ type: 'confirm', message: `¿Deshacer la tanda de ${fmt(t.kg, 0)} kg? Los ingredientes vuelven al stock.` })) return;
      t.items.filter(x => x.bajado).forEach(x => moverStock(est, x.id, x.kg));
      const c = stateM6.mezcladora[t.clave];
      if(c) c.hechoKg = Math.max(0, num(c.hechoKg, 0) - t.kg);
      stateM6.tandas = stateM6.tandas.filter(x => x !== t);
      saveStateM6(); renderTodo();
    });
  };
})();

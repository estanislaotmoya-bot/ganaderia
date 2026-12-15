// ============================================================
// Visitas: guarda los números principales del campo en una fecha, para comparar una visita con otra.
// Regla: lo que falta o quedó viejo se guarda vacío. Nunca se inventa un número.
// ============================================================
const GGVisitas = (function(){
  const n = v => (v === null || v === undefined || v === '' || isNaN(Number(v))) ? 0 : Number(v);
  const limpio = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  // clave, nombre, decimales
  const FILAS_FEEDLOT = [
    ['cabezas', 'Animales encerrados', 0], ['kgProd', 'Kilos producidos por día', 0], ['adpv', 'Aumento diario, kg por cabeza', 2], ['msCab', 'Comida por cabeza, kg MS por día', 1],
    ['conversion', 'Kg de comida por kg ganado', 1], ['sobrante', 'Sobra en el comedero, %', 1], ['costoKg', 'Comida por kilo producido, $', 0],
    ['siloTn', 'Silo, toneladas de MS', 1], ['comidaTn', 'Toda la comida guardada, toneladas de MS', 1], ['diasMin', 'Días que alcanza lo primero que se termina', 0]
  ];
  const FILAS_TAMBO = [
    ['cabezas', 'Animales', 0], ['ordene', 'Vacas en ordeñe', 0], ['litros', 'Leche, litros por día', 0], ['litrosVaca', 'Litros por vaca', 1],
    ['msVaca', 'Comida por vaca en ordeñe, kg MS por día', 1], ['litrosKg', 'Litros por kg de comida', 2], ['sobrante', 'Sobra en el comedero, %', 1], ['urea', 'Urea en la leche del tanque, mg/dl', 1], ['costoLitro', 'Comida por litro, $', 2], ['pctComida', 'De cada $100 de leche, se van en comida', 0],
    ['siloTn', 'Silo, toneladas de MS', 1], ['comidaTn', 'Toda la comida guardada, toneladas de MS', 1], ['diasMin', 'Días que alcanza lo primero que se termina', 0]
  ];
  const FILAS = GG.esFeedlot() ? FILAS_FEEDLOT : FILAS_TAMBO;

  function calcular(){
    const est = GG.establecimiento(), v = {}, faltan = [];
    if(!est) return { valores: v, faltan };
    const suyo = x => { const id = x && (x.establishmentId ?? x.establecimientoId); return !!x && (!id || id === 'default' || String(id) === String(est.id)); };
    if(GG.esFeedlot()) return calcularFeedlot(est, v, faltan, suyo);

    const r = GG.rodeo() || {}, vivos = (r.animales || []).filter(a => a.activo !== false);
    const lotesAnimales = (r.corralesNRC || []).reduce((t, c) => t + n(c.cantidad ?? c.cabezas), 0);
    if(vivos.length + lotesAnimales) v.cabezas = vivos.length + lotesAnimales; else faltan.push('animales en Rodeo');
    const ord = vivos.filter(a => a.categoriaKey === 'vaca_ordene').length;
    if(ord) v.ordene = ord;

    const st = ((GG.leer(CLAVES.FORRAJE_STOCKS) || {}).stocks || []).filter(suyo), tn = l => l.reduce((t, s) => t + n(s.netoTnMs), 0);
    if(st.length){ v.comidaTn = tn(st); v.siloTn = tn(st.filter(s => s.categoria === 'Silo Conservado')); } else faltan.push('comida en Forrajes');

    const bal = GG.leer(CLAVES.BALANCE_PUENTE), eco = GG.leer(CLAVES.ECONOMIA_PUENTE), balOk = suyo(bal) && !GG.faltaPasarPorBalance();
    const dias = balOk ? (bal.stockConsolidado || []).map(s => s.diasAutonomia).filter(d => d !== null && d !== undefined && !isNaN(d)) : [];
    if(dias.length) v.diasMin = Math.floor(Math.min(...dias));

    const alDia = balOk && suyo(eco) && String(eco.fechaActualizacion || '') >= String(bal.actualizadoEn || '') && (eco.corrales || []).some(c => n(c.entregadoMS) > 0);
    if(!alDia) faltan.push('raciones cargadas en Nutrición');
    else {
      const oc = eco.corrales.filter(c => c.esOrdene), suma = k => oc.reduce((t, c) => t + n(c[k]), 0), cab = suma('cabezas');
      // El control lechero cuenta si es de esta visita (hasta 15 días)
      const deAhora = f => f && Math.abs(new Date(f) - new Date(GG.fechaVisita())) <= 15 * 864e5;
      const controlViejo = oc.some(c => c.litrosOrigen === 'control') && !(r.registros || []).some(x => x.tipo === 'leche' && deAhora(x.fecha));
      if(controlViejo) faltan.push('control lechero de esta visita (el último es viejo)');
      const litros = controlViejo ? 0 : suma('litrosDia');
      if(litros > 0){
        v.litros = litros;
        if(cab > 0) v.litrosVaca = litros / cab;
        v.lecheEstimada = oc.some(c => c.litrosOrigen === 'estimado');
      } else if(!controlViejo) faltan.push('control lechero');
      if(cab > 0 && suma('consumidoMS') > 0){
        v.msVaca = suma('consumidoMS') / cab;
        if(litros > 0) v.litrosKg = litros / suma('consumidoMS');
        v.comidaEstimada = !oc.every(c => c.entrega && c.rechazoMedido);
        if(v.comidaEstimada) faltan.push('pesar lo entregado y lo que sobra (la comida queda según la ración)');
      }
      if(oc.length && oc.every(c => c.rechazoMedido) && suma('entregadoMS') > 0) v.sobrante = (1 - suma('consumidoMS') / suma('entregadoMS')) * 100;
      const sinPrecio = (eco.alimentos || []).filter(a => n(a.consumoMS_dia) > 0 && !(n(a.costoKgMSActivo) > 0));
      if(sinPrecio.length) faltan.push('precio de ' + sinPrecio.map(a => a.nombre).join(', '));
      else if(litros > 0){
        v.costoLitro = suma('costoEntregadoDia') / litros;
        if(n(eco.precioNetoLeche) > 0) v.pctComida = v.costoLitro / n(eco.precioNetoLeche) * 100;
      }
    }
    const tq = ((GG.leer(CLAVES.TANQUE) || {})[est.id] || []).find(x => x.fecha === GG.fechaVisita());
    if(tq && tq.urea !== null && tq.urea !== undefined) v.urea = tq.urea;
    return { valores: v, faltan };
  }

  // Feedlot: cabezas, kilos producidos, aumento, conversión y costo del kilo producido (de Rdo. económico)
  function calcularFeedlot(est, v, faltan, suyo){
    const fr = (GG.leer(CLAVES.FEEDLOT_RODEO) || {})[est.id] || {}, hoy = GG.fechaVisita();
    const corr = (fr.corrales || []).filter(c => c.ingreso && c.ingreso.fecha && c.ingreso.fecha <= hoy && !(c.salida && c.salida.fecha && c.salida.fecha <= hoy));
    const cab = corr.reduce((t, c) => t + Math.max(0, n(c.ingreso.cabezas) - (c.bajas || []).filter(b => b.fecha && b.fecha <= hoy).reduce((s, b) => s + n(b.cabezas), 0)), 0);
    if(cab > 0) v.cabezas = cab; else faltan.push('corrales en Rodeo');
    const st = ((GG.leer(CLAVES.FORRAJE_STOCKS) || {}).stocks || []).filter(suyo), tn = l => l.reduce((t, s) => t + n(s.netoTnMs), 0);
    if(st.length){ v.comidaTn = tn(st); v.siloTn = tn(st.filter(s => s.categoria === 'Silo Conservado')); }
    const bal = GG.leer(CLAVES.BALANCE_PUENTE), eco = GG.leer(CLAVES.ECONOMIA_PUENTE), balOk = suyo(bal) && !GG.faltaPasarPorBalance();
    const dias = balOk ? (bal.stockConsolidado || []).map(s => s.diasAutonomia).filter(d => d !== null && d !== undefined && !isNaN(d)) : [];
    if(dias.length) v.diasMin = Math.floor(Math.min(...dias));
    const alDia = balOk && suyo(eco) && String(eco.fechaActualizacion || '') >= String(bal.actualizadoEn || '') && (eco.corrales || []).some(c => n(c.entregadoMS) > 0);
    if(!alDia){ faltan.push('raciones cargadas en Nutrición'); return { valores: v, faltan }; }
    const oc = eco.corrales.filter(c => c.esEngorde), conGan = oc.filter(c => n(c.kgGanadosDia) > 0), suma = (l, k) => l.reduce((t, c) => t + n(c[k]), 0);
    const cabC = suma(oc, 'cabezas');
    if(cabC > 0 && suma(oc, 'consumidoMS') > 0) v.msCab = suma(oc, 'consumidoMS') / cabC;
    const kg = suma(conGan, 'kgGanadosDia');
    if(kg > 0){
      v.kgProd = kg; v.adpv = kg / suma(conGan, 'cabezas'); v.conversion = suma(conGan, 'consumidoMS') / kg;
      if(suma(conGan, 'costoEntregadoDia') > 0) v.costoKg = suma(conGan, 'costoEntregadoDia') / kg; else faltan.push('precio de los alimentos');
    } else faltan.push('dos pesadas por corral en Rodeo');
    if(conGan.length < oc.length) faltan.push('pesadas en ' + oc.filter(c => !(n(c.kgGanadosDia) > 0)).map(c => c.nombre).join(', '));
    v.comidaEstimada = !oc.every(c => c.entrega && c.rechazoMedido);
    if(v.comidaEstimada) faltan.push('pesar lo entregado y lo que sobra (la comida queda según la ración)');
    if(oc.length && oc.every(c => c.rechazoMedido) && suma(oc, 'entregadoMS') > 0) v.sobrante = (1 - suma(oc, 'consumidoMS') / suma(oc, 'entregadoMS')) * 100;
    return { valores: v, faltan };
  }

  const todas = () => GG.leer(CLAVES.VISITAS) || {};
  const del = id => (todas()[id] || []).slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
  function poner(id, lista){ const t = todas(); t[id] = lista; localStorage.setItem(CLAVES.VISITAS, JSON.stringify(t)); }
  function guardar(){
    const est = GG.establecimiento(), fecha = GG.fechaVisita();
    poner(est.id, del(est.id).filter(x => x.fecha !== fecha).concat({ fecha, valores: calcular().valores }));
  }

  // Qué se midió en esta visita y qué falta, con la pantalla donde se carga.
  function revisar(){
    const est = GG.establecimiento(), f = GG.fechaVisita(), c = calcular().valores, r = GG.rodeo() || {}, regs = r.registros || [];
    const deAhora = x => !!x && Math.abs(new Date(x) - new Date(f)) <= 10 * 864e5, alguna = o => Object.keys(o || {}).some(deAhora);
    const ops = Object.values(GG.balance().operativaPorCorral || {});
    const anotado = k => ops.some(o => (deAhora(o.fecha || f) && o[k] !== undefined && o[k] !== "") || Object.entries(o.porFecha || {}).some(([d, x]) => deAhora(d) && x[k] !== undefined && x[k] !== ""));
    const grupos = (r.corrales || []).concat(r.corralesNRC || []);
    const suyas = ((GG.leer(CLAVES.NUTRICION) || {}).categorias || []).filter(x => !x.establishmentId || x.establishmentId === est.id);
    const hayPre = grupos.some(g => g.etapa === "preparto" || /pre ?-?parto/i.test((g.categoria || "") + " " + (g.nombre || "")));
    const eco = GG.leer(CLAVES.ECONOMIA_PUENTE), sinPrecio = ((eco && eco.alimentos) || []).filter(a => n(a.consumoMS_dia) > 0 && !(n(a.costoKgMSActivo) > 0));
    const raciones = suyas.some(x => (x.ingredientes || []).some(i => i.alimentoKey));
    const l = [
      ["Animales del rodeo", "Rodeo", !!c.cabezas], ["Comida guardada", "Forrajes", c.comidaTn > 0], ["Raciones", "Nutrición", raciones],
    ];
    if(GG.esFeedlot()){
      const fr = (GG.leer(CLAVES.FEEDLOT_RODEO) || {})[est.id] || {};
      l.push(["Pesadas de los corrales", "Rodeo", (fr.corrales || []).some(x => (x.pesadas || []).some(p => deAhora(p.fecha) && n(p.peso) > 0))]);
    } else l.push(["Control lechero", "Rodeo", regs.some(x => x.tipo === "leche" && deAhora(x.fecha))], ["Condición corporal", "Rodeo", regs.some(x => x.tipo === "cc" && deAhora(x.fecha)) || grupos.some(g => Object.entries(g.mediciones || {}).some(([d, x]) => deAhora(d) && x.cc))]);
    if(hayPre) l.push(["pH de orina del preparto", "Rodeo", grupos.some(g => Object.entries(g.mediciones || {}).some(([d, x]) => deAhora(d) && x.phOrina))]);
    l.push(["Penn State de las raciones", "Nutrición", suyas.some(x => alguna(x.pennPorFecha))], ["Nota de comedero", "Balance", anotado("scoreComedero")],
      ["Comida entregada, pesada en el mixer", "Balance", ops.some(o => alguna(o.entregas))], ["Bosta y rumia", "Balance", anotado("scoreBosta") || anotado("pctRumia")],
      ["Precios de los alimentos" + (sinPrecio.length ? " (" + sinPrecio.map(a => a.nombre).join(", ") + ")" : ""), "Rdo. económico", !!(eco && (eco.alimentos || []).length) && !sinPrecio.length]);
    return l.map(x => ({ nombre: x[0], modulo: x[1], listo: x[2] }));
  }
  async function terminar(){
    const b = document.getElementById("visitaGuardar");
    b.disabled = true; b.textContent = "Revisando la visita…";
    await GG.ponerAlDia();
    b.disabled = false; b.textContent = "Terminar visita";
    const est = GG.establecimiento(), f = GG.fechaVisita(), l = revisar(), falta = l.filter(x => !x.listo), ya = del(est.id).some(x => x.fecha === f);
    const ov = document.createElement("div"), box = document.createElement("div");
    ov.className = "modal-overlay"; box.className = "modal-box"; box.style.cssText = "max-height:85vh;overflow:auto";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Terminar visita");
    const renglon = x => "<div style=\"display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--border)\"><span style=\"flex:1\">" + limpio(x.nombre) + "</span>" +
      (x.listo ? "<span class=\"muted\">Listo</span>" : "<a href=\"" + encodeURI(GG.menuDelSistema().find(m => m.nombre === x.modulo).archivo) + "\">Ir a " + x.modulo + "</a>") + "</div>";
    box.innerHTML = "<h3 style=\"margin:0 0 4px\">Visita del " + dia(f) + "</h3><p class=\"note\" style=\"margin:0 0 12px\">" + (falta.length ? "Sin medir en esta visita: " + falta.length + " de " + l.length + ". Podés guardarla igual: eso queda como Sin medir." : "Está todo medido.") + "</p>" +
      falta.map(renglon).join("") + l.filter(x => x.listo).map(renglon).join("") + (ya ? "<p class=\"note\" style=\"margin:12px 0 0\">Ya hay una visita guardada de ese día: se reemplaza por los números de ahora.</p>" : "") +
      "<div style=\"display:flex;gap:8px;justify-content:flex-end;margin-top:16px\"><button class=\"secondary\" data-no>Volver</button><button data-si>Guardar visita</button></div>";
    ov.append(box); document.body.append(ov);
    const cerrar = () => ov.remove();
    box.querySelector("[data-no]").onclick = cerrar;
    box.querySelector("[data-si]").onclick = () => { guardar(); cerrar(); dibujar(); };
    ov.onkeydown = e => { if(e.key === "Escape") cerrar(); };
    box.querySelector("[data-si]").focus();
  }

  const num = (v, d) => v === undefined || v === null ? '—' : Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dia = f => f.split('-').reverse().join('/');

  function dibujar(){
    const caja = document.getElementById('visitasCaja');
    if(!caja) return;
    const est = GG.establecimiento();
    caja.hidden = !est;
    if(!est) return;
    const lista = del(est.id), vistas = lista.slice(-4), ult = vistas[vistas.length - 1], ant = vistas[vistas.length - 2];
    let h = '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><h2 style="margin:0">Visitas de ' + limpio(est.name || est.nombre) + '</h2>' +
      '<div class="note">' + (lista.length ? 'Guardadas: ' + lista.length + '.' : 'Al terminar la visita, guardá sus números para compararlos con la próxima.') + '</div></div>' +
      '<button id="visitaGuardar">Terminar visita</button></div>';
    if(ult){
      h += '<div style="overflow-x:auto;margin-top:12px"><table><thead><tr><th></th>' + vistas.map(x => '<th style="text-align:right;white-space:nowrap">' + dia(x.fecha) +
        ' <button class="small secondary" data-borrar="' + limpio(x.fecha) + '" aria-label="Borrar la visita del ' + dia(x.fecha) + '">✕</button></th>').join('') + (ant ? '<th style="text-align:right">Cambio</th>' : '') + '</tr></thead><tbody>';
      FILAS.filter(f => vistas.some(x => x.valores[f[0]] !== undefined)).forEach(f => {
        const a = ant && ant.valores[f[0]], b = ult.valores[f[0]], k = Math.pow(10, f[2]);
        const dif = ant && a !== undefined && b !== undefined ? Math.round(b * k) / k - Math.round(a * k) / k : null;
        h += '<tr><td>' + f[1] + '</td>' + vistas.map(x => '<td style="text-align:right">' + num(x.valores[f[0]], f[2]) + (f[0] === 'litros' && x.valores.lecheEstimada ? ' <span class="muted">(estimado)</span>' : ['msVaca', 'litrosKg'].includes(f[0]) && x.valores.comidaEstimada ? ' <span class="muted">(según la ración)</span>' : '') + '</td>').join('') +
          (ant ? '<td style="text-align:right"><b>' + (dif === null ? '—' : (dif > 0 ? '+' : '') + num(dif, f[2])) + '</b></td>' : '') + '</tr>';
      });
      h += '</tbody></table></div>';
    }
    caja.innerHTML = h;
    caja.querySelector('#visitaGuardar').onclick = terminar;
    caja.querySelectorAll('[data-borrar]').forEach(b => b.onclick = async () => {
      if(!await agroConfirm('¿Borrar la visita del ' + dia(b.dataset.borrar) + '?')) return;
      poner(est.id, del(est.id).filter(x => x.fecha !== b.dataset.borrar)); dibujar();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const mapa = document.getElementById('mapPrincipal');
    if(!mapa) return;
    const caja = document.createElement('div');
    caja.className = 'card'; caja.id = 'visitasCaja';
    mapa.closest('.card').after(caja);
    const antes = window.renderEst; // al cambiar de campo, cambia la lista
    window.renderEst = function(){ antes(); dibujar(); };
    dibujar();
  });
  return { FILAS, revisar, calcular, guardar, del, dibujar };
})();

// ============================================================
// Leche del tanque: lo que el tambo entrega por día, con su calidad.
// Es el dato del campo entero. Se carga en Rodeo y lo usa Costos.
// ============================================================
const GGTanque = (function(){
  const DIAS = 7; // un dato más viejo que esto ya no representa la visita
  const todos = () => GG.leer(CLAVES.TANQUE) || {};
  const lista = id => (todos()[id] || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
  function poner(id, l){ const t = todos(); t[id] = l; localStorage.setItem(CLAVES.TANQUE, JSON.stringify(t)); }
  // El último dato hasta la fecha de la visita, si no es viejo.
  function vigente(id){
    const v = GG.fechaVisita(), x = lista(id).find(r => r.fecha <= v);
    return x && (new Date(v + 'T12:00:00') - new Date(x.fecha + 'T12:00:00')) / 864e5 <= DIAS + 0.5 ? x : null;
  }
  const n = v => v === '' || v === null || v === undefined || isNaN(Number(v)) || Number(v) < 0 ? null : Number(v);
  const ver = (v, d) => v === null || v === undefined ? '—' : Number(v).toLocaleString('es-AR', { maximumFractionDigits: d });
  const dia = f => f.split('-').reverse().join('/');
  const texto = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // Suma del último control de cada vaca en ordeñe
  function sumaControl(){
    const r = GG.rodeo() || {}, ult = {};
    (r.registros || []).filter(x => x.tipo === 'leche').forEach(x => { if(!ult[x.animalId] || x.fecha > ult[x.animalId].fecha) ult[x.animalId] = x; });
    const v = (r.animales || []).filter(a => a.activo !== false && a.categoriaKey === 'vaca_ordene'), con = v.filter(a => ult[a.id]);
    return { litros: con.reduce((t, a) => t + (Number(ult[a.id].am) || 0) + (Number(ult[a.id].pm) || 0), 0), con: con.length, total: v.length };
  }

  const CAMPOS = [['litros', 'Litros entregados por día *', 1], ['grasa', 'Grasa (%)', 0.01], ['proteina', 'Proteína (%)', 0.01], ['ccs', 'Células (miles/ml)', 1], ['urea', 'Urea (mg/dl)', 0.1]];
  function dibujar(caja){
    const est = GG.establecimiento();
    if(!caja || !est) return;
    const l = lista(est.id), v = vigente(est.id), c = sumaControl();
    let aviso = '';
    if(v && c.litros > 0){
      const d = (c.litros / v.litros - 1) * 100;
      aviso = `<p>El control por vaca suma <b>${ver(c.litros, 0)} litros</b> (${c.con} de ${c.total} vacas) y el tanque <b>${ver(v.litros, 0)}</b>: ${d >= 0 ? '+' : ''}${ver(d, 1)}%.${Math.abs(d) > 10 ? ' Es mucha diferencia: revisá leche descartada, vacas sin control o fechas distintas.' : ''} Costos usa el tanque.</p>`;
    } else if(l.length && !v) aviso = `<p class="muted">No hay un dato de los ${DIAS} días anteriores a la visita: Costos no usa el tanque.</p>`;
    caja.innerHTML = `<div class="card"><h3 style="margin-top:0">Leche del tanque</h3>
      <div class="grid"><div><label for="tqFecha">Fecha</label><input type="date" id="tqFecha" value="${GG.fechaVisita()}"></div>
      ${CAMPOS.map(f => `<div><label for="tq_${f[0]}">${f[1]}</label><input type="number" min="0" step="${f[2]}" id="tq_${f[0]}"></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button id="tqGuardar">Guardar</button></div>${aviso}
      ${l.length ? `<div style="overflow-x:auto;margin-top:12px"><table><thead><tr><th>Fecha</th><th>Litros</th><th>Grasa %</th><th>Proteína %</th><th>Células</th><th>Urea</th><th></th></tr></thead><tbody>${
        l.slice(0, 30).map(r => `<tr><td>${dia(texto(r.fecha))}</td><td><b>${ver(r.litros, 0)}</b></td><td>${ver(r.grasa, 2)}</td><td>${ver(r.proteina, 2)}</td><td>${ver(r.ccs, 0)}</td><td>${ver(r.urea, 1)}</td><td><button class="mini danger" data-tq="${texto(r.fecha)}">Borrar</button></td></tr>`).join('')}</tbody></table></div>` : ''}</div>`;
    caja.querySelector('#tqGuardar').onclick = async () => {
      const r = { fecha: caja.querySelector('#tqFecha').value };
      CAMPOS.forEach(f => { r[f[0]] = n(caja.querySelector('#tq_' + f[0]).value); });
      if(!r.fecha || !(r.litros > 0)){ await agroAlert('Poné la fecha y los litros del tanque.'); return; }
      if(l.some(x => x.fecha === r.fecha) && !await agroConfirm('Ya hay un dato del ' + dia(r.fecha) + '. ¿Lo reemplazamos?')) return;
      poner(est.id, lista(est.id).filter(x => x.fecha !== r.fecha).concat(r)); dibujar(caja);
    };
    caja.querySelectorAll('[data-tq]').forEach(b => b.onclick = async () => {
      if(!await agroConfirm('¿Borrar el dato del ' + dia(b.dataset.tq) + '?')) return;
      poner(est.id, lista(est.id).filter(x => x.fecha !== b.dataset.tq)); dibujar(caja);
    });
  }
  return { lista, vigente, dibujar };
})();

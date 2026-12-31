// ============================================================
// Agricultura, pestaña Cortes: carga de cortes de todos los lotes y tamaño de los carros. Todo en kilos tal cual.
// - Carros (o rollos): AGRICULTURA > carros. El peso va directo, o sale de largo x ancho x alto x kilos por m³.
// - Corte con carros: tal cual por hectárea = carros x kilos / hectáreas cortadas. La materia seca se carga en Forrajes, y de ahí sale el rinde (cortes-stock.js).
// ============================================================
const GGAgroCortes = (function(){
  const A = GGAgro, hay = A.hay, $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n = (v, d) => hay(v) && isFinite(v) ? Number(v).toLocaleString('es-AR', { maximumFractionDigits: d ?? 0 }) : '—';
  const dia = f => f.split('-').reverse().join('/'), conComa = v => hay(v) ? String(v).replace('.', ',') : '';
  const FUENTES = ['Pesado en balanza', 'Lo informó el productor', 'Estimado'];
  const MEDIDAS = [['largo', 'Largo (m)', 0.1, 30], ['ancho', 'Ancho (m)', 0.1, 10], ['alto', 'Alto (m)', 0.1, 10], ['dens', 'Kilos por m³', 20, 1500], ['kilos', 'Kilos que lleva', 1, 60000]];

  const carros = () => A.leer().carros || [];
  const volumen = c => c && c.largo && c.ancho && c.alto ? c.largo * c.ancho * c.alto : null;
  const peso = c => !c ? null : c.kilos || (volumen(c) && c.dens ? volumen(c) * c.dens : null);
  const nombre = id => (carros().find(c => c.id === id) || {}).nombre || '';

  // Completa los kilos tal cual de un corte
  function cerrar(l, r){
    const p = peso(carros().find(c => c.id === r.carro)), ha = r.ha || Number(l.surface) || 0;
    if(hay(r.carros) && p && ha) r.verde = Math.round(r.carros * p / ha);
    return r;
  }
  function recalcular(){
    A.lotes().forEach(l => A.registros(l.id).filter(r => r.tipo === 'corte' && r.carro && hay(r.carros)).forEach(r => {
      const x = Object.assign({}, r); delete x.verde; cerrar(l, x);
      if(JSON.stringify(x) !== JSON.stringify(r)) A.guardar(l.id, x);
    }));
    GGCortes.alDia();
  }

  // ---------- Pantalla ----------
  let sucio = false, aNumero = null;
  const DESTINOS = () => A.TIPOS.corte.campos.find(c => c[0] === 'destino')[3];
  const op = (l, v, vacio) => (vacio ? '<option value=""></option>' : '') + l.map(([k, t]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
  const opCarros = v => op(carros().map(c => [c.id, c.nombre]), v || (carros()[0] || {}).id, !carros().length);
  function renglon(x){
    const c = l => { const q = A.cultivo(l); return l.name + (q && !q.libre ? ', ' + q.nombre : ''); }, i = (k, t, w, v) => '<td><input data-r="' + k + '" aria-label="' + t + '" inputmode="decimal" autocomplete="off" style="width:' + w + 'px" value="' + esc(v || '') + '"></td>';
    return '<tr class="ag-ren"><td><select data-r="lote" aria-label="Lote">' + op(A.lotes().map(l => [l.id, c(l)]), x.lote, true) + '</select></td><td><input type="date" data-r="fecha" aria-label="Fecha"></td><td><select data-r="destino" aria-label="Para qué">' + op(DESTINOS().map(d => [d, d]), x.destino, true) + '</select></td>' +
      i('nro', 'Número de corte', 44) + i('flor', 'Floración al corte, %', 50) + i('ha', 'Hectáreas cortadas', 62, x.ha) + i('carros', 'Cantidad de carros o rollos', 62) + '<td><select data-r="carro" aria-label="Cuál carro">' + opCarros(x.carro) + '</select></td><td class="der" data-cuenta="uno">—</td><td class="der" data-cuenta="tn">—</td><td class="der" data-cuenta="verde">—</td></tr>';
  }
  function filaCarro(c, i){
    const usado = A.lotes().some(l => A.registros(l.id).some(r => r.carro === c.id)), v = volumen(c), p = peso(c);
    return '<tr data-carro="' + i + '"><td><input data-c="nombre" aria-label="Nombre" value="' + esc(c.nombre) + '" style="width:130px"></td>' + MEDIDAS.map(([k, t]) => '<td><input data-c="' + k + '" aria-label="' + t + '" inputmode="decimal" autocomplete="off" style="width:' + (k === 'kilos' ? 74 : 58) + 'px" value="' + conComa(c[k]) + '"></td>' + (k === 'alto' ? '<td class="der" data-cv>' + n(v, 1) + '</td>' : '')).join('') +
      '<td class="der" data-cp>' + n(p) + '</td><td><select data-c="fuente" aria-label="Cómo se supo">' + op(FUENTES.map(f => [f, f]), c.fuente, true) + '</select></td><td>' + (usado ? '' : '<button type="button" class="link" data-sincarro="' + i + '">Quitar</button>') + '</td></tr>';
  }
  function tablaCarros(){
    return carros().length ? '<div class="ag-ancha"><table><thead><tr><th>Nombre</th><th>Largo, m</th><th>Ancho, m</th><th>Alto, m</th><th class="der">m³</th><th>Kilos por m³</th><th>Kilos que lleva</th><th class="der">Se usa, kg</th><th>Cómo se supo</th><th></th></tr></thead><tbody>' + carros().map(filaCarro).join('') + '</tbody></table></div>' : '<p class="note" style="margin:0">Todavía no hay ninguno. Con los kilos alcanza; si no se saben, medí la caja.</p>';
  }
  function anotados(){
    const f = GG.fechaVisita(), tope = A.hoy() > f ? A.hoy() : f, l = A.lotes().flatMap(x => porCorte(A.cortes(x)).filter(r => !r.dia || !diaria()).map(r => ({ x, r }))).filter(o => o.r.fecha <= tope).sort((a, b) => a.x.name.localeCompare(b.x.name, 'es', { numeric: true }) || b.r.fecha.localeCompare(a.r.fecha));
    return l.length ? '<div class="ag-ancha"><table><thead><tr><th>Lote</th><th>Fecha</th><th>Corte n.º</th><th>Para qué</th><th class="der">Días desde el anterior</th><th class="der">Floración, %</th><th class="der">Carros o rollos</th><th class="der">Tal cual, tn</th><th class="der">Tal cual, kg/ha</th><th></th></tr></thead><tbody>' + l.map(({ x, r }, i) => '<tr><td>' + (i && l[i - 1].x === x ? '' : '<b>' + esc(x.name) + '</b>') + '</td><td>' + dia(r.fecha) + '</td><td>' + r.num + '</td><td>' + esc(r.destino || '—') + '</td><td class="der">' + n(r.dias) + '</td><td class="der">' + n(r.flor) + '</td><td class="der">' + (hay(r.carros) ? n(r.carros, 1) + ' <span class="muted">' + esc(nombre(r.carro)) + '</span>' : '—') + '</td><td class="der">' + n(A.talCual(r) ? A.talCual(r) * (r.ha || x.surface) / 1000 : null, 1) + '</td><td class="der">' + (A.talCual(r) === null && hay(r.kg) ? n(r.kg) + ' <span class="muted">MS</span>' : n(A.talCual(r))) + '</td><td class="der"><button type="button" class="link" data-lote="' + esc(x.id) + '" data-en="cortes">Abrir lote</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="note" style="margin:0">Todavía no hay cortes.</p>';
  }
  // ---------- Carga diaria: carros cortados de pasturas en pie ----------
  // Cada carga es un corte para verde con dia: true, y el corral al que fue. Varios días seguidos son el mismo corte (agricultura.js, cortes).
  const diaria = () => GG.modo() === 'diaria', delDia = () => A.lotes().flatMap(x => A.registros(x.id).filter(r => r.tipo === 'corte' && r.dia).map(r => ({ x, r }))).sort((a, b) => b.r.fecha.localeCompare(a.r.fecha) || String(b.r.id).localeCompare(String(a.r.id)));
  const corrales = () => ((GG.leer(CLAVES.NUTRICION) || {}).categorias || []).filter(c => !c.establishmentId || String(c.establishmentId) === String(A.est().id)).map(c => ({ id: String(c.id), nombre: c.nombre || 'Corral', cab: Number(c.cantAnimales) || 0 }));
  let puesto = {}; // lo último elegido, para cargar varios seguidos
  function deHoy(){
    const l = delDia(), u = l[0], p = Object.assign(u ? { lote: u.x.id, carro: u.r.carro, corral: u.r.corral } : {}, puesto), f = A.hoy(), cs = carros(), campo = (id, t, h) => '<div><label for="' + id + '" style="display:block">' + t + '</label>' + h + '</div>';
    return '<div class="card"><h2>Carros cortados de pasturas en pie</h2><div id="agDia" style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">' +
      campo('adFecha', 'Fecha', '<input type="date" id="adFecha" max="' + f + '" value="' + (p.fecha || f) + '" style="width:145px">') +
      campo('adLote', 'Lote', '<select id="adLote" style="max-width:210px">' + op(A.lotes().map(x => { const q = A.cultivo(x); return [x.id, x.name + (q && !q.libre ? ', ' + q.nombre : '')]; }), p.lote, !p.lote) + '</select>') +
      campo('adCarros', 'Carros', '<input id="adCarros" inputmode="decimal" autocomplete="off" style="width:70px">') +
      campo('adCarro', 'Cuál carro', '<select id="adCarro" style="max-width:190px">' + op(cs.map(c => [c.id, c.nombre + (peso(c) ? ', ' + n(peso(c)) + ' kg' : ', sin kilos')]).concat([['otro', 'Otro carro']]), p.carro || (cs[0] || {}).id || 'otro') + '</select>') +
      '<div id="adKilosCaja"><label for="adKilos" style="display:block">Kilos que lleva</label><input id="adKilos" inputmode="decimal" autocomplete="off" style="width:100px"></div>' +
      campo('adCorral', 'Para qué corral', '<select id="adCorral" style="max-width:150px">' + op(corrales().map(c => [c.id, c.nombre]), p.corral, true) + '</select>') +
      '<button type="button" data-guardadia>Guardar</button></div><p class="muted" id="adCuenta" role="status" style="margin:10px 0 0;min-height:1.4em"></p><p class="ag-mal" role="alert" id="adMal"></p>' +
      (l.length ? '<div class="ag-ancha"><table><thead><tr><th>Fecha</th><th>Lote</th><th>Corral</th><th class="der">Carros</th><th class="der">Tal cual, kg</th><th></th></tr></thead><tbody>' + l.slice(0, 30).map(({ x, r }) => '<tr><td>' + dia(r.fecha) + '</td><td>' + esc(x.name) + '</td><td>' + esc((corrales().find(c => c.id === r.corral) || {}).nombre || r.corralN || '—') + '</td><td class="der">' + n(r.carros, 1) + ' <span class="muted">' + esc(nombre(r.carro)) + '</span></td><td class="der">' + n(kilosDia(r)) + '</td><td class="der"><button type="button" class="link" data-borradia="' + esc(r.id) + '" data-del="' + esc(x.id) + '">Borrar</button></td></tr>').join('') + '</tbody></table></div>' : '') + '</div>';
  }
  // Los carros de varios días del mismo corte, en un solo renglón con su total
  const porCorte = cs => cs.reduce((l, x) => {
    const a = l[l.length - 1]; if(!x.sigue || !a) return l.concat(Object.assign({}, x));
    const suma = k => hay(a[k]) || hay(x[k]) ? (a[k] || 0) + (x[k] || 0) : undefined, v = A.talCual(a), w = A.talCual(x);
    a.verde = v === null && w === null ? undefined : (v || 0) + (w || 0); a.carros = suma('carros'); a.kg = suma('kg'); if(a.carro !== x.carro) delete a.carro; return l;
  }, []);
  const kilosDia = r => { const p = peso(carros().find(c => c.id === r.carro)); return p && hay(r.carros) ? r.carros * p : null; };
  const lleva = () => $('adCarro').value === 'otro' ? aNumero($('adKilos').value.trim() || '0', 60000) : peso(carros().find(c => c.id === $('adCarro').value)) || (hay($('adKilos').value.trim()) ? aNumero($('adKilos').value.trim(), 60000) : 0);
  function cuentaDia(){
    if(!$('agDia')) return;
    const c = carros().find(x => x.id === $('adCarro').value); $('adKilosCaja').hidden = !!peso(c);
    const kg = aNumero($('adCarros').value.trim() || '0', 1000) * lleva(), q = corrales().find(x => x.id === $('adCorral').value);
    $('adCuenta').textContent = kg > 0 ? n(kg) + ' kg tal cual' + (q && q.cab ? ', ' + n(kg / q.cab, 1) + ' kg por animal' : '') : '';
  }
  function guardarDia(){
    const mal = t => { $('adMal').textContent = t; return false; }, v = k => $('ad' + k).value.trim(), l = A.lotes().find(x => x.id === v('Lote')), k = aNumero(v('Carros') || '0', 1000), kg = lleva();
    if(!v('Fecha') || v('Fecha') < '1980-01-01') return mal('Poné la fecha.');
    if(v('Fecha') > A.hoy()) return mal('Esa fecha todavía no llegó.');
    if(!l) return mal('Elegí el lote.');
    if(!(k > 0 && k <= 100)) return mal('Poné cuántos carros fueron. Va de 0,1 a 100.');
    if(!(kg >= 1 && kg <= 60000)) return mal('Poné los kilos que lleva el carro.');
    let id = v('Carro');
    if(id === 'otro'){ const cs = carros(); let i = cs.length + 1; while(cs.some(c => c.nombre === 'Carro ' + i)) i++; id = 'c' + Date.now().toString(36); ponerCarros(cs.concat({ id, nombre: 'Carro ' + i, kilos: kg })); }
    else if(!peso(carros().find(c => c.id === id))) { ponerCarros(carros().map(c => c.id === id ? Object.assign({}, c, { kilos: kg }) : c)); recalcular(); }
    const q = corrales().find(x => x.id === v('Corral')), r = Object.assign({ id: 'a' + Date.now().toString(36), tipo: 'corte', dia: true, fecha: v('Fecha'), destino: 'Verde', carros: k, carro: id }, q ? { corral: q.id, corralN: q.nombre } : {});
    puesto = { fecha: r.fecha, lote: l.id, carro: id, corral: r.corral };
    A.guardar(l.id, cerrar(l, r)); GGCortes.alDia(); return true;
  }

  function dibujar(caja, num){
    aNumero = num; sucio = false;
    caja.innerHTML = (diaria() ? deHoy() : '') + '<div class="card"><div class="ag-cab"><h2>Carros y rollos</h2><button type="button" class="sec" data-otrocarro>Agregar</button></div><div id="agCarros">' + tablaCarros() + '</div><p class="ag-mal" role="alert" id="agCarMal"></p></div>' +
      '<div class="card"><h2>Cargar cortes</h2><div class="ag-ancha"><table class="ag-planilla"><thead><tr><th>Lote</th><th>Fecha</th><th>Para qué</th><th>Corte n.º</th><th>Floración, %</th><th>Hectáreas</th><th>Carros o rollos</th><th>Cuál</th><th class="der">Kilos de cada uno</th><th class="der">Tal cual, tn</th><th class="der">Tal cual, kg/ha</th></tr></thead><tbody id="agRen">' + Array.from({ length: 4 }, () => renglon({})).join('') + '</tbody></table></div>' +
      '<p class="ag-mal" role="alert" id="agCorMal"></p><div class="ag-bot"><button type="button" data-otroren>Agregar renglón</button><button type="button" data-guardacortes>Guardar cortes</button><span class="muted">Con el lote y la fecha alcanza. Lo demás se completa después. La materia seca se carga en Forrajes.</span></div></div>' +
      '<div class="card"><h2>Cortes anotados</h2><div id="agAnotados">' + anotados() + '</div></div>';
    caja.querySelector('[data-otroren]').className = 'sec';
    caja.querySelectorAll('.ag-ren').forEach(cuenta); cuentaDia();
  }
  const casilla = (tr, k) => tr.querySelector('[data-r="' + k + '"]');
  const LIM = { flor: [0, 100, 'floración'], ha: [0.01, 5000, 'hectáreas'], carros: [0.1, 5000, 'carros o rollos'], nro: [1, 30, 'número de corte'] };
  // Lee un renglón. null: vacío. Tira el texto del error.
  function leer(tr){
    const v = k => casilla(tr, k).value.trim(), l = A.lotes().find(x => x.id === v('lote'));
    if(!v('fecha') && !Object.keys(LIM).some(k => k !== 'ha' && v(k))) return null;
    if(!l) throw 'falta el lote'; if(!v('fecha')) throw 'falta la fecha';
    const r = { tipo: 'corte', fecha: v('fecha') };
    if(r.fecha < '1980-01-01') throw 'revisá la fecha';
    if(r.fecha > A.hoy() && r.fecha > GG.fechaVisita()) throw 'la fecha todavía no llegó';
    if(v('destino')) r.destino = v('destino');
    for(const k in LIM) if(v(k)){ const x = aNumero(v(k), LIM[k][1]); if(!(x >= LIM[k][0] && x <= LIM[k][1])) throw 'revisá ' + LIM[k][2] + ': va de ' + n(LIM[k][0], 2) + ' a ' + n(LIM[k][1]); r[k] = x; }
    if(r.ha > Number(l.surface) * 1.05) throw 'cortaste ' + n(r.ha, 1) + ' ha y el lote tiene ' + n(l.surface, 1);
    if(hay(r.carros) && v('carro')) r.carro = v('carro');
    return { l, r: cerrar(l, r) };
  }
  function cuenta(tr){
    const l = A.lotes().find(x => x.id === casilla(tr, 'lote').value); casilla(tr, 'ha').placeholder = l ? n(l.surface, 1) : '';
    let x = null; try { x = leer(tr); } catch(_){}
    const v = x && x.r.verde;
    tr.querySelector('[data-cuenta="verde"]').textContent = v ? n(v) : '—'; tr.querySelector('[data-cuenta="tn"]').textContent = v ? n(v * (x.r.ha || l.surface) / 1000, 1) : '—';
    tr.querySelector('[data-cuenta="uno"]').textContent = n(peso(carros().find(c => c.id === casilla(tr, 'carro').value)));
    const f = casilla(tr, 'fecha').value, ant = l && f ? A.cortes(l).filter(c => c.fecha < f && c.camp === A.campañaDe(f)).pop() : null;
    casilla(tr, 'nro').placeholder = l && f ? (ant && !ant.fin ? ant.num + 1 : 1) : '';
  }
  function guardar(){
    const todo = [], mal = t => { $('agCorMal').textContent = t; };
    for(const [i, tr] of [...document.querySelectorAll('.ag-ren')].entries()){
      try {
        const x = leer(tr); if(!x) continue;
        if(todo.some(y => y.l === x.l && y.r.fecha === x.r.fecha) || A.registros(x.l.id).some(r => r.tipo === 'corte' && r.fecha === x.r.fecha)) throw x.l.name + ' ya tiene un corte del ' + dia(x.r.fecha);
        todo.push(x);
      } catch(e){ if(typeof e !== 'string') throw e; mal('Renglón ' + (i + 1) + ': ' + e + '.'); return false; }
    }
    if(!todo.length){ mal('No hay nada cargado todavía.'); return false; }
    todo.forEach((x, i) => { x.r.id = 'a' + Date.now().toString(36) + i; A.guardar(x.l.id, x.r); });
    GGCortes.alDia();
    return true;
  }
  function otro(){
    const f = [...document.querySelectorAll('.ag-ren')], u = f.reverse().find(t => casilla(t, 'lote').value), x = {};
    if(u) ['lote', 'destino', 'ha', 'carro'].forEach(k => { x[k] = casilla(u, k).value; });
    $('agRen').insertAdjacentHTML('beforeend', renglon(x)); const t = $('agRen').lastElementChild; cuenta(t); casilla(t, x.lote ? 'fecha' : 'lote').focus();
  }
  // Carros: se guardan al salir de cada casillero
  const ponerCarros = l => A.cambiar(c => { c.carros = l; });
  function verCarros(){
    $('agCarros').innerHTML = tablaCarros();
    document.querySelectorAll('.ag-ren').forEach(t => { const s = casilla(t, 'carro'); s.innerHTML = opCarros(s.value); cuenta(t); });
  }
  function cambioCarro(e){
    const tr = e.closest('[data-carro]'), l = carros().map(c => Object.assign({}, c)), c = l[tr.dataset.carro], k = e.dataset.c, m = MEDIDAS.find(x => x[0] === k), s = e.value.trim(), mal = $('agCarMal');
    mal.textContent = '';
    if(m && s){ const x = aNumero(s, k === 'kilos' ? 60000 : 100); if(!(x >= m[2] && x <= m[3])){ mal.textContent = 'Revisá "' + m[1] + '": va de ' + n(m[2], 1) + ' a ' + n(m[3]) + '.'; return; } c[k] = x; }
    else if(k === 'nombre' && !s){ e.value = c.nombre; return; }
    else if(s) c[k] = s; else delete c[k];
    ponerCarros(l); recalcular();
    tr.querySelector('[data-cv]').textContent = n(volumen(c), 1); tr.querySelector('[data-cp]').textContent = n(peso(c));
    document.querySelectorAll('.ag-ren').forEach(t => { const q = casilla(t, 'carro'); q.innerHTML = opCarros(q.value); cuenta(t); });
    $('agAnotados').innerHTML = anotados(); GG.avisarGuardado('Guardado');
  }
  // Devuelve true si el botón era de acá
  function click(d, listo){
    if('guardadia' in d){ if(guardarDia()){ listo(); $('adCarros').focus(); } }
    else if('borradia' in d){ const x = A.registros(d.del).find(r => r.id === d.borradia); GG.ventana('Borrar los carros', '<p style="margin:0">' + n(x.carros, 1) + (x.carros === 1 ? ' carro' : ' carros') + ' del ' + dia(x.fecha) + '.</p>', [['Dejarlos', () => {}], ['Borrar', () => { A.borrar(d.del, x.id); GGCortes.alDia(); listo(); }, true]]); }
    else if('otroren' in d) otro();
    else if('guardacortes' in d){ if(guardar()) listo(); }
    else if('otrocarro' in d){ const l = carros(); let i = l.length + 1; while(l.some(c => c.nombre === 'Carro ' + i)) i++; ponerCarros(l.concat({ id: 'c' + Date.now().toString(36), nombre: 'Carro ' + i })); verCarros(); document.querySelector('[data-carro="' + l.length + '"] [data-c=nombre]').select(); }
    else if('sincarro' in d){ ponerCarros(carros().filter((c, i) => i !== Number(d.sincarro))); verCarros(); }
    else return false;
    return true;
  }
  document.addEventListener('input', e => { if(e.target.closest && e.target.closest('#agDia')){ $('adMal').textContent = ''; cuentaDia(); if(e.target.id === 'adCarros') sucio = !!e.target.value.trim(); } const t = e.target.closest && e.target.closest('.ag-ren'); if(t){ sucio = true; cuenta(t); } });
  document.addEventListener('change', e => { if(e.target.dataset && e.target.dataset.c && e.target.closest('[data-carro]')) cambioCarro(e.target); });

  return { porCorte, MEDIDAS, FUENTES, recalcular, carros, nombre, peso, cerrar, dibujar, click, sucio: () => sucio && !!$('agRen'), limpio: () => { sucio = false; } };
})();

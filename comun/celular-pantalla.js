// ============================================================
// Celular, tambo: la pantalla de la recorrida. Usa lo de campo-celular.html ($, esc, ir, campoElegido, fotos, audio…).
// Una carga por corral (o silo, ración, punto de agua) y por fecha: al volver a entrar, se corrige la misma.
// ============================================================
const GGReco = (function(){
  const R = GGRecorrida, ELEGIDOS = 'gg_celular_pasos';
  let dia = null, paso = null, item = null, reg = null, dibujo = 0;
  const fecha = () => dia || hoyTexto();
  const diaAr = f => f.split('-').reverse().join('/');
  const lista = () => R.listas()[campoElegido().estId] || {};
  const clave = () => { const c = campoElegido(); return c.estId || 'nombre:' + c.estNombre; };
  const elegidos = () => (GG.leer(ELEGIDOS) || {})[clave()] || R.PASOS.map(p => p.k);
  const mismo = r => { const c = campoElegido(); return (r.estId || null) === (c.estId || null) && (c.estId || r.estNombre === c.estNombre) && r.fecha === fecha(); };
  const cargas = async () => (await GGCelular.todos()).filter(r => R.esTipo(r.tipo) && mismo(r));
  const nombreIgual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const de = (p, regs, it) => regs.find(r => r.tipo === p.tipo && (!p.items || (it.id ? r.itemId === it.id || (!r.itemId && nombreIgual(r.lugar, it.nombre)) : nombreIgual(r.lugar, it.nombre))));
  // Lo de la lista, más lo agregado a mano en esta visita
  function items(p, regs){
    if(!p.items) return [{ id: 'unico', nombre: p.nombre }];
    const l = (lista()[p.items] || []).slice();
    regs.filter(r => r.tipo === p.tipo && !l.some(it => de(p, [r], it))).forEach(r => l.push({ id: r.itemId || null, nombre: r.lugar }));
    return l;
  }

  async function inicio(){
    const turno = ++dibujo, regs = await cargas(), ver = elegidos(), l = lista(), c = campoElegido();
    if(turno !== dibujo) return;
    const pasos = R.PASOS.filter(p => ver.includes(p.k));
    const traer = t => '<button type="button" class="grande claro" id="recoTraer">' + t + '</button><input type="file" id="recoArchivo" hidden>';
    let hechos = 0;
    const filas = pasos.map(p => {
      const its = items(p, regs), n = its.filter(it => de(p, regs, it)).length, todo = n > 0 && n === its.length && (!p.items || (l[p.items] || []).length);
      const seco = regs.some(r => r.tipo === p.tipo && R.faltaSeco(r.valores || {}));
      if(n) hechos++;
      const t = seco ? 'Falta el peso seco' : !n ? 'Sin cargar' : todo ? 'Listo' : (l[p.items] || []).length ? n + ' de ' + its.length : n + (n === 1 ? ' cargado' : ' cargados');
      return '<button type="button" class="paso' + (todo && !seco ? ' listo' : '') + '" data-paso="' + p.k + '"><span>' + p.nombre + '</span><small>' + t + '</small></button>';
    }).join('');
    $('reco').innerHTML = '<div class="caja"><h2>Visita del ' + diaAr(fecha()) + '</h2><p class="chico" style="margin:0 0 8px">' + hechos + ' de ' + pasos.length + ' mediciones empezadas</p>' +
      (c.estId && l.tipo ? '' : '<p class="estado">Este celular no tiene la lista de este campo: vas a escribir los nombres a mano. Para tenerla, en la notebook tocá "Preparar el celular" y traé acá el archivo.</p>') +
      (l.tipo ? '' : traer('Traer la lista del campo')) +
      '<div class="pasos">' + filas + '<button type="button" class="paso" data-otras><span>Notas, pasto, lluvia y potreros</span><small></small></button></div>' +
      '<label for="recoFecha">Fecha de la visita</label><input type="date" id="recoFecha" value="' + fecha() + '" max="' + hoyTexto() + '">' +
      '<details style="margin-top:14px"><summary>Elegir qué mido en este campo</summary>' + R.PASOS.map(p => '<label class="marca"><input type="checkbox" data-ver="' + p.k + '"' + (ver.includes(p.k) ? ' checked' : '') + '> ' + p.nombre + '</label>').join('') + '</details>' + (l.tipo ? traer('Actualizar la lista del campo') : '') + '</div>';
    $('reco').querySelectorAll('[data-paso]').forEach(b => b.onclick = () => abrir(R.PASOS.find(p => p.k === b.dataset.paso)));
    $('reco').querySelector('[data-otras]').onclick = () => { paso = null; abrirModulo('otras'); };
    $('recoFecha').onchange = e => { const f = e.target.value; dia = f && f < hoyTexto() ? f : null; inicio(); };
    $('reco').querySelectorAll('[data-ver]').forEach(i => i.onchange = () => {
      const t = GG.leer(ELEGIDOS) || {}; t[clave()] = [...$('reco').querySelectorAll('[data-ver]:checked')].map(x => x.dataset.ver);
      localStorage.setItem(ELEGIDOS, JSON.stringify(t));
      inicio().then(() => { $('reco').querySelector('details').open = true; });
    });
    $('recoTraer').onclick = () => $('recoArchivo').click();
    $('recoArchivo').onchange = async e => {
      const f = e.target.files[0]; e.target.value = '';
      if(!f) return;
      let x;
      try { x = JSON.parse((await f.text()).replace(/^﻿/, '')); R.guardarLista(x); } catch(_){ return avisar('Ese archivo no es la lista de un campo. Se arma en la notebook: Campo, "Preparar el celular".'); }
      localStorage.setItem(ULTIMO, x.campo.id);
      armarCampos(); inicio();
      avisar('Quedó la lista de ' + x.campo.name + '.');
    };
  }

  async function abrir(p){
    paso = p; item = null;
    if(!p.items) return cargar({ id: 'unico', nombre: p.nombre });
    const regs = await cargas(), its = items(p, regs);
    $('pasoTitulo').textContent = p.nombre;
    $('pasoItems').innerHTML = its.map((it, i) => {
      const r = de(p, regs, it), t = r ? R.texto(p.tipo, r.valores, it).join(' · ') || 'Solo nota o foto' : 'Sin cargar';
      return '<button type="button" class="paso' + (r && !R.faltaSeco(r.valores || {}) ? ' listo' : '') + '" data-i="' + i + '"><span>' + esc(it.nombre || 'Sin nombre') + '</span><small>' + esc(t) + '</small></button>';
    }).join('') || '<p class="chico">No hay nada en la lista de este campo.</p>';
    $('pasoItems').querySelectorAll('[data-i]').forEach(b => b.onclick = () => cargar(its[b.dataset.i]));
    $('pasoOtro').textContent = 'Agregar otro ' + p.uno;
    if(p.uno === 'ración') $('pasoOtro').textContent = 'Agregar otra ración';
    $('pasoOtro').onclick = () => cargar({ id: null, nombre: '' });
    ir('vPaso');
  }

  async function cargar(it){
    const regs = await cargas();
    item = Object.assign({}, it); reg = it.nombre ? de(paso, regs, it) || null : null;
    ir('vMuestra'); // limpia fotos, audio y lugar
    tipo = paso.tipo;
    const v = reg ? reg.valores || {} : {};
    $('muestraTitulo').textContent = paso.nombre + (it.nombre && paso.items ? ': ' + it.nombre : '');
    $('mLugarEt').textContent = 'Nombre del ' + (paso.uno || '');
    if(paso.uno === 'ración') $('mLugarEt').textContent = 'Nombre de la ración';
    $('mLugarEt').hidden = $('mLugar').hidden = !!it.nombre;
    $('mLugar').value = it.nombre || '';
    item._est = v.est || item.est; // la forma del silo cambia qué medidas se piden
    dibujarCampos(v, !!reg);
    $('btnGuardar').textContent = 'Guardar';
    if(reg){
      $('mTexto').value = reg.texto || ''; fotos = (reg.fotos || []).slice(); audio = reg.audio || null;
      $('mFotos').innerHTML = fotos.map(f => '<img src="' + f + '" alt="">').join('');
      $('audioNota').textContent = audio ? 'Ya hay un audio guardado. Si grabás otro, lo reemplaza.' : '';
    }
    conectar(); contar();
  }

  function dibujarCampos(v, hecha){
    let grupo = '', html = '';
    const l = R.campos(tipo, item), abierto = g => !item.cubicado && g.startsWith('Cubicar') || l.some(c => c.g === g && c.k !== 'est' && c.k !== 'calador' && v[c.k] !== undefined);
    l.concat({}).forEach(c => {
      if((c.g || '') !== grupo){ if(grupo) html += '</details>'; grupo = c.g || ''; if(grupo) html += '<details class="grupo"' + (abierto(grupo) ? ' open' : '') + '><summary>' + grupo + '</summary>'; }
      if(c.k) html += casillero(c, v[c.k] !== undefined ? v[c.k] : hecha && !c.g ? undefined : c.fijo);
    });
    $('mCampos').innerHTML = html + '<div class="estado" id="recoCuenta"></div>';
  }
  const conComa = v => v === undefined || v === null ? '' : String(v).replace('.', ',');
  const renglon = (c, x, i) => '<div class="fila filaM' + (c.col.length > 2 ? ' varias' : '') + '">' + c.col.map(([k, n, t, op]) => t === 'sel' ? '<select data-c="' + k + '" aria-label="' + n + '">' + op.map((o, j) => '<option' + (x ? x[k] === o ? ' selected' : '' : j === (i || 0) % op.length ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' : '<input data-c="' + k + '" ' + (t === 'txt' ? '' : 'inputmode="decimal" ') + 'autocomplete="off" aria-label="' + n + '" placeholder="' + n + '" value="' + esc(conComa((x || {})[k])) + '">').join('') + '</div>';
  function casillero(c, v){
    const id = 'r_' + c.k.replace(/[^\w]/g, '_'), at = ' data-k="' + esc(c.k) + '" data-t="' + c.t + '"';
    if(c.t === 'op' || c.t === 'multi'){
      const si = k => c.t === 'multi' ? (v || []).includes(k) : v === k;
      return '<div' + at + '><label>' + esc(c.n) + '</label><div class="opciones' + (c.corto ? ' cortas' : '') + '">' + c.op.map(([k, n]) => '<button type="button" data-o="' + k + '" aria-pressed="' + !!si(k) + '">' + n + '</button>').join('') + '</div></div>';
    }
    if(c.t === 'filas'){
      const l = (v || []).slice(); while(l.length < (c.de || 1)) l.push(null);
      return '<div' + at + '><label>' + esc(c.n) + '</label>' + (c.col.length > 1 ? '<div class="fila chico' + (c.col.length > 2 ? ' varias' : '') + '">' + c.col.map(x => '<span>' + x[1] + '</span>').join('') + '</div>' : '') + '<div data-filas>' + l.map((x, i) => renglon(c, x, i)).join('') + '</div><button type="button" class="grande claro" data-mas>Agregar ' + c.uno + '</button></div>';
    }
    if(c.t === 'si') return '<div' + at + '><label class="marca"><input type="checkbox"' + (v ? ' checked' : '') + '> ' + c.n + '</label></div>';
    if(c.t === 'txt') return '<div' + at + '><label for="' + id + '">' + c.n + '</label><input id="' + id + '" autocomplete="off" value="' + esc(v || '') + '"></div>';
    if(c.t === 'fecha') return '<div' + at + '><label for="' + id + '">' + c.n + '</label><input type="date" id="' + id + '" value="' + (v || fecha()) + '" max="' + hoyTexto() + '"></div>';
    return '<div' + at + '><label for="' + id + '">' + esc(c.n) + '</label><input id="' + id + '" inputmode="decimal" autocomplete="off" value="' + conComa(v) + '"></div>';
  }
  const defs = () => Object.fromEntries(R.campos(tipo, item).map(c => [c.k, c]));
  function conectar(){
    const caja = $('mCampos');
    caja.oninput = contar;
    caja.onclick = e => {
      const o = e.target.closest('[data-o]'), mas = e.target.closest('[data-mas]');
      if(o){
        const g = o.closest('[data-k]'), ya = o.getAttribute('aria-pressed') === 'true';
        if(g.dataset.t === 'op') g.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        o.setAttribute('aria-pressed', String(!ya));
        if(g.dataset.k === 'est'){ const puesto = leer().v; item._est = ya ? undefined : o.dataset.o; const alto = scrollY; dibujarCampos(Object.assign(puesto, { est: item._est }), true); $('mCampos').querySelector('details').open = true; scrollTo(0, alto); }
        contar();
      }
      if(mas){ const g = mas.closest('[data-k]'), f = g.querySelector('[data-filas]'); f.insertAdjacentHTML('beforeend', renglon(defs()[g.dataset.k], null, f.children.length)); f.lastElementChild.querySelector('input').focus(); }
    };
  }
  // "5.995" son litros enteros; "3,25" lleva coma. Un solo punto con otra cantidad de cifras vale como coma.
  function numero(t, grande){
    t = String(t).trim().replace(/\s/g, '');
    if(t === '') return undefined;
    if(t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if(grande && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return /^-?\d*\.?\d+$|^-?\d+\.$/.test(t) ? Number(t) : NaN;
  }
  function leer(){
    const v = {}, mal = [], d = defs();
    $('mCampos').querySelectorAll('[data-k]').forEach(g => {
      const c = d[g.dataset.k], apretados = () => [...g.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.o);
      if(c.t === 'op'){ if(apretados().length) v[c.k] = apretados()[0]; }
      else if(c.t === 'multi'){ if(apretados().length) v[c.k] = apretados(); }
      else if(c.t === 'si'){ if(g.querySelector('input').checked) v[c.k] = true; }
      else if(c.t === 'txt'){ const s = g.querySelector('input').value.trim(); if(s) v[c.k] = s; }
      else if(c.t === 'fecha') v[c.k] = g.querySelector('input').value || fecha();
      else if(c.t === 'filas'){
        const l = [...g.querySelectorAll('.filaM')].map(f => {
          const x = {};
          c.col.forEach(([k, , t]) => { const s = f.querySelector('[data-c="' + k + '"]').value.trim(); if(s === '') return; x[k] = t === 'txt' || t === 'sel' ? s : numero(s, t === 'g'); if(t !== 'txt' && t !== 'sel' && !(x[k] >= (c.min ?? 0) && x[k] <= c.max)) mal.push(c); });
          return x;
        }).filter(x => c.col.some(([k, , t]) => t !== 'txt' && t !== 'sel' && x[k] !== undefined));
        if(l.length) v[c.k] = l;
      } else {
        const enMili = c.k === 'ce' && $('mCampos').querySelector('[data-k="unidad"] [data-o="ms"][aria-pressed="true"]');
        const x = numero(g.querySelector('input').value, c.max >= 100000 && !enMili);
        if(x === undefined) return;
        if(!(x >= c.min && x <= c.max)) mal.push(c); else v[c.k] = x;
      }
    });
    return { v, mal };
  }
  function contar(){ const t = R.cuenta(tipo, leer().v), e = $('recoCuenta'); e.textContent = t; e.hidden = !t; }
  // Lo que viene puesto de antes (unidad, quién la toma) no alcanza para decir que se midió
  const vacio = v => !Object.keys(v).some(k => !['unidad', 'donde', 'sol', 'toma', 'dia', 'est', 'calador', 'que'].includes(k));

  async function guardar(){
    const { v, mal } = leer(), lugar = $('mLugar').value.trim(), texto = $('mTexto').value.trim();
    if(!lugar){ avisar('Poné el nombre.'); return $('mLugar').focus(); }
    if(mal.length) return avisar('Revisá "' + mal[0].n + '": va de ' + conComa(mal[0].min ?? 0) + ' a ' + conComa(mal[0].max) + '.');
    const e = R.error(tipo, v);
    if(e) return avisar(e);
    if(vacio(v) && !texto && !fotos.length && !audio) return avisar('No hay nada cargado todavía.');
    if(tipo === 'rmixer' && (item.mezcla || []).length) v.nombres = Object.fromEntries(item.mezcla.map(x => [x.key, x.nombre]));
    if(tipo === 'rguardado' && item.unidad) v.en = item.unidad;
    const ahora = new Date(), hora = ahora.toTimeString().slice(0, 5);
    // Agregado a mano con un nombre que ya se cargó hoy: es la misma carga
    const ya = reg || (!item.nombre ? de(paso, await cargas(), { nombre: lugar }) : null);
    if(ya && !reg && !confirm('Ya hay una carga de "' + lugar + '" en esta visita. ¿La reemplazo?')) return;
    const r = Object.assign(campoElegido(), { id: ya ? ya.id : GGCelular.nuevoId(), tipo, itemId: item.id && item.id !== 'unico' ? item.id : ya ? ya.itemId || null : null, lugar: paso.items ? lugar : '', valores: v, texto, fotos, audio,
      gps: lugarGps || (ya && ya.gps) || null, fecha: fecha(), hora: ya ? ya.hora : hora, creado: ya ? ya.creado : ahora.toISOString(), modificado: ahora.toISOString() });
    r.modulo = null;
    try { await GGCelular.guardar(r); } catch(_){ return avisar('No se pudo guardar: el celular no tiene lugar. Pasá lo cargado a la notebook y borralo del celular.'); }
    volver();
  }
  function volver(){ if(paso && paso.items) abrir(paso); else { paso = null; ir('vInicio'); } }

  return { inicio, guardar, volver, fecha, activa: () => !!paso, salir: () => { paso = null; } };
})();

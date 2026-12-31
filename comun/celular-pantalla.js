// ============================================================
// Celular, tambo y feedlot: la pantalla de la recorrida. Usa lo de campo-celular.html ($, esc, ir, campoElegido, fotos, audio…).
// Una carga por corral (o silo, ración, punto de agua) y por fecha: al volver a entrar, se corrige la misma.
// ============================================================
const GGReco = (function(){
  const R = GGRecorrida, ELEGIDOS = 'gg_celular_pasos';
  // Qué se carga (modo) y la fecha (dia) se eligen al entrar, en campo-celular.html
  const PEST = 'gg_celular_pestana';
  let pest = sessionStorage.getItem(PEST) || 'Campo';
  let paso = null, item = null, reg = null, dibujo = 0, crono = null, toque = 0;
  const fecha = () => dia, pasosDe = () => R.pasos(sistema, modo);
  const lista = () => R.listas()[campoElegido().estId] || {};
  const clave = () => { const c = campoElegido(); return c.estId || 'nombre:' + c.estNombre; };
  // El que ya había elegido qué medir antes de que existieran el cronómetro y el control lechero, también los ve
  const elegidos = () => { const l = (GG.leer(ELEGIDOS) || {})[clave()]; return modo === 'diaria' ? pasosDe().map(p => p.k) : !l ? R.pasos().map(p => p.k) : l.concat(l.includes('_2') ? [] : 'carga', l.includes('_3') ? [] : 'control', l.includes('_4') ? [] : GGAgroCel.PASOS.map(p => p.k), l.includes('_5') ? [] : ['anotador', 'mezcladora']); };
  // Lo cargado cuando el campo solo tenía nombre sigue siendo suyo cuando llega de la notebook

  // ---------- Lo que vino de la notebook (celular-ida.js) ----------
  // Lo que casi no cambia viene puesto siempre; lo medido, solo si es de la misma fecha. Lo demás se ve arriba, como último dato.
  // Recorridas, cortes y agua se suman a los que ya hay: no vienen puestos, para no pasarlos dos veces.
  const FIJOS = { rcomedero: ['frente'], rguardado: ['guardado'], ranimal: ['cantidad', 'peso', 'litros', 'sales', 'salesG'], rmezcladora: ['tam'], rmezcla: ['capacidad', 'turnos'], ragua: ['largo', 'ancho'] }, SE_SUMAN = ['rrecorrida', 'rcorte', 'ragua'];
  const deNotebook = (p, it) => {
    const t = (lista().datos || {})[p.tipo]; if(!t) return null;
    if(!p.items) return t.unico || null;
    const x = it.id ? it : deLista(p).find(y => nombreIgual(y.nombre, it.nombre)); return x && t[x.id] || null;
  };
  const puestos = d => !d ? {} : paso.tipo === 'rinicial' ? d.v : JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(d.v).filter(([k]) => (FIJOS[paso.tipo] || []).includes(k) || d.fecha === fecha() && !SE_SUMAN.includes(paso.tipo)))));
  const mismoValor = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sinPuestos = v => Object.fromEntries(Object.entries(v).filter(([k, x]) => !mismoValor(x, (item.puesto || {})[k])));
  const textoDe = (p, d, it) => R.texto(p.tipo, Object.assign({ nombres: Object.fromEntries((it.mezcla || []).map(x => [x.key, x.nombre])) }, d.v), it);
  const enNotebook = (p, d, it) => 'En la notebook' + (d.fecha && p.tipo !== 'rinicial' ? ', ' + diaAr(d.fecha) : '') + ': ' + textoDe(p, d, it).join(' · ');

  const cargas = async () => (await GGCelular.todos()).filter(r => R.esTipo(r.tipo) && deAca(r));
  const nombreIgual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const de = (p, regs, it) => regs.find(r => r.tipo === p.tipo && (!p.items || (it.id ? r.itemId === it.id || (!r.itemId && nombreIgual(r.lugar, it.nombre)) : nombreIgual(r.lugar, it.nombre))));
  // Lotes de Agricultura: con una lista vieja, los nombres dibujados en Campo
  const deLista = p => { const l = lista(); return p.items === 'agro' && !l.agro ? (l.potreros || []).map(n => ({ id: null, nombre: n })) : l[p.items] || []; };

  // ---------- Nombres escritos en el celular ----------
  // Quedan guardados por campo: en la próxima medición o visita ya aparecen. Así se puede empezar sin la lista de la notebook.
  const NOMBRES = 'gg_celular_nombres', GRUPO = { agro: 'lotes', raciones: 'corrales' }; // sin lista, lotes y corrales sirven para todas sus mediciones
  const claves = () => [...new Set([clave(), 'nombre:' + campoElegido().estNombre])];
  const sabidos = () => { const t = GG.leer(NOMBRES) || {}; return claves().flatMap(k => t[k] || []); };
  function recordar(items, x){
    const t = GG.leer(NOMBRES) || {}, k = clave(), l = t[k] = t[k] || [], ya = l.find(y => y.items === items && nombreIgual(y.nombre, x.nombre));
    Object.keys(x).forEach(q => { if(x[q] === undefined) delete x[q]; });
    if(ya) Object.assign(ya, x); else l.push(Object.assign({ items }, x));
    localStorage.setItem(NOMBRES, JSON.stringify(t));
  }
  // Se borró una carga: si nadie más usa ese nombre, deja de aparecer
  async function olvidar(r){
    const p = R.esTipo(r.tipo) && R.pasoDe(r.tipo, r.sistema), t = GG.leer(NOMBRES) || {}, k = r.estId || 'nombre:' + r.estNombre; if(!p || !p.items || !t[k]) return;
    if((await GGCelular.todos()).some(q => (q.estId || 'nombre:' + q.estNombre) === k && nombreIgual(q.lugar, r.lugar))) return;
    t[k] = t[k].filter(x => !(x.items === p.items && nombreIgual(x.nombre, r.lugar))); localStorage.setItem(NOMBRES, JSON.stringify(t));
  }
  function olvidarCampo(c){
    const ks = [c.estId, 'nombre:' + c.estNombre].filter(Boolean);
    [NOMBRES, ELEGIDOS, 'gg_celular_listas'].forEach(q => { const t = GG.leer(q) || {}; ks.forEach(k => { delete t[k]; }); localStorage.setItem(q, JSON.stringify(t)); });
  }
  // Carros: los de la lista más los cargados en el celular
  const carros = () => { const l = (lista().carros || []).slice(); sabidos().filter(x => x.items === 'carros' && !l.some(y => nombreIgual(y.nombre, x.nombre))).forEach(x => { const c = Object.assign({ id: 'n:' + x.nombre }, x); delete c.items; l.push(c); }); return l; };

  // Lo de la lista, más lo agregado a mano en esta visita y los nombres ya usados
  function items(p, regs){
    if(!p.items) return [{ id: 'unico', nombre: p.nombre }];
    const l = deLista(p).slice(), con = !!lista().tipo, g = k => GRUPO[k] || k;
    regs.filter(r => r.tipo === p.tipo && !l.some(it => de(p, [r], it))).forEach(r => l.push({ id: r.itemId || null, nombre: r.lugar }));
    sabidos().filter(x => con ? x.items === p.items : g(x.items) === g(p.items)).forEach(x => {
      const ya = l.find(y => nombreIgual(y.nombre, x.nombre));
      if(!ya) l.push({ id: null, nombre: x.nombre, ha: x.ha, cultivo: x.cultivo, hileras: x.hileras, corral: x.corral }); else if(!ya.id) ['ha', 'cultivo', 'hileras', 'corral'].forEach(k => { if(ya[k] === undefined) ya[k] = x[k]; });
    });
    return l;
  }

  // Archivo de la notebook: el de "Archivo para el celular" o el de Guardar relevamiento. Deja el campo elegido
  // recien: llegó mandado desde otra aplicación, sin ningún campo abierto
  async function traerLista(f, recien){
    let x, t;
    try { t = await f.text(); } catch(_){ avisar('No se pudo leer el archivo. Si está en Google Drive hace falta señal.'); return false; }
    try { x = JSON.parse(t.replace(/^\uFEFF/, '')); } catch(_){ x = null; }
    if(x && x.tipo === 'copia-de-seguridad'){
      if(!x.celular){ avisar('Ese archivo es de una versión anterior. En la notebook guardalo de nuevo y traé el nuevo.'); return false; }
      x = x.celular;
    }
    if(x && Array.isArray(x.registros)){ avisar('Ese archivo lo armó el celular, para la notebook.'); return false; }
    if(!x || x.tipo !== 'gg-lista' || !x.campo || !x.campo.id){ avisar('Ese archivo no es de la notebook. No se cambió nada.'); return false; }
    const c = campoElegido(), otro = !recien && campoId && !$('entradaCampo').offsetParent && !(c.estId === x.campo.id || nombreIgual(c.estNombre, x.campo.name));
    if(otro && !confirm('Ese archivo es de "' + x.campo.name + '" y estás en "' + c.estNombre + '". ¿Abrir "' + x.campo.name + '"?')) return false;
    x.traido = new Date().toISOString();
    try { R.guardarLista(x); } catch(_){ avisar('No se pudo guardar: el celular no tiene lugar.'); return false; }
    localStorage.setItem(ULTIMO, x.campo.id);
    elegirSistema(GG.sistemaDelCampo(x.campo)); // la lista dice de qué sistema es: puede no ser el elegido
    if(otro) avisar('Quedó abierto ' + x.campo.name + '.');
    return true;
  }
  const traido = () => { const l = lista(); return l.tipo ? new Date(l.traido || l.creado).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : ''; };

  // Todo lo que vino de la notebook, para mirar
  function dibujarDatos(){
    const l = lista(), M = {}, sumar = (m, t, filas) => { if(filas.length) (M[m] = M[m] || []).push('<h3>' + esc(t) + '</h3>' + filas.map(([n, d]) => '<div class="dato"><b>' + esc(n) + '</b><span>' + esc(d || 'Sin datos') + '</span></div>').join('')); };
    $('datosDe').textContent = l.tipo ? campoElegido().estNombre + (l.fecha ? ' · ' + (MODOS[l.modo] || 'Fecha') + ' del ' + diaAr(l.fecha) : '') + ' · Traído el ' + traido() : 'Todavía no trajiste nada de este establecimiento.';
    (l.info || []).forEach(([m, t, filas]) => sumar(m, t, filas));
    R.pasos(sistema).forEach(p => {
      const t = (l.datos || {})[p.tipo] || {}, its = p.items ? deLista(p) : [{ id: 'unico', nombre: '' }];
      sumar(p.m, p.nombre, its.filter(it => t[it.id] || ['silos', 'lotes', 'guardado', 'aguas'].includes(p.items)).map(it => { const d = t[it.id]; return [it.nombre || (d.fecha ? diaAr(d.fecha) : ''), d ? (it.nombre && d.fecha && p.tipo !== 'rinicial' ? diaAr(d.fecha) + ': ' : '') + textoDe(p, d, it).join(' · ') : '']; }));
    });
    const mods = ['Campo', 'Agricultura', 'Forrajes', 'Rodeo', 'Nutrición', 'Balance'].filter(m => M[m]);
    $('datosLista').innerHTML = mods.map((m, i) => '<details class="grupo"' + (i ? '' : ' open') + '><summary>' + m + '</summary>' + M[m].join('') + '</details>').join('');
    $('datosTraer').textContent = l.tipo ? 'Volver a traer lo de la notebook' : 'Traer lo de la notebook';
  }

  // ---------- Flexible: se guarda con lo que haya ----------
  const SIN = / sin nombre( \d+)?$/, sinNombre = t => SIN.test(t || '');
  const sinPuntos = r => r.tipo === 'rrecorrida' && GGAgroCel.pendientes(r.valores || {}) > 0;
  const incompleta = r => sinPuntos(r) || R.faltaSeco(r.valores || {}) || R.limpio(r.tipo, r.valores).faltan.length > 0;
  const falta = v => R.falta(tipo, tipo === 'rcorte' && item.cultivo ? Object.assign({ cultivo: item.cultivo }, v) : v);
  // El escrito, el que ya tenía o uno que se entienda, para completarlo después
  async function nombreDe(v){
    const t = $('mLugar').value.trim(); if(t) return t;
    if(reg && reg.lugar) return reg.lugar;
    const base = v.corral ? 'Bebedero, ' + v.corral : paso.uno.charAt(0).toUpperCase() + paso.uno.slice(1) + ' sin nombre', regs = await cargas();
    for(let i = 1; ; i++){ const n = base + (i > 1 ? ' ' + i : ''); if(!de(paso, regs, { nombre: n })) return n; }
  }
  // Los corrales que se conocen: de la notebook o escritos antes en el celular
  function corrales(){
    const l = lista(), t = (l.corrales || []).concat(l.raciones || [], sabidos().filter(x => ['corrales', 'raciones'].includes(x.items))).map(x => x.nombre).filter(x => x && !sinNombre(x));
    return t.filter((x, i) => t.findIndex(y => nombreIgual(x, y)) === i);
  }
  const OTRO = '*', opcionesCorral = v => '<option value="">Elegir</option>' + corrales().map(n => '<option' + (nombreIgual(n, v) ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '<option value="' + OTRO + '"' + (v && !corrales().some(n => nombreIgual(n, v)) ? ' selected' : '') + '>Otro, escribirlo</option>';

  async function inicio(){
    const turno = ++dibujo, todas = (await GGCelular.todos()).filter(deAca), regs = todas.filter(r => R.esTipo(r.tipo)), diaria = modo === 'diaria', ver = elegidos(), l = lista(), c = campoElegido();
    if(turno !== dibujo || !conRecorrida()) return; // se cambió de sistema mientras leía
    const pasos = pasosDe().filter(p => ver.includes(p.k));

    const mods = ['Campo', 'Agricultura', 'Forrajes', 'Rodeo', 'Nutrición', 'Balance'].filter(m => m === 'Campo' || pasos.some(p => p.m === m));
    if(!mods.includes(pest)) pest = 'Campo';
    let hechos = 0;
    const filas = pasos.map(p => {
      const its = items(p, regs), n = its.filter(it => de(p, regs, it)).length, conLista = deLista(p).length, todo = n > 0 && n === its.length && (!p.items || conLista);
      const suyas = regs.filter(r => r.tipo === p.tipo), seco = suyas.some(r => R.faltaSeco(r.valores || {})), faltan = suyas.some(incompleta), marcados = its.filter(it => it.plan).length;
      if(n) hechos++;
      const t = seco ? 'Falta el peso seco' : suyas.some(sinPuntos) ? 'Faltan puntos' : faltan ? 'Faltan datos' : !n && p.tipo === 'rrecorrida' && marcados ? marcados + (marcados === 1 ? ' lote' : ' lotes') + ' con puntos' : !n ? (its.length && its.every(it => { const d = deNotebook(p, it); return d && (p.tipo === 'rinicial' ? it.inicial : d.fecha === fecha()); }) ? 'En la notebook' : 'Sin cargar') : todo ? 'Listo' : conLista ? n + ' de ' + its.length : n + (n === 1 ? ' cargado' : ' cargados');
      if(!diaria && p.m !== pest) return '';
      return '<button type="button" class="paso' + (todo && !faltan ? ' listo' : '') + '" data-paso="' + p.k + '"><span>' + p.nombre + '</span><small>' + t + '</small></button>';
    }).join('');
    const enCampo = !diaria && pest === 'Campo';
    const sueltas = (diaria ? ['lluvia'] : GGCelular.CARGAS[sistema].otras).map(k => { const n = todas.filter(r => r.tipo === k).length; return '<button type="button" class="paso" data-otra="' + k + '"><span>' + nombreCarga(k) + '</span><small>' + (n ? n + (n === 1 ? ' cargada' : ' cargadas') : 'Sin cargar') + '</small></button>'; }).join('');
    $('reco').innerHTML = (diaria ? '' : '<div class="pest" role="tablist">' + mods.map(m => '<button type="button" role="tab" data-pest="' + m + '" aria-selected="' + (m === pest) + '">' + m + '</button>').join('') + '</div>') +
      '<p class="chico" style="margin:0 0 10px">' + hechos + ' de ' + pasos.length + ' mediciones empezadas</p>' +
      (enCampo && !(c.estId && l.tipo) ? '<p class="estado">Podés empezar a cargar así. Los nombres de lotes, corrales y silos se escriben una vez y quedan guardados.</p>' : '') +
      '<div class="pasos">' + (enCampo ? sueltas : filas + (diaria ? sueltas : '')) + '</div>' +
      (!enCampo ? '' : '<details style="margin-top:14px"><summary>Elegir qué mido en este campo</summary>' + pasosDe().map(p => '<label class="marca"><input type="checkbox" data-ver="' + p.k + '"' + (ver.includes(p.k) ? ' checked' : '') + '> ' + p.nombre + '</label>').join('') + '</details>');
    $('reco').querySelectorAll('[data-pest]').forEach(b => b.onclick = () => { pest = b.dataset.pest; sessionStorage.setItem(PEST, pest); inicio().then(() => scrollTo(0, 0)); });
    $('reco').querySelectorAll('[data-paso]').forEach(b => b.onclick = () => abrir(pasosDe().find(p => p.k === b.dataset.paso)));
    $('reco').querySelectorAll('[data-otra]').forEach(b => b.onclick = () => { paso = null; modulo = 'otras'; abrirCarga(b.dataset.otra); });
    $('reco').querySelectorAll('[data-ver]').forEach(i => i.onchange = () => {
      const t = GG.leer(ELEGIDOS) || {}, otros = ver.filter(k => !pasosDe().some(p => p.k === k)); /* los que no se ven en este tipo de carga quedan como estaban */ t[clave()] = [...$('reco').querySelectorAll('[data-ver]:checked')].map(x => x.dataset.ver).concat(otros.filter(k => k[0] !== '_'), '_2', '_3', '_4', '_5');
      localStorage.setItem(ELEGIDOS, JSON.stringify(t));
      inicio().then(() => { $('reco').querySelector('details').open = true; });
    });
  }

  async function abrir(p){
    paso = p; item = null;
    if(!p.items) return cargar({ id: 'unico', nombre: p.nombre });
    const regs = await cargas(), its = items(p, regs);
    const ini = regs.filter(r => r.tipo === 'rinicial');
    // Lo cargado hoy en Situación inicial sirve para la recorrida y el corte del mismo lote
    if(p.items === 'agro') its.forEach(it => { const r = ini.find(q => de(p, [Object.assign({}, q, { tipo: p.tipo })], it)), v = r && r.valores || {}; if(v.cultivo) it.cultivo = v.cultivo; if(v.hileras) it.hileras = v.hileras; if(v.loteHa && !it.id) it.ha = v.loteHa; });
    const corto = t => t.length > 95 ? t.slice(0, t.lastIndexOf(' ', 92)) + '…' : t;
    $('pasoTitulo').textContent = p.nombre;
    $('pasoItems').innerHTML = its.map((it, i) => {
      const r = de(p, regs, it), nb = deNotebook(p, it), t = r ? [R.texto(p.tipo, r.valores, it).join(' · ') || 'Solo nota o foto', R.falta(p.tipo, r.valores)].filter(Boolean).join('. ') : p.tipo === 'rrecorrida' && it.plan ? it.plan.puntos.length + (it.plan.puntos.length === 1 ? ' punto' : ' puntos') + ' para medir' : nb ? corto(enNotebook(p, nb, it)) : p.tipo === 'rinicial' && it.inicial ? 'Ya están en la notebook' : 'Sin cargar';
      return '<button type="button" class="paso' + (r && !incompleta(r) ? ' listo' : '') + '" data-i="' + i + '"><span>' + esc(it.nombre || 'Sin nombre') + '</span><small>' + esc(t) + '</small></button>';
    }).join('') || '<p class="chico">Todavía no hay ninguno. Agregá el primero con su nombre.</p>';
    $('pasoItems').querySelectorAll('[data-i]').forEach(b => b.onclick = () => cargar(its[b.dataset.i]));
    $('pasoOtro').textContent = 'Agregar ' + (its.length ? p.uno === 'ración' ? 'otra ' : 'otro ' : '') + p.uno;
    $('pasoOtro').onclick = () => cargar({ id: null, nombre: '' });
    ir('vPaso');
  }

  async function cargar(it){
    const regs = await cargas();
    item = Object.assign({}, it); reg = it.nombre ? de(paso, regs, it) || null : null;
    ir('vMuestra'); // limpia fotos, audio y lugar
    tipo = paso.tipo;
    const nb = it.nombre || !paso.items ? deNotebook(paso, it) : null;
    item.puesto = puestos(nb);
    // Lo ya cargado manda; de la notebook se completa lo que no cambió y por eso no se guardó
    const v = Object.assign({}, reg ? Object.fromEntries(Object.entries(item.puesto).filter(([k]) => (FIJOS[tipo] || []).includes(k))) : item.puesto, reg ? reg.valores : null);
    $('deNotebook').textContent = nb ? enNotebook(paso, nb, it) : ''; $('deNotebook').hidden = !nb;
    $('muestraTitulo').textContent = paso.nombre + (it.nombre && paso.items ? ': ' + it.nombre : '');
    $('mLugarEt').textContent = 'Nombre del ' + (paso.uno || '');
    if(paso.uno === 'ración') $('mLugarEt').textContent = 'Nombre de la ración';
    const nuevo = !it.nombre || sinNombre(it.nombre), elige = nuevo && paso.uno === 'corral' && corrales().length > 0;
    if(paso.uno === 'corral') $('mLugarEt').textContent = 'Corral';
    $('mLugarEt').hidden = !nuevo; $('mLugar').hidden = !nuevo || elige;
    $('mLugar').value = nuevo ? '' : it.nombre;
    $('mLugarSel').hidden = !elige; $('mLugarSel').innerHTML = elige ? opcionesCorral('') : '';
    if(paso.items === 'corrales' && !it.mezcla){ const x = (lista().raciones || []).find(y => it.id ? y.id === it.id : nombreIgual(y.nombre, it.nombre)); item.mezcla = x && x.mezcla; }
    $('mFotosDe').innerHTML = (R.FOTOS[tipo] || []).map(([k, n]) => '<div class="grupo fotoDe"><b>' + n + '</b><div class="fila"><label class="grande claro">Sacar<input type="file" accept="image/*" capture="environment" data-foto="' + k + '" hidden></label><label class="grande claro">Elegir<input type="file" accept="image/*" data-foto="' + k + '" hidden></label></div><div class="fotos" data-fotosde="' + k + '"></div></div>').join('');
    crono = v.crono ? JSON.parse(JSON.stringify(v.crono)) : null;
    item._est = v.est || item.est; // la forma del silo cambia qué medidas se piden
    if(tipo === 'rrecorrida'){ item.aro = aros(); GGAgroCel.abrir(v, item, !!reg); }
    item._v = v; item.carros = carros();
    item._tiene = Object.keys(v); // lo ya cargado se sigue viendo aunque la lista del campo diga otra cosa
    dibujarCampos(v, !!reg);
    $('btnGuardar').textContent = 'Guardar'; $('btnBorrar').hidden = !reg;
    if(reg){
      $('mTexto').value = reg.texto || ''; fotos = (reg.fotos || []).slice(); fotosQue = fotos.map((_, i) => (reg.fotosQue || [])[i] || ''); audio = reg.audio || null;
      verAdjuntos(); lugarYaMedido(reg.gps);
    }
    ubicarNuevo();
    conectar(); contar();
  }

  // El último tamaño del aro (o metros de surco): el escrito en este celular o el que vino de la notebook
  const aros = () => Object.assign({}, lista().aro, Object.fromEntries(sabidos().filter(x => x.items === 'aro').map(x => [x.nombre, x])));

  function dibujarCampos(v, hecha){
    let grupo = '', html = '';
    const l = R.campos(tipo, item), abierto = g => !item.cubicado && g.startsWith('Cubicar') || l.some(c => c.g === g && c.k !== 'est' && c.k !== 'calador' && v[c.k] !== undefined);
    l.concat({}).forEach(c => {
      if((c.g || '') !== grupo){ if(grupo) html += '</details>'; grupo = c.g || ''; if(grupo) html += '<details class="grupo"' + (abierto(grupo) ? ' open' : '') + '><summary>' + grupo + '</summary>'; }
      if(c.k) html += casillero(c, v[c.k] !== undefined ? v[c.k] : hecha && !c.g ? undefined : c.fijo);
    });
    $('mCampos').innerHTML = html + '<div class="estado" id="recoCuenta"></div>';
    dibujarCrono(); verPlan(true);
  }
  // Cambió algo de lo que dependen los casilleros (cultivo, forma del silo, cómo se saca la densidad)
  function redibujar(cambio){
    const v = Object.assign(leer().v, cambio), alto = scrollY, abiertos = [...$('mCampos').querySelectorAll('details[open]>summary')].map(s => s.textContent);
    item._v = v; dibujarCampos(v, true);
    $('mCampos').querySelectorAll('details').forEach(d => { if(abiertos.includes(d.querySelector('summary').textContent)) d.open = true; });
    scrollTo(0, alto);
    const p = $('mCampos').querySelector('.punto'); if(p && !p.dataset.lat) ubicarNuevo(); // al redibujar se pierde el lugar del que todavía no tiene datos
  }

  // ---------- Puntos de la recorrida ----------
  // Cada punto queda con el lugar donde se tocó "Agregar otro punto". Se guarda al sumar uno: no se pierde si se cierra la aplicación.
  let nroPunto = 0;
  const lugarPunto = p => p.lat !== undefined ? 'Lugar marcado.' : 'Sin lugar marcado.';
  function punto(c, p, i){
    const id = 'pt' + (++nroPunto) + '_';
    const lat = p.lat !== undefined ? ' data-lat="' + p.lat + '" data-lng="' + p.lng + '"' : '', casillas = '<div class="dePunto">' + c.sub.map(s => '<div' + (s.t === 'lista' ? ' class="ancho"' : '') + '><label for="' + id + s.k + '">' + esc(s.n) + '</label><input id="' + id + s.k + '" data-p="' + s.k + '" autocomplete="off" ' + (s.t === 'num' ? 'inputmode="decimal"' : 'list="ptMalezas"') + ' value="' + esc(conComa(p[s.k])) + '"></div>').join('') + '</div>';
    if(p.m) return '<details class="grupo punto plan" data-m="' + p.m.join(',') + '"' + (p.a !== undefined ? ' data-a="' + p.a + '"' : '') + lat + '><summary><b>Punto ' + (i + 1) + '</b><small data-lejos></small></summary>' + casillas +
      '<div class="estado" data-donde></div><button type="button" class="grande" data-guarda></button><button type="button" class="grande claro" data-guiar="' + i + '">Ir a este punto</button></details>';
    return '<div class="grupo punto"' + lat + '><b>Punto ' + (i + 1) + '</b>' + casillas + '<div class="estado" data-donde>' + lugarPunto(p) + '</div><div class="fila"><button type="button" class="grande claro" data-aca>Marcar acá</button><button type="button" class="grande claro" data-sinpunto>Quitar punto</button></div></div>';
  }
  const conMalezas = c => '<datalist id="ptMalezas">' + ((c.sub.find(s => s.t === 'lista') || {}).op || []).map(o => '<option value="' + esc(o) + '">').join('') + '</datalist>';
  const leerPunto = (caja, c, i, mal) => {
    const p = {};
    c.sub.forEach(s => { const e = caja.querySelector('[data-p="' + s.k + '"]'), t = e ? e.value.trim() : ''; if(!t) return; const x = s.t === 'num' ? numero(t, s.max >= 5000) : t; if(s.t === 'num' && !(x >= s.min && x <= s.max)) mal.push({ n: 'Punto ' + (i + 1) + ', ' + s.n, min: s.min, max: s.max }); else p[s.k] = x; });
    if(p.cuenta === undefined){ delete p.surco; delete p.marco; } // viene puesto del punto anterior
    const m = caja.dataset.m && caja.dataset.m.split(',').map(Number);
    if(!Object.keys(p).length) return m ? { m } : null; // sin datos no cuenta, aunque tenga el lugar; el de la notebook sigue pendiente
    if(m) Object.assign(p, { m, lat: m[0], lng: m[1] }, caja.dataset.a ? { a: Number(caja.dataset.a) } : {}); // sin tocar "Medir acá", queda en la marca
    if(caja.dataset.lat) Object.assign(p, { lat: Number(caja.dataset.lat), lng: Number(caja.dataset.lng) });
    return p;
  };
  async function ubicar(caja){
    const t = caja.querySelector('[data-donde]'); if(!gpsOk){ t.textContent = 'Este celular no da la ubicación.'; return; }
    t.textContent = 'Buscando dónde estás…';
    const g = await dondeEstoy(0); if(!caja.isConnected) return;
    if(g){ caja.dataset.lat = Math.round(g.lat * 1e6) / 1e6; caja.dataset.lng = Math.round(g.lon * 1e6) / 1e6; }
    t.textContent = g ? 'Lugar marcado (precisión ' + g.prec + ' m).' : caja.dataset.lat ? 'Lugar marcado antes: ahora no se pudo leer.' : 'Sin ubicación: se guarda igual.';
  }
  // El primer punto de una recorrida nueva se marca solo
  function ubicarNuevo(){ const c = $('mCampos').querySelector('.punto'); if(c && !reg && !c.dataset.m) ubicar(c); }
  // Guarda la recorrida sin salir de la pantalla
  async function guardarPuntos(){
    const { v, mal } = leer(), e = mal.length ? fuera(mal[0]) : R.error(tipo, v, item); if(e){ avisar(e); return false; }
    const lugar = await nombreDe(v), ya = await yaCargada(lugar); if(ya === false) return false;
    try { await persistir(v, lugar, $('mTexto').value.trim(), ya); } catch(_){ avisar('No se pudo guardar: el celular no tiene lugar.'); return false; }
    completarLugar(reg.id); Atras.guardado(); return true;
  }
  async function sumarPunto(g){
    const c = defs()[g.dataset.k], cajas = [...g.querySelectorAll('.punto')], ult = cajas[cajas.length - 1], hay = ult.dataset.m || leerPunto(ult, c, cajas.length - 1, []);
    if(!hay) return avisar('El punto ' + cajas.length + ' todavía no tiene datos.');
    if(!vacio(leer().v) && !await guardarPuntos()) return;
    const a = leerPunto(ult, c, 0, []) || {}, n = {}; ['surco', 'marco'].forEach(k => { if(a[k] !== undefined) n[k] = a[k]; });
    g.querySelector('[data-puntos]').insertAdjacentHTML('beforeend', punto(c, n, cajas.length));
    const nueva = g.querySelector('[data-puntos]').lastElementChild; nueva.scrollIntoView({ block: 'start' }); ubicar(nueva);
  }

  // ---------- Puntos marcados en la notebook ----------
  // Se va a cada uno con la guía (celular-guia.js) y se carga ahí. Se guarda al pasar al siguiente.
  const planes = () => [...$('mCampos').querySelectorAll('.punto.plan')], marcaDe = c => c.dataset.m.split(',').map(Number);
  const hechos = () => { const c = defs().puntos; return planes().map((p, i) => GGAgroLote.conDato(leerPunto(p, c, i, []) || {})); };
  // El que sigue a uno, dando la vuelta: los que se saltearon quedan para el final. -1: están todos
  const queSigue = (h, i) => { for(let q = 1; q <= h.length; q++) if(!h[(i + q) % h.length]) return (i + q) % h.length; return -1; };
  const delLote = h => { const x = item.borde ? item : deLista(paso).find(y => y.id === item.id) || {}; return { borde: x.borde, plano: x.plan && x.plan.de === item.de ? x.plan.plano : undefined, marcas: planes().map(marcaDe), hechos: h }; };
  // Pone al día el mapa, los metros hasta cada punto y los botones. todo: también vuelve a dibujar el mapa
  let hechosAntes = '';
  function verPlan(todo){
    const l = planes(), caja = $('mCampos').querySelector('[data-mapa]'); if(!l.length || !caja) return;
    const h = hechos(), v = GGGuia.actual(), sig = queSigue(h, -1);
    if(todo || h.join() !== hechosAntes){ hechosAntes = h.join(); GGGuia.mapa(caja, delLote(h)); } else GGGuia.ubicar(caja);
    l.forEach((c, i) => {
      const m = marcaDe(c), otro = queSigue(h.map((x, q) => x || q === i), i), a = c.dataset.a;
      c.classList.toggle('medido', h[i]); c.classList.toggle('sigue', i === sig);
      c.querySelector('[data-lejos]').textContent = h[i] ? 'Medido' : v ? 'a ' + GGGuia.lejos(GGGuia.metros([v.lat, v.lng], m)) : 'Sin medir';
      c.querySelector('[data-donde]').textContent = a === undefined ? 'Lo cargado queda en el punto marcado.' : 'Medido a ' + a + ' m del punto marcado' + (c.dataset.lat && (Number(c.dataset.lat) !== m[0] || Number(c.dataset.lng) !== m[1]) ? ': queda el lugar donde estabas.' : '.');
      const b = c.querySelector('[data-guarda]'); b.textContent = otro < 0 ? 'Guardar' : 'Guardar e ir al punto ' + (otro + 1); b.dataset.guarda = otro;
    });
    const b = $('mCampos').querySelector('[data-siguiente]'); b.hidden = sig < 0; b.dataset.guiar = sig; b.textContent = 'Ir al punto ' + (sig + 1);
    if(todo) GGGuia.seguir(() => !$('vMuestra').hidden && caja.isConnected, () => verPlan());
  }
  function guiar(i){
    GGGuia.abrir(delLote(hechos()), i, v => {
      const c = planes()[i], q = GGGuia.lugar(v, marcaDe(c)); if(!c) return;
      c.dataset.lat = q.lat; c.dataset.lng = q.lng; if(q.a === undefined) delete c.dataset.a; else c.dataset.a = q.a;
      planes().forEach(x => { x.open = x === c; }); verPlan(true); c.scrollIntoView({ block: 'start' });
    });
  }
  async function guardarYSeguir(b){
    const i = planes().indexOf(b.closest('.punto')), sig = Number(b.dataset.guarda);
    if(!hechos()[i]) return avisar('El punto ' + (i + 1) + ' todavía no tiene datos.');
    if(!await guardarPuntos()) return;
    if(sig < 0){ planes()[i].open = false; verPlan(true); return $('mCampos').querySelector('[data-mapa]').scrollIntoView({ block: 'start' }); }
    guiar(sig);
  }

  // ---------- Cronómetro de la carga del mixer ----------
  // Se toca cada alimento cuando entra; después los tres cortes. Queda guardado a cada toque: sigue contando aunque se cierre la aplicación.
  const reloj = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  setInterval(() => { const r = $('cronoReloj'); if(r && crono && !crono.fin) r.textContent = reloj(Date.now() - crono.ini); }, 500);
  function dibujarCrono(){
    const c = $('mCampos').querySelector('[data-t="crono"]'); if(!c) return;
    const z = crono, l = item.mezcla || [], n = k => z ? z.marcas.findIndex(m => m[0] === k) : -1, b = (at, t, claro) => '<button type="button" class="grande' + (claro ? ' claro' : '') + '" ' + at + '>' + t + '</button>';
    const paso = !z ? (l.length ? 'Tocá cada alimento cuando empieza a entrar. El reloj arranca con el primero.' : 'Este corral no tiene la lista de alimentos: se miden solo los tiempos.') : !z.cargado ? 'Cuando terminó de entrar el último, tocá Todo cargado.' : !z.mezclado ? 'Mezclando con todo cargado. Cuando sale a repartir, tocá Terminó la mezcla.' : !z.fin ? 'Repartiendo. Cuando terminó, tocá Terminó el reparto.' : 'Carga medida.';
    const t = R.tiempos(z), min = v => String(v).replace('.', ',') + ' min';
    c.innerHTML = '<div class="crono"><b id="cronoReloj">' + reloj(z ? (z.fin || Date.now()) - z.ini : 0) + '</b><p class="chico">' + paso + '</p>' +
      (!z || !z.cargado ? l.map(x => { const i = n(x.key); return i < 0 ? b('data-entra="' + esc(x.key) + '"', esc(x.nombre)) : '<div class="entro">' + (i + 1) + '. ' + esc(x.nombre) + '<span>a los ' + reloj(z.marcas[i][1] - z.ini) + '</span></div>'; }).join('') + (!z && !l.length ? b('data-empieza', 'Empezó la carga') : '') : z.marcas.map((m, i) => '<div class="entro">' + (i + 1) + '. ' + esc((l.find(x => x.key === m[0]) || {}).nombre || m[0]) + '<span>a los ' + reloj(m[1] - z.ini) + '</span></div>').join('')) +
      (!z || z.fin ? '' : !z.cargado ? b('data-corte="cargado"', 'Todo cargado', l.some(x => n(x.key) < 0)) : !z.mezclado ? b('data-corte="mezclado"', 'Terminó la mezcla') : b('data-corte="fin"', 'Terminó el reparto')) +
      [['carga', 'Carga'], ['mezcla', 'Mezcla con todo cargado'], ['reparto', 'Reparto']].filter(x => t[x[0]] !== undefined).map(x => '<div class="entro">' + x[1] + '<span>' + min(t[x[0]]) + '</span></div>').join('') +
      (z ? b('data-deshacer', 'Deshacer el último toque', true) : '') + '</div>';
  }
  async function tocarCrono(b){
    if(Date.now() - toque < 700) return; // doble toque

    const t = toque = Date.now(), d = b.dataset;
    if('deshacer' in d){
      const u = ['fin', 'mezclado', 'cargado'].find(k => crono[k]);
      if(u) delete crono[u]; else crono.marcas.pop();
      if(!u && !crono.marcas.length) crono = null;
    } else if(d.corte) crono[d.corte] = t;
    else { crono = crono || { ini: t, marcas: [] }; if(d.entra) crono.marcas.push([d.entra, t]); }
    dibujarCrono();
    try { const v = leer().v; await persistir(v, await nombreDe(v), $('mTexto').value.trim()); } catch(_){ avisar('No se pudo guardar: el celular no tiene lugar.'); }
  }
  const conComa = v => v === undefined || v === null ? '' : String(v).replace('.', ',');
  const renglon = (c, x, i) => '<div class="fila filaM' + (c.col.length > 2 ? ' varias' : '') + '">' + c.col.map(([k, n, t, op]) => t === 'sel' ? '<select data-c="' + k + '" aria-label="' + n + '">' + op.map((o, j) => '<option' + (x ? x[k] === o ? ' selected' : '' : j === (i || 0) % op.length ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' : '<input data-c="' + k + '" ' + (t === 'txt' ? '' : 'inputmode="decimal" ') + 'autocomplete="off" aria-label="' + n + '" placeholder="' + n + '" value="' + esc(t === 'txt' ? (x || {})[k] || '' : conComa((x || {})[k])) + '">').join('') + '</div>';
  function casillero(c, v){
    const id = 'r_' + c.k.replace(/[^\w]/g, '_'), at = ' data-k="' + esc(c.k) + '" data-t="' + c.t + '"';
    if(c.t === 'op' || c.t === 'multi'){
      const si = k => c.t === 'multi' ? (v || []).includes(k) : v === k;
      return '<div' + at + '><label>' + esc(c.n) + '</label><div class="opciones' + (!c.corto ? '' : c.op.length > 3 && c.op.every(o => o[1].length < 4) ? ' cortas breves' : ' cortas') + '">' + c.op.map(([k, n]) => '<button type="button" data-o="' + k + '" aria-pressed="' + !!si(k) + '">' + n + '</button>').join('') + '</div></div>';
    }
    if(c.t === 'filas'){
      const l = v && v.length ? v.slice() : (c.pre || []).map(n => ({ [c.col[0][0]]: n })); while(l.length < (c.de || 1)) l.push(null);
      return '<div' + at + '><label>' + esc(c.n) + '</label>' + (c.col.length > 1 ? '<div class="fila chico' + (c.col.length > 2 ? ' varias' : '') + '">' + c.col.map(x => '<span>' + x[1] + '</span>').join('') + '</div>' : '') + '<div data-filas>' + l.map((x, i) => renglon(c, x, i)).join('') + '</div><button type="button" class="grande claro" data-mas>Agregar ' + c.uno + '</button></div>';
    }
    if(c.t === 'crono') return '<div' + at + '></div>';
    if(c.t === 'corral'){ const otro = !corrales().length || v && !corrales().some(n => nombreIgual(n, v)); return '<div' + at + '><label for="' + id + '">' + esc(c.n) + '</label>' + (corrales().length ? '<select id="' + id + '" data-corral>' + opcionesCorral(v) + '</select>' : '') + '<input aria-label="Nombre del corral" placeholder="Nombre del corral" autocomplete="off" value="' + esc(otro ? v || '' : '') + '"' + (otro ? '' : ' hidden') + '></div>'; }
    if(c.t === 'puntos') return '<div' + at + '>' + conMalezas(c) + ((v || []).some(p => p.m) ? '<div data-mapa style="margin-top:14px"></div><button type="button" class="grande" data-siguiente data-guiar="0"></button>' : '') + '<div data-puntos>' + ((v || []).length ? v : [{}]).map((p, i) => punto(c, p, i)).join('') + '</div><button type="button" class="grande claro" data-maspunto>Agregar otro punto</button></div>';
    if(c.t === 'lista') return '<div' + at + '><label for="' + id + '">' + esc(c.n) + '</label><input id="' + id + '" list="' + id + '_l" autocomplete="off" value="' + esc(v || '') + '"><datalist id="' + id + '_l">' + c.op.map(o => '<option value="' + esc(o) + '">').join('') + '</datalist></div>';
    if(c.t === 'si') return '<div' + at + '><label class="marca"><input type="checkbox"' + (v ? ' checked' : '') + '> ' + c.n + '</label></div>';
    if(c.t === 'txt') return '<div' + at + '><label for="' + id + '">' + c.n + '</label><input id="' + id + '" autocomplete="off" value="' + esc(v || '') + '"></div>';
    if(c.t === 'fecha') return '<div' + at + '><label for="' + id + '">' + c.n + '</label><input type="date" id="' + id + '" value="' + (v || (c.libre ? '' : fecha())) + '" max="' + hoyTexto() + '"></div>';
    return '<div' + at + '><label for="' + id + '">' + esc(c.n) + '</label><input id="' + id + '" inputmode="decimal" autocomplete="off" value="' + conComa(v) + '"></div>';
  }
  const defs = () => Object.fromEntries(R.campos(tipo, item).map(c => [c.k, c]));
  function conectar(){
    const caja = $('mCampos');
    caja.oninput = contar;
    caja.onchange = e => { const g = e.target.closest('[data-k]'); if(e.target.matches('[data-corral]')){ const i = g.querySelector('input'); i.hidden = e.target.value !== OTRO; if(!i.hidden) i.focus(); } if(g && g.dataset.t === 'lista' && (defs()[g.dataset.k] || {}).redibuja){ redibujar(); contar(); } };
    caja.onclick = e => {
      const o = e.target.closest('[data-o]'), mas = e.target.closest('[data-mas]'), z = e.target.closest('[data-entra],[data-empieza],[data-corte],[data-deshacer]');
      if(z) return tocarCrono(z);
      const pt = e.target.closest('.punto');
      if(e.target.closest('[data-maspunto]')) return sumarPunto(e.target.closest('[data-k]'));
      const va = e.target.closest('[data-guiar]'), gu = e.target.closest('[data-guarda]');
      if(va) return guiar(Number(va.dataset.guiar));
      if(gu) return guardarYSeguir(gu);
      if(e.target.closest('[data-aca]')) return ubicar(pt);
      if(e.target.closest('[data-sinpunto]')){
        const g = pt.closest('[data-k]'), c = defs()[g.dataset.k];
        if(leerPunto(pt, c, 0, []) && !confirm('¿Quitar este punto?')) return;
        pt.remove(); if(!g.querySelector('.punto')) g.querySelector('[data-puntos]').innerHTML = punto(c, {}, 0);
        g.querySelectorAll('.punto').forEach((p, i) => { p.querySelector('b').textContent = 'Punto ' + (i + 1); });
        return contar();
      }
      if(o){
        const g = o.closest('[data-k]'), ya = o.getAttribute('aria-pressed') === 'true';
        if(g.dataset.t === 'op') g.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        o.setAttribute('aria-pressed', String(!ya));
        if(g.dataset.k === 'est'){ const puesto = leer().v; item._est = ya ? undefined : o.dataset.o; const alto = scrollY; dibujarCampos(Object.assign(puesto, { est: item._est }), true); $('mCampos').querySelector('details').open = true; scrollTo(0, alto); }
        else if((defs()[g.dataset.k] || {}).redibuja) redibujar();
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
      else if(c.t === 'corral'){ const q = g.querySelector('select'), s = q && q.value !== OTRO ? q.value : g.querySelector('input').value.trim(); if(s) v[c.k] = s; }
      else if(c.t === 'crono'){ if(crono) v.crono = JSON.parse(JSON.stringify(crono)); }
      else if(c.t === 'si'){ if(g.querySelector('input').checked) v[c.k] = true; }
      else if(c.t === 'puntos'){ const l = [...g.querySelectorAll('.punto')].map((p, i) => leerPunto(p, c, i, mal)).filter(Boolean); if(l.length) v[c.k] = l; }
      else if(c.t === 'txt' || c.t === 'lista'){ const s = g.querySelector('input').value.trim(); if(s) v[c.k] = s; }
      else if(c.t === 'fecha'){ const s = g.querySelector('input').value || (c.libre ? '' : fecha()); if(s) v[c.k] = s; }
      else if(c.t === 'filas'){
        const l = [...g.querySelectorAll('.filaM')].map(f => {
          const x = {};
          c.col.forEach(([k, , t]) => { const s = f.querySelector('[data-c="' + k + '"]').value.trim(); if(s === '') return; x[k] = t === 'txt' || t === 'sel' ? s : numero(s, t === 'g'); if(t !== 'txt' && t !== 'sel' && !(x[k] >= (c.min ?? 0) && x[k] <= c.max)) mal.push(c); });
          return x;
        }).filter(x => c.col.some(([k, , t]) => t !== 'txt' && t !== 'sel' && x[k] !== undefined));
        if(l.length) v[c.k] = l;
      } else {
        const enMili = c.k === 'ce' && $('mCampos').querySelector('[data-k="unidad"] [data-o="ms"][aria-pressed="true"]');
        const x = numero(g.querySelector('input').value, (c.max >= 100000 || GGAgroCel.es(tipo) && c.max >= 5000) && !enMili);
        if(x === undefined) return;
        if(!(x >= c.min && x <= c.max)) mal.push(c); else v[c.k] = x;
      }
    });
    return { v, mal };
  }
  function contar(){ const v = leer().v, t = [R.cuenta(tipo, v, item), falta(v)].filter(Boolean).join(' '), e = $('recoCuenta'); e.textContent = t; e.hidden = !t; verPlan(); }
  // Lo que viene puesto de antes (unidad, quién la toma) no alcanza para decir que se midió
  const vacio = v => GGAgroCel.es(tipo) ? GGAgroCel.vacio(tipo, v) : !Object.keys(v).some(k => !['unidad', 'donde', 'sol', 'toma', 'dia', 'est', 'calador', 'que', 'mzMarca', 'con', 'corral', 'por', 'base'].includes(k));

  const fuera = c => 'Revisá "' + c.n + '": va de ' + conComa(c.min ?? 0) + ' a ' + conComa(c.max) + '.';
  // Agregado a mano con un nombre que ya se cargó hoy: es la misma carga. false: no la quiso reemplazar
  async function yaCargada(lugar){
    if(reg && !nombreIgual(reg.lugar, lugar) && de(paso, (await cargas()).filter(r => r.id !== reg.id), { nombre: lugar })){ avisar('Ya hay una carga de "' + lugar + '" en esta fecha.'); return false; }
    const ya = reg || (!item.nombre ? de(paso, await cargas(), { nombre: lugar }) : null);
    return ya && !reg && !confirm('Ya hay una carga de "' + lugar + '" en esta fecha. ¿La reemplazo?') ? false : ya || null;
  }
  async function guardar(){
    const { v, mal } = leer(), texto = $('mTexto').value.trim();
    if(mal.length) return avisar(fuera(mal[0]));
    const e = R.error(tipo, v, item);
    if(e) return avisar(e);
    if(vacio(sinPuestos(v)) && !texto && !fotos.length && !audio) return avisar(vacio(v) ? 'No hay nada cargado todavía.' : 'No cambiaste nada: eso ya está en la notebook.');
    const lugar = await nombreDe(v), ya = await yaCargada(lugar); if(ya === false) return;
    try { await persistir(v, lugar, texto, ya); } catch(_){ return avisar('No se pudo guardar: el celular no tiene lugar. Pasá lo cargado a la notebook y borralo del celular.'); }
    completarLugar(reg.id);
    volver();
  }
  async function persistir(v, lugar, texto, ya = reg){
    if(['rmixer', 'rcarga'].includes(tipo) && (item.mezcla || []).length) v.nombres = Object.fromEntries(item.mezcla.map(x => [x.key, x.nombre]));
    if(tipo === 'rguardado' && item.unidad) v.en = item.unidad;
    // Lo que vino puesto y no se tocó no es una medición nueva: no se guarda
    (FIJOS[tipo] || []).forEach(k => { if(item.puesto && k in item.puesto && mismoValor(v[k], item.puesto[k])) delete v[k]; });
    if(GGAgroCel.es(tipo)) GGAgroCel.cerrar(tipo, v, item);
    const ahora = new Date(), hora = ahora.toTimeString().slice(0, 5);
    const r = Object.assign(campoElegido(), { id: ya ? ya.id : GGCelular.nuevoId(), tipo, itemId: item.id && item.id !== 'unico' ? item.id : ya ? ya.itemId || null : null, lugar: paso.items ? lugar : '', valores: v, texto, fotos, audio,
      gps: lugarGps || (ya && ya.gps) || null, fecha: fecha(), hora: ya ? ya.hora : hora, creado: ya ? ya.creado : ahora.toISOString(), modificado: ahora.toISOString() });
    r.modulo = null;
    if(fotosQue.some(Boolean)) r.fotosQue = fotos.map((_, i) => fotosQue[i] || '');
    reg = r; // antes de guardar: dos toques seguidos son la misma carga
    await GGCelular.guardar(r);
    $('btnBorrar').hidden = false;
    if(paso.items && !r.itemId && !sinNombre(lugar)) recordar(paso.items, GGAgroCel.es(tipo) ? { nombre: lugar, ha: v.loteHa, cultivo: v.cultivo, hileras: v.hileras } : { nombre: lugar, corral: v.corral });
    if(v.corral && !corrales().some(n => nombreIgual(n, v.corral))) recordar('corrales', { nombre: v.corral });
    if(tipo === 'rrecorrida' && GGAgroCel.AROS.some(k => v[k] !== undefined)) recordar('aro', Object.assign({ nombre: GGAgroLote.enSurco(v.cultivo) ? 'surco' : 'marco' }, Object.fromEntries(GGAgroCel.AROS.map(k => [k.slice(2), v[k] ?? null]))));
    if(tipo === 'rcorte' && GGAgroCel.nuevoCarro(v)) recordar('carros', GGAgroCel.carro(v));
  }
  // Elegir el corral de la lista: si ya estaba para cargar, se abre ese, con lo suyo
  $('mLugarSel').onchange = async e => {
    const n = e.target.value; $('mLugar').hidden = n !== OTRO; $('mLugar').value = n === OTRO ? '' : n;
    if(n === OTRO) return $('mLugar').focus();
    const it = n && !reg && items(paso, await cargas()).find(x => nombreIgual(x.nombre, n));
    if(it && vacio(leer().v) && !$('mTexto').value.trim() && !fotos.length && !audio) cargar(it);
  };
  // La carga abierta, entera
  $('btnBorrar').onclick = async () => { if(reg && await borrarCargas([reg], '¿Borrar esta carga? ' + paso.nombre + (reg.lugar ? ', ' + reg.lugar : '') + '.')) volver(); };
  function volver(){ if(paso && paso.items) abrir(paso); else { paso = null; ir('vInicio'); } }

  return { recordar, olvidar, olvidarCampo, inicio, guardar, volver, fecha, traerLista, traido, lista, dibujarDatos, activa: () => !!paso, salir: () => { paso = null; } };
})();

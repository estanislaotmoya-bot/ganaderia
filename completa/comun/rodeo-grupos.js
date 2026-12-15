// ============================================================
// Rodeo: las pestañas que no son Tambo (post pubertad, pre pubertad, guachera y toros).
// Los grupos se guardan en corralesNRC; los animales con caravana, en animales.
// ============================================================
(function(){
  const VISTAS = {
    post: { titulo: 'Post pubertad', nota: 'Vacas secas, preparto y vaquillonas preñadas: todas las que no están dando leche.',
      cats: ['Vacas secas', 'Vacas preparto', 'Vaquillonas preparto', 'Vaquillonas preñadas', 'Vacas de descarte'],
      animales: ['vaquillona_serv'], lista: ['vaca_seca', 'vaca_preparto', 'vaquillona_pre', 'vaquillona_serv'] },
    pre: { titulo: 'Pre pubertad', nota: 'Recría 1, recría 2 y próximas a servicio. El peso puede ser a ojo.',
      cats: ['Recría 1', 'Recría 2', 'Próximas a servicio', 'Otros'], animales: ['vaquillona_1', 'vaquillona_2'] },
    guachera: { titulo: 'Guachera', nota: 'Nacimientos y terneros hasta el desleche. Los que anotes con caravana no los cuentes también en un grupo.',
      cats: ['Terneras', 'Terneros machos'], animales: ['ternero_mamando', 'ternero_destete'] },
    toros: { titulo: 'Toros', nota: 'Toros y toritos, en servicio o en descanso.', cats: ['Toros', 'Toritos'], animales: ['toro'] }
  };
  let vista = 'post';

  window.vistaDeLote = c => {
    const t = String(c.categoria || '').toLowerCase();
    if(/toro|torito/.test(t)) return 'toros';
    if(/guacher|mamando|lactante|terner/.test(t)) return 'guachera';
    if(/seca|pre ?-?parto|preñ|descarte|vacas/.test(t)) return 'post';
    return 'pre';
  };
  const JOVENES = ['vaquillona_1', 'vaquillona_2', 'ternero_destete', 'ternero_mamando', 'toro'];
  const NO_DAN_LECHE = JOVENES.concat(VISTAS.post.lista);
  window.noEsVaca = a => JOVENES.includes(a.categoriaKey);
  window.daLeche = a => !NO_DAN_LECHE.includes(a.categoriaKey);
  // Corrales con caravanas donde no se ordeña: se ven en Post pubertad y no en Tambo
  window.corralSinOrdene = c => {
    if(c.etapa === 'seca' || c.etapa === 'preparto' || /\bsecas?\b|pre ?-?parto/i.test(c.nombre)) return true;
    const as = data.animales.filter(a => a.corralId === c.id && a.activo !== false);
    return as.length > 0 && as.every(a => !daLeche(a));
  };
  window.lotesVista = () => data.corralesNRC.filter(c => vistaDeLote(c) === vista);
  const deVista = v => data.animales.filter(a => a.activo !== false && (VISTAS[v].lista || VISTAS[v].animales).includes(a.categoriaKey));
  const esPreparto = t => /pre ?-?parto/i.test(t || '');
  const tarjeta = (t, v, u) => `<div class="metric-card"><div class="lbl">${t}</div><div class="val">${v}</div><div class="unit">${u || ''}</div></div>`;

  // ---------- Preparto: sales aniónicas y pH de orina ----------
  const otraVisita = c => !!c.phFecha && c.phFecha !== getFechaVisita();
  const camposPreparto = c => `<div><label>¿Les dan sales aniónicas?</label><select id="gSales"><option value="">No lo sé</option><option value="si"${c.sales === 'si' ? ' selected' : ''}>Sí</option><option value="no"${c.sales === 'no' ? ' selected' : ''}>No</option></select></div>
    <div><label>Sales por vaca (g por día)</label><input id="gSalesG" type="number" min="0" step="10" value="${c.salesG || ''}"></div>
    <div><label>pH de orina (promedio)</label><input id="gPh" type="number" min="4" max="9" step="0.1" value="${otraVisita(c) ? '' : c.phOrina || ''}">${otraVisita(c) && c.phOrina ? `<span class="note" style="font-size:12px">Anterior: ${c.phOrina}, el ${fmtDate(c.phFecha)}</span>` : ''}</div>`;
  // Lo medido queda con su fecha; si el pH no se midió en esta visita, sigue el anterior.
  const anotar = (c, x) => { const f = getFechaVisita(); c.mediciones = Object.assign({}, c.mediciones, { [f]: Object.assign({}, (c.mediciones || {})[f], x) }); };
  function leerPreparto(box, c){
    const x = { sales: box.querySelector("#gSales").value, salesG: num(box.querySelector("#gSalesG").value) || null }, ph = num(box.querySelector("#gPh").value) || null;
    anotar(c, Object.assign({ phOrina: ph }, x));
    if(ph || !otraVisita(c)) Object.assign(x, { phOrina: ph, phFecha: ph ? getFechaVisita() : null });
    Object.assign(c, x);
  }
  function avisoPreparto(c){
    const b = (n, t) => `<span class="badge ${n}" style="margin:1px">${t}</span>`;
    if(c.sales === 'no') return b('gray', 'Sin sales aniónicas');
    if(c.sales !== 'si') return b('gray', 'Falta saber si reciben sales');
    const s = b('gray', 'Con sales' + (c.salesG ? `: ${fmt(c.salesG)} g` : ''));
    if(!c.phOrina) return s + b('yellow', 'Falta medir el pH de orina');
    if(c.phOrina > 7) return s + b('red', `pH de orina: ${c.phOrina}. Referencia con sales: 6 a 7`);
    if(c.phOrina < 6) return s + b('red', `pH de orina: ${c.phOrina}. Referencia con sales: 6 a 7`);
    return s + b('success', `pH de orina: ${c.phOrina}. Referencia con sales: 6 a 7`);
  }

  // ---------- Pantalla ----------
  window.renderCorralesNRC = function(v){
    if(VISTAS[v]) vista = v;
    const V = VISTAS[vista], ls = lotesVista(), as = deVista(vista);
    const { corralesM1 } = leerM1();
    const cab = ls.reduce((s, c) => s + num(c.cantidad), 0);
    const conPeso = ls.filter(c => num(c.peso) > 0), cp = conPeso.reduce((s, c) => s + num(c.cantidad), 0);
    const kg = conPeso.reduce((s, c) => s + num(c.cantidad) * num(c.peso), 0);
    $('gruposTitulo').textContent = V.titulo;
    $('gruposNota').textContent = V.nota;
    $('btnNacimiento').classList.toggle('hidden', vista !== 'guachera');
    $('t_transicion').classList.toggle('hidden', vista !== 'post');

    let k = tarjeta('Animales', fmt(cab + as.length), `${fmt(cab)} por grupo, ${fmt(as.length)} con caravana`);
    if(vista === 'guachera'){
      const nac = data.animales.filter(a => a.fechaNacimiento), m = nac.filter(a => a.motivoBaja === 'muerte').length;
      const viv = as.filter(a => a.fechaNacimiento);
      k += tarjeta('Nacimientos anotados', fmt(nac.length), `${nac.filter(a => a.sexo === 'H').length} hembras, ${nac.filter(a => a.sexo === 'M').length} machos`)
        + tarjeta('Vivos en guachera', fmt(viv.length), `${viv.filter(a => a.sexo === 'H').length} hembras, con nacimiento anotado`)
        + tarjeta('Muertes', nac.length ? fmt(m / nac.length * 100, 1) + ' %' : '—', `${m} de ${nac.length} nacidos`);
    } else {
      k += tarjeta('Grupos', ls.length, 'cargados por cantidad') + tarjeta('Peso promedio', cp ? fmt(kg / cp) + ' kg' : '—', 'de los grupos');
    }
    $('kpisRodeoGeneral').innerHTML = k;
    renderGraficosRodeo();
    if(vista === 'post') renderTransicion();

    let h = '';
    if(vista === 'post') data.corrales.filter(corralSinOrdene).forEach(c => {
      const n = data.animales.filter(a => a.corralId === c.id && a.activo !== false).length;
      const pre = c.etapa === 'preparto' || esPreparto(c.nombre);
      h += `<div class="corral-card"><div class="nombre">${esc(c.nombre)}</div><div class="tipo">Con caravana</div>
        <div class="stats"><span><b>${n}</b> animales</span></div>
        ${pre ? avisoPreparto(c) : ''}
        <div class="row" style="margin-top:12px"><button class="small" onclick="verSecas('${c.id}')">Ver animales</button>
        ${pre ? `<button class="small secondary" onclick="cargarPreparto('${c.id}')">Sales y pH</button>` : ''}
        <button class="small secondary" onclick="editarCorral('${c.id}')">✏️</button></div></div>`;
    });
    h += ls.map(c => {
      const m1 = corralesM1.find(x => x.id === c.corralId), sup = m1 ? num(m1.surface, 0) : 0;
      const dias = num(c.pesoObjetivo) > num(c.peso) && num(c.gdp) > 0 ? Math.round((num(c.pesoObjetivo) - num(c.peso)) / num(c.gdp)) : null;
      const x = (t, v) => `<span>${t} <b>${v}</b></span>`;
      return `<div class="corral-card"><div class="nombre">${esc(c.nombreCorral)}</div><div class="tipo">${esc(c.categoria)}</div>
        <div class="stats">${x('Cabezas', c.cantidad)}${num(c.peso) > 0 ? x('Peso', c.peso + ' kg') : ''}${c.gdp ? x('Gana', c.gdp + ' kg/día') : ''}${c.pesoObjetivo ? x('Objetivo', c.pesoObjetivo + ' kg') : ''}${dias ? x('Llega en', dias + ' días') : ''}${c.diasEtapa ? x('En el corral', c.diasEtapa + ' días') : ''}${c.cc ? x('Condición', c.cc) : ''}${c.fechaParto ? x('Primer parto', fmtDate(c.fechaParto)) : ''}${sup > 0 ? x('Carga', (num(c.cantidad) / sup).toFixed(1) + ' cab/ha') : ''}</div>
        ${esPreparto(c.categoria) ? avisoPreparto(c) : ''}
        ${c.notas ? `<p class="note" style="margin:6px 0 0;font-size:12px">${esc(c.notas)}</p>` : ''}
        <div class="row" style="justify-content:flex-end;margin-top:12px;border-top:1px solid var(--border);padding-top:10px">
        <button class="mini secondary" onclick="editarGrupo('${c.id}')">✏️ Editar</button><button class="mini danger" onclick="borrarGrupo('${c.id}')">🗑️</button></div></div>`;
    }).join('');
    $('corralesNRCList').innerHTML = h || '<div class="card" style="grid-column:1/-1;text-align:center;padding:24px"><span class="muted">Todavía no hay grupos cargados acá.</span></div>';
    renderCaravanas(V);
  };

  function renderCaravanas(V){
    const as = data.animales.filter(a => a.activo !== false && V.animales.includes(a.categoriaKey));
    if(!as.length){ $('gruposCaravanas').innerHTML = ''; return; }
    const gua = vista === 'guachera', hoy = getFechaVisita();
    as.sort((a, b) => String(b.fechaNacimiento || '').localeCompare(String(a.fechaNacimiento || '')) || String(a.caravanaVisual).localeCompare(String(b.caravanaVisual), 'es', { numeric: true }));
    const edad = a => { const d = a.fechaNacimiento ? diffDiasHasta(a.fechaNacimiento, hoy) : null; return d === null || d < 0 ? '—' : (d < 60 ? d + ' días' : Math.floor(d / 30.4) + ' meses'); };
    $('gruposCaravanas').innerHTML = `<div class="card" style="margin-top:16px"><h2>Animales con caravana</h2><div style="overflow-x:auto"><table class="tabla-animales"><thead><tr><th>Caravana</th><th>Categoría</th><th>Sexo</th><th>Nacimiento</th><th>Edad</th><th>Madre</th>${gua ? '<th>Peso al nacer</th><th>Calostro</th>' : ''}<th></th></tr></thead><tbody>` +
      as.map(a => `<tr><td class="caravana">${esc(a.caravanaVisual)}</td><td>${esc((CATEGORIAS[a.categoriaKey] || {}).nombre)}</td><td>${a.sexo === 'H' ? 'Hembra' : a.sexo === 'M' ? 'Macho' : '—'}</td><td>${a.fechaNacimiento ? fmtDate(a.fechaNacimiento) : '—'}</td><td>${edad(a)}</td><td>${esc(a.madre || '—')}</td>${gua ? `<td>${a.pesoNacer ? a.pesoNacer + ' kg' : '—'}</td><td>${a.calostro === 'si' ? 'Sí' : a.calostro === 'no' ? 'No' : '—'}</td>` : ''}
      <td><div class="row" style="justify-content:center">${gua && a.sexo === 'H' ? `<button class="mini" onclick="pasarARecria('${a.id}')">Pasar a recría</button>` : ''}<button class="mini secondary" onclick="editarAnimal('${a.id}')" title="Editar">✏️</button>${gua ? `<button class="mini secondary" onclick="bajaTernero('${a.id}')">Baja</button>` : ''}</div></td></tr>`).join('') + '</tbody></table></div></div>';
  }

  function ventana(html){
    const ov = document.createElement('div'), box = document.createElement('div');
    ov.className = 'modal-overlay'; box.className = 'modal-box';
    box.innerHTML = `<button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>` + html +
      `<div class="row" style="margin-top:20px;justify-content:flex-end"><button class="secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button><button id="gGuardar">💾 Guardar</button></div>`;
    ov.appendChild(box); document.body.appendChild(ov);
    return { ov, box, v: id => box.querySelector('#' + id)?.value.trim() || '' };
  }

  // ---------- Grupos por cantidad ----------
  window.editarGrupo = id => {
    const c = data.corralesNRC.find(x => x.id === id) || {}, nuevo = !c.id, V = VISTAS[vista];
    const { corralesM1 } = leerM1();
    const cats = !c.categoria || V.cats.includes(c.categoria) ? V.cats : [c.categoria].concat(V.cats);
    const campo = (t, i, v, x) => `<div><label>${t}</label><input id="${i}" type="number" min="0" ${x || ''} value="${v || ''}"></div>`;
    const w = ventana(`<h3>${nuevo ? 'Nuevo grupo' : 'Editar grupo'}: ${V.titulo}</h3><div class="grid">
      <div><label>Categoría *</label><select id="gCat">${cats.map(x => `<option${x === c.categoria ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div><label>Corral del campo</label><select id="gCorral"><option value="">Sin elegir</option>${corralesM1.map(x => `<option value="${x.id}"${x.id === c.corralId ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div><label>Nombre del grupo (opcional)</label><input id="gNombre" value="${esc(c.nombreCorral || '')}"></div>
      ${campo('Cantidad de animales *', 'gCant', c.cantidad)}
      ${campo('Peso promedio, a ojo (kg)' + (vista === 'guachera' ? '' : ' *'), 'gPeso', c.peso, 'step="5"')}
      ${campo('Días que pasan en el corral', 'gDias', c.diasEtapa)}
      ${vista === 'pre' || vista === 'post' ? campo('Cuánto ganan (kg por día)', 'gGdp', c.gdp, 'step="0.05"') + campo('Peso al que tienen que llegar (kg)', 'gObj', c.pesoObjetivo, 'step="5"') : ''}
      ${vista === 'post' ? campo('Condición corporal (1 a 5)', 'gCc', c.cc, 'step="0.25" max="5"') + `<div><label>Primer parto esperado</label><input id="gParto" type="date" value="${c.fechaParto || ''}"></div>` : ''}
      </div><div class="grid" id="gPre" style="margin-top:14px">${camposPreparto(c)}</div>
      <div style="margin-top:12px"><label>Observaciones</label><input id="gNotas" value="${esc(c.notas || '')}"></div>`);
    const ver = () => w.box.querySelector('#gPre').classList.toggle('hidden', !esPreparto(w.v('gCat')));
    w.box.querySelector('#gCat').onchange = ver; ver();
    w.box.querySelector('#gGuardar').onclick = async () => {
      if(!(num(w.v('gCant')) > 0)){ await agroAlert('Falta la cantidad de animales.'); return; }
      if(vista !== 'guachera' && !(num(w.v('gPeso')) > 0)){ await agroAlert('Falta el peso promedio. Puede ser a ojo.'); return; }
      const m1 = corralesM1.find(x => x.id === w.v('gCorral')), g = nuevo ? { id: uid() } : c;
      Object.assign(g, { corralId: w.v('gCorral') || null, categoria: w.v('gCat'), nombreCorral: w.v('gNombre') || (m1 ? m1.name : w.v('gCat')),
        cantidad: Math.round(num(w.v('gCant'))), peso: num(w.v('gPeso')), diasEtapa: num(w.v('gDias')) || null, notas: w.v('gNotas'), fechaVisita: getFechaVisita() });
      if(w.box.querySelector('#gGdp')) Object.assign(g, { gdp: num(w.v('gGdp')), pesoObjetivo: num(w.v('gObj')) || null });
      if(vista === 'post' && num(w.v('gCc')) && num(w.v('gCc')) !== num(g.cc)) anotar(g, { cc: num(w.v('gCc')) });
      if(vista === 'post') Object.assign(g, { cc: num(w.v('gCc')) || null, fechaParto: w.v('gParto') });
      if(esPreparto(g.categoria)) leerPreparto(w.box, g);
      if(nuevo) data.corralesNRC.push(g);
      save(); w.ov.remove(); renderCorralesNRC();
    };
  };
  window.borrarGrupo = async id => {
    if(!await agroConfirm('¿Eliminar este grupo?')) return;
    data.corralesNRC = data.corralesNRC.filter(c => c.id !== id);
    save(); renderCorralesNRC();
  };
  window.cargarPreparto = id => {
    const c = data.corrales.find(x => x.id === id); if(!c) return;
    const w = ventana(`<h3>${esc(c.nombre)}: sales y pH de orina</h3><div class="grid">${camposPreparto(c)}</div>`);
    w.box.querySelector('#gGuardar').onclick = () => { leerPreparto(w.box, c); save(); w.ov.remove(); renderCorralesNRC(); };
  };

  // ---------- Guachera ----------
  window.nuevoNacimiento = () => {
    const madres = data.animales.filter(a => a.activo !== false && !noEsVaca(a));
    const w = ventana(`<h3>Nuevo nacimiento</h3><div class="grid">
      <div><label>Fecha *</label><input id="nFecha" type="date" value="${getFechaVisita()}"></div>
      <div><label>¿Cómo nació?</label><select id="nVivo"><option value="si">Vivo</option><option value="no">Muerto</option></select></div>
      <div><label>Caravana del ternero *</label><input id="nCar"></div>
      <div><label>Sexo</label><select id="nSexo"><option value="H">Hembra</option><option value="M">Macho</option></select></div>
      <div><label>Caravana de la madre</label><input id="nMadre" list="nMadres"><datalist id="nMadres">${madres.map(a => `<option value="${esc(a.caravanaVisual)}">`).join('')}</datalist></div>
      <div><label>Peso al nacer (kg)</label><input id="nPeso" type="number" min="0" step="0.5"></div>
      <div><label>¿Tomó calostro?</label><select id="nCal"><option value="">No lo sé</option><option value="si">Sí</option><option value="no">No</option></select></div>
      </div><label style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" id="nParto" checked style="width:auto"> Anotar también el parto en la madre y pasarla a ordeñe</label>`);
    w.box.querySelector('#gGuardar').onclick = async () => {
      const fecha = w.v('nFecha'), vivo = w.v('nVivo') === 'si', car = w.v('nCar');
      if(!fecha){ await agroAlert('Falta la fecha.'); return; }
      if(vivo && !car){ await agroAlert('Falta la caravana del ternero.'); return; }
      if(car && data.animales.some(x => normalizarCaravana(x.caravanaVisual) === normalizarCaravana(car))){ await agroAlert('Ya existe un animal con esa caravana.'); return; }
      const nm = w.v('nMadre'), madre = nm ? madres.find(a => normalizarCaravana(a.caravanaVisual) === normalizarCaravana(nm)) : null;
      if(nm && !madre && !await agroConfirm(`La caravana ${nm} no está cargada como vaca. ¿Guardar igual el nacimiento?`)) return;
      const id = uid();
      data.animales.push(Object.assign({ id, caravanaVisual: car || 'Sin caravana ' + String(id).slice(-5), caravanaElectronica: '', categoriaKey: 'ternero_mamando', corralId: null, notas: '', activo: vivo,
        fechaAlta: fecha, fechaNacimiento: fecha, sexo: w.v('nSexo'), pesoNacer: num(w.v('nPeso')) || null, calostro: vivo ? w.v('nCal') : '', madre: madre ? madre.caravanaVisual : nm, madreId: madre ? madre.id : null },
        vivo ? {} : { motivoBaja: 'muerte', fechaBaja: fecha, notas: 'Nació muerto' }));
      if(madre && w.box.querySelector('#nParto').checked) anotarParto(madre, fecha);
      save(); w.ov.remove(); refrescarSelectores(); renderCorralesNRC();
    };
  };
  function anotarParto(m, fecha){
    const previo = estimarFechaParto(m.id).fecha, d = previo ? diffDiasHasta(previo, fecha) : null;
    if(d !== null && d < 200) return; // ya estaba anotado (o es mellizo), o es un parto viejo
    data.registros.push({ id: uid(), animalId: m.id, tipo: 'evento', subtipo: 'parto', fecha, notas: 'Cargado desde Guachera' });
    if(/^vaquillona/.test(m.categoriaKey)) m.numLactancia = 1; else if(d !== null) m.numLactancia = (m.numLactancia || 1) + 1;
    m.fechaParto = fecha;
    m.categoriaKey = 'vaca_ordene';
    const fresca = data.corrales.find(c => c.etapa === 'fresca' || /fresca/i.test(c.nombre)), act = data.corrales.find(c => c.id === m.corralId);
    if(fresca && act && /seca|preparto/i.test((act.etapa || '') + act.nombre)) m.corralId = fresca.id;
  }
  window.pasarARecria = async id => {
    const a = getAnimal(id); if(!a || !await agroConfirm(`¿Pasar la ternera ${a.caravanaVisual} a recría 1?`)) return;
    a.categoriaKey = 'vaquillona_1'; a.fechaDesleche = getFechaVisita();
    save(); renderCorralesNRC();
  };
  window.bajaTernero = id => {
    const a = getAnimal(id); if(!a) return;
    const w = ventana(`<h3>Baja de ${esc(a.caravanaVisual)}</h3><div class="grid"><div><label>Motivo</label><select id="bMot"><option value="muerte">Murió</option><option value="venta">Se vendió o salió del campo</option></select></div>
      <div><label>Fecha</label><input id="bFecha" type="date" value="${getFechaVisita()}"></div></div>`);
    w.box.querySelector('#gGuardar').onclick = () => { Object.assign(a, { activo: false, motivoBaja: w.v('bMot'), fechaBaja: w.v('bFecha') }); save(); w.ov.remove(); renderCorralesNRC(); };
  };

  document.addEventListener('DOMContentLoaded', () => {
    $('btnNuevoCorralNRC').onclick = () => editarGrupo(null);
    $('btnNacimiento').onclick = nuevoNacimiento;
  });
})();

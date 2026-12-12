// ============================================================
// Tambo de ejemplo: datos INVENTADOS para ver la aplicación andando.
// Se cargan solos la primera vez (si no hay nada cargado) o con el botón de Inicio.
// Antes de cargarlo se guarda una copia de los datos propios, que se puede recuperar.
// ============================================================
(function(){
  const EST = 'ej_tambo', COPIA = 'gg_mis_datos', VISTO = 'gg_ejemplo_visto', PREPARAR = 'gg_ejemplo_preparar';
  const PROPIAS = Object.values(CLAVES).filter(k => k !== CLAVES.FORRAJE_BASE);
  const poner = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const campos = () => (GG.leer(CLAVES.CAMPO) || {}).establishments || [];
  const hayEjemplo = () => campos().some(e => e.id === EST);

  function cargar(){
    // Siempre los mismos números "al azar", para poder comparar.
    let s = 20261210;
    const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const entre = (a, b) => a + rnd() * (b - a), ent = (a, b) => Math.floor(entre(a, b + 1)), r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

    const h = new Date(), hoy = new Date(h.getTime() - h.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const dia = n => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

    // ---------- Campo y mapa ----------
    const lat0 = -26.2323, lon0 = -65.2711, kx = 111320 * Math.cos(lat0 * Math.PI / 180);
    const rect = (x, y, w, al) => ({ type: 'Polygon', coordinates: [[[x, y], [x + w, y], [x + w, y + al], [x, y + al], [x, y]].map(p => [lon0 + p[0] / kx, lat0 + p[1] / 111320])] });
    const area = (id, name, tipo, x, y, w, al, categoria) => ({ id, establishmentId: EST, name, tipo, surface: r2(w * al / 10000), geometry: rect(x, y, w, al), categoria, notes: '' });
    poner(CLAVES.CAMPO, {
      establishments: [{ id: EST, name: 'Tambo de ejemplo', location: 'Trancas, Tucumán', system: 'tambo', lat: lat0 + 450 / 111320, lon: lon0 + 430 / kx, geometry: rect(-10, -10, 890, 930), surface: 82.8 }],
      lots: [
        area('ej_l1', 'Alfalfa 1', 'lote', 0, 500, 450, 400, 'Ganadero'), area('ej_l2', 'Alfalfa 2', 'lote', 460, 500, 400, 400, 'Ganadero'),
        area('ej_l3', 'Maíz para silo', 'lote', 0, 100, 600, 390, 'Agricola'), area('ej_l4', 'Monte y reserva', 'lote', 610, 100, 250, 390, 'Reserva'),
        area('ej_c1', 'Corral Alta', 'corral', 0, 0, 200, 90, 'Ganadero'), area('ej_c2', 'Corral Baja', 'corral', 210, 0, 190, 90, 'Ganadero'),
        area('ej_c3', 'Corral Secas', 'corral', 410, 0, 190, 90, 'Ganadero'), area('ej_c4', 'Corral Preparto', 'corral', 610, 0, 120, 90, 'Ganadero'),
        area('ej_c5', 'Corral Frescas', 'corral', 740, 0, 120, 90, 'Ganadero')
      ],
      activeEstId: EST
    });
    poner(CLAVES.CONTEXTO, { estActivoId: EST });
    localStorage.setItem(CLAVES.FECHA_VISITA, hoy);

    // ---------- Forrajes ----------
    const grano = (id, nombre, alim, tn, ms, em, pb, fdn, ca, p) => ({ id, alimentoId: '', alimentoNombre: alim, nombre, cantidad: tn, unidadCarga: 'tn_TC', netoKgTc: tn * 1000, netoKgMs: tn * 10 * ms, msPct: ms, em, pbPct: pb, fdnPct: fdn, fdaPct: null, almidonPct: null, eePct: null, caPct: ca, pPct: p, mgPct: null, obs: '' });
    const silo = (id, nombre, largo, resto, ms, pb) => ({ id, nombre, alimentoId: '', alimentoNombre: 'Maíz — silaje', tipoEstructura: 'Bolsa', origenTexto: 'Maíz propio', diametroM: 2.7, anchoSupM: 0, anchoInfM: 0, altoM: 0, largoTotalM: largo, largoRemM: resto, msPct: ms, densTcM3: 700, em: 2.5, pbPct: pb, fdnPct: 45, almidonPct: 28, ph: 3.9, tempC: 25, tempAmbC: 23, muestras: [], pennState: { sup: 8, med: 52, inf: 28, fondo: 12 } });
    const alf = (id, m1Id, nombre, ha, kg) => ({ id, m1Id, nombre, supHa: ha, alimentoId: '', alimentoNombre: 'Alfalfa — pastura', biomasaKgMsHa: kg, eficCortePct: 85, alturaCorteCm: 7, destino: 'Henificación', densidadPct: 85, edadDesc: '2 años', standPlM2: 60, obs: '', msPct: 23, msFecha: hoy, em: 2.35, pbPct: 21, fdnPct: 38, fdaPct: 29, tndPct: null, muestras: [] });
    const deposito = {
      lotes: [alf('ej_p1', 'ej_l1', 'Alfalfa 1', 18, 2100), alf('ej_p2', 'ej_l2', 'Alfalfa 2', 16, 1500)],
      silos: [silo('ej_s1', 'Silo maíz bolsa 1', 75, 42, 33, 8), silo('ej_s2', 'Silo maíz bolsa 2', 75, 75, 34, 7.6)],
      rollos: [{ id: 'ej_r1', alimentoId: '', alimentoNombre: 'Alfalfa — heno', nombre: 'Rollo de alfalfa', formato: 'Rollo', cantidad: 180, pesoUnitKg: 450, msPct: 87, em: 2.2, pbPct: 17, fdnPct: 45, fdaPct: 33, obs: '' }],
      granos: [grano('ej_g1', 'Maíz molido', 'Maíz grano', 40, 88, 3.2, 8.5, 10, 0.03, 0.3), grano('ej_g2', 'Expeller de soja', 'Expeller soja', 12, 89, 3, 43, 15, 0.3, 0.65), grano('ej_g3', 'Núcleo mineral', 'Núcleo', 2, 95, 0, 0, 0, 15, 5)],
      aguas: [{ id: 'ej_a1', punto: 'Tanque del tambo', fecha: hoy, tds: 1800, ph: 7.4, temp: 22, sulfatos: 200, algas: false, sedimento: false }]
    };
    poner(CLAVES.FORRAJE, { activeEstabId: EST, fechaVisita: hoy, byEstab: { [EST]: deposito } });

    // ---------- Rodeo ----------
    const K = { alta: 'ej_k1', baja: 'ej_k2', seca: 'ej_k3', preparto: 'ej_k4', fresca: 'ej_k5' };
    const corral = (id, nombre, m1, tipo, etapa) => Object.assign({ id, nombre, corralM1Id: m1, tipo, capacidad: null, superficie: null, notas: '' }, etapa ? { etapa } : {});
    const animales = [], registros = [];
    let nro = 100;
    const reg = (a, o) => registros.push(Object.assign({ id: 'ej_' + registros.length, animalId: a.id }, o));
    const evento = (a, subtipo, fecha, notas, resultado) => reg(a, Object.assign({ tipo: 'evento', subtipo, fecha, notas: notas || '' }, resultado ? { resultado } : {}));
    const ccDe = { alta: [2.5, 3], baja: [2.75, 3.25], fresca: [2.75, 3.25], seca: [3.25, 3.5], preparto: [3.25, 3.5] };

    function vaca(grupo, del, op){
      const o = op || {}, x = rnd();
      const lact = o.lact || (x < 0.28 ? 1 : x < 0.54 ? 2 : x < 0.76 ? 3 : x < 0.9 ? 4 : 5);
      const car = String(nro++), seca = grupo === 'seca' || grupo === 'preparto';
      const a = { id: 'ej_v' + car, caravanaVisual: car, caravanaElectronica: '', categoriaKey: grupo === 'seca' ? 'vaca_seca' : (grupo === 'preparto' ? 'vaca_preparto' : 'vaca_ordene'), numLactancia: lact, fechaParto: dia(-del), corralId: K[grupo], notas: '', activo: true, fechaAlta: hoy };
      animales.push(a);
      evento(a, 'parto', a.fechaParto);
      if(o.servicio !== undefined){
        evento(a, 'servicio', dia(-o.servicio), 'IA');
        if(o.servicio > 45) evento(a, 'tacto', dia(-o.servicio + 45), o.vacia ? 'Vacía' : 'Preñada', o.vacia ? 'vacia' : 'prenada');
      }
      if(seca) evento(a, 'secado', dia(-o.secado));
      const pico = (lact === 1 ? 27 : lact === 2 ? 32 : 35.5) * entre(0.87, 1.13) * (o.floja || 1);
      const celulas = o.ccs || (rnd() < 0.12 ? entre(400, 1500) : entre(60, 260));
      [121, 91, 61, 31, 1].forEach(atras => {
        const t = del - atras;
        if(t < 4 || (seca && atras <= o.secado)) return;
        const l = pico * Math.pow(t / 55, 0.2) * Math.exp(-0.2 * (t / 55 - 1)) * entre(0.95, 1.05);
        reg(a, { tipo: 'leche', fecha: dia(-atras), am: r1(l * 0.56), pm: r1(l * 0.44),
          grasa: r2(o.cetosis ? 5.1 : 3.35 + t / 900 + entre(-0.15, 0.15)), proteina: r2(o.cetosis ? 2.9 : 3.1 + t / 1200 + entre(-0.1, 0.1)), ccs: Math.round(celulas * entre(0.8, 1.2)), delCalculado: t });
      });
      const c = ccDe[grupo];
      reg(a, { tipo: 'cc', fecha: dia(-1), cc: o.cc || Math.round(entre(c[0], c[1]) * 4) / 4, notas: '' });
    }
    for(let i = 0; i < 58; i++){ // rodeo alta
      const del = ent(23, 150), sv = del > 75 ? ent(1, del - 60) : undefined;
      vaca('alta', del, { servicio: sv, vacia: sv > 45 && rnd() < 0.2, floja: i === 7 ? 0.5 : 1 });
    }
    for(let i = 0; i < 40; i++){ // rodeo baja
      if(i < 2) vaca('baja', 310 + i * 6, { servicio: 232 + i * 5 }); // hay que secarlas ya
      else if(i === 2) vaca('baja', 372, { floja: 0.6 });             // vacía y con lactancia larga
      else { const del = ent(155, 285); vaca('baja', del, { servicio: Math.max(20, Math.min(195, del - ent(65, 130))) }); }
    }
    for(let i = 0; i < 9; i++) vaca('fresca', [2, 4, 6, 9, 11, 13, 16, 18, 20][i], { cetosis: i === 5, ccs: i === 7 ? 620 : 120, lact: i === 0 ? 1 : 0 });
    for(let i = 0; i < 15; i++){ const falta = ent(24, 58), sv = 283 - falta; vaca('seca', sv + ent(85, 125), { servicio: sv, secado: Math.max(2, 60 - falta + ent(-2, 6)), cc: i === 3 ? 4 : undefined }); }
    for(let i = 0; i < 8; i++){ const falta = ent(2, 20), sv = 283 - falta; vaca('preparto', sv + ent(85, 125), { servicio: sv, secado: 60 - falta + ent(-3, 5) }); }
    poner(CLAVES.RODEO, {
      corralesNRC: [{ id: 'ej_n1', corralId: '', nombreCorral: 'Vaquillonas recría', categoria: 'Vaquillonas Recría 2', cantidad: 30, peso: 290, pesoObjetivo: 360, gdp: 0.7, notas: '', establishmentId: EST }, ...[['ej_n2','Recr\u00eda 1',28,170,0.65],['ej_n3','Pr\u00f3ximas a servicio',18,370,0.6],['ej_n4','Vaquillonas pre\u00f1adas',22,450,0.6],['ej_n5','Terneras',16,60,0],['ej_n6','Toros',3,750,0]].map(([id, categoria, cantidad, peso, gdp]) => ({ id, corralId: '', nombreCorral: categoria, categoria, cantidad, peso, pesoObjetivo: null, gdp, notas: '', establishmentId: EST }))],
      corrales: [corral(K.alta, 'Alta', 'ej_c1', 'estabulado'), corral(K.baja, 'Baja', 'ej_c2', 'estabulado'), corral(K.seca, 'Secas', 'ej_c3', 'pastoreo', 'seca'), corral(K.preparto, 'Preparto', 'ej_c4', 'semi', 'preparto'), corral(K.fresca, 'Frescas', 'ej_c5', 'estabulado', 'fresca')],
      animales, registros
    });

    // ---------- Nutrición ----------
    const litros = k => { const v = animales.filter(a => a.corralId === k).map(a => registros.filter(r => r.animalId === a.id && r.tipo === 'leche' && r.fecha === dia(-1))[0]).filter(Boolean); return v.length ? r1(v.reduce((t, r) => t + r.am + r.pm, 0) / v.length) : 0; };
    const racion = (corralId, nombre, istate, litrosDia, prenez, si1, si2, ro, ba) => ({
      id: 'ej_d_' + corralId, corralM4Id: corralId, establishmentId: EST, nombre, cantAnimales: corralId === 'ej_n1' ? 30 : animales.filter(a => a.corralId === corralId).length, istate,
      pv: istate === 'growing' ? 290 : 600, litros: litrosDia, grasa: 3.6, numLactancia: 2, diasGestacion: prenez, fednrc: 1, pefdnMinPct: istate === 'growing' ? 18 : (/seca|preparto/.test(istate) ? 20 : 21), lwgGrow: 700, itype: istate === 'growing' ? 'female_large' : '', aplicarITH: false,
      ingredientes: [['campo_reserva_ej_s1', si1], ['campo_reserva_ej_s2', si2], ['campo_reserva_ej_r1', ro], ['ej_bal', ba]].filter(x => x[1] > 0).map(x => ({ alimentoKey: x[0], kgTalCual: x[1] }))
    });
    poner(CLAVES.NUTRICION, {
      categorias: [
        racion(K.alta, 'Alta', 'vaca_ordene', litros(K.alta), 30, 24, 0, 5, 9.5), racion(K.baja, 'Baja', 'vaca_ordene', litros(K.baja), 120, 0, 26, 5, 3.5),
        racion(K.fresca, 'Frescas', 'vaca_fresca', litros(K.fresca), 0, 17, 0, 4, 6.5), racion(K.seca, 'Secas', 'vaca_seca', 0, 240, 0, 8, 9.5, 0),
        racion(K.preparto, 'Preparto', 'vaca_preparto', 0, 270, 0, 14, 4, 2.8), racion('ej_n1', 'Vaquillonas recría', 'growing', 0, 0, 0, 9, 4.5, 0)
      ],
      balanceados: [{ id: 'ej_bal', establishmentId: EST, nombre: 'Balanceado del tambo', ingredientes: [{ alimentoKey: 'campo_grano_ej_g1', kgTalCual: 60 }, { alimentoKey: 'campo_grano_ej_g2', kgTalCual: 37 }, { alimentoKey: 'campo_grano_ej_g3', kgTalCual: 3 }],
        calculado: { kgTalCual: 100, kgMS: 88.58, msPct: 88.58, ce: 3.023, dvms: 75.5, pdrPct: 55, pefFrac: 0.25, pefPct: 25, em_kgMS: 3.023, pb_kgMS: 210.5, ca_kgMS: 6.1, p_kgMS: 5.8, fdn_kgMS: 115.4, valido: true } }],
      pruebasTeoricas: []
    });

    // ---------- Balance ----------
    poner(CLAVES.BALANCE, { porEstablecimiento: { [EST]: {
      corralSeleccionadoId: K.alta, verTodosMixers: true, operativaPorCorral: { [K.alta]: { pctRechazo: '4', scoreComedero: '2' }, [K.baja]: { pctRechazo: '2', scoreComedero: '1' } },
      mezcladora: { [EST + '|ej_bal']: { tandaKg: 1000, hechoKg: 1500 } }, tandas: [], mixerConfig: { capacidadKg: 5000, llenadoPct: 90, turnosDia: 2 }, historial: []
    } } });

    // ---------- Costos (precios inventados) ----------
    const labor = (...x) => x.map(([concepto, costoHa, esImplantacion], i) => ({ id: 'l' + (i + 1), concepto, costoHa, vecesAnio: 1, esImplantacion: !!esImplantacion }));
    const al = (id, nombre, tipo, o) => Object.assign({ id, nombre, tipo, esPropio: tipo !== 'concentrado', origen: 'Forrajes', labores: [] }, o);
    const kgSilo = (m, ms) => { const tc = Math.PI * Math.pow(1.35, 2) * m * 700; return { ha: 12, msPct: ms, stockKgTC_M3: tc, stockKgMS_M3: tc * ms / 100, kgMsTotalM3: tc * ms / 100, tnCompradas: tc / 1000 }; };
    const laboresSilo = labor(['Labores / siembra', 250000, 1], ['Semilla e insumos', 350000], ['Picado / confección silo', 300000]);
    const compra = (tn, ms, precio) => ({ msPct: ms, tnCompradas: tn, stockKgTC_M3: tn * 1000, stockKgMS_M3: tn * 10 * ms, kgMsTotalM3: tn * 10 * ms, precioCompraTn: precio, fletePorTn: 15000 });
    poner(CLAVES.ECONOMIA, { porEstablecimiento: { [EST]: {
      alimentos: [
        al('ej_s1', 'Silo maíz bolsa 1', 'silo_reserva', Object.assign(kgSilo(42, 33), { ha: 7, rindeTnHa: 24, labores: laboresSilo })), al('ej_s2', 'Silo maíz bolsa 2', 'silo_reserva', Object.assign(kgSilo(75, 34), { rindeTnHa: 25, labores: laboresSilo })),
        al('ej_r1', 'Rollo de alfalfa', 'rollo_alfalfa', { ha: 16, msPct: 87, stockKgTC_M3: 81000, stockKgMS_M3: 70470, kgMsTotalM3: 70470, tnCompradas: 81, vidaUtilAnios: 3, cortesAnio: 5, cortesPrevistos: 5, rollosHaCorte: 4, pesoRollo: 450, labores: labor(['Implantación / siembra alfalfa', 250000, 1], ['Corte, hilerado y confección rollos', 180000], ['Extracción, acarreo y reserva', 60000], ['Fertilizante / sanidad', 80000]) }),
        al('ej_g1', 'Maíz molido', 'concentrado', compra(40, 88, 230000)), al('ej_g2', 'Expeller de soja', 'concentrado', compra(12, 89, 430000)), al('ej_g3', 'Núcleo mineral', 'concentrado', compra(2, 95, 900000))
      ],
      precios: { litroLeche: 500, bonifLeche: 0, bonifModo: 'fija', gastosComercialesPct: 5, grasaBasePct: 3.5, grasaTamboPct: 3.6, grasaVarPctPorDecima: 1.5, csMilesMl: 220, csUmbralMiles: 250, csPenalPctPor100k: 2 },
      capInmovilizado: { activo: false, tasaMensualPct: 3, mesesDefault: 4 }
    } } });
    localStorage.setItem(VISTO, '1');
  }

  // Abre por detrás las pantallas que calculan, para que todo quede al día.
  async function preparar(aviso){
    for(const id of ['forraje', 'rodeo', 'nutricion', 'balance', 'economia']){
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:800px;visibility:hidden';
      f.src = encodeURI(GG.MODULOS.find(m => m.id === id).archivo);
      document.body.appendChild(f);
      await new Promise(r => { f.onload = r; setTimeout(r, 8000); });
      await new Promise(r => setTimeout(r, 900));
      f.remove();
    }
    sessionStorage.removeItem(PREPARAR);
    if(aviso) aviso();
  }

  function reemplazar(){
    if(campos().length && !hayEjemplo()){
      const copia = {};
      PROPIAS.forEach(k => { const v = localStorage.getItem(k); if(v !== null) copia[k] = v; });
      localStorage.setItem(COPIA, JSON.stringify(copia)); // si no entra, corta acá sin tocar nada
    }
    const antes = {};
    PROPIAS.forEach(k => { const v = localStorage.getItem(k); if(v !== null) antes[k] = v; localStorage.removeItem(k); });
    try { cargar(); } catch(e){ // si algo falla, queda todo como estaba
      PROPIAS.forEach(k => localStorage.removeItem(k));
      Object.entries(antes).forEach(([k, v]) => localStorage.setItem(k, v));
      throw e;
    }
    sessionStorage.setItem(PREPARAR, '1');
    location.reload();
  }
  function volver(){
    const c = GG.leer(COPIA);
    PROPIAS.forEach(k => localStorage.removeItem(k));
    Object.entries(c || {}).forEach(([k, v]) => localStorage.setItem(k, v));
    localStorage.removeItem(COPIA);
    localStorage.setItem(VISTO, '1');
    location.reload();
  }

  // Primera vez y sin nada cargado: arranca con el ejemplo.
  const conDatos = [CLAVES.RODEO, CLAVES.FORRAJE, CLAVES.NUTRICION, CLAVES.ECONOMIA].some(k => localStorage.getItem(k) !== null);
  if(!campos().length && !conDatos && !localStorage.getItem(VISTO)){
    cargar();
    sessionStorage.setItem(PREPARAR, '1');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sec = document.getElementById('est');
    if(!sec || GG.esCria() || GG.esFeedlot()) return; // el ejemplo es de tambo
    const ej = hayEjemplo(), copia = !!localStorage.getItem(COPIA);
    const caja = document.createElement('div');
    caja.className = 'card';
    caja.style.cssText = 'padding:12px 16px;margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    caja.innerHTML = `<div id="ejTexto" style="flex:1;min-width:220px">${ej ? '🧪 <b>Estás viendo el tambo de ejemplo.</b> Los datos son inventados: cambiá lo que quieras, queda guardado.' : '🧪 ¿Querés ver la aplicación con datos? Cargá un tambo inventado.'}</div>
      <button class="small secondary" id="ejCargar">${ej ? '↩️ Volver el ejemplo a como estaba' : '🧪 Cargar tambo de ejemplo'}</button>
      ${ej || copia ? `<button class="small secondary" id="ejQuitar">${copia ? '📂 Volver a mis datos' : '🗑️ Quitar el ejemplo'}</button>` : ''}`;
    if(ej) sec.prepend(caja); else sec.append(caja);
    const pedir = async (t, f) => {
      const otros = campos().filter(e => e.id !== EST).map(e => e.name);
      if(hayEjemplo() && otros.length) t = '⚠️ También se borra lo que cargaste en: ' + otros.join(', ') + '.\n\n' + t;
      if(!await agroConfirm(t)) return;
      try { f(); } catch(e){ await agroAlert('No se pudo: no hay lugar para guardar la copia de tus datos. No se cambió nada.'); }
    };
    const otros = campos().filter(e => e.id !== EST);
    document.getElementById('ejCargar').onclick = () => (ej && otros.length) ? agroAlert('No se puede volver el ejemplo porque ya cargaste ' + otros.map(e => e.name).join(', ') + ' y se borraría. Si el ejemplo no te hace falta, usá "Quitar el ejemplo".') : pedir(ej ? '¿Volver el ejemplo a como estaba? Se pierden los cambios que le hiciste.'
      : (campos().length ? 'Se guarda una copia de tus datos y se muestra el tambo de ejemplo. Después podés volver con "Volver a mis datos". ¿Seguimos?' : '¿Cargar el tambo de ejemplo?'), reemplazar);
    const q = document.getElementById('ejQuitar');
    if(q && ej && otros.length && !copia) q.onclick = async () => {
      if(!await agroConfirm('¿Quitar el tambo de ejemplo? Lo que cargaste en ' + otros.map(e => e.name).join(', ') + ' queda como está.')) return;
      GG.borrarCampo(EST);
      location.reload();
    };
    else if(q) q.onclick = () => pedir(copia ? '¿Volver a tus datos? Lo que está cargado ahora se borra.' : '¿Quitar el tambo de ejemplo? Queda todo vacío.', volver);

    if(sessionStorage.getItem(PREPARAR) && ej){
      const t = document.getElementById('ejTexto'), antes = t.innerHTML;
      t.innerHTML = '⏳ Preparando los cálculos del tambo de ejemplo, unos segundos…';
      preparar(() => { t.innerHTML = antes; });
    }
  });
})();

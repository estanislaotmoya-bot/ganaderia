// ============================================================
// GestionGanaderaEM — base común a todas las pantallas.
// Nombre, menú y claves de datos se definen SOLO acá.
// ============================================================

// Cada módulo se muestra adentro de app.html, que tiene la barra: así la pantalla completa no se corta.
const EN_APP = document.documentElement.hasAttribute('data-app');
if(window.top === window && !EN_APP && !document.documentElement.hasAttribute('data-solo')){ // data-solo: pantalla que va sola (la del celular)
  document.documentElement.style.display = 'none';
  location.replace('app.html#' + (location.pathname.split('/').pop() || 'index.html'));
}
// Nombre con el que cada dato queda guardado en el navegador.
// No cambiar los textos: son los datos ya cargados por el usuario.
const CLAVES = Object.freeze({
  CAMPO: 'agrodecision_data',
  CONTEXTO: 'agrodecision_contexto_v1',
  FECHA_VISITA: 'agrodecision_fecha_visita',
  CLIMA: 'agrodecision_clima',
  CLIMA_INFORME: 'agrodecision_clima_informe',
  FORRAJE: 'agrodecision_forraje',
  FORRAJE_V23: 'agrodecision_forraje_v23',
  FORRAJE_STOCKS: 'agrodecision_forraje_stocks_v1',
  FORRAJE_BASE: 'agrodecision_forraje_bd',
  FORRAJE_INFORME: 'agrodecision_forraje_informe',
  RODEO: 'agrodecision_rodeo_v51',
  RODEO_VIEJO: 'agrodecision_rodeo_v50',
  RODEO_INFORME: 'agrodecision_rodeo_informe',
  NUTRICION: 'agrodecision_nutricion_v5',
  NUTRICION_PUENTE: 'ag_nutricion_m5',
  NUTRICION_INFORME: 'agrodecision_nutricion_historico',
  BALANCE: 'agrodecision_balance_m6',
  BALANCE_PUENTE: 'ag_balance_m6',
  BALANCE_INFORME: 'agrodecision_balance_informe',
  ECONOMIA: 'agrodecision_economico_v3',
  ECONOMIA_PUENTE: 'ag_economia_m7',
  INFORMES: 'agrodecision_informes_v3',
  VISITAS: 'agrodecision_visitas',
  TANQUE: 'agrodecision_tanque',
  ENTRADAS: 'agrodecision_entradas',
  RACIONES: 'agrodecision_raciones',
  BAJAS: 'agrodecision_bajas',
  PRECIOS: 'agrodecision_precios',
  LLUVIA: 'agrodecision_lluvia',
  ESPECIES: 'agrodecision_especies',
  CRIA_TEMPERATURAS: 'agrodecision_cria_temperaturas',
  CRIA_FORRAJES: 'agrodecision_cria_forrajes',
  CRIA_RODEO: 'agrodecision_cria_rodeo',
  CRIA_ADMIN: 'agrodecision_cria_admin',
  FEEDLOT_RODEO: 'agrodecision_feedlot_rodeo',
  POR_CAMPO: 'agrodecision_por_campo',
  PANEL: 'agrodecision_panel',
  TOLERANCIAS: 'agrodecision_tolerancias',
  CADA_CUANTO: 'agrodecision_cada_cuanto',
  VISITA_CARGAS: 'agrodecision_visita_cargas',
  AGRICULTURA: 'agrodecision_agricultura'
});

const GG = {
  NOMBRE: 'GestionGanaderaEM',
  LEMA: 'Relevamiento y datos agropecuarios',

  MODULOS: [
    { id: 'inicio',    nombre: 'Campo', archivo: 'index.html' },
    { id: 'agricultura', nombre: 'Agricultura', archivo: '11-Agricultura.html' },
    { id: 'forraje',   nombre: 'Forrajes',  archivo: '03-01-forraje.html' },
    { id: 'pasturas',  nombre: 'Forrajes',  archivo: '03-02-pasturas.html' },
    { id: 'rodeo',     nombre: 'Rodeo',     archivo: '04-03-Rodeo.html' },
    { id: 'rodeofeed', nombre: 'Rodeo', archivo: '04-04-rodeo-feedlot.html' },
    { id: 'nutricion', nombre: 'Nutrición', archivo: '05-Nutricion V5.html' },
    { id: 'balance',   nombre: 'Balance y Producción', archivo: '06-Balance.html' },
    { id: 'rodeocria', nombre: 'Rodeo', archivo: '04-02-rodeo-cria.html' },
    { id: 'reqcria', nombre: 'Requerimientos', archivo: '05-02-requerimientos-cria.html' },
    { id: 'balancecria', nombre: 'Balance', archivo: '06-02-balance-cria.html' },
    { id: 'admincria', nombre: 'Rdo. económico', archivo: '07-02-administracion-cria.html' },
    { id: 'economia',  nombre: 'Rdo. económico',    archivo: '07-03Economia.html' },
    { id: 'reproduccion', nombre: 'Reproducción y sanidad', archivo: '12-Reproduccion.html' }, // tambo: relevamiento inicial
    { id: 'gestion',   nombre: 'Gestión',   archivo: '10-Gestion.html' }, // tambo: incluye lo que era Seguimiento
    { id: 'seguimiento', nombre: 'Seguimiento', archivo: '09-Seguimiento.html' },
    { id: 'informes',  nombre: 'Informes',  archivo: '08.03-Informes.html' }
  ],

  // Pantallas ya armadas para cría (se suman a medida que se terminan).
  MODULOS_CRIA: ['inicio', 'pasturas', 'rodeocria', 'reqcria', 'balancecria', 'admincria'],
  SOLO_CRIA: ['pasturas', 'rodeocria', 'reqcria', 'balancecria', 'admincria'],
  // Feedlot: lo mismo que tambo, con su propio Rodeo (corrales).
  SOLO_FEEDLOT: ['rodeofeed'],
  NO_FEEDLOT: ['rodeo', 'reproduccion', 'gestion'],
  NO_TAMBO: ['seguimiento'],
  PENDIENTE: 'gg_visita_pendiente', // pantallas que faltan recalcular (las dejó la pantalla Visita, que ya no está)

  leer(clave){
    try { return JSON.parse(localStorage.getItem(clave) || 'null'); } catch(_) { return null; }
  },

  // Sistema elegido en la entrada: 'tambo' o 'cria'. Cada uno ve solo sus campos.
  sistema(){ try { return sessionStorage.getItem('gg_sistema') || 'tambo'; } catch(_) { return 'tambo'; } },
  esCria(){ return GG.sistema() === 'cria'; },
  esFeedlot(){ return GG.sistema() === 'feedlot'; },
  // Logo de cada sistema: Holando en tambo, vaca de carne en feedlot y cría
  logoDelSistema(){ return GG.esFeedlot() || GG.esCria() ? 'comun/logo-borde-carne.png' : 'comun/logo-borde-tambo.png'; },

  // Mismo forraje repartido en varias bolsas, lotes o tandas de rollos: los días que alcanza se cuentan todos juntos.
  // Los silos de un cultivo van juntos aunque la tabla los separe por % de MS. Los granos y balanceados no se juntan:
  // dos balanceados distintos pueden tener la misma referencia de tabla.
  grupoAlimento(s, subtipo){
    const t = subtipo || (s && s.subtipo) || '';
    if(!s || !/^(silaje|heno|pastura)$/.test(t)) return null;
    const id = String(s.baseIntaId || s.alimentoId || '').replace(/_(lt30|3035|gt35)$/, '') || GG.sinRangoMs(s.baseIntaNombre || s.alimentoNombre).toLowerCase();
    return id ? 'al:' + t + '|' + id : null;
  },
  sinRangoMs(n){ return String(n || '').replace(/\s*(<30|30-35|>35)% MS$/, '').trim(); },

  // Marca corta de lo cargado en Rodeo: si cambió, los requerimientos que Nutrición pasó a Balance quedaron viejos
  // El número del principio se sube cuando cambia lo que pasa Nutrición, para que se rehaga solo (2: lo buscado, 24-12-2026)
  huellaRodeo(){
    const t = '3|' + (localStorage.getItem(GG.esFeedlot() ? CLAVES.FEEDLOT_RODEO : CLAVES.RODEO) || '') + '|' + GG.fechaVisita();
    let h = 0;
    for(let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
    return h;
  },
  // Referencias de comedero. Fuentes y páginas: NOTAS/DATOS-MIXER-COMEDEROS-PENN-STATE.md.
  // Sobrante: tambo, 2 a 5 % (Univ. de Kentucky) y 1 a 3 % en alta producción (Penn State, Rosemond 2024); feedlot, 5 a 10 % (Feldkamp y otros 2014).
  // En feedlot menos de 5 % también es habitual con entrega regulada: no se marca.
  sobrante(){
    const f = GG.esFeedlot();
    return { texto: f ? '5 a 10%' : '1 a 5%', nota: f ? '2' : '1', rotulo: 'Nota de comedero (0 a ' + (f ? 4 : 5) + ')', autor: f ? 'Feldkamp y otros 2014, AACREA' : 'Univ. de Kentucky; Penn State, Rosemond 2024',
      fuera: p => f ? p > 10 : p > 5 || p < 1, notaFuera: n => f ? Number(n) > 2 : Number(n) !== 1 };
  },
  // Penn State con malla de 4 mm: la tabla es solo para vacas en lactancia (Penn State Extension 2025).
  // Tamices cargados en gramos o en %: siempre se muestran en % del total.
  pennPct(t){
    if(!t) return null;
    const k = ['t19', 't8', 't4', 'pan'], v = k.map(x => parseFloat(t[x])), tot = v.reduce((s, x) => s + (x > 0 ? x : 0), 0);
    if(!(tot > 0) || v.some(x => !Number.isFinite(x))) return null;
    return Object.fromEntries(k.map((x, i) => [x, Math.round(v[i] / tot * 1000) / 10]));
  },
  enLeche(cat){ return !GG.esFeedlot() && /orde[nñ]e|fresca|lactating/i.test(String(cat || '')); },
  // Comedero por animal, en cm: vacas 50 a 60 (Giordano y otros 2010); corral de engorde 30 (Kugler 2015). Recría de tambo: sin fuente.
  // Preparto 90 (Bargo y otros 2009, p. 6). Óptimo: vacas hasta 76 (Univ. de Kentucky), engorde 35 a 40 (INTA Balcarce).
  frente(cat){
    if(GG.esFeedlot()) return { min: 30, texto: '30 cm', optimo: '35 a 40', autor: 'Kugler 2015' };
    if(/pre ?[-_]?parto/i.test(String(cat || ''))) return { min: 90, texto: '90 cm (preparto)', autor: 'Bargo y otros 2009, INTA-AACREA' };
    return GG.enLeche(cat) || /seca|pre ?-?parto/i.test(String(cat || '')) ? { min: 50, texto: '50 a 60 cm', optimo: /fresca/i.test(String(cat || '')) ? '76' : 'hasta 76', autor: 'Giordano y otros 2010, INTA' } : null;
  },
  // pH de orina del preparto, promedio del grupo (manual 6.4, tabla 6.4.5). Solo vacas Holando.
  // Con sales: 6,2 a 6,8 (Espino 2006, Amaral-Phillips 2017, Goff 2012). Se marca recién arriba de 7 o debajo de 5,5,
  // porque entre fuentes el rango va de 5,5 a 7,2. Sin sales, más de 8,2 es lo habitual (Huala 2012): no se marca.
  phOrina(ph, sales){
    const v = Number(ph), si = sales === 'si';
    const r = { ref: si ? '6,2 a 6,8' : sales === 'no' ? 'más de 8,2 es lo habitual sin sales' : '', autor: si ? 'Espino y otros 2006; Amaral-Phillips 2017' : sales === 'no' ? 'Huala 2012' : '', estado: '', fuera: false };
    if(!si || !(v > 0)) return r;
    r.fuera = v > 7 || v < 5.5;
    r.estado = r.fuera ? 'Fuera' : v >= 6.2 && v <= 6.8 ? 'Dentro' : 'Cerca';
    return r;
  },
  campoDeCria(e){ return /cr[ií]a/i.test((e && (e.system || e.sistema)) || ''); },
  campoDeFeedlot(e){ return /feedlot/i.test((e && (e.system || e.sistema)) || ''); },
  sistemaDelCampo(e){ return GG.campoDeFeedlot(e) ? 'feedlot' : GG.campoDeCria(e) ? 'cria' : 'tambo'; },
  delSistema(lista){ return (lista || []).filter(e => GG.sistemaDelCampo(e) === GG.sistema()); },
  // Pantallas del menú según el sistema elegido
  menuDelSistema(){
    if(GG.esCria()) return GG.MODULOS.filter(m => GG.MODULOS_CRIA.includes(m.id));
    const fuera = GG.esFeedlot() ? GG.SOLO_CRIA.concat(GG.NO_FEEDLOT) : GG.SOLO_CRIA.concat(GG.SOLO_FEEDLOT, GG.NO_TAMBO);
    return GG.MODULOS.filter(m => !fuera.includes(m.id));
  },

  // Establecimiento elegido en Inicio (null si todavía no se cargó ninguno).
  establecimiento(){
    const m1 = GG.leer(CLAVES.CAMPO) || {};
    const ctx = GG.leer(CLAVES.CONTEXTO) || {};
    const lista = GG.delSistema(m1.establishments || m1.establecimientos || []);
    const id = ctx.estActivoId || m1.activeEstId;
    return lista.find(e => e.id === id) || lista[0] || null;
  },

  // Guachera: antes la leche iba aparte (c.leche) y ahora es un renglón más de la ración. Pasa lo cargado, sin perder nada.
  lecheAlDia(c){
    const l = c && c.leche; if(!l) return c;
    const n = v => Number(v) || 0, polvo = l.tipo === 'sustituto', ing = (c.ingredientes || []).filter(i => l.tipo === 'stock' || !i.liquido);
    if(l.tipo !== 'stock' && n(l.litros) > 0){
      const kg = Number((n(l.litros) * (polvo ? (n(l.gL) || 125) / 1000 : 1)).toFixed(4)), x = { alimentoKey: 'campo_leche_' + (polvo || l.tipo === 'descarte' ? l.tipo : 'venta'), kgTalCual: kg };
      if(n(l.pb) > 0 || n(l.grasa) > 0){ // composición cargada: en % de la leche o del polvo, pasa a base seca
        const ms = polvo ? 96 : 12.5, pb = n(l.pb) || (polvo ? 22 : 3.2), g = n(l.grasa) || (polvo ? 16 : 3.6);
        x.p_pb = Number((pb / ms * 1000).toFixed(1));
        x.p_em = Number(((pb * 5.65 + g * 9.4 + Math.max(0, ms - pb - g - (polvo ? 7 : 0.7)) * 4) / ms * 0.912).toFixed(3));
      }
      ing.unshift(x);
    }
    c.ingredientes = ing; delete c.leche;
    return c;
  },

  // Ración confirmada por el nutricionista: deja de valer si cambian los alimentos o los kilos.
  firmaRacion(cat, balanceados){
    const ing = l => (l || []).filter(i => i.alimentoKey && Number(i.kgTalCual) > 0).map(i => i.alimentoKey + ":" + Number(i.kgTalCual)).sort();
    const r = ing(cat.ingredientes), usa = (balanceados || []).filter(b => r.some(x => x.startsWith(b.id + ":")));
    return JSON.stringify([r, usa.map(b => [b.id, ing(b.ingredientes)])]);
  },
  racionConfirmada(cat, balanceados){
    const c = cat && cat.confirmada;
    return c && c.quien && c.fecha ? { quien: c.quien, fecha: c.fecha, vigente: c.firma === GG.firmaRacion(cat, balanceados) } : null;
  },

  rotuloFecha(){ return GG.esCria() ? 'Fecha Visita' : 'Fecha del relevamiento'; },
  fechaVisita(){
    const f = localStorage.getItem(CLAVES.FECHA_VISITA);
    if(f && /^\d{4}-\d{2}-\d{2}$/.test(f)) return f;
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  },

  // Rodeo del campo elegido. Los datos de todos los campos están juntos, marcados con establishmentId.
  rodeo(){
    const m4 = GG.leer(CLAVES.RODEO), est = GG.establecimiento();
    if(!m4 || typeof m4 !== 'object' || !est) return m4;
    const mio = x => !x.establishmentId || x.establishmentId === est.id, lista = l => Array.isArray(l) ? l : [];
    // Los corrales de tambo viejos no tienen anotado el campo: en feedlot no se toman (tiene su propio Rodeo)
    const corralMio = x => GG.campoDeFeedlot(est) ? x.establishmentId === est.id : mio(x);
    const ajenos = new Set(lista(m4.animales).filter(a => !mio(a)).map(a => a.id));
    return Object.assign({}, m4, {
      corralesNRC: lista(m4.corralesNRC).filter(mio), corrales: lista(m4.corrales).filter(corralMio),
      animales: lista(m4.animales).filter(mio), registros: lista(m4.registros).filter(r => !ajenos.has(r.animalId))
    });
  },

  // Peso, partos, preñez, grasa y proteína del corral se cargan en Rodeo (24-12-2026). Los que se habían puesto en Nutrición pasan una sola vez,
  // sin pisar nada; un valor de fábrica (3,6% de grasa, tercer parto) no es un dato y no pasa.
  // cat.deRodeo: lo último que se vio en Rodeo. La ración toma lo que cambie desde ahí; null = todavía no se miró, así los números de antes quedan como estaban.
  PRENEZ: { vaca_ordene: 60, vaca_fresca: 0, vaca_seca: 230, vaca_preparto: 265 },
  corralARodeo(){
    const r = GG.leer(CLAVES.RODEO), n = GG.leer(CLAVES.NUTRICION); if(!r || !n || !Array.isArray(n.categorias)) return;
    let cambio = false;
    n.categorias.forEach(cat => {
      if(!cat.corralM4Id || cat.deRodeo || ['guachera', 'engorde'].includes(cat.istate)) return;
      const c = (r.corrales || []).find(x => x.id === cat.corralM4Id), x = c || (r.corralesNRC || []).find(y => y.id === cat.corralM4Id); if(!x) return;
      const con = !!c && (r.animales || []).some(a => a.activo !== false && a.corralId === c.id), vaca = /^(vaca|lactating)/.test(cat.istate);
      const valor = v => Number(v) > 0 ? Number(v) : null, pasar = (k, v) => { if(x[k] === undefined && v !== null) x[k] = v; };
      if(c && !GG.pesoCorral({}, (r.animales || []).filter(a => a.activo !== false && a.corralId === c.id))) pasar('peso', valor(cat.pv));
      if(vaca){
        if(!con && Number(cat.numLactancia) !== 3) pasar('numLactancia', valor(cat.numLactancia));
        if(cat.diasGestacion !== undefined && Number(cat.diasGestacion) !== GG.PRENEZ[cat.istate === 'lactating' ? 'vaca_ordene' : cat.istate]) pasar('diasPrenez', Number(cat.diasGestacion) || 0);
        if(c && !con){ if(Number(cat.grasa) !== 3.6) pasar('grasa', valor(cat.grasa)); pasar('proteina', valor(cat.proteina)); }
      }
      cat.deRodeo = { pv: x.peso || undefined, numLactancia: con || !vaca ? null : x.numLactancia, diasGestacion: vaca ? x.diasPrenez : null, grasa: con ? null : x.grasa, proteina: con ? null : x.proteina, cantAnimales: null };
      cambio = true;
    });
    if(cambio){ localStorage.setItem(CLAVES.RODEO, JSON.stringify(r)); localStorage.setItem(CLAVES.NUTRICION, JSON.stringify(n)); }
  },

  // Feedlot, lo mismo: raza, sexo, frame e implante pasan una sola vez de la ración al corral de Rodeo. Desde ahí se corrigen en Rodeo.
  tropaARodeo(){
    const t = GG.leer(CLAVES.FEEDLOT_RODEO), n = GG.leer(CLAVES.NUTRICION); if(!t || !n || !Array.isArray(n.categorias)) return;
    const cs = Object.values(t).flatMap(d => (d && d.corrales) || []); let cambio = false;
    n.categorias.forEach(cat => {
      if(!cat.corralM4Id || cat.deRodeo || cat.istate !== 'engorde') return;
      const c = cs.find(x => x.id === cat.corralM4Id); if(!c) return;
      if(cat.itype) c.raza = cat.itype;
      if(Number(cat.frame) > 0) c.frame = Number(cat.frame);
      if(cat.implante) c.implante = 'si';
      if(cat.sexo && cat.sexo !== GG.sexoDeCategoria(c.categoria)) c.sexo = cat.sexo;
      cat.deRodeo = { tropa: true }; cambio = true;
    });
    if(cambio){ localStorage.setItem(CLAVES.FEEDLOT_RODEO, JSON.stringify(t)); localStorage.setItem(CLAVES.NUTRICION, JSON.stringify(n)); }
  },
  sexoDeCategoria: c => /ternera|vaquillona|vaca/i.test(c || '') ? 'hembra' : 'macho',

  // Corrales donde todos los animales con caravana son jóvenes, novillos o toros: Nutrición, Balance y Rdo. económico los toman
  // con la misma forma que un grupo por cantidad, para que no pasen por vacas en ordeñe.
  JOVENES: { vaquillona_serv: 'Vaquillonas preñadas', vaquillona_2: 'Recría 2', vaquillona_1: 'Recría 1', ternero_destete: 'Terneras', ternero_mamando: 'Terneras', novillo: 'Novillos', toro: 'Toros' },
  // Peso de un corral: el promedio de los animales con caravana, si al menos la mitad tiene peso; si no, el cargado para todo el corral.
  pesoCorral(c, as){
    const p = as.map(a => Number(a.peso)).filter(x => x > 0), dado = Number(c.peso) > 0 ? Number(c.peso) : 0;
    return p.length && (p.length * 2 >= as.length || !dado) ? Math.round(p.reduce((s, x) => s + x, 0) / p.length) : dado;
  },
  corralesJovenes(m4){
    const por = new Map();
    ((m4 || {}).animales || []).forEach(a => { if(a.activo === false || !a.corralId) return; if(!por.has(a.corralId)) por.set(a.corralId, []); por.get(a.corralId).push(a); });
    return ((m4 || {}).corrales || []).filter(c => por.has(c.id) && por.get(c.id).every(a => GG.JOVENES[a.categoriaKey])).map(c => {
      const as = por.get(c.id), n = {};
      as.forEach(a => { n[a.categoriaKey] = (n[a.categoriaKey] || 0) + 1; });
      return Object.assign({}, c, { nombreCorral: c.nombre, categoria: GG.JOVENES[Object.keys(n).sort((x, y) => n[y] - n[x])[0]], cantidad: as.length, peso: GG.pesoCorral(c, as) || c.peso });
    });
  },

  // Lotes de ordeñe cargados por cantidad, sin caravanas. Si el corral tiene animales con caravana, cuentan esos.
  porCantidad(r){
    r = r || GG.rodeo() || {};
    const con = new Set((r.animales || []).filter(a => a.activo !== false).map(a => a.corralId));
    return (r.corrales || []).filter(c => Number(c.cantidad) > 0 && !con.has(c.id)).map(c => ({ id: c.id, nombre: c.nombre, cabezas: Number(c.cantidad), litrosVaca: Number(c.litrosVaca) || 0 }));
  },
  // "cerca del 7 de enero", contando desde la visita
  fechaAprox(dias){
    if(dias === null || dias === undefined || !isFinite(dias)) return '';
    if(dias < 1) return 'en menos de un día';
    if(dias > 365) return 'en más de un año';
    const d = new Date(GG.fechaVisita() + 'T12:00:00'), y = d.getFullYear();
    d.setDate(d.getDate() + Math.floor(dias));
    return 'cerca del ' + d.getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][d.getMonth()] + (d.getFullYear() !== y ? ' de ' + d.getFullYear() : '');
  },

  // Balance guarda el mixer, las humedades y lo anotado en los corrales: cada campo tiene lo suyo.
  // Lo guardado antes de separar por campo se toma como de los campos que ya existían.
  _balancePorCampo(){
    const todo = GG.leer(CLAVES.BALANCE) || {};
    if(todo.porEstablecimiento) return todo.porEstablecimiento;
    const m1 = GG.leer(CLAVES.CAMPO) || {}, r = {};
    if(Object.keys(todo).length) (m1.establishments || []).forEach(e => { r[e.id] = JSON.parse(JSON.stringify(todo)); });
    return r;
  },
  balance(){ const e = GG.establecimiento(); return GG._balancePorCampo()[e ? e.id : 'default'] || {}; },
  // Lo observado en un corral vale solo para su visita: en otra fecha arranca vacío y lo anterior queda en porFecha.
  DATOS_DE_VISITA: ['scoreComedero', 'ajusteOfertaPct', 'pctRechazo', 'pesaje', 'factorExterno', 'obs', 'scoreBosta', 'pctRumia', 'saludRuminal', 'estadoComedero', 'competencia', 'vacio', 'sirvio',
    'psEntSup', 'psEntMed', 'psEntInf', 'psEntFon', 'psPostSup', 'psPostMed', 'psPostInf', 'psPostFon', 'mzMarca', 'mzVals'],
  operativaDeVisita(op){
    const f = GG.fechaVisita();
    if(!op || !Object.keys(op).length) return { fecha: f };
    if(!op.fecha) return Object.assign({}, op, { fecha: f }); // guardado antes de llevar fecha
    if(op.fecha === f) return op;
    const r = Object.assign({}, op, { fecha: f, porFecha: Object.assign({}, op.porFecha) }), viejo = {};
    GG.DATOS_DE_VISITA.forEach(k => { if(op[k] !== undefined && op[k] !== '') viejo[k] = op[k]; delete r[k]; });
    if(Object.keys(viejo).length) r.porFecha[op.fecha] = viejo;
    Object.assign(r, r.porFecha[f]);
    delete r.porFecha[f];
    return r;
  },
  // Tambo lee el comedero con la escala de Penn State (decidido el 24-12-2026): 0 nada, 1 menos de 5 %, 2 cerca de 10 %, 3 cerca de 25 %, 4 cerca de 50 %, 5 sin tocar.
  // De la escala de Fattore (1 menos de 10 %, 2 de 25 a 50 %, 3 más de 50 %, 4 sin tocar): con el porcentaje cargado manda el porcentaje; sin él, la nota más parecida.
  notaPenn(nota, pct){
    const n = Number(nota), p = parseFloat(pct);
    if(nota === undefined || nota === null || nota === '' || !(n > 0)) return nota;
    return Number.isFinite(p) ? (p <= 5 ? '1' : p < 17.5 ? '2' : p < 37.5 ? '3' : p < 75 ? '4' : '5') : ({ 1: '1', 2: '3', 3: '4', 4: '5' })[n] || '1';
  },
  // Lo que sobró, en %, cuando solo se anotó la nota. Tambo: la 1 es menos de 5 %: se toma la mitad. Con la 4 o la 5 pasó algo más que un sobrante: hace falta el % o pesar.
  // Lo usan la corrección del mixer, Balance, Rdo. económico y Seguimiento. En feedlot, el medio de cada rango de su escala; la 4, más de 20 %, no tiene techo: hace falta pesar.
  sobranteNota(nota){
    if(nota === undefined || nota === null || nota === '') return null;
    return (GG.esFeedlot() ? { 0: 0, 0.5: 1, 1: 3.5, 2: 7.5, 3: 15 } : { 0: 0, 1: 2.5, 2: 10, 3: 25 })[Number(nota)] ?? null;
  },
  // Lo que sobró según una lectura: manda el porcentaje (a ojo o de lo pesado); si no está, la nota
  sobranteLeido(x){
    const p = x && x.pctRechazo;
    if(p !== undefined && p !== null && p !== '' && !isNaN(Number(p))) return { v: Number(p) };
    const v = GG.sobranteNota(x && x.scoreComedero);
    return v === null ? null : { v, nota: String(x.scoreComedero) };
  },
  // Lo guardado con las escalas anteriores (la primera: 0,5 / 1 / 2 hasta 10 %; 3 de 10 a 20 %; 4 intacto) se pasa una sola vez.
  _pasarNotas(){
    const campos = (GG.leer(CLAVES.CAMPO) || {}).establishments || [], t = GG._balancePorCampo(), hechos = {};
    let hay = false;
    const pasa = x => {
      if(x.scoreComedero === undefined || x.scoreComedero === '' || x.scoreComedero === null) return;
      const n = Number(x.scoreComedero), p = parseFloat(x.pctRechazo);
      if(n > 0) x.scoreComedero = n <= 2 ? '1' : !Number.isFinite(p) ? (n === 4 ? '4' : '2') : p < 10 ? '1' : p <= 50 ? '2' : '3';
    };
    campos.filter(e => GG.sistemaDelCampo(e) === 'tambo').forEach(e => {
      Object.entries((t[e.id] || {}).operativaPorCorral || {}).forEach(([id, op]) => {
        if(!op || op.escala === 'penn') return;
        [op].concat(Object.values(op.porFecha || {})).forEach(x => { if(!x) return; if(op.escala !== 'fattore') pasa(x); if(x.scoreComedero !== undefined) x.scoreComedero = GG.notaPenn(x.scoreComedero, x.pctRechazo); });
        op.escala = 'penn'; hechos[id] = op.scoreComedero; hay = true;
      });
    });
    if(!hay) return;
    localStorage.setItem(CLAVES.BALANCE, JSON.stringify({ porEstablecimiento: t }));
    const arreglar = b => { Object.entries((b && b.corrales) || {}).forEach(([k, c]) => { const id = c && (c.id || k); if(c && c.scoreComedero && hechos[id]) c.scoreComedero = hechos[id]; }); return b; };
    const b = GG.leer(CLAVES.BALANCE_PUENTE);
    if(b) localStorage.setItem(CLAVES.BALANCE_PUENTE, JSON.stringify(arreglar(b)));
    const pc = GG.leer(CLAVES.POR_CAMPO);
    if(pc){
      Object.values(pc).forEach(x => { if(x && x.BALANCE_PUENTE) try { x.BALANCE_PUENTE = JSON.stringify(arreglar(JSON.parse(x.BALANCE_PUENTE))); } catch(_) {} });
      localStorage.setItem(CLAVES.POR_CAMPO, JSON.stringify(pc));
    }
  },
  // Tamaño de la mezcladora de balanceado, kg por mezcla: se carga en Nutrición, uno por campo. Si falta, el que antes se ponía en Balance. 0 = sin cargar.
  mezcladoraKg(id){
    const m = (GG.leer(CLAVES.NUTRICION) || {}).mezcladoras || {};
    if(m[id] !== undefined) return Number(m[id]) || 0;
    const viejo = Object.entries((GG._balancePorCampo()[id] || {}).mezcladora || {}).find(([k, x]) => k.startsWith(id + '|') && x && Number(x.tandaKg) > 0);
    return viejo ? Number(viejo[1].tandaKg) : 0;
  },
  guardarBalance(estado){
    const e = GG.establecimiento(), t = GG._balancePorCampo(), id = e ? e.id : 'default';
    if(estado) t[id] = estado; else delete t[id];
    localStorage.setItem(CLAVES.BALANCE, JSON.stringify({ porEstablecimiento: t }));
  },

  // Estos datos existen de a un campo por vez. Al cambiar de campo se guardan los de uno y se traen los del otro.
  _DE_A_UNO: ['FORRAJE_STOCKS', 'FORRAJE_INFORME', 'BALANCE_PUENTE', 'ECONOMIA_PUENTE', 'CLIMA_INFORME'],
  _dueno(x){ return x && (x.establishmentId ?? x.establecimientoId ?? x.estId ?? (x.establecimiento && x.establecimiento.id) ?? null); },
  cambiarCampo(viejo, nuevo){
    const todo = GG.leer(CLAVES.POR_CAMPO) || {}, suyo = todo[nuevo] || {}, parte = {};
    GG._DE_A_UNO.forEach(n => {
      const k = CLAVES[n], txt = localStorage.getItem(k), d = GG._dueno(GG.leer(k));
      if(txt && viejo && (!d || String(d) === String(viejo))) parte[n] = txt;
      if(suyo[n]) localStorage.setItem(k, suyo[n]);
      else if(String(d) !== String(nuevo)) localStorage.removeItem(k);
    });
    delete todo[nuevo];
    if(viejo) todo[viejo] = parte;
    localStorage.setItem(CLAVES.POR_CAMPO, JSON.stringify(todo));
    const stocks = (GG.leer(CLAVES.FORRAJE_STOCKS) || {}).stocks || [];
    [CLAVES.FORRAJE, CLAVES.FORRAJE_V23].forEach(k => {
      const f = GG.leer(k);
      if(!f) return;
      const b = (f.byEstab || {})[nuevo] || {};
      ['lotes', 'silos', 'rollos', 'granos', 'aguas'].forEach(x => { f[x] = b[x] || []; });
      f.activeEstabId = nuevo; f.stocksNormalizados = stocks;
      localStorage.setItem(k, JSON.stringify(f));
    });
    // true si el campo tiene alimentos cargados pero falta rearmar su lista
    const b = ((GG.leer(CLAVES.FORRAJE) || {}).byEstab || {})[nuevo] || {};
    return !stocks.length && ['lotes', 'silos', 'rollos', 'granos'].some(x => (b[x] || []).length);
  },

  // Saca todo lo de un campo, en todos los módulos, sin tocar a los demás.
  borrarCampo(id){
    const poner = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const lista = l => Array.isArray(l) ? l : [], suyo = x => x && String(x.establishmentId ?? x.establecimientoId ?? x.estId ?? '') === String(id);
    const bal = GG._balancePorCampo();
    if(id in bal){ delete bal[id]; poner(CLAVES.BALANCE, { porEstablecimiento: bal }); }
    const m1 = GG.leer(CLAVES.CAMPO), eraActivo = !!m1 && m1.activeEstId === id;
    if(m1){
      m1.establishments = lista(m1.establishments).filter(e => e.id !== id);
      m1.lots = lista(m1.lots).filter(l => !suyo(l));
      if(m1.muestreos) m1.muestreos = lista(m1.muestreos).filter(p => !suyo(p));
      if(m1.activeEstId === id) m1.activeEstId = m1.establishments[0] ? m1.establishments[0].id : null;
      poner(CLAVES.CAMPO, m1);
      const ctx = GG.leer(CLAVES.CONTEXTO) || {};
      ctx.estActivoId = m1.activeEstId;
      if(ctx.fechas) delete ctx.fechas[id];
      poner(CLAVES.CONTEXTO, ctx);
    }
    const m4 = GG.leer(CLAVES.RODEO);
    if(m4){
      const fuera = new Set(lista(m4.animales).filter(suyo).map(a => a.id));
      m4.registros = lista(m4.registros).filter(r => !fuera.has(r.animalId));
      ['animales', 'corrales', 'corralesNRC'].forEach(k => { m4[k] = lista(m4[k]).filter(x => !suyo(x)); });
      poner(CLAVES.RODEO, m4);
    }
    [CLAVES.FORRAJE, CLAVES.FORRAJE_V23].forEach(k => {
      const f = GG.leer(k);
      if(!f) return;
      if(f.byEstab) delete f.byEstab[id];
      if(String(f.activeEstabId) === String(id)) ['lotes', 'silos', 'rollos', 'granos', 'aguas', 'stocksNormalizados'].forEach(x => { if(f[x]) f[x] = []; });
      poner(k, f);
    });
    const n = GG.leer(CLAVES.NUTRICION);
    if(n){ ['categorias', 'balanceados', 'anotador'].forEach(k => { n[k] = lista(n[k]).filter(x => !suyo(x)); }); poner(CLAVES.NUTRICION, n); }
    const p = GG.leer(CLAVES.NUTRICION_PUENTE);
    if(p){ Object.keys(p).forEach(k => { if(suyo(p[k])) delete p[k]; }); poner(CLAVES.NUTRICION_PUENTE, p); }
    const h = GG.leer(CLAVES.NUTRICION_INFORME);
    if(h && h.raciones){ Object.keys(h.raciones).forEach(k => { if(suyo(h.raciones[k])) delete h.raciones[k]; }); poner(CLAVES.NUTRICION_INFORME, h); }
    const cl = GG.leer(CLAVES.CLIMA);
    if(cl && Array.isArray(cl.registros)){ cl.registros = cl.registros.filter(r => String(r.estId ?? '') !== String(id)); poner(CLAVES.CLIMA, cl); }
    const e = GG.leer(CLAVES.ECONOMIA);
    if(e && e.porEstablecimiento){ delete e.porEstablecimiento[id]; poner(CLAVES.ECONOMIA, e); }
    [CLAVES.BALANCE_PUENTE, CLAVES.ECONOMIA_PUENTE, CLAVES.FORRAJE_INFORME, CLAVES.CLIMA_INFORME].forEach(k => { if(suyo(GG.leer(k))) localStorage.removeItem(k); });
    const s = GG.leer(CLAVES.FORRAJE_STOCKS);
    if(s && s.stocks){ s.stocks = s.stocks.filter(x => !suyo(x)); poner(CLAVES.FORRAJE_STOCKS, s); }
    [CLAVES.VISITAS, CLAVES.TOLERANCIAS, CLAVES.CADA_CUANTO, CLAVES.VISITA_CARGAS, CLAVES.AGRICULTURA, CLAVES.TANQUE, CLAVES.ENTRADAS, CLAVES.RACIONES, CLAVES.BAJAS, CLAVES.PRECIOS, CLAVES.LLUVIA, CLAVES.CRIA_TEMPERATURAS, CLAVES.CRIA_FORRAJES, CLAVES.CRIA_RODEO, CLAVES.CRIA_ADMIN, CLAVES.FEEDLOT_RODEO].forEach(k => { const v = GG.leer(k); if(v && id in v){ delete v[id]; poner(k, v); } });
    const pc = GG.leer(CLAVES.POR_CAMPO);
    if(pc && id in pc){ delete pc[id]; poner(CLAVES.POR_CAMPO, pc); }
    const queda = GG.establecimiento();
    if(eraActivo && queda) GG.cambiarCampo(null, queda.id);
    const inf = GG.leer(CLAVES.INFORMES);
    if(inf && inf.porCampo){ delete inf.porCampo[id]; poner(CLAVES.INFORMES, inf); }
  },

  // Tambo: ITH con temperatura y humedad promedio del día, y alerta en 68 (INTA Rafaela 2017, Publicación Miscelánea V-2).
  // Feedlot: la máxima con la humedad mínima, que se dan casi a la misma hora. Cría sigue con la humedad del momento.
  // Los dos con la referencia de ganado de carne: 75 (Livestock Weather Safety Index, LCI 1970).
  // Forrajes: con qué fecha se midió un dato. medPor lleva una por dato; lo cargado antes tiene una sola, medFecha.
  fechaMedida(x, k){ return (x.medPor && k in x.medPor ? x.medPor[k] : x.medFecha) || null; },
  esTambo(){ return !GG.esFeedlot() && !GG.esCria(); },
  // Tambo y feedlot: relevamiento inicial, visitas y carga diaria, y todo lo que cuelga de eso. Cría no lo tiene.
  conVisitas(){ return !GG.esCria(); },
  // Feedlot: los corrales con animales un día y cuántos, con lo cargado en su Rodeo (ingreso, bajas y salida)
  feedlotAl(f){
    const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; }, e = GG.establecimiento();
    return ((((GG.leer(CLAVES.FEEDLOT_RODEO) || {})[e && e.id]) || {}).corrales || []).map(c => {
      const i = c.ingreso || {}, s = c.salida || {}, esta = !(i.fecha && i.fecha > f) && !(s.fecha && s.fecha <= f && n(s.cabezas) > 0);
      return { id: String(c.id), nombre: c.nombre || 'Sin nombre', cab: esta ? Math.max(0, n(i.cabezas) - (c.bajas || []).filter(b => b.fecha && b.fecha <= f).reduce((t, b) => t + n(b.cabezas), 0)) : 0 };
    });
  },
  // Una ración de feedlot cuenta solo mientras su tropa está en el corral. Lo que no viene de Rodeo cuenta siempre.
  tropaPresente(id, f){
    if(!GG.esFeedlot() || !id) return true;
    const c = GG.feedlotAl(f || GG.fechaVisita()).find(x => x.id === String(id));
    return !c || c.cab > 0;
  },
  ithAlerta(){ return GG.esTambo() ? 68 : 75; },
  ithMedio(d, i){
    const v = k => { const x = d && Array.isArray(d[k]) ? d[k][i] : null; return x === null || x === undefined || isNaN(Number(x)) ? null : Number(x); };
    const t = v('temperature_2m_mean'), h = v('relative_humidity_2m_mean');
    return t === null || h === null ? null : 0.81 * t + (h / 100) * (t - 14.4) + 46.4; // sin los promedios no se calcula
  },

  ithPico(d, i){
    const v = k => { const x = d && Array.isArray(d[k]) ? d[k][i] : null; return x === null || x === undefined || isNaN(Number(x)) ? null : Number(x); };
    const t = v('temperature_2m_max'), h = v('relative_humidity_2m_min');
    return t === null || h === null ? null : 0.81 * t + (h / 100) * (t - 14.4) + 46.4; // sin la humedad de esa hora no se calcula
  },

  // Índice de calor (ITH) del día de la visita según el pronóstico guardado en Clima.
  // Devuelve [] si el pronóstico no cubre ese día: nunca usa un dato de otra fecha.
  diasITH(clima){
    const p = clima && clima.ultimoPronostico, est = GG.establecimiento();
    if(p && p.estId && est && p.estId !== est.id) return []; // pronóstico de otro campo
    const dias = p && p.diario;
    if(!dias || !Array.isArray(dias.time)) return [];
    const fecha = GG.fechaVisita();
    const i = dias.time.indexOf(fecha);
    if(GG.esTambo() || GG.esFeedlot()){
      const m = i < 0 ? null : GG.esTambo() ? GG.ithMedio(dias, i) : GG.ithPico(dias, i);
      return m === null ? [] : [{ fecha, ith: Number(m.toFixed(1)) }];
    }
    const t = i >= 0 ? (dias.temperature_2m_max || [])[i] : null;
    if(t === null || t === undefined || isNaN(Number(t))) return [];
    const tol = clima.tolerancias || {};
    const hr = Number((p.actual && p.actual.relative_humidity_2m) ?? tol.humedadRef ?? 65);
    const rh = Math.min(100, Math.max(5, isNaN(hr) ? 65 : hr));
    const ith = 0.81 * Number(t) + (rh / 100) * (Number(t) - 14.4) + 46.4;
    return [{ fecha, ith: Number(ith.toFixed(1)) }];
  },

  // true si las raciones cambiaron y Balance todavía no las tomó: los costos saldrían viejos.
  faltaPasarPorBalance(){
    const est = GG.establecimiento(), n = GG.leer(CLAVES.NUTRICION) || {}, b = GG.leer(CLAVES.BALANCE_PUENTE);
    const hay = (n.categorias || []).some(c => (c.ingredientes || []).length && (!est || !c.establishmentId || c.establishmentId === est.id));
    if(!hay) return false;
    if(!b || (est && b.establishmentId && b.establishmentId !== est.id)) return true;
    return !!n.actualizadoEn && n.actualizadoEn > (b.actualizadoEn || '');
  },

  // Cuántas cosas faltan medir en cada módulo, al lado de su nombre: { módulo: cuántas }. Adentro de la app, el menú está afuera y se le avisa.
  menuFaltan(por){
    if(!EN_APP){ window.parent.postMessage({ ggFaltan: por }, '*'); return; }
    document.querySelectorAll('.gg-menu .sidebar-nav .nav-item').forEach(a => {
      const v = a.querySelector('.nav-faltan'), m = GG.menuDelSistema().find(x => encodeURI(x.archivo) === a.getAttribute('href')), va = !a.dataset.i || document.querySelector('.gg-menu').dataset.cual === 'visitas', n = va && Math.floor(Number(por && m && por[m.nombre])) || 0;
      if(v) v.remove();
      if(n > 0){ const b = document.createElement('b'); b.className = 'nav-faltan'; b.textContent = n; b.title = n === 1 ? 'Falta medir 1 cosa' : 'Faltan medir ' + n + ' cosas'; b.setAttribute('aria-label', b.title); a.append(b); }
    });
  },

  // Dibuja logo + menú dentro del <aside class="sidebar gg-menu" data-modulo="...">.
  dibujarMenu(){
    document.documentElement.classList.remove('gg-sis-tambo', 'gg-sis-cria', 'gg-sis-feedlot');
    document.documentElement.classList.add('gg-sis-' + GG.sistema());
    const caja = document.querySelector('.gg-menu');
    if(!caja) return;
    const actual = caja.dataset.modulo;
    document.body.classList.add('gg-' + actual); // el campo y la fecha se cambian solo en Inicio (ver base.css)
    if(!EN_APP){ // adentro de la app la barra ya está afuera
      document.documentElement.classList.add('gg-dentro');
      window.parent.postMessage({ ggModulo: actual, archivo: location.pathname.split('/').pop() }, '*');
      return;
    }
    const item = m => '<a class="nav-item' + (m.id === actual ? ' active' : '') + '" href="' + encodeURI(m.archivo) + '">' +
      '<span class="nav-icon">' + GGIconos.MENU[m.id] + '</span><span>' + m.nombre + '</span></a>';
    // Tambo: el menú de la pantalla en que se está (pantallas.js)
    const pan = GG.pantallas && GG.pantallas.va() ? GG.pantallas.P[caja.dataset.cual] || GG.pantallas.P.inicial : null;
    const deTambo = pan && pan.l.map((x, i) => GG.pantallas.enMenu(caja.dataset.cual || 'inicial', i) !== i ? '' : '<a class="nav-item' + (x.c ? ' nav-corte' : '') + '" data-i="' + i + '" title="' + (x.g || x.n) + '" href="' + encodeURI(x.a) + '"><span class="nav-icon">' + GGIconos.MENU[x.g === 'Visión global' ? 'seguimiento' : x.i] + '</span><span>' + (x.g || x.b || x.n) + '</span></a>').join('');
    caja.innerHTML =
      '<a class="sidebar-brand" href="index.html" title="' + (pan ? 'Volver al establecimiento' : 'Volver a elegir Tambo, Feedlot o Cría') + '"><img class="brand-logo" src="' + GG.logoDelSistema() + '" alt="">' +
      '<div><h1>' + GG.NOMBRE + '</h1><small>' + GG.LEMA + '</small></div></a>' +
      (pan ? '<h2 class="menu-titulo">' + pan.t + '</h2>' : '') + '<nav class="sidebar-nav">' + (deTambo || GG.menuDelSistema().map(item).join('')) + '</nav>' +
      '<button type="button" class="nav-item" id="ggPantalla" title="Ocupar toda la pantalla"></button>';
    GGIconos.pintar();
    // En el celular el menú es una fila: deja a la vista la pantalla actual.
    const act = caja.querySelector('.nav-item.active');
    if(act && window.innerWidth <= 700) act.parentElement.scrollLeft = act.offsetLeft - 16;
  }
};

try { GG._pasarNotas(); } catch(_) {}

// Gráficos nítidos y con letra legible en todas las pantallas: se dibujan con el doble de puntos que la pantalla.
GG._graficosNitidos = () => {
  if(typeof Chart === 'undefined') return false;
  Chart.defaults.devicePixelRatio = Math.max(2, (window.devicePixelRatio || 1) * 1.5);
  Chart.defaults.font.size = 13;
  Chart.defaults.color = '#141A17';
  Chart.defaults.font.weight = 600;
  return true;
};
if(!GG._graficosNitidos()) document.addEventListener('DOMContentLoaded', GG._graficosNitidos);

// En feedlot, los textos marcados con data-feedlot se cambian por su versión de feedlot (ej.: "tambo" por "feedlot").
document.addEventListener('DOMContentLoaded', () => {
  if(GG.esFeedlot()) document.querySelectorAll('[data-feedlot]').forEach(el => { el.textContent = el.dataset.feedlot; });
});

// Si el navegador se queda sin lugar, que se note: antes seguía como si hubiera guardado.
(function(){
  const guardar = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v){
    try { return guardar.call(this, k, v); }
    catch(e){
      if(document.body && !document.getElementById('ggSinLugar')){
        const d = document.createElement('div');
        d.id = 'ggSinLugar'; d.setAttribute('role', 'alert');
        d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:#9B4A4A;color:#fff;padding:12px 16px;font-size:14px;text-align:center';
        d.textContent = 'No se guardó el último cambio: no queda lugar en este navegador. Tocá Guardar relevamiento en Campo y borrá informes guardados viejos o campos que no uses.';
        document.body.append(d);
      }
      throw e;
    }
  };
})();

// Guardar la aplicación en el aparato para abrir sin señal (solo publicada en https o en localhost)
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

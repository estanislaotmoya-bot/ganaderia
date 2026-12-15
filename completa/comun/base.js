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
  LLUVIA: 'agrodecision_lluvia',
  ESPECIES: 'agrodecision_especies',
  CRIA_TEMPERATURAS: 'agrodecision_cria_temperaturas',
  CRIA_FORRAJES: 'agrodecision_cria_forrajes',
  CRIA_RODEO: 'agrodecision_cria_rodeo',
  CRIA_ADMIN: 'agrodecision_cria_admin',
  FEEDLOT_RODEO: 'agrodecision_feedlot_rodeo',
  POR_CAMPO: 'agrodecision_por_campo',
  PANEL: 'agrodecision_panel'
});

const GG = {
  NOMBRE: 'GestionGanaderaEM',
  LEMA: 'Relevamiento y datos agropecuarios',

  MODULOS: [
    { id: 'inicio',    nombre: 'Campo', archivo: 'index.html' },
    { id: 'forraje',   nombre: 'Forrajes',  archivo: '03-01-forraje.html' },
    { id: 'pasturas',  nombre: 'Forrajes',  archivo: '03-02-pasturas.html' },
    { id: 'rodeo',     nombre: 'Rodeo',     archivo: '04-03-Rodeo.html' },
    { id: 'rodeofeed', nombre: 'Rodeo', archivo: '04-04-rodeo-feedlot.html' },
    { id: 'nutricion', nombre: 'Nutrición', archivo: '05-Nutricion V5.html' },
    { id: 'balance',   nombre: 'Balance',   archivo: '06-Balance.html' },
    { id: 'rodeocria', nombre: 'Rodeo', archivo: '04-02-rodeo-cria.html' },
    { id: 'reqcria', nombre: 'Requerimientos', archivo: '05-02-requerimientos-cria.html' },
    { id: 'balancecria', nombre: 'Balance', archivo: '06-02-balance-cria.html' },
    { id: 'admincria', nombre: 'Rdo. económico', archivo: '07-02-administracion-cria.html' },
    { id: 'economia',  nombre: 'Rdo. económico',    archivo: '07-03Economia.html' },
    { id: 'seguimiento', nombre: 'Seguimiento', archivo: '09-Seguimiento.html' },
    { id: 'informes',  nombre: 'Informes',  archivo: '08.03-Informes.html' }
  ],

  // Pantallas ya armadas para cría (se suman a medida que se terminan).
  MODULOS_CRIA: ['inicio', 'pasturas', 'rodeocria', 'reqcria', 'balancecria', 'admincria'],
  SOLO_CRIA: ['pasturas', 'rodeocria', 'reqcria', 'balancecria', 'admincria'],
  // Feedlot: lo mismo que tambo, con su propio Rodeo (corrales).
  SOLO_FEEDLOT: ['rodeofeed'],
  NO_FEEDLOT: ['rodeo'],

  leer(clave){
    try { return JSON.parse(localStorage.getItem(clave) || 'null'); } catch(_) { return null; }
  },

  // Sistema elegido en la entrada: 'tambo' o 'cria'. Cada uno ve solo sus campos.
  sistema(){ try { return sessionStorage.getItem('gg_sistema') || 'tambo'; } catch(_) { return 'tambo'; } },
  esCria(){ return GG.sistema() === 'cria'; },
  esFeedlot(){ return GG.sistema() === 'feedlot'; },
  campoDeCria(e){ return /cr[ií]a/i.test((e && (e.system || e.sistema)) || ''); },
  campoDeFeedlot(e){ return /feedlot/i.test((e && (e.system || e.sistema)) || ''); },
  sistemaDelCampo(e){ return GG.campoDeFeedlot(e) ? 'feedlot' : GG.campoDeCria(e) ? 'cria' : 'tambo'; },
  delSistema(lista){ return (lista || []).filter(e => GG.sistemaDelCampo(e) === GG.sistema()); },
  // Pantallas del menú según el sistema elegido
  menuDelSistema(){
    if(GG.esCria()) return GG.MODULOS.filter(m => GG.MODULOS_CRIA.includes(m.id));
    const fuera = GG.esFeedlot() ? GG.SOLO_CRIA.concat(GG.NO_FEEDLOT) : GG.SOLO_CRIA.concat(GG.SOLO_FEEDLOT);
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
  DATOS_DE_VISITA: ['scoreComedero', 'ajusteOfertaPct', 'pctRechazo', 'factorExterno', 'obs', 'scoreBosta', 'pctRumia', 'saludRuminal', 'estadoComedero',
    'psEntSup', 'psEntMed', 'psEntInf', 'psEntFon', 'psPostSup', 'psPostMed', 'psPostInf', 'psPostFon'],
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
    if(n){ ['categorias', 'balanceados'].forEach(k => { n[k] = lista(n[k]).filter(x => !suyo(x)); }); poner(CLAVES.NUTRICION, n); }
    const p = GG.leer(CLAVES.NUTRICION_PUENTE);
    if(p){ Object.keys(p).forEach(k => { if(suyo(p[k])) delete p[k]; }); poner(CLAVES.NUTRICION_PUENTE, p); }
    const h = GG.leer(CLAVES.NUTRICION_INFORME);
    if(h && h.raciones){ Object.keys(h.raciones).forEach(k => { if(suyo(h.raciones[k])) delete h.raciones[k]; }); poner(CLAVES.NUTRICION_INFORME, h); }
    const e = GG.leer(CLAVES.ECONOMIA);
    if(e && e.porEstablecimiento){ delete e.porEstablecimiento[id]; poner(CLAVES.ECONOMIA, e); }
    [CLAVES.BALANCE_PUENTE, CLAVES.ECONOMIA_PUENTE, CLAVES.FORRAJE_INFORME, CLAVES.CLIMA_INFORME].forEach(k => { if(suyo(GG.leer(k))) localStorage.removeItem(k); });
    const s = GG.leer(CLAVES.FORRAJE_STOCKS);
    if(s && s.stocks){ s.stocks = s.stocks.filter(x => !suyo(x)); poner(CLAVES.FORRAJE_STOCKS, s); }
    [CLAVES.VISITAS, CLAVES.TANQUE, CLAVES.LLUVIA, CLAVES.CRIA_TEMPERATURAS, CLAVES.CRIA_FORRAJES, CLAVES.CRIA_RODEO, CLAVES.CRIA_ADMIN, CLAVES.FEEDLOT_RODEO].forEach(k => { const v = GG.leer(k); if(v && id in v){ delete v[id]; poner(k, v); } });
    const pc = GG.leer(CLAVES.POR_CAMPO);
    if(pc && id in pc){ delete pc[id]; poner(CLAVES.POR_CAMPO, pc); }
    const queda = GG.establecimiento();
    if(eraActivo && queda) GG.cambiarCampo(null, queda.id);
    const inf = GG.leer(CLAVES.INFORMES);
    if(inf && inf.porCampo){ delete inf.porCampo[id]; poner(CLAVES.INFORMES, inf); }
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
    caja.innerHTML =
      '<a class="sidebar-brand" href="index.html"><img class="brand-logo" src="comun/logo-cabeza.png" alt="">' +
      '<div><h1>' + GG.NOMBRE + '</h1><small>' + GG.LEMA + '</small></div></a>' +
      '<nav class="sidebar-nav">' + GG.menuDelSistema().map(item).join('') + '</nav>' +
      '<button type="button" class="nav-item" id="ggPantalla" title="Ocupar toda la pantalla"></button>';
    GGIconos.pintar();
    // En el celular el menú es una fila: deja a la vista la pantalla actual.
    const act = caja.querySelector('.nav-item.active');
    if(act && window.innerWidth <= 700) act.parentElement.scrollLeft = act.offsetLeft - 16;
  }
};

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
        d.textContent = 'No se guardó el último cambio: no queda lugar en este navegador. Guardá una copia desde Campo y borrá informes guardados viejos o campos que no uses.';
        document.body.append(d);
      }
      throw e;
    }
  };
})();

// Guardar la aplicación en el aparato para abrir sin señal (solo publicada en https o en localhost)
if(false && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

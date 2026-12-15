// ============================================================
// Feedlot de ejemplo: datos INVENTADOS (simulados) para ver feedlot andando.
// Se suma a los campos que ya hay, sin tocarlos. Se quita con su botón y se borra solo lo suyo.
// Trae corrales con pesadas (Rodeo), raciones (Nutrición) y precios de los alimentos (Rdo. económico).
// Queda a prueba: más adelante se decide si se deja.
// ============================================================
(function(){
  const EST = 'ej_feedlot';
  const poner = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const campos = () => (GG.leer(CLAVES.CAMPO) || {}).establishments || [];
  const hay = () => campos().some(e => e.id === EST);

  function cargar(){
    // Campo
    const m1 = GG.leer(CLAVES.CAMPO) || {};
    m1.establishments = (m1.establishments || []).concat({ id: EST, name: 'Feedlot de ejemplo', location: 'Metán, Salta', system: 'Feedlot', lat: -25.497, lon: -64.973, simulado: true });
    m1.lots = m1.lots || [];
    poner(CLAVES.CAMPO, m1);
    const ctx = GG.leer(CLAVES.CONTEXTO) || {};
    ctx.estActivoId = EST;
    poner(CLAVES.CONTEXTO, ctx);

    // Rodeo: corrales simulados con ingreso, pesadas, bajas y una salida
    const corrales = GGFeedRodeo.ejemplo();
    // Plata de cada tropa y precios de venta: inventados
    const PLATA = { "Corral 1": 4900, "Corral 2": 4700, "Corral 3": 4300, "Corral 4": 4200, "Corral 6": 4100 };
    corrales.forEach(c => {
      const gd = monto => ({ monto, unidad: "cabdia" });
      c.margen = { compra: PLATA[c.nombre], gCompra: 5, pesoSalida: 440, sanidad: gd(60), personal: gd(250), otros: gd(150) };
      if(c.nombre === "Corral 4") c.margen.pesoSalida = 500;
      if(c.nombre === "Corral 2") c.margen.parcial = 1800000;
      if(c.nombre === "Corral 6") Object.assign(c.margen, { pesoSalida: null, venta: 4000, comida: 39000000 });
    });
    const fr = GG.leer(CLAVES.FEEDLOT_RODEO) || {};
    fr[EST] = { corrales, elegido: corrales[0].id, venta: { gVenta: 5, desbaste: 4, precios: { Ternero: 4800, Novillito: 4400, Vaquillona: 4200, Novillo: 4100 } } };
    poner(CLAVES.FEEDLOT_RODEO, fr);

    // Nutrición: una ración de terminación por corral encerrado (maíz, silo, expeller y núcleo, en kg tal cual)
    const nut = GG.leer(CLAVES.NUTRICION) || {};
    nut.categorias = (nut.categorias || []).filter(c => c.establishmentId !== EST);
    const hoy = GG.fechaVisita();
    corrales.forEach((c, i) => {
      const r = GGFeedRodeo.cuentas(c, hoy);
      if(!(r.presentes > 0)) return;
      const pv = r.pesoHoy || r.pIng || 170, ms = pv * 0.024;
      nut.categorias.push({
        id: 'ej_fl_rac' + i, corralM4Id: c.id, establishmentId: EST, nombre: c.nombre, cantAnimales: r.presentes, istate: 'engorde',
        pv: Math.round(pv), lwgGrow: r.adpv ? Math.round(r.adpv * 1000) : 0, pesoFinal: 440, itype: 'cruza', fednrc: 1, pefdnMinPct: 8, aplicarITH: false,
        ingredientes: [
          { alimentoKey: 'maiz_grano', kgTalCual: +(ms * 0.60 / 0.888).toFixed(1) },
          { alimentoKey: 'silaje_maiz_30', kgTalCual: +(ms * 0.25 / 0.327).toFixed(1) },
          { alimentoKey: 'expeller_soja', kgTalCual: +(ms * 0.12 / 0.925).toFixed(2) },
          { alimentoKey: 'nucleo_vitaminico', kgTalCual: +(ms * 0.03 / 0.95).toFixed(2) }
        ]
      });
    });
    poner(CLAVES.NUTRICION, nut);

    // Rdo. económico: precios inventados, comprados por tonelada
    const al = (id, nombre, msPct, precioCompraTn) => ({ id, nombre, tipo: 'concentrado', esPropio: false, modoCompra: 'tn', origen: 'Nutrición/Balance', fuenteHa: 'N/A', ha: 0, msPct, precioCompraTn, fletePorTn: 0, mermaPct: 0, labores: [] });
    const eco = GG.leer(CLAVES.ECONOMIA) || {};
    eco.porEstablecimiento = eco.porEstablecimiento || {};
    eco.porEstablecimiento[EST] = {
      alimentos: [al('ej_fl_a1', 'Maíz grano partido', 88.8, 180000), al('ej_fl_a2', 'Silaje de maíz 30-35% MS', 32.7, 45000),
        al('ej_fl_a3', 'Expeller de soja', 92.5, 350000), al('ej_fl_a4', 'Núcleo vitamínico-mineral', 95, 900000)],
      precios: { litroLeche: 0, bonifLeche: 0, bonifModo: 'fija', gastosComercialesPct: 0 },
      capInmovilizado: { activo: false, tasaMensualPct: 3, mesesDefault: 4 }
    };
    poner(CLAVES.ECONOMIA, eco);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sec = document.getElementById('est');
    if(!sec || !GG.esFeedlot() || typeof GGFeedRodeo === 'undefined') return;
    const ej = hay();
    const caja = document.createElement('div');
    caja.className = 'card';
    caja.style.cssText = 'padding:12px 16px;margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    caja.innerHTML = `<div id="ejFlTexto" style="flex:1;min-width:220px">${ej ? '<b>Hay un feedlot de ejemplo cargado.</b> Sus datos son simulados (inventados). Tus otros campos no se tocan.' : '¿Querés ver feedlot con datos? Cargá un feedlot de ejemplo, con datos simulados. Tus otros campos no se tocan.'}</div>
      <button class="small secondary" id="ejFlBoton">${ej ? 'Quitar el feedlot de ejemplo' : 'Cargar feedlot de ejemplo'}</button>`;
    if(ej) sec.prepend(caja); else sec.append(caja);
    document.getElementById('ejFlBoton').onclick = async () => {
      const b = document.getElementById('ejFlBoton'), t = document.getElementById('ejFlTexto');
      if(hay()){
        if(!await agroConfirm('¿Quitar el feedlot de ejemplo? Se borra solo lo suyo; tus otros campos quedan como están.')) return;
        GG.borrarCampo(EST);
        location.reload();
        return;
      }
      b.disabled = true;
      try { cargar(); } catch(e){ GG.borrarCampo(EST); b.disabled = false; await agroAlert('No se pudo cargar el ejemplo: no hay lugar para guardar.'); return; }
      t.textContent = 'Preparando los cálculos del feedlot de ejemplo, unos segundos…';
      await GG.ponerAlDia(['05-Nutricion V5.html', '06-Balance.html', '07-03Economia.html']);
      location.reload();
    };
  });
})();

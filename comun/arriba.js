// ============================================================
// Barra de arriba: igual en todas las pantallas (nombre, establecimiento, fecha de visita y reloj).
// Campo tiene la suya con la misma forma; acá se arma la de las demás.
// ============================================================
(function(){
  if(GG.oculto || document.documentElement.hasAttribute('data-app')) return;
  const NOMBRES = { '02-clima.html': 'Campo · Clima' };
  const hora = () => new Date().toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

  // Cambiar de campo: guarda lo del anterior, trae lo del nuevo con su fecha de visita
  async function cambiarCampo(id){
    const viejo = GG.establecimiento().id, ctx = GG.leer(CLAVES.CONTEXTO) || {}, campo = GG.leer(CLAVES.CAMPO) || {};
    ctx.fechas = ctx.fechas || {};
    ctx.fechas[viejo] = GG.fechaVisita();
    const rearmar = GG.cambiarCampo(viejo, id);
    campo.activeEstId = id; ctx.estActivoId = id;
    localStorage.setItem(CLAVES.CAMPO, JSON.stringify(campo));
    localStorage.setItem(CLAVES.CONTEXTO, JSON.stringify(ctx));
    const h = new Date();
    localStorage.setItem(CLAVES.FECHA_VISITA, ctx.fechas[id] || new Date(h.getTime() - h.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    if(rearmar){ // Forrajes rearma su lista de alimentos por detrás
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-3000px;width:1000px;height:600px;visibility:hidden';
      f.src = '03-01-forraje.html';
      await new Promise(r => { f.onload = () => setTimeout(r, 2000); setTimeout(r, 6000); document.body.append(f); });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const barra = document.querySelector('.topbar');
    if(!barra || document.getElementById('estActivo')) return; // Campo
    const archivo = decodeURIComponent(location.pathname.split('/').pop());
    const mod = GG.MODULOS.find(m => m.archivo === archivo), est = GG.establecimiento();
    const campo = GG.leer(CLAVES.CAMPO) || {}, lista = GG.delSistema(campo.establishments || campo.establecimientos || []);
    // Lo propio de la pantalla sigue existiendo, pero no se ve
    const vieja = document.createElement('div');
    vieja.hidden = true; vieja.style.display = 'none';
    vieja.append(...barra.childNodes);

    barra.innerHTML = '<div class="topbar-title"></div><div class="topbar-spacer"></div><div class="topbar-actions">' +
      '<div class="est-selector"><label class="est-label" for="ggCampo">Establecimiento</label><select id="ggCampo"></select></div>' +
      '<div class="est-selector"><label class="est-label" for="ggFecha">Fecha Visita</label><input type="date" id="ggFecha"></div></div>' +
      '<div class="topbar-clock"></div>';
    barra.append(vieja);
    barra.querySelector('.topbar-title').textContent = NOMBRES[archivo] || (mod ? mod.nombre : '');
    const sel = barra.querySelector('#ggCampo'), fecha = barra.querySelector('#ggFecha'), reloj = barra.querySelector('.topbar-clock');
    if(lista.length) lista.forEach(e => sel.add(new Option(e.name || e.nombre || 'Establecimiento', e.id, false, !!est && e.id === est.id)));
    else { sel.add(new Option('Sin establecimiento', '')); sel.disabled = true; }
    fecha.value = GG.fechaVisita();
    const ponerHora = () => { reloj.textContent = hora(); };
    ponerHora(); setInterval(ponerHora, 1000);

    const puede = () => !window.ggPuedeSalir || window.ggPuedeSalir();
    const tapar = () => { const t = document.createElement('div'); t.style.cssText = 'position:fixed;inset:0;z-index:9990;background:rgba(246,247,244,.6);cursor:wait'; document.body.append(t); };
    sel.addEventListener('change', async () => {
      if(!puede()){ sel.value = est.id; return; }
      tapar();
      await GG.cuentasEnCurso();
      await cambiarCampo(sel.value);
      location.reload();
    });
    // Al escribirla a mano pasa por fechas a medio poner: se aplica al salir del casillero o tocar Enter
    const aplicar = async () => {
      const f = fecha.value;
      if(!f || f < '2000-01-01' || f === GG.fechaVisita()){ if(!f) fecha.value = GG.fechaVisita(); return; }
      if(!puede()){ fecha.value = GG.fechaVisita(); return; }
      tapar();
      await GG.cuentasEnCurso();
      localStorage.setItem(CLAVES.FECHA_VISITA, f);
      location.reload();
    };
    let tecla = false;
    fecha.addEventListener('keydown', e => { tecla = true; if(e.key === 'Enter') aplicar(); });
    fecha.addEventListener('mousedown', () => { tecla = false; });
    fecha.addEventListener('change', () => { if(!tecla) aplicar(); });
    fecha.addEventListener('blur', aplicar);
  });
})();

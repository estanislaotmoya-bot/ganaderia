// ============================================================
// Flujo: pone al día las cuentas solo, avisa "Guardado" y cuida lo que está a medio cargar.
// ============================================================
(function(){
  const EN_BARRA = typeof EN_APP !== 'undefined' && EN_APP;
  // Pantalla abierta por detrás, solo para calcular
  GG.oculto = (() => { try { return !!window.frameElement && window.frameElement.style.visibility === 'hidden'; } catch(_) { return false; } })();

  // Lo agrícola (maíz, soja, trigo…) y el monte no entran en Forrajes: solo pasturas
  GG.esPastura = l => !/agr[ií]cola|monte|reserva|infraestructura/i.test(l.categoria || '')
    && !/ma[ií]z|soja|girasol|rastrojo|\bmonte\b/i.test(l.nombre || l.name || '');

  // ---------- Cuentas al día ----------
  // Abre por detrás las pantallas que calculan, una por una. Nadie tiene que acordarse de pasar por ellas.
  let enCurso = null;
  GG.ponerAlDia = function(archivos){
    if(GG.oculto || !GG.establecimiento()) return Promise.resolve();
    if(enCurso) return enCurso;
    enCurso = (async () => {
      for(const a of archivos || ['02-clima.html', '06-Balance.html', '07-03Economia.html']){
        const f = document.createElement('iframe');
        f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:800px;visibility:hidden';
        f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
        await new Promise(r => { f.onload = r; setTimeout(r, 8000); f.src = encodeURI(a); document.body.append(f); });
        await new Promise(r => setTimeout(r, 700));
        f.remove();
      }
    })().catch(() => {}).then(() => { enCurso = null; });
    return enCurso;
  };

  GG.cuentasEnCurso = () => enCurso || Promise.resolve();

  if(EN_BARRA || GG.oculto) return;

  // ---------- Cartel "Guardado" ----------
  let toque = 0, cartel = null, reloj = 0;
  const tocado = e => { if(e.isTrusted) toque = Date.now(); };
  document.addEventListener('input', tocado, true);
  document.addEventListener('change', tocado, true);
  document.addEventListener('click', e => { if(e.target.closest && e.target.closest('button:not(.tab):not(.subtab)')) tocado(e); }, true);
  GG.avisarGuardado = function(texto){
    if(!document.body) return;
    if(!cartel){
      cartel = document.createElement('div');
      cartel.id = 'ggGuardado'; cartel.setAttribute('role', 'status');
      cartel.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9998;background:#2F6B4F;color:#fff;padding:7px 14px;border-radius:99px;font-size:13px;pointer-events:none;transition:opacity .3s;opacity:0';
      document.body.append(cartel);
    }
    cartel.textContent = texto || 'Guardado';
    cartel.style.opacity = '1';
    clearTimeout(reloj);
    reloj = setTimeout(() => { cartel.style.opacity = '0'; }, 1800);
  };
  const guardar = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v){
    const mira = this === localStorage && /^(agrodecision_|ag_)/.test(k) && Date.now() - toque < 2000;
    const cambia = mira && this.getItem(k) !== String(v);
    guardar.call(this, k, v); // si no hay lugar, corta acá y no dice "Guardado"
    if(cambia) GG.avisarGuardado();
  };

  // ---------- Lo que quedó a medio cargar ----------
  const CAJAS = '.modal-overlay, #formCorral, #formBdItem, details:has(#saveEst)';
  let pendiente = null;
  document.addEventListener('input', e => { const c = e.isTrusted && e.target.closest(CAJAS); if(c) pendiente = c; }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if(b && pendiente && pendiente.contains(b) && /guardar|crear|cancelar|cerrar|agregar|cargar|aceptar|✕|✖|nuevo/i.test(b.textContent)) pendiente = null;
  }, true);
  window.ggPuedeSalir = () => !pendiente || !pendiente.isConnected || !pendiente.getClientRects().length ||
    confirm('Estabas cargando algo y todavía no lo guardaste. Si salís, se pierde. ¿Salir igual?');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if(!a || a.target === '_blank' || /^(#|javascript:)/.test(a.getAttribute('href'))) return;
    if(!window.ggPuedeSalir()){ e.preventDefault(); e.stopImmediatePropagation(); } else pendiente = null;
  }, true);
})();

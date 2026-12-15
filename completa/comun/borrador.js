// ============================================================
// Borradores de Forrajes: lo que se está escribiendo en una ficha no se pierde al cambiar de pantalla.
// El borrador se borra al guardar o al limpiar la ficha.
// ============================================================
(function(){
  if(GG.oculto) return;
  const CLAVE = 'borrador_forrajes', FICHAS = { formLote: 'lotes', formSilo: 'silos', formRollo: 'rollos', formGrano: 'granos' };
  const todos = () => GG.leer(CLAVE) || {}, est = () => state.activeEstabId;
  const poner = (f, v) => { const t = todos(), c = t[est()] = t[est()] || {}; if(v) c[f] = v; else delete c[f]; localStorage.setItem(CLAVE, JSON.stringify(t)); };
  const campos = form => [...form.elements].filter(x => x.id && /INPUT|SELECT|TEXTAREA/.test(x.tagName) && x.type !== 'file');

  Object.entries(FICHAS).forEach(([id, lista]) => {
    const form = $(id);
    if(!form) return;
    let reponiendo = false, reloj = 0;
    const anotar = e => {
      if(reponiendo || !e.isTrusted) return;
      clearTimeout(reloj);
      reloj = setTimeout(() => {
        const v = {};
        campos(form).forEach(x => { v[x.id] = x.type === 'checkbox' ? x.checked : x.value; });
        const extra = id === 'formLote' ? { muestras: muestrasLoteActuales } : id === 'formSilo' ? { muestras: muestrasSiloActuales, pinchazos: pinchazosSilo, densidad: densidadMedida } : null;
        poner(id, { fecha: GG.fechaVisita(), v, extra });
        GG.avisarGuardado('Borrador guardado');
      }, 400);
    };
    form.addEventListener('input', anotar);
    form.addEventListener('change', anotar);
    form.addEventListener('reset', () => { clearTimeout(reloj); poner(id, null); const a = form.querySelector('[data-aviso-borrador]'); if(a) a.remove(); });

    const b = (todos()[est()] || {})[id];
    if(!b) return;
    const editaba = Object.keys(b.v).find(k => /EditId$/.test(k)), idEditado = editaba && b.v[editaba];
    // Si la ficha que se estaba corrigiendo ya no existe, el borrador no sirve
    if(idEditado && !(getCurrentBucket()[lista] || []).some(x => x.id === idEditado)){ poner(id, null); return; }
    reponiendo = true;
    const escribir = () => campos(form).forEach(x => { if(!(x.id in b.v)) return; if(x.type === 'checkbox') x.checked = b.v[x.id]; else x.value = b.v[x.id]; });
    try {
      if(id === 'formLote' && b.extra){ muestrasLoteActuales = b.extra.muestras || []; renderMuestrasLote(); }
      if(id === 'formSilo' && b.extra){
        muestrasSiloActuales = b.extra.muestras || []; renderMuestrasSilo();
        pinchazosSilo = b.extra.pinchazos || []; densidadMedida = !!b.extra.densidad; renderPinchazos();
      }
      escribir();
      if(id === 'formSilo') actualizarVisibilidadDimsSilo();
      // Rehace las cuentas que se ven en la ficha y vuelve a poner lo escrito por si alguna lo cambió
      campos(form).filter(x => x.type === 'number').forEach(x => x.dispatchEvent(new Event('input')));
      escribir();
    } catch(e){ console.warn('Borrador:', e); }
    reponiendo = false;
    const aviso = document.createElement('div');
    aviso.dataset.avisoBorrador = '1';
    aviso.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#F0F3EF;border:1px solid #E0E5E1;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:13px';
    aviso.innerHTML = '<span style="flex:1;min-width:200px">Esto lo estabas cargando y no llegaste a guardarlo (visita del ' + b.fecha.split('-').reverse().join('/') + ').</span><button type="button" class="secondary small">Descartar</button>';
    const boton = { formLote: 'btnResetLoteForm', formSilo: 'btnResetSiloForm', formRollo: 'btnResetRolloForm', formGrano: 'btnResetGranoForm' }[id];
    aviso.querySelector('button').onclick = () => $(boton).click();
    form.prepend(aviso);
  });
})();

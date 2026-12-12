// ============================================================
// Copia de seguridad: guarda TODOS los datos de la app en un archivo y los recupera.
// ============================================================
const GGCopia = (function(){
  const FECHA = 'gg_ultima_copia';
  const nuestra = k => /^(agrodecision_|ag_|gg_)/.test(k) && k !== FECHA;
  const claves = () => Object.keys(localStorage).filter(nuestra);

  function armar(){
    const datos = {};
    claves().forEach(k => { datos[k] = localStorage.getItem(k); });
    return { app: GG.NOMBRE, tipo: 'copia-de-seguridad', version: 1, fecha: new Date().toISOString(), datos };
  }
  function leer(texto){
    let c;
    try { c = JSON.parse(String(texto).replace(/^\uFEFF/, '')); } catch(_) { return null; }
    const d = c && c.tipo === 'copia-de-seguridad' && c.datos;
    if(!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const ks = Object.keys(d);
    return ks.length && ks.every(k => nuestra(k) && typeof d[k] === 'string') ? c : null;
  }
  function escribir(datos){
    claves().forEach(k => localStorage.removeItem(k));
    Object.entries(datos).forEach(([k, v]) => localStorage.setItem(k, v));
  }
  // Si algo falla a mitad de camino, vuelve todo a como estaba.
  function recuperar(copia){
    const antes = armar().datos;
    try { escribir(copia.datos); } catch(e){ escribir(antes); throw e; }
  }
  function camposDe(copia){
    try { return (JSON.parse(copia.datos[CLAVES.CAMPO]).establishments || []).map(e => e.name || e.nombre); } catch(_) { return []; }
  }
  function bajar(){
    const d = new Date(), dos = n => String(n).padStart(2, '0');
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(armar())], { type: 'application/json' }));
    a.href = url;
    a.download = `Copia GestionGanaderaEM ${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}${dos(d.getMinutes())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    localStorage.setItem(FECHA, d.toISOString());
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sec = document.getElementById('est');
    if(!sec) return;
    const caja = document.createElement('div');
    caja.className = 'card';
    caja.style.cssText = 'padding:12px 16px;margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    caja.innerHTML = '<div style="flex:1;min-width:220px"><b>Copia de seguridad</b><div class="note" id="copiaTexto"></div></div>' +
      '<button class="small" id="copiaBajar">Guardar copia</button><button class="small secondary" id="copiaSubir">Recuperar una copia</button>';
    sec.append(caja);
    const texto = () => {
      const f = localStorage.getItem(FECHA), dias = f ? Math.floor((Date.now() - new Date(f)) / 864e5) : null;
      document.getElementById('copiaTexto').textContent = f ? 'Última copia: ' + (dias < 1 ? 'hace menos de un día' : 'hace ' + dias + (dias === 1 ? ' día' : ' días')) + '.' : 'Todavía no guardaste ninguna copia.';
    };
    texto();
    document.getElementById('copiaBajar').onclick = () => { bajar(); texto(); };
    document.getElementById('copiaSubir').onclick = () => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = '.json';
      i.onchange = async () => {
        if(!i.files[0]) return;
        const c = leer(await i.files[0].text());
        if(!c){ await agroAlert('Ese archivo no es una copia de seguridad de la aplicación. No se cambió nada.'); return; }
        const campos = camposDe(c), f = new Date(c.fecha);
        if(!await agroConfirm('Copia del ' + (isNaN(f) ? 'día desconocido' : f.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })) +
          (campos.length ? '\nCampos: ' + campos.join(', ') : '') +
          '\n\nReemplaza TODO lo que hay cargado ahora. Si no lo tenés guardado, cancelá y guardá una copia primero. ¿Seguimos?')) return;
        try { recuperar(c); } catch(_) { await agroAlert('No se pudo recuperar la copia. Tus datos quedaron como estaban.'); return; }
        location.reload();
      };
      i.click();
    };
  });
  return { armar, leer, recuperar, camposDe };
})();

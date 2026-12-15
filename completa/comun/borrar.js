// ============================================================
// Borrar datos: el único lugar de la aplicación desde donde se borra en bloque. Siempre del campo elegido.
// ============================================================
(function(){
  const lista = l => Array.isArray(l) ? l : [], poner = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const ajeno = id => x => x && x.establishmentId && String(x.establishmentId) !== String(id);

  function registros(id, todoElRodeo){
    const m = GG.leer(CLAVES.RODEO);
    if(!m) return;
    const otros = new Set(lista(m.animales).filter(ajeno(id)).map(a => a.id));
    m.registros = lista(m.registros).filter(r => otros.has(r.animalId));
    if(todoElRodeo){
      ['animales', 'corrales', 'corralesNRC'].forEach(k => { m[k] = lista(m[k]).filter(ajeno(id)); });
      localStorage.removeItem(CLAVES.RODEO_INFORME);
    }
    poner(CLAVES.RODEO, m);
  }
  const QUE = {
    clima: ['Las lluvias y registros de Clima', id => {
      const c = GG.leer(CLAVES.CLIMA); if(!c) return;
      c.registros = lista(c.registros).filter(r => r.estId && r.estId !== id);
      poner(CLAVES.CLIMA, c);
    }],
    forraje: ['Los lotes, silos, rollos, granos y agua de Forrajes', id => {
      [CLAVES.FORRAJE, CLAVES.FORRAJE_V23].forEach(k => {
        const f = GG.leer(k); if(!f) return;
        ['lotes', 'silos', 'rollos', 'granos', 'aguas', 'stocksNormalizados'].forEach(x => { f[x] = []; });
        if(f.byEstab) f.byEstab[id] = { lotes: [], silos: [], rollos: [], granos: [], aguas: [] };
        poner(k, f);
      });
      [CLAVES.FORRAJE_STOCKS, CLAVES.FORRAJE_INFORME].forEach(k => localStorage.removeItem(k));
      const b = GG.leer('borrador_forrajes'); if(b){ delete b[id]; poner('borrador_forrajes', b); }
    }],
    registros: ['Solo los controles lecheros, condición corporal y eventos', id => registros(id, false)],
    rodeo: ['Todo el Rodeo: grupos, animales y sus registros', id => registros(id, true)],
    nutricion: ['Las raciones y balanceados de Nutrición', id => {
      const n = GG.leer(CLAVES.NUTRICION);
      if(n){ ['categorias', 'balanceados'].forEach(k => { n[k] = lista(n[k]).filter(ajeno(id)); }); n.actualizadoEn = new Date().toISOString(); poner(CLAVES.NUTRICION, n); }
      const p = GG.leer(CLAVES.NUTRICION_PUENTE);
      if(p){ Object.keys(p).forEach(k => { if(!ajeno(id)(p[k])) delete p[k]; }); poner(CLAVES.NUTRICION_PUENTE, p); }
    }],
    balance: ['Lo anotado en comederos y mixer de Balance', () => { GG.guardarBalance(null); localStorage.removeItem(CLAVES.BALANCE_PUENTE); }],
    costos: ['Los precios y costos', id => {
      const e = GG.leer(CLAVES.ECONOMIA);
      if(e && e.porEstablecimiento){ delete e.porEstablecimiento[id]; poner(CLAVES.ECONOMIA, e); }
      localStorage.removeItem(CLAVES.ECONOMIA_PUENTE);
    }],
    informes: ['Los informes guardados, de todos los campos', () => {
      const i = GG.leer(CLAVES.INFORMES);
      if(i){ i.informesGuardados = []; poner(CLAVES.INFORMES, i); }
    }]
  };

  document.addEventListener('DOMContentLoaded', () => {
    const sec = document.getElementById('est'), total = document.getElementById('resetTotalBtn');
    if(!sec) return;
    const caja = document.createElement('details');
    caja.className = 'card gg-zona';
    caja.innerHTML = '<summary>Borrar datos</summary><p class="note" style="margin:10px 0">Borra del campo elegido arriba y no se puede deshacer. Antes, guardá una copia de seguridad.</p>' +
      '<div class="row"><select id="borrarQue" aria-label="Qué borrar" style="flex:1;min-width:220px"><option value="">Elegí qué borrar</option>' +
      Object.entries(QUE).map(([k, v]) => '<option value="' + k + '">' + v[0] + '</option>').join('') + '</select><button type="button" class="danger small" id="borrarYa">Borrar</button></div><div style="margin-top:14px" id="borrarTodo"></div>';
    sec.append(caja);
    if(total){ total.textContent = 'Borrar todo, de todos los campos'; total.style.marginLeft = '0'; total.classList.add('small'); document.getElementById('borrarTodo').append(total); }
    document.getElementById('borrarYa').onclick = async () => {
      const q = QUE[document.getElementById('borrarQue').value], e = GG.establecimiento();
      if(!q || !e) return;
      if(!await agroConfirm('Se borra del campo "' + (e.name || e.nombre) + '":\n' + q[0] + '.\n\nNo se puede deshacer. ¿Borrar?')) return;
      q[1](e.id);
      location.reload();
    };
  });
})();

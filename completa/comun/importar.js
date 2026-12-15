// ============================================================
// Importación flexible de planillas (Rodeo).
// Lee todas las hojas, reconoce las columnas por su título y contenido,
// muestra qué encontró y recién carga cuando el usuario confirma.
// Usa las funciones y los datos de la pantalla Rodeo.
// ============================================================
(function(){
  const CAMPOS = {
    ignorar:       '— No usar —',
    caravana:      'Caravana / RP',
    electronica:   'Caravana electrónica',
    categoria:     'Categoría',
    corral:        'Corral / lote',
    lactancia:     'N° de lactancia',
    del:           'Días en leche (DEL)',
    fechaControl:  'Fecha (control o evento)',
    am:            'Leche mañana',
    pm:            'Leche tarde',
    noche:         'Leche tercer ordeñe',
    total:         'Leche total del día',
    grasa:         'Grasa %',
    proteina:      'Proteína %',
    ccs:           'Células somáticas',
    cc:            'Condición corporal',
    fechaParto:    'Fecha de parto',
    partoProb:     'Parto probable',
    fechaServicio: 'Fecha de servicio',
    toro:          'Toro / semen',
    fechaTacto:    'Fecha de tacto',
    tacto:         'Resultado de tacto / preñez',
    fechaSecado:   'Fecha de secado',
    fechaAborto:   'Fecha de aborto',
    evento:        'Tipo de evento',
    notas:         'Observaciones'
  };
  const DE_FECHA = ['fechaControl', 'fechaParto', 'partoProb', 'fechaServicio', 'fechaTacto', 'fechaSecado', 'fechaAborto'];

  const limpio = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\b([a-z])\.\s?(?=[a-z]\b)/g, '$1').replace(/[°º#.]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const vacio = v => v === null || v === undefined || String(v).trim() === '';

  function numero(v){
    if(typeof v === 'number') return v;
    if(vacio(v)) return NaN;
    let s = String(v).trim().replace(/[^\d.,\-]/g, '');
    if(s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else s = s.replace(',', '.');
    return parseFloat(s);
  }

  function fecha(v){
    if(vacio(v)) return null;
    let y, m, d;
    const s = String(v).trim();
    if(typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(s)){
      const n = Number(v);
      if(n < 32874 || n > 54788) return null; // 1990 a 2050
      return new Date(Math.round((Math.floor(n) - 25569) * 86400000)).toISOString().slice(0, 10);
    }
    let x = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if(x){ y = +x[1]; m = +x[2]; d = +x[3]; }
    else {
      x = s.match(/^(\d{1,2})[-\/. ]+(\d{1,2})[-\/. ]+(\d{2,4})\b/);
      if(x){ d = +x[1]; m = +x[2]; y = +x[3]; }
      else {
        x = limpio(s).match(/^(\d{1,2}) (?:de )?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]* (?:de )?(\d{2,4})$/);
        if(!x) return null;
        d = +x[1]; y = +x[3];
        m = { ene:1, feb:2, mar:3, abr:4, may:5, jun:6, jul:7, ago:8, sep:9, set:9, oct:10, nov:11, dic:12 }[x[2]];
      }
      if(y < 100) y += 2000;
      if(m > 12 && d <= 12){ const t = m; m = d; d = t; }
    }
    const f = new Date(Date.UTC(y, m - 1, d));
    if(y < 1990 || y > 2050 || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
    return f.toISOString().slice(0, 10);
  }

  // Reconoce una columna por su título; "fechas" dice si el contenido son fechas.
  function reconocer(titulo, fechas){
    const t = limpio(titulo);
    if(!t) return 'ignorar';
    const es = rx => rx.test(t);
    if(es(/electron|rfid|chip|sigla senasa|cuig/)) return 'electronica';
    if(es(/^(caravana|rp|vaca|id|ide|animal|hba|nro|n|num|numero|cod|codigo)$|caravana|^(n|no|nro|num|numero|id|cod|codigo)( de)?( la)? (vaca|animal|rp|chapa)$|identific/)) return 'caravana';
    if(es(/acum|305|proyec|promedio|\bkg\b.*(gras|prot)|(gras|prot).*\bkg\b/)) return 'ignorar';
    if(es(/^(del|dim|d e l)$|^dias (en |de )?(leche|lactancia|lact|ordene)/)) return 'del';
    if(es(/^(dias|meses|edad)/)) return 'ignorar';
    if(es(/parto.*(prob|prev|esper|estim|futur)|(prob|prev|esper|estim|prox).*(parto|paricion)|^fpp$/)) return fechas ? 'partoProb' : 'ignorar';
    if(es(/secad|secar/)) return fechas ? 'fechaSecado' : 'ignorar';
    if(es(/abort/)) return fechas ? 'fechaAborto' : 'ignorar';
    if(es(/toro|semen|padre/)) return 'toro';
    if(es(/serv|insem|^ia$|celo/)) return fechas ? 'fechaServicio' : 'ignorar';
    if(es(/tacto|diagnost|pren|gestac|estado repro|ecograf/)) return fechas ? 'fechaTacto' : 'tacto';
    if(es(/part(o|os)\b|parici|lactancia|\blact\b|^n lact$|^nl$/)) return fechas ? 'fechaParto' : 'lactancia';
    if(es(/evento|novedad/)) return 'evento';
    if(es(/ccs|rcs|celul|somat|^scc$/)) return 'ccs';
    if(es(/^cc$|cond.*corp|^bcs$|score corp/)) return 'cc';
    if(es(/gras|^gb$|butir/)) return 'grasa';
    if(es(/prot|^pb$/)) return 'proteina';
    if(fechas) return es(/nac/) ? 'ignorar' : 'fechaControl';
    if(es(/\b(am|manana|matutin[oa])\b|^m$|(leche|lts|litros|ordene|ord|turno) 1$|^(1|1er|primer) ord/)) return 'am';
    if(es(/\b(pm|tarde|vespertin[oa])\b|^t$|(leche|lts|litros|ordene|ord|turno) 2$|^(2|2do|segundo) ord/)) return 'pm';
    if(es(/\bnoche\b|(leche|lts|litros|ordene|ord|turno) 3$|^(3|3er|tercer) ord/)) return 'noche';
    if(es(/total|litros|^lts?$|leche|produc|^prod/)) return 'total';
    if(es(/categ|^estado|^tipo( de)?( animal)?$|^clase$/)) return 'categoria';
    if(es(/corral|lote|rodeo|grupo|tropa|potrero/)) return 'corral';
    if(es(/obs|nota|coment/)) return 'notas';
    return 'ignorar';
  }

  function categoriaDe(txt){
    const t = limpio(txt);
    if(!t) return null;
    if(/vaq/.test(t)) return /pre ?parto/.test(t) ? 'vaquillona_pre' : (/serv|pren/.test(t) ? 'vaquillona_serv' : 'vaquillona_2');
    if(/pre ?parto|^transicion/.test(t)) return 'vaca_preparto';
    if(/descart|rechaz|refug/.test(t)) return 'vaca_descarte';
    if(/seca/.test(t)) return 'vaca_seca';
    if(/orden|lact|leche|produc|^vaca$|fresca/.test(t)) return 'vaca_ordene';
    if(/toro/.test(t)) return 'toro';
    if(/terner/.test(t)) return /mam/.test(t) ? 'ternero_mamando' : 'ternero_destete';
    return null;
  }
  function tactoDe(txt){
    const t = limpio(txt);
    if(/^(v|vc|no|neg.*|vaci.*|no pren.*|0)$/.test(t) || /vaci|negativ/.test(t)) return 'vacia';
    if(/^(p|pr|si|pos.*|1|x|cabeza|cuerpo|cola|chica|mediana|grande)$/.test(t) || /pren|positiv/.test(t)) return 'prenada';
    return null;
  }
  function eventoDe(txt){
    const t = limpio(txt);
    if(/abort/.test(t)) return 'aborto';
    if(/part|parici/.test(t)) return 'parto';
    if(/serv|insem|^ia$/.test(t)) return 'servicio';
    if(/tacto|pren|vaci|diagn/.test(t)) return 'tacto';
    if(/seca/.test(t)) return 'secado';
    return null;
  }

  // ---------- LECTURA ----------
  function leerLibro(buf, nombre){
    if(/\.(csv|txt)$/i.test(nombre)){
      let txt;
      try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch(_) { txt = new TextDecoder('windows-1252').decode(buf); }
      return XLSX.read(txt, { type: 'string', raw: true });
    }
    return XLSX.read(buf, { type: 'array' });
  }

  function analizarHoja(wb, nombre){
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, defval: null, raw: true, blankrows: false });
    if(!filas.length) return null;
    // Muchas planillas traen títulos o logos arriba: se busca la fila de encabezados.
    let mejor = -1, punt = 0;
    filas.slice(0, 20).forEach((f, i) => {
      const campos = new Set((f || []).filter(c => typeof c === 'string').map(c => reconocer(c, /fecha|^f /.test(limpio(c)))).filter(c => c !== 'ignorar'));
      const p = campos.size + (campos.has('caravana') ? 2 : 0);
      if(p > punt){ punt = p; mejor = i; }
    });
    if(mejor < 0) mejor = filas.findIndex(f => (f || []).filter(c => !vacio(c)).length >= 2);
    if(mejor < 0) return null;
    const enc = filas[mejor];
    const datos = filas.slice(mejor + 1).filter(f => (f || []).some(c => !vacio(c)));
    if(!datos.length) return null;
    const usados = new Set();
    const columnas = [];
    for(let i = 0; i < enc.length; i++){
      const vals = datos.map(f => f[i]).filter(v => !vacio(v));
      if(vacio(enc[i]) && !vals.length) continue;
      const fechas = vals.length > 0 && vals.filter(v => fecha(v)).length >= vals.length * 0.5;
      let campo = vals.length ? reconocer(enc[i], fechas) : 'ignorar';
      if(campo !== 'ignorar' && usados.has(campo)) campo = 'ignorar';
      usados.add(campo);
      columnas.push({ i, titulo: vacio(enc[i]) ? `Columna ${i + 1}` : String(enc[i]), campo, ej: vals.slice(0, 3), fechas });
    }
    return { nombre, columnas, datos, usar: true };
  }

  // ---------- CARGA (en seco para contar, o de verdad) ----------
  function procesar(hojas, opc, destino){
    const R = { nuevas: 0, existentes: 0, sinCargar: 0, leche: 0, cc: 0, parto: 0, servicio: 0, tacto: 0, secado: 0, aborto: 0, corrales: 0, repetidos: 0, raros: [] };
    const D = destino;
    const porCarav = new Map(D.animales.map(a => [normalizarCaravana(a.caravanaVisual), a]));
    const corrales = new Map(D.corrales.map(c => [limpio(c.nombre), c]));
    const llave = r => [r.animalId, r.tipo, r.subtipo || '', r.fecha].join('|');
    const regs = new Map(D.registros.map(r => [llave(r), r]));
    const tocadas = new Set();

    function agregar(reg, tipoCuenta){
      const k = llave(reg), prev = regs.get(k);
      if(prev){
        R.repetidos++;
        Object.keys(reg).forEach(x => { if(x !== 'id' && reg[x] !== null && reg[x] !== undefined && reg[x] !== '') prev[x] = reg[x]; });
        return;
      }
      reg.id = uid();
      D.registros.push(reg); regs.set(k, reg); R[tipoCuenta]++;
    }

    hojas.forEach(h => {
      const col = {};
      h.columnas.forEach(c => { if(c.campo !== 'ignorar') col[c.campo] = c.i; });
      if(col.caravana === undefined) return;
      h.datos.forEach(f => {
        const v = k => col[k] === undefined ? null : f[col[k]];
        const n = (k, min, max) => {
          const x = numero(v(k));
          if(isNaN(x)) return null;
          if(x < min || x > max){ if(x !== 0 && R.raros.length < 30) R.raros.push(`Caravana ${v('caravana')}: ${CAMPOS[k]} = ${v(k)}`); return null; }
          return x;
        };
        const car = vacio(v('caravana')) ? '' : String(v('caravana')).trim();
        const kc = normalizarCaravana(car);
        if(!kc || !/\d/.test(kc) || /^(total|prom|suma|media)/.test(limpio(car))) return;

        const fCtrl = fecha(v('fechaControl')) || opc.fecha;
        const lact = n('lactancia', 1, 15);
        const del = n('del', 0, 900);
        let cat = categoriaDe(v('categoria'));
        const ev = eventoDe(v('evento'));
        const F = {
          parto: fecha(v('fechaParto')) || (ev === 'parto' ? fCtrl : null),
          servicio: fecha(v('fechaServicio')) || (ev === 'servicio' ? fCtrl : null),
          secado: fecha(v('fechaSecado')) || (ev === 'secado' ? fCtrl : null),
          aborto: fecha(v('fechaAborto')) || (ev === 'aborto' ? fCtrl : null)
        };
        let partoProb = fecha(v('partoProb'));
        if(F.parto && F.parto > opc.fecha){ partoProb = partoProb || F.parto; F.parto = null; }
        if(F.secado && F.secado > opc.fecha) F.secado = null;
        if(!F.parto && del !== null && !ev) F.parto = addDias(fCtrl, -Math.round(del));

        let a = porCarav.get(kc);
        if(!a){
          if(!opc.crear){ R.sinCargar++; return; }
          a = { id: uid(), caravanaVisual: car, caravanaElectronica: '', categoriaKey: 'vaca_ordene', numLactancia: lact ? Math.round(lact) : 1,
                fechaParto: '', corralId: null, notas: 'Importado Excel', activo: true, fechaAlta: opc.fecha };
          // Sin columna de categoría: si el corral se llama "Secas" o "Preparto", se toma de ahí
          const delCorral = categoriaDe(v('corral'));
          if(!cat && delCorral && !n('am', 0, 60) && !n('pm', 0, 60) && !n('total', 0, 100)) cat = delCorral;
          D.animales.push(a); porCarav.set(kc, a); R.nuevas++;
        } else if(!tocadas.has(a.id)) R.existentes++;
        const esNueva = !tocadas.has(a.id);
        tocadas.add(a.id);

        const partoPrevio = a.fechaParto;
        if(lact) a.numLactancia = Math.round(lact);
        else if(F.parto && partoPrevio && esNueva && diffDiasHasta(partoPrevio, F.parto) > 200) a.numLactancia = (a.numLactancia || 1) + 1;
        if(!vacio(v('electronica'))) a.caravanaElectronica = String(v('electronica')).trim();
        if(F.parto && (!a.fechaParto || F.parto > a.fechaParto)) a.fechaParto = F.parto;
        if(partoProb) a.fechaPartoProb = partoProb;

        if(cat) a.categoriaKey = cat;
        else if(F.secado && (!a.fechaParto || F.secado > a.fechaParto)) a.categoriaKey = 'vaca_seca';
        else if(F.parto && a.fechaParto === F.parto && ['vaca_seca', 'vaca_preparto', 'vaquillona_pre', 'vaquillona_serv'].includes(a.categoriaKey)
          && F.parto !== partoPrevio) a.categoriaKey = 'vaca_ordene';

        if(!vacio(v('corral'))){
          const nom = String(v('corral')).trim();
          let c = corrales.get(limpio(nom));
          if(!c){
            c = { id: uid(), nombre: nom, corralM1Id: null, tipo: 'pastoreo', capacidad: null, superficie: null, notas: '', creado: new Date().toISOString() };
            D.corrales.push(c); corrales.set(limpio(nom), c); R.corrales++;
          }
          a.corralId = c.id;
        } else if(opc.corral) a.corralId = opc.corral;

        // Leche
        let am = n('am', 0, 60), pm = n('pm', 0, 60);
        const noche = n('noche', 0, 60), tot = n('total', 0, 100);
        if(noche) pm = (pm || 0) + noche;
        if(!am && !pm && tot){ am = tot / 2; pm = tot / 2; }
        if(am || pm){
          let ccs = n('ccs', 0, 20000000);
          if(ccs !== null && ccs > 9999) ccs = Math.round(ccs / 1000); // vino en células/ml
          agregar({ tipo: 'leche', animalId: a.id, fecha: fCtrl, am: am || 0, pm: pm || 0,
            grasa: n('grasa', 1, 9), proteina: n('proteina', 1, 7), ccs,
            delCalculado: a.fechaParto ? diffDiasHasta(a.fechaParto, fCtrl) : null }, 'leche');
        }
        const cc = n('cc', 1, 5);
        if(cc !== null) agregar({ tipo: 'cc', animalId: a.id, fecha: fCtrl, cc, notas: 'Importado Excel' }, 'cc');

        // Eventos
        const evento = (subtipo, f2, notas, extra) => agregar(Object.assign({ tipo: 'evento', subtipo, animalId: a.id, fecha: f2, notas: notas || '' }, extra || {}), subtipo);
        if(F.parto && (fecha(v('fechaParto')) || ev === 'parto')) evento('parto', F.parto);
        if(F.servicio) evento('servicio', F.servicio, vacio(v('toro')) ? '' : 'Toro: ' + v('toro'));
        if(F.secado) evento('secado', F.secado);
        if(F.aborto) evento('aborto', F.aborto);
        const textoTacto = [v('tacto'), ev === 'tacto' ? v('evento') : null, ev === 'tacto' ? v('notas') : null, cat ? null : v('categoria')].find(x => !vacio(x) && tactoDe(x));
        const fTacto = fecha(v('fechaTacto')) || (textoTacto || ev === 'tacto' ? fCtrl : null);
        if(fTacto && (textoTacto || ev === 'tacto' || fecha(v('fechaTacto')))){
          const res = tactoDe(textoTacto);
          evento('tacto', fTacto, res === 'prenada' ? 'Preñada' : (res === 'vacia' ? 'Vacía' : ''), { resultado: res });
        }
      });
    });
    return R;
  }

  // ---------- PANTALLA ----------
  let hojas = [];
  const opciones = () => ({
    fecha: $('fechaControlManual').value || getFechaVisita(),
    corral: $('selectCorralImport').value || null,
    crear: $('chkCrearAuto').checked
  });

  function lista(R){
    const x = [];
    const p = (c, uno, varios) => { if(c) x.push(`<b>${c}</b> ${c === 1 ? uno : varios}`); };
    p(R.nuevas, 'animal nuevo', 'animales nuevos'); p(R.existentes, 'animal que ya estaba', 'animales que ya estaban');
    p(R.leche, 'control lechero', 'controles lecheros'); p(R.cc, 'condición corporal', 'condiciones corporales');
    p(R.parto, 'parto', 'partos'); p(R.servicio, 'servicio', 'servicios'); p(R.tacto, 'tacto', 'tactos');
    p(R.secado, 'secado', 'secados'); p(R.aborto, 'aborto', 'abortos'); p(R.corrales, 'corral nuevo', 'corrales nuevos');
    p(R.repetidos, 'dato que ya estaba (se actualiza, no se duplica)', 'datos que ya estaban (se actualizan, no se duplican)');
    p(R.sinCargar, 'caravana desconocida (no se carga)', 'caravanas desconocidas (no se cargan)');
    return x;
  }

  function mostrar(){
    const box = $('resultadoImport');
    const sinCarav = hojas.filter(h => h.usar && !h.columnas.some(c => c.campo === 'caravana'));
    const buenas = hojas.filter(h => h.usar && h.columnas.some(c => c.campo === 'caravana'));
    const copia = JSON.parse(JSON.stringify({ animales: data.animales, corrales: data.corrales, registros: data.registros }));
    const R = procesar(buenas, opciones(), copia);
    const items = lista(R);
    const ejemplo = (c, v) => (c.fechas || DE_FECHA.includes(c.campo)) && fecha(v) ? fmtDate(fecha(v)) : v;

    box.innerHTML = `<div class="kpi-control-box">
      <h3>🔎 Esto encontré en la planilla</h3>
      ${items.length ? `<ul style="margin:8px 0 8px 18px;padding:0">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '<p class="note">Todavía no hay nada para cargar.</p>'}
      ${sinCarav.length ? `<div class="aviso-ith">⚠️ En ${sinCarav.map(h => '"' + esc(h.nombre) + '"').join(', ')} no reconocí la columna de la caravana. Elegila abajo, o destildá la hoja.</div>` : ''}
      ${R.raros.length ? `<details style="margin:8px 0"><summary>⚠️ ${R.raros.length}${R.raros.length === 30 ? ' o más' : ''} valores raros que no se cargan</summary><div class="note">${R.raros.map(esc).join('<br>')}</div></details>` : ''}
      <p class="note">Nada se guardó todavía. Si alguna columna quedó mal reconocida, cambiala acá abajo.</p>
      <div class="row" style="margin-top:10px">
        <button id="impCargar" ${items.length ? '' : 'disabled'}>✅ Cargar estos datos</button>
        <button id="impCancelar" class="secondary">Cancelar</button>
      </div></div>
      ${hojas.map((h, hi) => `<div class="card" style="padding:14px;margin-top:12px">
        <label style="display:flex;gap:8px;align-items:center;margin:0 0 8px"><input type="checkbox" data-hoja="${hi}" ${h.usar ? 'checked' : ''} style="width:auto;margin:0"> <b>Hoja "${esc(h.nombre)}"</b> · ${h.datos.length} filas</label>
        ${h.usar ? `<div style="overflow-x:auto"><table><thead><tr><th>Título en tu planilla</th><th>Lo tomo como</th><th>Ejemplos</th></tr></thead><tbody>
          ${h.columnas.map((c, ci) => `<tr><td>${esc(c.titulo)}</td><td><select data-h="${hi}" data-c="${ci}" style="min-width:170px${c.campo === 'ignorar' ? ';color:var(--text-muted)' : ''}">
            ${Object.entries(CAMPOS).map(([k, t]) => `<option value="${k}" ${k === c.campo ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
            <td class="muted">${c.ej.map(v => esc(ejemplo(c, v))).join(' · ')}</td></tr>`).join('')}
        </tbody></table></div>` : ''}
      </div>`).join('')}`;

    box.querySelectorAll('[data-hoja]').forEach(x => x.onchange = () => { hojas[+x.dataset.hoja].usar = x.checked; mostrar(); });
    box.querySelectorAll('select[data-h]').forEach(x => x.onchange = () => {
      const h = hojas[+x.dataset.h];
      if(x.value !== 'ignorar') h.columnas.forEach(c => { if(c.campo === x.value) c.campo = 'ignorar'; });
      h.columnas[+x.dataset.c].campo = x.value;
      mostrar();
    });
    $('impCancelar').onclick = () => { hojas = []; box.innerHTML = ''; };
    $('impCargar').onclick = () => {
      const r = procesar(buenas, opciones(), data);
      save(); refrescarSelectores(); renderCorrales();
      hojas = [];
      box.innerHTML = `<div class="kpi-control-box"><h3>✅ Listo, se cargó:</h3><ul style="margin:8px 0 0 18px;padding:0">${lista(r).map(i => `<li>${i}</li>`).join('')}</ul></div>`;
    };
  }

  window.procesarArchivoControl = async function(file){
    const box = $('resultadoImport');
    try {
      const wb = leerLibro(await file.arrayBuffer(), file.name);
      hojas = wb.SheetNames.map(n => analizarHoja(wb, n)).filter(Boolean);
      hojas.forEach(h => { h.usar = h.columnas.some(c => c.campo === 'caravana') || hojas.length === 1 || h.columnas.filter(c => c.campo !== 'ignorar').length >= 2; });
      if(!hojas.length){ box.innerHTML = '<div class="aviso-ith danger">La planilla está vacía.</div>'; return; }
      if(!hojas.some(h => h.usar)) hojas[0].usar = true;
      mostrar();
    } catch(err){
      box.innerHTML = `<div class="aviso-ith danger">❌ No pude leer el archivo: ${esc(err.message)}</div>`;
    } finally { if($('archivoImport')) $('archivoImport').value = ''; }
  };

  ['fechaControlManual', 'selectCorralImport', 'chkCrearAuto'].forEach(id => $(id)?.addEventListener('change', () => { if(hojas.length) mostrar(); }));
})();

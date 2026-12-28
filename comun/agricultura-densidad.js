// ============================================================
// Agricultura: maneras de campo para sacar la densidad de siembra. Se usa en Situación inicial y en Siembra.
// Las formas que se ofrecen dependen del cultivo y de la dosificación: semilla por semilla (maíz), a chorrillo (alfalfa) o al voleo.
// Son cuentas de geometría, sin valores supuestos. Llena "Densidad" y "Medida en"; la forma y sus datos quedan en siembra.calc.
// Solo dato medido: no dice qué densidad corresponde.
// ============================================================
const GGAgroDensidad = (function(){
  const A = GGAgro, hay = A.hay;
  const n = (v, d) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: d ?? 0 }), conComa = v => hay(v) ? String(v).replace('.', ',') : '';
  const DOSIF = { 'Placa mecánica': 'grano', 'Neumática por vacío': 'grano', 'Neumática por presión': 'grano', 'Dedos': 'grano', 'Rodillo acanalado': 'chorro', 'Rodillo dentado o chevrón': 'chorro', 'Neumática con cabezal': 'chorro', 'Al voleo': 'voleo' };
  // q: los datos de la forma; s: los de la sembradora (hileras en cm, vel en km/h). usa: qué hace falta de la sembradora.
  // Devuelve semillas por metro (sm), semillas por hectárea (sh) o kilos por hectárea (kh)
  const METODOS = {
    surco: { nombre: 'Contando semillas en el surco', usa: ['hileras'], campos: [['sem', 'Semillas contadas, en total', 1, 100000], ['m', 'Metros de cada surco', 0.1, 1000], ['nsur', 'Surcos contados', 1, 100]], cuenta: q => ({ sm: q.sem / (q.m * q.nsur) }) },
    placa: { nombre: 'Por la placa y la rueda de mando', usa: ['hileras'], campos: [['ag', 'Agujeros o dedos de la placa', 1, 500], ['xag', 'Semillas por agujero', 1, 10], ['vr', 'Vueltas dadas a la rueda', 0.1, 1000], ['vp', 'Vueltas que dio la placa', 0.01, 5000], ['per', 'Perímetro de la rueda (m)', 0.2, 10], ['pat', 'Patinaje de la rueda (%), opcional', 0, 60, true]], cuenta: q => ({ sm: q.ag * q.xag * q.vp / (q.vr * q.per) * (1 - (q.pat || 0) / 100) }) },
    motor: { nombre: 'Por la placa con motor y la velocidad', usa: ['hileras', 'vel'], campos: [['ag', 'Agujeros o dedos de la placa', 1, 500], ['xag', 'Semillas por agujero', 1, 10], ['rpm', 'Vueltas de la placa por minuto', 0.1, 500]], cuenta: (q, s) => ({ sm: q.ag * q.xag * q.rpm / (s.vel * 1000 / 60) }) },
    bolsas: { nombre: 'Por las bolsas usadas', usa: [], campos: [['bol', 'Bolsas usadas', 0.1, 10000], ['xbol', 'Semillas por bolsa', 1000, 1000000], ['ha', 'Hectáreas sembradas', 0.1, 5000]], cuenta: q => ({ sh: q.bol * q.xbol / q.ha }) },
    junta: { nombre: 'Juntando semilla en una distancia', usa: ['hileras'], campos: [['g', 'Gramos juntados, en total', 0.1, 100000], ['baj', 'Bajadas juntadas', 1, 200], ['m', 'Metros recorridos', 1, 5000]], cuenta: (q, s) => ({ kh: q.g * 10 / (q.baj * s.hileras / 100 * q.m) }) },
    rueda: { nombre: 'Girando la rueda con la máquina levantada', usa: ['hileras'], campos: [['g', 'Gramos juntados, en total', 0.1, 100000], ['baj', 'Bajadas juntadas', 1, 200], ['vr', 'Vueltas dadas a la rueda', 1, 1000], ['per', 'Perímetro de la rueda (m)', 0.2, 10], ['pat', 'Patinaje de la rueda (%), opcional', 0, 60, true]], cuenta: (q, s) => ({ kh: q.g * 10 / (q.baj * s.hileras / 100 * q.vr * q.per) * (1 - (q.pat || 0) / 100) }) },
    bandeja: { nombre: 'Con bandejas en el suelo', usa: [], campos: [['g', 'Gramos juntados, en total', 0.01, 100000], ['nb', 'Bandejas', 1, 200], ['m2', 'Superficie de cada bandeja (m²)', 0.01, 10]], cuenta: q => ({ kh: q.g * 10 / (q.nb * q.m2) }) },
    descarga: { nombre: 'Por lo que descarga y la velocidad', usa: ['vel'], campos: [['kg', 'Kilos descargados', 0.01, 10000], ['min', 'Minutos que tardó', 0.1, 600], ['ancho', 'Ancho de trabajo, de pasada a pasada (m)', 0.5, 60]], cuenta: (q, s) => ({ kh: q.kg / q.min * 600 / (q.ancho * s.vel) }) },
    kilos: { nombre: 'Por los kilos usados', usa: [], campos: [['kg', 'Kilos usados', 0.1, 1000000], ['ha', 'Hectáreas sembradas', 0.1, 5000]], cuenta: q => ({ kh: q.kg / q.ha }) }
  };
  const GRUPOS = { grano: ['surco', 'placa', 'motor', 'bolsas'], chorro: ['junta', 'rueda', 'kilos'], voleo: ['bandeja', 'descarga', 'kilos'] };
  const DE_LA_MAQUINA = { hileras: 'la distancia entre cuerpos', vel: 'la velocidad de avance' };
  function formas(cultivo, dosif){
    const c = cultivo || '', g = DOSIF[dosif] ? [DOSIF[dosif]] : /ma[ií]z|girasol/i.test(c) ? ['grano'] : /soja|sorgo|poroto|garbanzo/i.test(c) ? ['grano', 'chorro'] : /alfalfa|tr[eé]bol|pastura|melilotus|panic|moha/i.test(c) ? ['chorro', 'voleo'] : c ? ['chorro'] : ['grano', 'chorro', 'voleo'];
    return [...new Set(g.flatMap(x => GRUPOS[x]))];
  }

  // ---------- Lo que se ve de una siembra guardada ----------
  const ancho = s => s && s.dosif !== 'Al voleo' && s.cuerpos && s.hileras ? s.cuerpos * s.hileras / 100 : null;
  const maquina = s => !s ? '' : [s.dosif, s.cuerpos && n(s.cuerpos) + ' cuerpos' + (s.hileras ? ' a ' + n(s.hileras, 1) + ' cm' : ''), ancho(s) && n(ancho(s), 2) + ' m de ancho', s.vel && n(s.vel, 1) + ' km/h'].filter(Boolean).join(' · ');
  const como = s => s && s.calc && METODOS[s.calc.f] ? METODOS[s.calc.f].nombre.toLowerCase() : '';

  // ---------- Formulario ----------
  let num = null, puesto = null; // puesto: lo que escribió la cuenta en Densidad
  const cas = k => document.querySelector('#agForm [data-k="' + k + '"]:not([data-g="suelo"])');
  const sembradora = () => Object.fromEntries(['hileras', 'cuerpos', 'vel', 'pmg'].map(k => { const v = num(cas(k).value.trim() || '0', 1000); return [k, v > 0 ? v : 0]; }));
  const elegida = () => document.getElementById('ad_forma').value;
  function lista(f){
    const l = formas(cas('cultivo').value, cas('dosif').value); if(f && !l.includes(f)) l.push(f);
    document.getElementById('ad_forma').innerHTML = '<option value="">Ya la sé, la escribo abajo</option>' + l.map(k => '<option value="' + k + '"' + (k === f ? ' selected' : '') + '>' + METODOS[k].nombre + '</option>').join('');
  }
  function campos(q){
    const f = elegida(), uno = { nsur: 1, xag: 1 };
    document.getElementById('adCampos').innerHTML = !f ? '' : METODOS[f].campos.map(([k, t]) => '<div><label for="ad_' + k + '">' + t + '</label><input id="ad_' + k + '" data-d="' + k + '" inputmode="decimal" autocomplete="off" value="' + conComa(q && hay(q[k]) ? q[k] : uno[k]) + '"></div>').join('');
  }
  // Lee la forma elegida. Tira el texto de lo que falta o está mal.
  function leerForma(){
    const f = elegida(), m = METODOS[f], q = { f }, s = sembradora();
    m.campos.forEach(([k, t, a, b, libre]) => {
      const v = document.getElementById('ad_' + k).value.trim(); if(!v && libre) return; if(!v) throw 'Falta: ' + t.toLowerCase() + '.';
      const x = num(v, b); if(!(x >= a && x <= b)) throw 'Revisá "' + t + '": va de ' + n(a, 2) + ' a ' + n(b) + '.'; q[k] = x;
    });
    m.usa.forEach(k => { if(!s[k]) throw 'Falta, arriba, ' + DE_LA_MAQUINA[k] + '.'; });
    return { q, s, r: m.cuenta(q, s) };
  }
  // Lo que da una forma, en la medida que se guarda. s: hileras en cm
  function resultado(r, s){
    const sh = r.sh || (r.sm ? r.sm / (s.hileras / 100) * 10000 : 0), sm = r.sm || (sh && s.hileras ? sh / 10000 * s.hileras / 100 : 0);
    return { sh, sm, v: sh ? Math.round(sh) : Math.round(r.kh * 10) / 10, u: sh ? 'semillas/ha' : 'kg/ha' };
  }
  function cuenta(){
    const s = sembradora(), t = [], a = cas('dosif').value === 'Al voleo' ? null : ancho(s); let mal = '';
    if(elegida()) try {
      const { r } = leerForma(), { sh, sm, v, u } = resultado(r, s);
      t.push('<b>' + n(v, 1) + ' ' + u + '</b>');
      if(sm) t.push(n(sm, 1) + ' semillas por metro', 'una cada ' + n(100 / sm, 1) + ' cm');
      if(r.kh && s.pmg) t.push(n(r.kh * 100 / s.pmg) + ' semillas por m²');
      if(sh && s.pmg) t.push(n(sh * s.pmg / 1e6, 1) + ' kg/ha');
      cas('densidad').value = conComa(v); cas('unidad').value = u; puesto = v + u;
    } catch(e){ if(typeof e !== 'string') throw e; mal = e; }
    if(a) t.push(n(a, 2) + ' m de ancho de labor'); if(a && s.vel) t.push(n(a * s.vel / 10, 1) + ' ha por hora, sin contar paradas');
    document.getElementById('adDa').innerHTML = (mal ? '<span class="muted">' + mal + '</span>' + (t.length ? '<br>' : '') : '') + t.join(' · ');
  }
  function armar(s, aNumero){
    num = aNumero; puesto = null;
    cas('densidad').parentElement.insertAdjacentHTML('beforebegin', '<div class="ancho" id="agDensidad"><div class="ag-grilla" style="margin-top:0"><div class="ag-doble"><label for="ad_forma">Cómo se saca la densidad</label><select id="ad_forma" data-d="f"></select></div></div><div class="ag-grilla" id="adCampos"></div><p id="adDa" role="status" style="margin:10px 0 2px;font-size:14px"></p></div>');
    const q = s && s.calc; lista(q && q.f); campos(q);
    if(q && hay(s.densidad)) puesto = s.densidad + s.unidad;
    const mira = e => {
      if(!document.getElementById('agDensidad')) return;
      const k = e.target.dataset.k, d = e.target.dataset.d;
      if(d === 'f'){ campos(); if(elegida()) document.querySelector('#adCampos input').focus(); }
      else if(['cultivo', 'dosif'].includes(k)) lista(elegida());
      if(d || ['hileras', 'cuerpos', 'vel', 'pmg'].includes(k)) cuenta();
    };
    const f = document.getElementById('agForm'); f.oninput = mira; f.onchange = e => { if(e.target.tagName === 'SELECT') mira(e); };
    const antes = [cas('densidad').value, cas('unidad').value]; cuenta(); [cas('densidad').value, cas('unidad').value] = antes; // al abrir no se cambia lo guardado
  }
  // Para guardar: la forma y sus datos. null si se escribió la densidad a mano.
  function leer(r){
    if(!elegida()) return null;
    const { q } = leerForma();
    return r.densidad + r.unidad === puesto ? q : null;
  }
  return { DOSIF: Object.keys(DOSIF), METODOS, DE_LA_MAQUINA, formas, resultado, armar, leer, maquina, como };
})();

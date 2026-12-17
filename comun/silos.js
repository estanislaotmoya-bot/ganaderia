// ============================================================
// Silos: volumen con medidas fáciles de tomar a campo, y pinchazos del calador.
// Lo usa Forrajes. Los silos viejos (sin "medidas") se calculan como siempre.
// ============================================================
const GGSilos = (function(){
  const num = v => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
  const validos = l => (l || []).map(num).filter(v => v !== null && v > 0);
  const prom = l => { const v = validos(l); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };

  // Corte de la bolsa con su ancho máximo y su alto: círculo apoyado y achatado contra el piso.
  function areaAnchoAlto(ancho, alto){
    if(!(ancho > 0)) return 0;
    const r = ancho / 2;
    if(!(alto > 0) || alto >= ancho) return Math.PI * r * r;
    if(alto <= r) return Math.PI / 4 * ancho * alto;
    const f = Math.acos(1 - alto / r);
    return r * r * (f - Math.sin(f) * Math.cos(f));
  }
  // Corte de la bolsa con la cinta por encima (de piso a piso) y el ancho que apoya.
  function areaContorno(contorno, apoyo){
    const k = apoyo / contorno;
    if(!(k > 0 && k < 1)) return 0;
    let a = 1e-6, b = Math.PI;
    for(let i = 0; i < 60; i++){ const m = (a + b) / 2; if(Math.sin(m) / m > k) a = m; else b = m; }
    const r = contorno / (2 * a);
    return r * r * (a - Math.sin(a) * Math.cos(a));
  }

  function areaBolsa(s){
    const m = s.medidas;
    const porContorno = m ? areaContorno(num(m.contorno) || 0, num(m.apoyo) || 0) : 0;
    return porContorno || areaAnchoAlto(Number(s.diametroM) || 0, m ? Number(s.altoM) || 0 : 0);
  }

  function volumen(s){
    const m = s.medidas || {}, largo = Math.max(0, Number(s.largoRemM) || 0);
    if(num(m.volDron) > 0) return num(m.volDron) * (m.largoRef > 0 ? largo / m.largoRef : 1);
    if(s.tipoEstructura === 'Bolsa') return areaBolsa(s) * largo;
    const arriba = Number(s.anchoSupM) || 0, abajo = Number(s.anchoInfM) || 0, alto = Number(s.altoM) || 0;
    if(s.medidas && s.tipoEstructura !== 'Bunker / Trinchera'){
      // Torta y puente: piso, parte de arriba y alto. Lo consumido acorta igual el piso y la parte de arriba.
      const largoArriba = Math.min(largo, Math.max(0, (num(m.largoSup) ?? m.largoRef) - (m.largoRef - largo)));
      return alto / 6 * (largo * abajo + largoArriba * arriba + (largo + largoArriba) * (abajo + arriba));
    }
    // Búnker: paredes + copete redondeado por encima + rampa (la mitad).
    const corte = (arriba + abajo) / 2 * alto + 2 / 3 * arriba * (num(m.copete) || 0);
    return corte * (largo > 0 ? largo + (num(m.rampa) || 0) / 2 : 0);
  }

  // Avisos sobre las medidas cargadas.
  function aviso(s){
    const m = s.medidas || {};
    if(s.tipoEstructura === 'Bolsa'){
      if(num(m.contorno) > 0 && num(m.apoyo) >= num(m.contorno)) return 'El contorno por encima tiene que ser mayor que el ancho apoyado.';
      const c = areaContorno(num(m.contorno) || 0, num(m.apoyo) || 0), a = areaAnchoAlto(Number(s.diametroM) || 0, Number(s.altoM) || 0);
      if(c && a && Number(s.altoM) > 0){
        const dif = Math.round((a / c - 1) * 100);
        return Math.abs(dif) > 10 ? 'Las dos formas de medir la bolsa no coinciden (' + Math.abs(dif) + '% de diferencia). Conviene volver a medir. Se usa el contorno.' : 'Las dos formas de medir la bolsa coinciden. Se usa el contorno.';
      }
      if(!c && !(Number(s.altoM) > 0)) return 'Sin el alto, la bolsa se calcula redonda y puede dar de más.';
    } else if(s.tipoEstructura !== 'Bunker / Trinchera'){
      if(Number(s.anchoSupM) > Number(s.anchoInfM) && Number(s.anchoInfM) > 0) return 'El ancho de arriba es mayor que el del piso: revisá si están cambiados.';
      if(num(m.largoSup) > Number(s.largoRemM)) return 'El largo de arriba es mayor que el del piso: revisá si están cambiados.';
    }
    return '';
  }

  // Cada pinchazo: { lugar, profCm, pesoG, tempC }. El peso es el de lo recién calado (húmedo).
  function densidad(p, diamCm){
    const r = (Number(diamCm) || 0) / 200, v = Math.PI * r * r * (Number(p.profCm) || 0) / 100;
    return v > 0 && Number(p.pesoG) > 0 ? Number(p.pesoG) / 1000 / v : null;
  }

  // Sin medir: 148 kg MS/m³, promedio de más de 750 mediciones en tambos (Clemente 2009).
  // No vale para grano húmedo ni espiga, que son mucho más pesados.
  function densidadSinMedir(msPct){
    const ms = num(msPct);
    return !(ms > 0) || ms >= 50 ? 620 : Math.round(148 / (ms / 100));
  }

  function sumaPenn(ps){
    const v = ['sup', 'med', 'inf', 'fondo'].map(k => num((ps || {})[k]));
    return v.includes(null) ? null : v.reduce((a, b) => a + b, 0);
  }

  // Cada medición del silo con su referencia, qué describe la bibliografía y de quién es. No dice qué hacer.
  // La pantalla solo nombra lo que quedó afuera; el detalle va en el informe.
  // Manual 2.3, 2.4 y 2.7. Penn State: malla de 4 mm, silaje de maíz (Penn State Extension 2025, p. 3).
  function mediciones(s){
    const l = [], n1 = v => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 1 });
    const poner = (que, medido, referencia, fuera, efecto, autor) => l.push({ que, medido, referencia, fuera: !!fuera, efecto: fuera ? efecto : '', autor });
    const nom = s.alimentoNombre || '', grano = /erlage|h[uú]medo|espiga/i.test(nom), maiz = /ma[ií]z/i.test(nom) && !grano;
    const ps = s.pennState || {}, ms = num(s.msPct), ph = num(s.ph), t = num(s.tempC), amb = num(s.tempAmbC), av = num(s.avanceCmDia);
    [['sup', 'más de 19 mm', 3, 8, 'Poca fibra larga', 'Muchos trozos largos: compacta peor y los animales eligen más en el comedero'],
     ['med', '8 a 19 mm', 45, 65, '', ''],
     ['inf', '4 a 8 mm', 20, 30, '', ''],
     ['fondo', 'fondo', 0, 10, '', 'Mucho picado fino: aporta menos fibra que haga rumiar']
    ].forEach(([k, txt, min, max, bajo, alto]) => {
      const v = num(ps[k]);
      if(v !== null) poner('Penn State, ' + txt, n1(v) + ' %', maiz ? (min ? min + ' a ' + max : 'hasta ' + max) + ' %' : '', maiz && (v < min || v > max), v < min ? bajo : alto, maiz ? 'Penn State Extension 2025, malla de 4 mm' : '');
    });
    if(ph !== null) poner('pH', n1(ph), maiz ? 'cerca de 4, hasta 4,5' : '', maiz && ph > 4.5, 'Suele indicar mala fermentación o entrada de aire', maiz ? 'Gingins 2016' : '');
    const msMedida = (s.muestras || []).some(m => num(m.pesoFrescoG) > 0 && num(m.pesoSecoG) > 0) || s.calOrigen !== 'tabla';
    if(ms > 0 && msMedida) poner('Materia seca', n1(ms) + ' %', maiz ? '30 a 40 %' : '', maiz && (ms < 30 || ms > 40), ms < 30 ? 'Muy húmedo: pierde jugos y puede fermentar mal' : 'Muy seco: cuesta más compactarlo y se calienta más', maiz ? 'Gingins 2016' : '');
    const d = Math.round((Number(s.densTcM3) || 0) * (ms || 0) / 100);
    if(d > 0) poner('Densidad', n1(d) + ' kg MS/m³, ' + (s.densMedida ? 'medida con calador' : 'sin medir, estimada'), s.densMedida && !grano ? '225 kg MS/m³ o más' : '', s.densMedida && !grano && d < 225,
      'Queda más aire y se pierde más materia seca', s.densMedida && !grano ? 'Clemente 2009' : s.densAuto && ms < 50 ? 'Promedio de tambos, Clemente 2009' : '');
    if(t !== null) poner('Temperatura', n1(t) + ' °C' + (amb !== null ? ', ' + n1(t - amb) + ' °C sobre el ambiente' : ''), amb !== null ? 'menos de 10 °C sobre el ambiente' : '', amb !== null && t - amb >= 10, 'Cada 10 °C equivalen a cerca de 1 % de materia seca perdida por día', amb !== null ? 'Cattani' : '');
    if(av > 0) poner('Avance del frente', n1(av) + ' cm/día', grano ? '' : '15 a 30 con frío, 45 con calor', !grano && av < 15, 'El frente queda más tiempo al aire', grano ? '' : 'Bolsen 2002, en Abdelhadi 2005');
    return l;
  }
  // Para la pantalla: solo los nombres de lo que quedó fuera de referencia.
  const fuera = s => [...new Set(mediciones(s).filter(x => x.fuera).map(x => x.que.split(',')[0]))].join(', ');
  return { num, prom, areaAnchoAlto, areaContorno, volumen, aviso, densidad, densidadSinMedir, sumaPenn, mediciones, fuera };
})();

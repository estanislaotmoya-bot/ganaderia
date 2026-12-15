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
  return { num, prom, areaAnchoAlto, areaContorno, volumen, aviso, densidad };
})();

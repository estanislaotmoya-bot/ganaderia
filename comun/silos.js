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

  // Bolsa de fábrica: el contorno es el de la bolsa (π × diámetro). Con el alto medido,
  // el corte se toma como una elipse aplastada de ese mismo contorno; sin alto, redonda.
  function areaFabrica(diam, alto){
    if(!(diam > 0)) return 0;
    if(!(alto > 0) || alto >= diam) return Math.PI * diam * diam / 4;
    const P = Math.PI * diam, b = alto / 2;
    const per = a => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    let lo = b, hi = P / 2;
    for(let i = 0; i < 60; i++){ const m = (lo + hi) / 2; if(per(m) < P) lo = m; else hi = m; }
    return Math.PI * lo * b;
  }

  function areaBolsa(s){
    const m = s.medidas;
    const porContorno = m ? areaContorno(num(m.contorno) || 0, num(m.apoyo) || 0) : 0;
    if(porContorno) return porContorno;
    if(m && num(m.diamFab) > 0) return areaFabrica(num(m.diamFab), Number(s.altoM) || 0);
    return areaAnchoAlto(Number(s.diametroM) || 0, m ? Number(s.altoM) || 0 : 0);
  }

  // Cortes de puente o torta: a cuántos metros del frente y las alturas medidas ahí.
  const cortesValidos = m => ((m || {}).cortes || []).filter(c => num(c.cen) !== null || num(c.izq) !== null || num(c.der) !== null)
    .map(c => ({ d: Math.max(0, num(c.d) || 0), izq: num(c.izq), cen: num(c.cen), der: num(c.der) })).sort((a, b) => a.d - b.d);
  function areaCorte(c, tipo, abajo, arriba){
    if(tipo === 'Puente / Torta' && c.izq === null && c.der === null){
      // Torta: los costados bajan en rampa hasta el piso
      const cen = c.cen || 0;
      return arriba > 0 ? (abajo + Math.min(arriba, abajo)) / 2 * cen : abajo * cen / 2;
    }
    const cen = c.cen ?? ((c.izq || 0) + (c.der || 0)) / 2, izq = c.izq ?? cen, der = c.der ?? cen;
    return abajo / 4 * (izq + 2 * cen + der);
  }
  function volumenCortes(s){
    const m = s.medidas || {}, cs = cortesValidos(m), largo = Math.max(0, Number(s.largoRemM) || 0), abajo = Number(s.anchoInfM) || 0;
    if(!cs.length || !(largo > 0) || !(abajo > 0)) return 0;
    const p = cs.filter(c => c.d <= largo).map(c => ({ d: c.d, a: areaCorte(c, s.tipoEstructura, abajo, Number(s.anchoSupM) || 0) }));
    if(!p.length) return 0;
    let v = p[0].a * p[0].d + p[p.length - 1].a * (largo - p[p.length - 1].d);
    for(let i = 1; i < p.length; i++) v += (p[i].a + p[i - 1].a) / 2 * (p[i].d - p[i - 1].d);
    const forma = num(m.formaPiso);
    return v * (forma > 0.3 && forma <= 1 ? forma : 1);
  }
  // Alturas de torta o puente como se miden a campo:
  //  laterales: [{ lado: 'izq'|'der', d (m desde el frente), medio (alto a mitad de la rampa), max (alto del lomo) }]
  //  frente: { cen (alto en el centro), puntos: [{ lado, x (m desde el centro), h }] }
  // Cada lado se calcula por separado: del borde del piso (alto 0) al lomo, que se toma en el centro del ancho.
  // Si un lado no tiene mediciones, se toma igual al otro.
  function seccionesValidas(m){
    m = m || {};
    const lat = (m.laterales || []).map(l => ({ lado: l.lado === 'der' ? 'der' : 'izq', d: Math.max(0, num(l.d) || 0), medio: num(l.medio), max: num(l.max) }))
      .filter(l => l.max !== null || l.medio !== null);
    const f = m.frente || {}, cen = num(f.cen);
    const pts = (f.puntos || []).map(p => ({ lado: p.lado === 'der' ? 'der' : 'izq', x: num(p.x), h: num(p.h) })).filter(p => p.x !== null && p.x > 0 && p.h !== null);
    return { lat, frente: cen !== null ? { cen, puntos: pts } : null };
  }
  const usaSecciones = s => { if(s.tipoEstructura === 'Bolsa' || s.tipoEstructura === 'Bunker / Trinchera') return false; const v = seccionesValidas(s.medidas); return v.lat.length > 0 || !!v.frente; };
  // ---- Silo armado como un terreno: puntos medidos unidos por triángulos ----
  // Ejes: u = metros desde el frente, w = metros desde el eje (negativo = izquierda, mirando el silo desde el frente).
  // Borde del piso (contorno del satélite, o rectángulo largo × ancho): alto 0, salvo la cara frontal, que lleva sus alturas.
  // Laterales: el alto a mitad de la rampa va a mitad de camino entre el borde y el eje; el alto máximo, sobre el eje (el lomo).
  function dentro(p, poly){
    let c = false;
    for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      const a = poly[i], b = poly[j];
      if((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  // Ancho hasta el borde, de un lado, a cierta distancia del frente
  function bordeEn(poly, u, lado){
    let r = null;
    for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      const a = poly[i], b = poly[j];
      if((a[0] - u) * (b[0] - u) > 0 || a[0] === b[0]) continue;
      const w = a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]);
      if(lado === 'izq' ? w < 0 && (r === null || w < r) : w > 0 && (r === null || w > r)) r = w;
    }
    return r === null ? null : Math.abs(r);
  }
  // Triangulación de Delaunay (Bowyer-Watson). pts: [[x, y], ...] -> triángulos como índices.
  function delaunay(pts){
    const n = pts.length; if(n < 3) return [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(p => { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); });
    const d = Math.max(maxX - minX, maxY - minY) * 20 + 1, cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const P = pts.concat([[cx - d, cy - d], [cx + d, cy - d], [cx, cy + d]]);
    const circ = (a, b, c) => { const A = P[a], B = P[b], C = P[c], D = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
      if(Math.abs(D) < 1e-12) return { x: 0, y: 0, r2: Infinity };
      const a2 = A[0] * A[0] + A[1] * A[1], b2 = B[0] * B[0] + B[1] * B[1], c2 = C[0] * C[0] + C[1] * C[1];
      const x = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / D, y = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / D;
      return { x, y, r2: (A[0] - x) ** 2 + (A[1] - y) ** 2 }; };
    let tris = [{ v: [n, n + 1, n + 2], c: circ(n, n + 1, n + 2) }];
    for(let i = 0; i < n; i++){
      const p = P[i], malos = [], quedan = [];
      tris.forEach(t => ((p[0] - t.c.x) ** 2 + (p[1] - t.c.y) ** 2 < t.c.r2 ? malos : quedan).push(t));
      const bordes = new Map();
      malos.forEach(t => [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const e = [t.v[a], t.v[b]], k = Math.min(...e) + ',' + Math.max(...e);
        bordes.has(k) ? bordes.set(k, null) : bordes.set(k, e); }));
      bordes.forEach(e => { if(e) quedan.push({ v: [e[0], e[1], i], c: circ(e[0], e[1], i) }); });
      tris = quedan;
    }
    return tris.filter(t => t.v.every(k => k < n)).map(t => t.v);
  }
  // Silo armado en carriles a lo largo (torta o puente).
  // Cada carril va a una proporción fija del ancho: 0 = centro (lomo), 1 = borde del piso. El ancho de cada lado
  // sale del contorno del satélite (o del rectángulo largo × ancho) a cada distancia del frente.
  // Carriles: los puntos de la cara frontal, la mitad de la rampa (0,5) y el centro. Así cada altura del frente
  // se une con el mismo nivel en las mediciones laterales. Al final del contorno todo baja a 0.
  function superficie(s){
    if(!usaSecciones(s)) return null;
    const m = s.medidas || {}, v = seccionesValidas(m), L = Math.max(0, Number(s.largoRemM) || 0), W = Number(s.anchoInfM) || 0;
    if(!(L > 0) || !(W > 0)) return null;
    let poly = Array.isArray(m.piso) && m.piso.length >= 3 ? m.piso.map(p => [Number(p[0]), Number(p[1])]) : null;
    if(poly){ const Lp = Math.max(...poly.map(p => p[0])) - Math.min(...poly.map(p => p[0])), u0 = Math.min(...poly.map(p => p[0]));
      poly = poly.map(p => [(p[0] - u0) * (Lp > 0 ? L / Lp : 1), p[1]]); }
    else poly = [[0, -W / 2], [L, -W / 2], [L, W / 2], [0, W / 2]];
    // Medio ancho de cada lado a la distancia u (si en esa punta no hay borde, el más cercano)
    const anchoLado = (u, lado) => { for(let e = 0; e <= L; e += 0.25){ for(const x of [u + e, u - e]){ if(x < 0.02 || x > L - 0.02) continue; const b = bordeEn(poly, x, lado); if(b !== null) return b; } } return W / 2; };
    const lados = ['izq', 'der'];
    const hwF = { izq: anchoLado(0.02, 'izq'), der: anchoLado(0.02, 'der') };
    // Perfil de la cara frontal por lado: [proporción, alto]
    const perfilF = {};
    lados.forEach(l => {
      if(!v.frente){ perfilF[l] = null; return; }
      const p = [[0, v.frente.cen], [1, 0]].concat(v.frente.puntos.filter(x => x.lado === l && x.x < hwF[l]).map(x => [x.x / hwF[l], x.h]));
      perfilF[l] = p.sort((a, b) => a[0] - b[0]);
    });
    const enPerfil = (p, t) => { for(let i = 1; i < p.length; i++) if(t <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / ((p[i][0] - p[i - 1][0]) || 1); return p[p.length - 1][1]; };
    const perfilLat = l => { const max = l.max ?? l.medio * 2, medio = l.medio ?? max / 2; return [[0, max], [0.5, medio], [1, 0]]; };
    // Alto de un carril en una medición lateral: con la forma de la cara frontal (abombada) ajustada para pasar
    // justo por el alto máximo y el de mitad de rampa medidos. Sin cara frontal, en línea recta entre ellos.
    const altoLat = (x, l, t) => {
      const pf = perfilF[l] || perfilF[l === 'izq' ? 'der' : 'izq'];
      if(!pf) return enPerfil(perfilLat(x), t);
      const f0 = enPerfil(pf, 0), f5 = enPerfil(pf, 0.5);
      let r0 = x.max !== null && f0 > 0 ? x.max / f0 : null, r5 = x.medio !== null && f5 > 0 ? x.medio / f5 : null;
      if(r0 === null) r0 = r5; if(r5 === null) r5 = r0;
      if(r0 === null) return enPerfil(perfilLat(x), t);
      return enPerfil(pf, t) * (t <= 0.5 ? r0 + (r5 - r0) * t / 0.5 : r5);
    };
    // Carriles de cada lado
    const carr = {};
    const tt = new Set([0, 0.5, 1]); lados.forEach(l => (perfilF[l] || []).forEach(p => tt.add(Math.round(p[0] * 1000) / 1000)));
    for(let t = 0.1; t < 1; t += 0.1) tt.add(Math.round(t * 1000) / 1000); // carriles intermedios para seguir la panza
    lados.forEach(l => { carr[l] = [...tt].sort((a, b) => a - b); });
    // Alto de un carril a lo largo: se une el frente, cada medición lateral del lado (el centro, con los dos lados) y el 0 del final
    const serie = (l, t) => {
      const p = [];
      if(perfilF[l]) p.push([0, enPerfil(perfilF[l], t)]);
      v.lat.filter(x => x.d <= L && (t === 0 || x.lado === l)).forEach(x => p.push([x.d, altoLat(x, l, t)]));
      if(p.length === (perfilF[l] ? 1 : 0)) v.lat.filter(x => x.d <= L).forEach(x => p.push([x.d, altoLat(x, l, t)])); // lado sin mediciones: igual al otro
      p.push([L, 0]);
      p.sort((a, b) => a[0] - b[0]);
      // Mediciones a la misma distancia: promedio
      const q = []; p.forEach(x => { const k = q.find(y => Math.abs(y[0] - x[0]) < 1e-6); if(k){ k[1] = (k[1] * k[2] + x[1]) / (k[2] + 1); k[2]++; } else q.push([x[0], x[1], 1]); });
      return u => { if(u <= q[0][0]) return q[0][1]; for(let i = 1; i < q.length; i++) if(u <= q[i][0]) return q[i - 1][1] + (q[i][1] - q[i - 1][1]) * (u - q[i - 1][0]) / ((q[i][0] - q[i - 1][0]) || 1); return 0; };
    };
    const altoCarril = {}; lados.forEach(l => { altoCarril[l] = carr[l].map(t => t === 1 ? () => 0 : serie(l, t)); });
    // Estaciones a lo largo: frente, cada medición, cada 2 m y el final
    const U = new Set([0, L]); v.lat.forEach(x => { if(x.d <= L) U.add(x.d); });
    for(let u = 2; u < L; u += 2) U.add(Math.round(u * 100) / 100);
    const est = [...U].sort((a, b) => a - b);
    const caras = []; let vol = 0;
    const vert = (u, l, i) => { const t = carr[l][i], hw = anchoLado(Math.min(Math.max(u, 0.02), L - 0.02), l); return [u, (l === 'izq' ? -1 : 1) * t * hw, altoCarril[l][i](u)]; };
    const tri = (a, b, c) => { const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; vol += area * (a[2] + b[2] + c[2]) / 3; caras.push([a, b, c]); };
    for(let k = 1; k < est.length; k++){
      const u0 = est[k - 1], u1 = est[k];
      lados.forEach(l => { for(let i = 1; i < carr[l].length; i++){
        const a = vert(u0, l, i - 1), b = vert(u0, l, i), c = vert(u1, l, i), d = vert(u1, l, i - 1);
        if(k === est.length - 1){ c[2] = 0; d[2] = 0; }
        tri(a, b, c); tri(a, c, d);
      } });
    }
    // Puntos medidos, para marcarlos
    const medidos = [];
    if(v.frente){ medidos.push([0, 0, v.frente.cen]); v.frente.puntos.forEach(p => { if(p.x < hwF[p.lado]) medidos.push([0, (p.lado === 'izq' ? -1 : 1) * p.x, p.h]); }); }
    v.lat.filter(x => x.d <= L).forEach(x => { const sg = x.lado === 'izq' ? -1 : 1, hw = anchoLado(Math.min(Math.max(x.d, 0.02), L - 0.02), x.lado);
      if(x.medio !== null) medidos.push([x.d, sg * hw / 2, x.medio]);
      if(x.max !== null) medidos.push([x.d, 0, x.max]); });
    return { L, W, caras, vol, medidos, piso: poly };
  }
  function volumenSecciones(s){ const f = superficie(s); return f ? f.vol : 0; }
  // ---- Torta o puente medido con cinta por encima (método de cortes) ----
  // Cada corte: { d (m desde el frente), cinta (de piso a piso, por encima), piso (ancho en el piso; vacío = del contorno),
  //               ang (grados de la rampa), forma: 'plana' | 'redonda' }.
  // Plana con ángulo: dos rampas con ese ángulo y arriba plano (trapecio, como lo modelan Nebraska y Penn State).
  //   cinta = arriba + 2 rampas; piso = arriba + 2 rampas × cos(ángulo).
  // Redonda, o plana sin ángulo: arco de esa cinta sobre ese piso (la mayor área posible: puede dar de más).
  function contornoPiso(s){
    const m = s.medidas || {}, L = Math.max(0, Number(s.largoRemM) || 0), W = Number(s.anchoInfM) || 0;
    let poly = Array.isArray(m.piso) && m.piso.length >= 3 ? m.piso.map(p => [Number(p[0]), Number(p[1])]) : null;
    if(poly){ const Lp = Math.max(...poly.map(p => p[0])) - Math.min(...poly.map(p => p[0])), u0 = Math.min(...poly.map(p => p[0]));
      poly = poly.map(p => [(p[0] - u0) * (Lp > 0 ? L / Lp : 1), p[1]]); }
    else if(L > 0 && W > 0) poly = [[0, -W / 2], [L, -W / 2], [L, W / 2], [0, W / 2]];
    return poly;
  }
  // Ancho del contorno a esa distancia del frente. Como el borde marcado casi nunca es derecho (una esquina queda
  // más adelante), se toma el mayor ancho en los 2 m siguientes.
  const anchoContorno = (poly, u, L) => { if(!poly) return null;
    let mejor = null;
    for(let x = Math.max(0.02, u); x <= Math.min(L - 0.02, u + 2); x += 0.1){
      const a = bordeEn(poly, x, 'izq'), b = bordeEn(poly, x, 'der'); if(a !== null && b !== null && (mejor === null || a + b > mejor)) mejor = a + b; }
    if(mejor !== null) return mejor;
    for(let e = 0; e <= L; e += 0.25) for(const x of [u + e, u - e]){ if(x < 0.02 || x > L - 0.02) continue;
      const a = bordeEn(poly, x, 'izq'), b = bordeEn(poly, x, 'der'); if(a !== null && b !== null) return a + b; }
    return null; };
  const cintasValidas = m => ((m || {}).cintas || []).map(c => ({ d: Math.max(0, num(c.d) || 0), cinta: num(c.cinta), piso: num(c.piso), ang: num(c.ang), forma: c.forma === 'redonda' ? 'redonda' : 'plana' }))
    .filter(c => c.cinta > 0).sort((a, b) => a.d - b.d);
  const usaCintas = s => s.tipoEstructura === 'Puente / Torta' && cintasValidas(s.medidas).length > 0;
  // Resuelve un corte: área, alto, ancho de arriba y si es estimado
  function resolverCorte(c, piso){
    const P = c.cinta, B = piso;
    if(!(P > 0) || !(B > 0) || P <= B) return { area: 0, alto: 0, arriba: 0, error: !(B > 0) ? 'falta el ancho del piso' : 'la cinta por encima tiene que ser mayor que el ancho del piso' };
    if(c.forma === 'plana' && c.ang > 0 && c.ang < 80){
      const a = c.ang * Math.PI / 180, ramp = (P - B) / (2 * (1 - Math.cos(a))), arriba = P - 2 * ramp;
      if(arriba >= 0){ const alto = ramp * Math.sin(a); return { area: (B + arriba) / 2 * alto, alto, arriba, ramp, tipo: 'plana' }; }
      // La cinta no alcanza para una parte plana con ese ángulo: queda en punta
      const ramp2 = P / 2, alto = Math.sqrt(Math.max(0, ramp2 * ramp2 - B * B / 4));
      return { area: B * alto / 2, alto, arriba: 0, ramp: ramp2, tipo: 'punta', aviso: 'con ese ángulo no queda parte plana: se toma en punta' };
    }
    // Arco de la cinta sobre el piso
    const area = areaContorno(P, B);
    let lo = 1e-6, hi = Math.PI; for(let i = 0; i < 60; i++){ const m = (lo + hi) / 2; if(Math.sin(m) / m > B / P) lo = m; else hi = m; }
    const r = P / (2 * lo), alto = r * (1 - Math.cos(lo));
    return { area, alto, arriba: 0, tipo: 'redonda', r, mitadAng: lo, estimado: c.forma === 'plana' };
  }
  function cortesCinta(s){
    const L = Math.max(0, Number(s.largoRemM) || 0), poly = contornoPiso(s), W = Number(s.anchoInfM) || 0;
    return cintasValidas(s.medidas).filter(c => c.d <= L).map(c => {
      const piso = c.piso > 0 ? c.piso : (anchoContorno(poly, c.d, L) ?? W);
      return { ...c, pisoUsado: piso, pisoDelContorno: !(c.piso > 0), ...resolverCorte(c, piso) };
    });
  }
  // Volumen: se promedian las áreas de cortes vecinos (método de las secciones); antes del primero, igual al primero
  // (el frente es una cara cortada); después del último, baja hasta 0 donde termina el contorno.
  function volumenCintas(s){
    const L = Math.max(0, Number(s.largoRemM) || 0), cs = cortesCinta(s).filter(c => c.area > 0);
    if(!cs.length || !(L > 0)) return 0;
    let v = cs[0].area * cs[0].d;
    for(let i = 1; i < cs.length; i++) v += (cs[i].area + cs[i - 1].area) / 2 * (cs[i].d - cs[i - 1].d);
    // Del último corte al fondo: sigue igual hasta la rampa del fondo, que tiene la misma pendiente que las de los costados
    const ult = cs[cs.length - 1], resto = L - ult.d, rampa = Math.min(resto, rampaFondoCorte(ult));
    return v + ult.area * (resto - rampa) + ult.area / 2 * rampa;
  }
  const rampaFondoCorte = c => Math.max(0, (c.pisoUsado - (c.arriba || 0)) / 2);
  // Perfil de un corte para dibujar: [proporción del ancho de -1 a 1, alto], con 21 puntos
  function perfilCorte(c){
    const p = [];
    for(let i = 0; i <= 20; i++){
      const t = -1 + i / 10, x = Math.abs(t) * c.pisoUsado / 2;
      let h = 0;
      if(c.tipo === 'redonda'){ const yc = c.r * Math.cos(c.mitadAng); h = Math.max(0, Math.sqrt(Math.max(0, c.r * c.r - x * x)) - yc); }
      else { const bordeArriba = c.arriba / 2, horiz = c.pisoUsado / 2 - bordeArriba; h = x <= bordeArriba ? c.alto : horiz > 0 ? c.alto * (c.pisoUsado / 2 - x) / horiz : 0; }
      p.push([t, h]);
    }
    return p;
  }
  function forma3dCintas(s){
    const L = Math.max(0, Number(s.largoRemM) || 0), W = Number(s.anchoInfM) || 0, poly = contornoPiso(s), cs = cortesCinta(s).filter(c => c.area > 0);
    if(!cs.length || !(L > 0)) return null;
    // Estaciones: frente (igual al primer corte), cada corte, y el final en 0
    const est = [];
    if(cs[0].d > 0) est.push({ u: 0, c: cs[0] });
    cs.forEach(c => est.push({ u: c.d, c }));
    const anchoEn = u => anchoContorno(poly, u, L) ?? W;
    const centroEn = u => { if(!poly) return 0; const a = bordeEn(poly, Math.min(Math.max(u, 0.02), L - 0.02), 'izq'), b = bordeEn(poly, Math.min(Math.max(u, 0.02), L - 0.02), 'der'); return a !== null && b !== null ? (b - a) / 2 : 0; };
    const fila = (u, c, factor) => { const per = perfilCorte(c), an = anchoEn(u), cen = centroEn(u);
      return per.map(([t, h]) => [u, cen + t * an / 2, h * factor]); };
    const filas = est.map(e => ({ u: e.u, p: fila(e.u, e.c, 1), medido: e.u === e.c.d }));
    // Del último corte al final del contorno: la forma baja hasta 0
    const ult = cs[cs.length - 1];
    const rampa = Math.min(L - ult.d, rampaFondoCorte(ult)), ini = L - rampa;
    if(ini > ult.d + 0.01) filas.push({ u: ini, p: fila(ini, ult, 1), medido: false });
    for(let k = 1; k <= 4; k++){ const u = ini + rampa * k / 4; if(u > ult.d + 0.01) filas.push({ u, p: fila(u, ult, 1 - k / 4), medido: false }); }
    const caras = [];
    for(let i = 1; i < filas.length; i++){ const A = filas[i - 1].p, B = filas[i].p;
      for(let j = 1; j < A.length; j++){ caras.push([A[j - 1], A[j], B[j]]); caras.push([A[j - 1], B[j], B[j - 1]]); } }
    // Marcas: la cima de cada corte medido
    const medidos = filas.filter(f => f.medido).map(f => f.p[10]);
    return { L, W, caras, medidos, cortes: filas.filter(f => f.medido).map(f => f.p), piso: poly };
  }
  const forma3d = s => usaCintas(s) ? forma3dCintas(s) : superficie(s);
  // ---- Método sencillo (vigente): área del piso × altura promedio de una cara (Vita Plus, Penn State) ----
  // Alturas tomadas de un borde al otro de la cara, a distancias parejas; los bordes del piso cuentan como 0.
  // Área del piso: la del contorno del satélite (ajustada al largo que queda) o largo × ancho.
  const alturasCara = m => ((m || {}).alturasCara || []).map(num).filter(h => h !== null && h >= 0);
  const usaCara = s => s.tipoEstructura === "Puente / Torta" && alturasCara(s.medidas).some(h => h > 0);
  const altoMedioCara = m => { const h = alturasCara(m); return h.length ? h.reduce((a, b) => a + b, 0) / (h.length + 1) : 0; };
  function areaPiso(s){
    const m = s.medidas || {}, L = Math.max(0, Number(s.largoRemM) || 0), W = Number(s.anchoInfM) || 0, mp = m.mapa;
    if(mp && mp.area > 0 && mp.largo > 0) return mp.area * L / mp.largo;
    return L * W;
  }
  const volumenCara = s => areaPiso(s) * altoMedioCara(s.medidas);
  const usaCortes = s => !usaSecciones(s) && s.tipoEstructura !== 'Bolsa' && s.tipoEstructura !== 'Bunker / Trinchera' && cortesValidos(s.medidas).length > 0;

  function volumen(s){
    const m = s.medidas || {}, largo = Math.max(0, Number(s.largoRemM) || 0);
    if(num(m.volDron) > 0) return num(m.volDron) * (m.largoRef > 0 ? largo / m.largoRef : 1);
    if(s.tipoEstructura === 'Bolsa') return areaBolsa(s) * largo;
    if(usaCara(s)) return volumenCara(s);
    if(usaCintas(s)) return volumenCintas(s);
    if(usaSecciones(s)) return volumenSecciones(s);
    if(usaCortes(s)) return volumenCortes(s);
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
      if(!c && !(Number(s.altoM) > 0)) return 'Sin el alto, la bolsa se calcula redonda y puede dar de más (estimado).';
    } else if(usaCara(s)){
      const f1 = v => v.toLocaleString("es-AR", { maximumFractionDigits: 2 });
      return "Altura promedio de la cara: " + f1(altoMedioCara(m)) + " m (bordes en 0). Área del piso: " + f1(areaPiso(s)) + " m²" + (m.mapa && m.mapa.area > 0 ? ", del satélite." : ", largo × ancho.");
    } else if(usaCintas(s)){
      const cs = cortesCinta(s), mal = cs.find(c => c.error), est = cs.filter(c => c.estimado).length, f1 = v => v.toLocaleString("es-AR", { maximumFractionDigits: 2 });
      if(mal) return "Corte a " + f1(mal.d) + " m: " + mal.error + ".";
      return "Altura que da cada corte: " + cs.map(c => f1(c.alto) + " m").join(", ") + "." + (cs.length === 1 ? " Un solo corte: se toma esa forma en todo el largo (estimado)." : "") + (est ? " " + est + " corte(s) sin ángulo de la rampa: se toma la forma redondeada, la mayor área posible; puede dar de más (estimado)." : "");
    } else if(usaSecciones(s)){
      const v = seccionesValidas(m), n = v.lat.length + (v.frente ? 1 : 0);
      if(!(Number(s.anchoInfM) > 0)) return 'Para usar las alturas falta el ancho en el piso.';
      if(v.lat.some(l => l.d > Number(s.largoRemM))) return 'Hay mediciones laterales más lejos del frente que el largo que queda: no se usan.';
      return n === 1 ? 'Una sola medición de alturas: se toma esa forma en todo el largo (estimado). Con más mediciones, más precisión.'
        : 'Calculado con ' + n + ' mediciones de alturas (' + (v.frente ? 'cara frontal y ' : '') + v.lat.length + ' laterales).';
    } else if(usaCortes(s)){
      const cs = cortesValidos(m);
      if(!(Number(s.anchoInfM) > 0)) return 'Para usar los cortes falta el ancho en el piso.';
      if(cs.some(c => c.d > Number(s.largoRemM))) return 'Hay cortes más lejos del frente que el largo que queda: no se usan.';
      return cs.length === 1 ? 'Un solo corte: se toma esa forma en todo el largo (estimado). Con más cortes, más precisión.'
        : 'Calculado con ' + cs.length + ' cortes a lo largo del silo.';
    } else if(s.tipoEstructura !== 'Bunker / Trinchera'){
      if(Number(s.anchoSupM) > Number(s.anchoInfM) && Number(s.anchoInfM) > 0) return 'El ancho de arriba es mayor que el del piso: revisá si están cambiados.';
      if(num(m.largoSup) > Number(s.largoRemM)) return 'El largo de arriba es mayor que el del piso: revisá si están cambiados.';
    }
    return '';
  }

  // Materia seca de un pinchazo: peso seco sobre peso fresco de lo calado.
  const msPinchazo = p => Number(p.pesoG) > 0 && Number(p.pesoSecoG) > 0 && Number(p.pesoSecoG) < Number(p.pesoG) ? Number(p.pesoSecoG) / Number(p.pesoG) * 100 : null;
  // Cada pinchazo: { lugar, profCm, pesoG, pesoSecoG, tempC }. El peso es el de lo recién calado (húmedo).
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
  // Manual 2.3, 2.4 y 2.7.
  function mediciones(s){
    const l = [], n1 = v => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 1 });
    const poner = (que, medido, referencia, fuera, efecto, autor) => l.push({ que, medido, referencia, fuera: !!fuera, efecto: fuera ? efecto : '', autor });
    const nom = s.alimentoNombre || '', grano = /erlage|h[uú]medo|espiga/i.test(nom), maiz = /ma[ií]z/i.test(nom) && !grano;
    // El tamiz (Penn State) se hace solo a la ración entregada, en Nutrición: no al silo
    const ms = num(s.msPct), ph = num(s.ph), t = num(s.tempC), amb = num(s.tempAmbC), av = num(s.avanceCmDia);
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
  return { num, prom, areaAnchoAlto, areaContorno, areaFabrica, cortesValidos, usaCortes, seccionesValidas, usaSecciones, forma3d, usaCintas, cortesCinta, usaCara, altoMedioCara, areaPiso, msPinchazo, volumen, aviso, densidad, densidadSinMedir, sumaPenn, mediciones, fuera };
})();

// ============================================================
// Celular: guía con el GPS hasta los puntos marcados en la notebook. Anda sin señal: el contorno del lote y los sectores vienen en el archivo.
// - mapa(): el lote dibujado, con el norte arriba. No usa foto satelital.
// - seguir(): lee el GPS mientras la pantalla que lo pidió está a la vista.
// - abrir(): pantalla vGuia, con la flecha y los metros que faltan. Al tocar "Medir acá" avisa a celular-pantalla.js.
// Usa lo de campo-celular.html ($, Atras).
// ============================================================
const GGGuia = (function(){
  const RAD = Math.PI / 180, LADO = 320, BORDE = 16, VIEJA = 15000; // VIEJA: milisegundos hasta que una lectura del GPS ya no sirve
  const metros = GGCelular.metros;
  const rumbo = (a, b) => { const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD), x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD); return (Math.atan2(y, x) / RAD + 360) % 360; };
  const HACIA = ['norte', 'noreste', 'este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste'], hacia = g => HACIA[Math.round(g / 45) % 8];
  const lejos = d => d >= 1000 ? (d / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' km' : Math.round(d) + ' m';

  // ---------- Dibujo del lote ----------
  // De latitud y longitud al dibujo, con todo el lote y todos los puntos adentro
  function escala(borde, marcas){
    const t = (borde || []).concat(marcas), la = t.map(p => p[0]), lo = t.map(p => p[1]), k = Math.cos((Math.max(...la) + Math.min(...la)) / 2 * RAD);
    const x0 = Math.min(...lo), y1 = Math.max(...la), an = Math.max((Math.max(...lo) - x0) * k, 2e-4), al = Math.max(y1 - Math.min(...la), 2e-4), f = (LADO - BORDE * 2) / Math.max(an, al * .8);
    return { w: Math.max(an * f, 120) + BORDE * 2, h: Math.max(al * f, 90) + BORDE * 2, xy: p => [BORDE + (p[1] - x0) * k * f, BORDE + (y1 - p[0]) * f] };
  }
  // Los sectores, como los pintó la notebook: un trazo por renglón de cuadraditos y una raya blanca entre sectores
  function sectores(p, xy){
    const z = []; for(let i = 0; i < p.r.length; i += 2) for(let q = 0; q < p.r[i + 1]; q++) z.push(p.r[i]);
    const [x0, y0] = xy([p.c[3], p.c[0]]), [x1, y1] = xy([p.c[1], p.c[2]]), a = (x1 - x0) / p.w, b = (y1 - y0) / p.h, r = v => Math.round(v * 10) / 10, d = p.col.map(() => ''); let raya = '';
    for(let y = 0; y < p.h; y++) for(let x = 0; x < p.w;){
      const g = z[y * p.w + x]; let n = 1; while(x + n < p.w && z[y * p.w + x + n] === g) n++;
      if(g >= 0){
        d[g] += 'M' + r(x0 + x * a) + ' ' + r(y0 + y * b) + 'h' + r(n * a) + 'v' + r(b) + 'h' + r(-n * a) + 'z';
        if(x + n < p.w && z[y * p.w + x + n] >= 0) raya += 'M' + r(x0 + (x + n) * a) + ' ' + r(y0 + y * b) + 'v' + r(b);
        for(let q = x; q < x + n; q++){ const s = z[(y + 1) * p.w + q]; if(s >= 0 && s !== g) raya += 'M' + r(x0 + q * a) + ' ' + r(y0 + (y + 1) * b) + 'h' + r(a); }
      }
      x += n;
    }
    return d.map((t, i) => '<path d="' + t + '" fill="' + p.col[i] + '" stroke="' + p.col[i] + '" stroke-width=".6"/>').join('') + '<path d="' + raya + '" fill="none" stroke="#FFF" stroke-width="1.5" stroke-linecap="square"/>';
  }
  // q: { borde, plano, marcas: [[lat, lng]], hechos: [sí o no], va: el punto al que se va }
  function mapa(caja, q){
    const e = escala(q.borde, q.marcas), pt = p => e.xy(p).map(v => v.toFixed(1));
    caja.innerHTML = '<svg class="mapaLote" viewBox="0 0 ' + e.w.toFixed(0) + ' ' + e.h.toFixed(0) + '" role="img" aria-label="Lote con los puntos para medir, norte arriba">' + (q.plano ? sectores(q.plano, e.xy) : '') +
      (q.borde ? '<polygon points="' + q.borde.map(p => pt(p).join(',')).join(' ') + '" fill="' + (q.plano ? 'none' : 'rgba(255,255,255,.14)') + '" stroke="#FFF" stroke-width="2"/>' : '') + '<line data-linea stroke="#1F2925" stroke-width="3" stroke-dasharray="6 5" hidden/>' +
      q.marcas.map((p, i) => { const [x, y] = pt(p); return '<circle cx="' + x + '" cy="' + y + '" r="' + (i === q.va ? 13 : 10) + '" fill="' + (q.hechos[i] ? '#2F6B4F' : '#FFF') + '" stroke="' + (q.hechos[i] ? '#FFF' : '#1F2925') + '" stroke-width="' + (i === q.va ? 3 : 1.5) + '"/><text x="' + x + '" y="' + y + '" dy=".36em" text-anchor="middle" font-size="12" font-weight="600" fill="' + (q.hechos[i] ? '#FFF' : '#1F2925') + '">' + (i + 1) + '</text>'; }).join('') +
      '<circle data-yo r="7" fill="#6E8394" stroke="#FFF" stroke-width="3" hidden/></svg>';
    caja._q = q; caja._e = e; ubicar(caja);
  }
  // Mueve la marca de dónde estás. Fuera del dibujo, queda en el borde del lado que corresponde.
  function ubicar(caja){
    const e = caja._e, m = caja.querySelector('[data-yo]'), l = caja.querySelector('[data-linea]'), v = actual(); if(!e || !m) return;
    m.toggleAttribute('hidden', !v); l.toggleAttribute('hidden', !v || caja._q.va === undefined); if(!v) return;
    const p = e.xy([v.lat, v.lng]), x = Math.max(8, Math.min(e.w - 8, p[0])), y = Math.max(8, Math.min(e.h - 8, p[1])); m.setAttribute('cx', x); m.setAttribute('cy', y);
    if(caja._q.va !== undefined){ const [a, b] = e.xy(caja._q.marcas[caja._q.va]); Object.entries({ x1: x, y1: y, x2: a, y2: b }).forEach(([k, t]) => l.setAttribute(k, t)); }
  }

  // ---------- GPS y brújula ----------
  let yo = null, sigue = null, brujula = null, avisos = [];
  const actual = () => yo && Date.now() - yo.t < VIEJA ? yo : null;
  // avisos: [a la vista(), qué hacer()]. Cuando ninguno está a la vista se apaga el GPS.
  function seguir(ver, hacer){
    avisos = avisos.filter(a => a[0]()).concat([[ver, hacer]]);
    if(sigue !== null || !gpsOk) return;
    sigue = navigator.geolocation.watchPosition(p => { const c = p.coords; yo = { lat: c.latitude, lng: c.longitude, prec: Math.round(c.accuracy), va: c.speed > .7 && c.heading !== null && !isNaN(c.heading) ? c.heading : null, t: Date.now() }; avisar(); }, () => avisar(), { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  }
  function avisar(){
    avisos = avisos.filter(a => a[0]()); avisos.forEach(a => a[1]());
    if(!avisos.length && sigue !== null){ navigator.geolocation.clearWatch(sigue); sigue = null; yo = null; }
  }
  setInterval(() => { if(sigue !== null) avisar(); }, 2000); // también si el GPS se queda callado
  const girar = e => { const g = e.webkitCompassHeading !== undefined ? e.webkitCompassHeading : e.absolute && e.alpha !== null ? 360 - e.alpha : null; if(g === null) return; brujula = (g + ((screen.orientation || {}).angle || 0)) % 360; if(destino && !pedido) pedido = requestAnimationFrame(() => { pedido = 0; flecha(); }); };
  let pedido = 0;

  // ---------- Pantalla ----------
  let destino = null, llego = false, luz = null, alto = 0;
  const visible = () => !$('vGuia').hidden;
  const prender = async () => { try { luz = await navigator.wakeLock.request('screen'); if(!destino) apagar(); } catch(_){} }, apagar = () => { if(luz) luz.release().catch(() => {}); luz = null; };
  document.addEventListener('visibilitychange', () => { if(destino && !document.hidden) prender(); });
  // La flecha apunta al punto según hacia dónde mira el celular; sin brújula ni caminando, con el norte arriba
  function flecha(){
    const v = actual(), f = $('guiaFlecha'); f.toggleAttribute('hidden', !v || llego); if(!v || !destino) return;
    const mira = v.va !== null ? v.va : brujula; f.style.transform = 'rotate(' + (rumbo([v.lat, v.lng], destino.q.marcas[destino.i]) - (mira || 0)) + 'deg)';
  }
  function dibujar(){
    if(!destino) return;
    const v = actual(), m = destino.q.marcas[destino.i], d = v && metros([v.lat, v.lng], m), antes = llego;
    llego = !!v && d <= Math.max(5, Math.min(v.prec, 10)); if(llego && !antes && navigator.vibrate) navigator.vibrate(200);
    $('guiaMetros').textContent = v ? (llego ? 'Llegaste' : lejos(d)) : '—';
    $('guiaPrec').textContent = !gpsOk ? 'Este celular no da la ubicación.' : !v ? 'Buscando el GPS…' : (llego ? 'A ' + lejos(d) + ' del punto' : 'Hacia el ' + hacia(rumbo([v.lat, v.lng], m)) + (v.va === null && brujula === null ? ', norte arriba' : '')) + '. Precisión del GPS: ' + v.prec + ' m';
    ubicar($('guiaMapa')); flecha();
  }
  // q como en mapa(); i: a qué punto; medir(lectura del GPS o null)
  function abrir(q, i, medir){
    destino = { q: Object.assign({}, q, { va: i }), i, medir }; llego = false;
    $('guiaTitulo').textContent = 'Al punto ' + (i + 1);
    alto = scrollY; $('vMuestra').hidden = true; $('vGuia').hidden = false; scrollTo(0, 0); Atras.marcar();
    mapa($('guiaMapa'), destino.q);
    ['deviceorientationabsolute', 'deviceorientation'].forEach(t => addEventListener(t, girar));
    seguir(visible, dibujar); dibujar(); if(navigator.wakeLock) prender();
  }
  // deAtras: se volvió con el botón del celular, que ya movió el camino
  function cerrar(deAtras){
    if(!destino) return; destino = null; apagar(); ['deviceorientationabsolute', 'deviceorientation'].forEach(t => removeEventListener(t, girar)); brujula = null;
    $('vGuia').hidden = true; $('vMuestra').hidden = false; scrollTo(0, alto); if(!deAtras) Atras.marcar();
  }
  $('guiaMedir').onclick = () => { const d = destino, v = actual(); if(!d) return; cerrar(); d.medir(v); };
  $('guiaVolver').onclick = () => cerrar();

  // Dónde queda lo medido: en la marca si se midió ahí mismo (el error del GPS no la corre) o, si se midió en otro lado, donde se estaba
  function lugar(v, m){
    if(!v) return { lat: m[0], lng: m[1] };
    const d = metros([v.lat, v.lng], m), a = Math.round(d), r6 = x => Math.round(x * 1e6) / 1e6;
    return d <= Math.max(10, Math.min(v.prec, 20)) ? { lat: m[0], lng: m[1], a } : { lat: r6(v.lat), lng: r6(v.lng), a };
  }
  return { mapa, ubicar, seguir, actual, abrir, cerrar, lugar, lejos, metros };
})();

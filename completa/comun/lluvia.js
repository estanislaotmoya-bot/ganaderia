// ============================================================
// Lluvia diaria de cada campo y materia seca ESTIMADA de la pastura en pie.
// La lluvia anotada en Clima vale más que la del servicio meteorológico.
// La estimación parte de lo último que se midió: lo medido siempre vale más.
// ============================================================
const GGLluvia = (function(){
  const sumar = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const hoy = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  // Materia seca orientativa de una pastura, la misma escala que usa Clima (mitad de cada rango)
  const ESTADOS = {
    mojada: { ms: 16, de: 14, a: 18, texto: 'con lluvia reciente' }, media: { ms: 21, de: 18, a: 24, texto: 'sin lluvia fuerte ni falta de agua' },
    seca: { ms: 26.5, de: 23, a: 30, texto: 'más de 15 días sin lluvia' }, muySeca: { ms: 33.5, de: 29, a: 38, texto: 'más de 30 días sin lluvia' }
  };

  // Trae los últimos 92 días. Sin internet queda lo que había.
  async function actualizar(){
    const e = GG.establecimiento(), lat = Number(e && e.lat), lon = Number(e && (e.lon ?? e.lng));
    if(!e || !lat || !lon) return false;
    const todo = GG.leer(CLAVES.LLUVIA) || {};
    if(todo[e.id] && todo[e.id].actualizado === hoy()) return false;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&past_days=92&forecast_days=1&daily=precipitation_sum&timezone=auto');
      const j = await r.json(), dias = {};
      j.daily.time.forEach((f, i) => { const mm = j.daily.precipitation_sum[i]; if(mm !== null && f <= hoy()) dias[f] = mm; });
      const t = GG.leer(CLAVES.LLUVIA) || {};
      t[e.id] = { actualizado: hoy(), dias: Object.assign({}, (t[e.id] || {}).dias, dias) };
      localStorage.setItem(CLAVES.LLUVIA, JSON.stringify(t));
      return true;
    } catch(_){ return false; }
  }

  // Cómo venía la pastura en una fecha. null = no hay datos de lluvia de esos días.
  function estado(fecha){
    const e = GG.establecimiento(); if(!e) return null;
    const dias = Object.assign({}, ((GG.leer(CLAVES.LLUVIA) || {})[e.id] || {}).dias), anotados = {};
    ((GG.leer(CLAVES.CLIMA) || {}).registros || []).filter(r => r.fecha && r.mm !== null && r.mm !== undefined && (!r.estId || r.estId === e.id))
      .forEach(r => { anotados[r.fecha] = (anotados[r.fecha] || 0) + Number(r.mm || 0); });
    Object.assign(dias, anotados);
    const mm = n => dias[sumar(fecha, -n)], suma = k => { let t = 0; for(let i = 0; i < k; i++) t += Number(mm(i) || 0); return t; };
    if(mm(0) === undefined && mm(1) === undefined) return null;
    if(suma(2) >= 5 || suma(7) >= 25) return 'mojada';
    let sin = 0;
    while(sin < 60 && mm(sin) !== undefined && Number(mm(sin)) < 2) sin++;
    return sin >= 30 ? 'muySeca' : sin >= 15 ? 'seca' : 'media';
  }

  // Materia seca estimada de un lote en pie en la fecha de visita.
  function pastura(loteId){
    const e = GG.establecimiento(); if(!e) return null;
    const l = ((((GG.leer(CLAVES.FORRAJE) || {}).byEstab || {})[e.id] || {}).lotes || []).find(x => [x.id, x.m1Id].map(String).includes(String(loteId)));
    if(!l || !(Number(l.msPct) > 0)) return null;
    const fecha = GG.fechaVisita(), base = { nombre: l.nombre, medida: Number(l.msPct), fechaMedida: l.msFecha || null, ms: null };
    if(!l.msFecha) return Object.assign(base, { falta: 'no se sabe qué día se midió; se anota al guardar el lote en Forrajes' });
    if(l.msFecha >= fecha) return Object.assign(base, { ms: base.medida, medidaHoy: true });
    const a = estado(l.msFecha), b = estado(fecha);
    if(!a || !b) return Object.assign(base, { falta: 'no hay datos de lluvia de esos días en Clima' });
    // Mientras el tiempo siga igual vale lo medido; si cambió, se mueve en proporción sin salirse del rango
    const ms = a === b ? base.medida : Math.max(ESTADOS[b].de, Math.min(ESTADOS[b].a, base.medida * ESTADOS[b].ms / ESTADOS[a].ms));
    return Object.assign(base, { ms: Math.round(ms * 10) / 10, antes: ESTADOS[a].texto, ahora: ESTADOS[b].texto });
  }
  return { actualizar, estado, pastura };
})();

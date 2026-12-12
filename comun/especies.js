// ============================================================
// Base de especies forrajeras (cría). Es del asesor, no de un campo: vale para todos.
// Arranca con valores de origen y se corrige a medida que se investiga: en pantalla o con Excel.
// Cada valor dice de dónde salió. "Estimado" = todavía sin fuente confirmada.
// Raciones: raciones por hectárea en cada mes (1 ración = lo que come 1 EV en un día; Holgado y Ortega 2017).
// rac va de enero (0) a diciembre (11); null = sin dato.
// ============================================================
const GGEspecies = (function(){
  const JONES = 'Jones 1985, en apunte Manejo de Pasturas Megatérmicas';
  const HOLGADO = 'Holgado y Ortega 2017 (INTA), ejemplo';
  // Parámetros por mes (enero a diciembre). Cada uno con su fuente; "est." = estimado entre los datos medidos.
  const QUEBRACHAL = 'Planificación Forrajera El Quebrachal 2022 (cátedra): 7.500 kg MS/ha/año repartidos 40% ene, 25% feb, 15% mar, 5% abr, 15% dic';
  const GATTON_MENSUAL = {
    crec: { v: [3000, 1875, 1125, 375, 0, 0, 0, 0, 0, 0, 563, 1125], fuente: QUEBRACHAL + '. Noviembre interpolado entre octubre (0) y diciembre (1.125): 563 kg, la planilla ponía 0%. Rango medido en Santiago del Estero: 6.000 a 14.000 kg MS/ha (Cornacchione y Reineri 2008, INTA)' },
    dms:  { v: [60, 60, 55, 55, 55, 50, 50, 50, 50, 50, 50, 60], fuente: 'Clase Requerimientos rodeo cría, UNSa 2026: 60% verde (dic-feb), 55% (mar-may), 50% diferido (jun-nov)' },
    pb:   { v: [9, 8, 5.4, 5, 5, 4.5, 4.5, 4.5, 4.5, 4.5, 10.5, 10.5], fuente: 'Rebrote (nov-dic) 10,2 a 11%: Schnellmann et al. 2020 (cortes cada 30 días, Chaco) y hoja verde 11% (Cornacchione y Reineri 2008). Marzo en floración-semilla 5,4% (Cornacchione y Reineri 2008). Diferido 4,1 a 6,5% (Cornacchione et al. 2008; Pinto, INTA Ing. Juárez 2019). Ene, feb, abr a oct: est.' },
    fdn:  { v: [68, 68, 72.5, 73, 73, 73, 73, 73, 73, 73, 65, 65], fuente: 'Vegetativo 63 a 68% (Casado et al. 2016, Agrotecnia UNNE). Marzo 72,5% (Cornacchione y Reineri 2008). Diferido 72 a 73% (Cornacchione et al. 2008; Pinto 2019). Ene, feb: est.' },
    ms:   { v: [28, 28, 32, 40, 45, 50, 50, 50, 50, 50, 25, 25], fuente: 'Marzo 32% MS (rango 28 a 40%, Cornacchione y Reineri 2008). Resto: est. (vegetativo más húmedo, diferido más seco)' }
  };
  const ORIGEN = [
    { nombre: 'Gatton panic',       tipo: 'C4', tbase: 15, fuente: JONES, rac: [100, 80, 60, 40, 0, 0, 0, 0, 0, 0, 40, 80], fuenteRac: HOLGADO, mensual: GATTON_MENSUAL },
    { nombre: 'Grama rhodes',       tipo: 'C4', tbase: 12, fuente: JONES },
    { nombre: 'Buffel grass',       tipo: 'C4', tbase: 11, fuente: JONES },
    { nombre: 'Brachiaria',         tipo: 'C4', tbase: 15, fuente: JONES },
    { nombre: 'Setaria',            tipo: 'C4', tbase: 12, fuente: 'Estimado' },
    { nombre: 'Pasto llorón',       tipo: 'C4', tbase: 10, fuente: 'Estimado' },
    { nombre: 'Pastizal natural',   tipo: 'C4', tbase: 10, fuente: 'Estimado' },
    { nombre: 'Monte con pastizal', tipo: 'C4', tbase: 10, fuente: 'Estimado', rac: [0, 0, 0, 0, 6, 6, 6, 6, 8, 8, 0, 0], fuenteRac: HOLGADO + ' (usado como diferido)' },
    { nombre: 'Alfalfa',            tipo: 'C3', tbase: 5,  fuente: 'INTA Manfredi (1 a 5 °C)' },
    { nombre: 'Verdeo de invierno', tipo: 'C3', tbase: 4,  fuente: 'Estimado (avena y raigrás, base 2026-10)' },
    { nombre: 'Verdeo de verano',   tipo: 'C4', tbase: 10, fuente: 'FAO (maíz y sorgo, base 2026-10)' }
  ];
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const COLUMNAS = [['nombre', 'Especie'], ['tipo', 'Tipo (C3/C4)'], ['tbase', 'Temperatura base (°C)'], ['fuente', 'Fuente'], ['gdRebrote', 'Rebrote (°C·día)'], ['fuenteRebrote', 'Fuente rebrote']];
  const OPCIONALES = ['Rebrote (°C·día)', 'Fuente rebrote'];
  const COL_RAC = MESES.map(m => 'Raciones/ha ' + m), COL_FRAC = 'Fuente raciones';
  // Parámetros mensuales: clave, nombre, unidad, rango válido
  const PARAM = [
    ['crec', 'Crecimiento del mes', 'kg MS/ha', 0, 20000],
    ['dms', 'Digestibilidad de la MS (DMS)', '%', 20, 90],
    ['pb', 'Proteína bruta (PB)', '% de la MS', 0, 40],
    ['fdn', 'Fibra detergente neutro (FDN)', '% de la MS', 20, 95],
    ['ms', 'Materia seca del pasto', '%', 5, 95]
  ];
  // Calculados a partir de la DMS (no se cargan)
  const em = dms => dms == null ? null : Math.round(dms / 100 * 3.608 * 100) / 100;            // Mcal EM/kg MS (clase UNSa)
  const fda = dms => dms == null ? null : Math.round((88.9 - dms) / 0.779 * 10) / 10;           // DMS = 88,9 − 0,779 × FDA

  const copia = l => JSON.parse(JSON.stringify(l));
  function lista(){
    const g = GG.leer(CLAVES.ESPECIES);
    return g && Array.isArray(g.especies) && g.especies.length ? confirmadas(g.especies) : copia(ORIGEN);
  }
  // Un valor "Estimado" guardado se reemplaza cuando el origen ya trae uno con fuente,
  // y las raciones del origen se suman a una base guardada antes de que existieran.
  function confirmadas(l){
    return l.map(e => {
      const o = ORIGEN.find(x => x.nombre === e.nombre);
      if(!o) return e;
      let r = e;
      if(/^Estimado/.test(e.fuente || '') && !/^Estimado/.test(o.fuente)) r = Object.assign({}, r, { tbase: o.tbase, fuente: o.fuente });
      if(!('rac' in e) && o.rac) r = Object.assign({}, r, { rac: o.rac.slice(), fuenteRac: o.fuenteRac });
      if(!('mensual' in e) && o.mensual) r = Object.assign({}, r, { mensual: copia(o.mensual) });
      return r;
    });
  }
  function guardar(l){
    localStorage.setItem(CLAVES.ESPECIES, JSON.stringify({ especies: l, actualizado: new Date().toISOString() }));
  }
  const buscar = nombre => lista().find(e => e.nombre === nombre) || null;
  const esOrigen = () => !GG.leer(CLAVES.ESPECIES);
  const tieneRaciones = e => !!e && Array.isArray(e.rac) && e.rac.some(v => v != null);
  const racionesAño = e => tieneRaciones(e) ? e.rac.reduce((a, v) => a + (Number(v) || 0), 0) : null;
  // Raciones por hectárea en cada mes (1 ración = 18,545 Mcal EM; Holgado y Ortega 2017).
  // Con crecimiento y DMS en la base: kg MS crecidos × aprovechamiento × EM (DMS × 3,608) ÷ 18,545.
  // Diferido: todo lo crecido en el año se ofrece repartido en partes iguales de junio a octubre, con la EM de esos meses.
  // Sin esos datos: la tabla de raciones por hectárea de la especie.
  const EV_MCAL = 18.545, MESES_DIF = [5, 6, 7, 8, 9];
  function racionesHa(e, uso, aprov){
    if(!e) return null;
    const c = e.mensual && e.mensual.crec, d = e.mensual && e.mensual.dms;
    if(c && d && c.v.some(v => v != null) && d.v.some(v => v != null)){
      const emM = d.v.map(em), emProm = emM.filter(v => v != null).reduce((a, b, _, l) => a + b / l.length, 0);
      const r = Array(12).fill(0);
      if(uso === 'diferido'){
        const tot = c.v.reduce((a, v) => a + (v || 0), 0) * aprov / MESES_DIF.length;
        MESES_DIF.forEach(m => { r[m] = tot * (emM[m] ?? emProm) / EV_MCAL; });
      } else c.v.forEach((v, m) => { r[m] = (v || 0) * aprov * (emM[m] ?? emProm) / EV_MCAL; });
      return { rac: r, metodo: 'base', fuente: 'Crecimiento y DMS de la base × aprovechamiento ' + Math.round(aprov * 100) + '%' + (uso === 'diferido' ? ', diferido a jun-oct' : '') };
    }
    if(!tieneRaciones(e)) return null;
    const t = e.rac.map(v => Number(v) || 0);
    if(uso === 'diferido'){ const tot = t.reduce((a, b) => a + b, 0) / MESES_DIF.length; return { rac: t.map((_, m) => MESES_DIF.includes(m) ? tot : 0), metodo: 'tabla', fuente: (e.fuenteRac || 'Tabla de raciones') + ', diferido a jun-oct' }; }
    return { rac: t, metodo: 'tabla', fuente: e.fuenteRac || 'Tabla de raciones' };
  }

  // Excel: una fila por especie
  function descargar(){
    const filas = lista().map(e => {
      const f = Object.fromEntries(COLUMNAS.map(([k, t]) => [t, e[k] ?? '']));
      COL_RAC.forEach((t, i) => { f[t] = e.rac && e.rac[i] != null ? e.rac[i] : ''; });
      f[COL_FRAC] = e.fuenteRac || '';
      return f;
    });
    const hoja = XLSX.utils.json_to_sheet(filas, { header: COLUMNAS.map(c => c[1]).concat(COL_RAC, COL_FRAC) });
    hoja['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 22 }, { wch: 44 }, { wch: 16 }, { wch: 36 }].concat(COL_RAC.map(() => ({ wch: 9 })), [{ wch: 44 }]);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Especies');
    // Segunda hoja: un renglón por especie y parámetro, con los 12 meses
    const filasMes = [];
    lista().forEach(e => PARAM.forEach(([k, n, u]) => {
      const p = e.mensual && e.mensual[k], f = { Especie: e.nombre, 'Parámetro': n, Unidad: u };
      MESES.forEach((m, i) => { f[m] = p && p.v[i] != null ? p.v[i] : ''; });
      f['Fuente'] = p ? p.fuente || '' : ''; filasMes.push(f);
    }));
    const hoja2 = XLSX.utils.json_to_sheet(filasMes, { header: ['Especie', 'Parámetro', 'Unidad'].concat(MESES, 'Fuente') });
    hoja2['!cols'] = [{ wch: 20 }, { wch: 30 }, { wch: 11 }].concat(MESES.map(() => ({ wch: 7 })), [{ wch: 90 }]);
    XLSX.utils.book_append_sheet(libro, hoja2, 'Por mes');
    XLSX.writeFile(libro, 'Base de especies forrajeras.xlsx');
  }
  // Devuelve la lista leída o un texto con el problema. No guarda: eso lo decide la pantalla.
  async function leerExcel(archivo){
    const libro = XLSX.read(await archivo.arrayBuffer());
    const filas = XLSX.utils.sheet_to_json(libro.Sheets[libro.SheetNames[0]], { defval: '' });
    if(!filas.length) return 'El archivo no tiene filas.';
    const falta = COLUMNAS.map(c => c[1]).filter(t => !OPCIONALES.includes(t) && !(t in filas[0]));
    if(falta.length) return 'Faltan columnas: ' + falta.join(', ') + '. Usá el Excel que descarga la aplicación.';
    const conRac = COL_RAC.every(t => t in filas[0]);
    const l = [], malas = [];
    const numero = v => { const s = String(v).trim(); if(s === '') return null; const n = parseFloat(s.replace(',', '.')); return isFinite(n) ? n : NaN; };
    filas.forEach((f, i) => {
      const nombre = String(f['Especie']).trim();
      if(!nombre) return;
      const tb = numero(f['Temperatura base (°C)']);
      if(tb == null || isNaN(tb) || tb < -5 || tb > 25) malas.push('fila ' + (i + 2) + ' (' + nombre + '): temperatura base vacía o fuera de -5 a 25 °C');
      const e = { nombre, tipo: String(f['Tipo (C3/C4)']).trim().toUpperCase(), tbase: tb, fuente: String(f['Fuente']).trim() };
      const gr = numero(f['Rebrote (°C·día)'] ?? '');
      if(gr != null && (isNaN(gr) || gr <= 0)) malas.push('fila ' + (i + 2) + ' (' + nombre + '): rebrote que no es un número mayor que 0');
      e.gdRebrote = gr; e.fuenteRebrote = String(f['Fuente rebrote'] ?? '').trim();
      if(conRac){
        const rac = COL_RAC.map(t => numero(f[t]));
        if(rac.some(v => v != null && (isNaN(v) || v < 0))) malas.push('fila ' + (i + 2) + ' (' + nombre + '): raciones que no son un número de 0 en adelante');
        if(rac.some(v => v != null)){ e.rac = rac; e.fuenteRac = String(f[COL_FRAC] ?? '').trim(); }
        else e.rac = null;
      }
      l.push(e);
    });
    // Hoja "Por mes": si no viene (Excel viejo), se conservan los parámetros mensuales que ya había
    const hm = libro.Sheets['Por mes'], antes = lista();
    if(hm){
      XLSX.utils.sheet_to_json(hm, { defval: '' }).forEach((f, i) => {
        const e = l.find(x => x.nombre === String(f['Especie']).trim()), p = PARAM.find(x => x[1] === String(f['Parámetro']).trim());
        if(!e || !p) return;
        const v = MESES.map(m => numero(f[m]));
        if(v.some(x => x != null && (isNaN(x) || x < p[3] || x > p[4]))) { malas.push('hoja Por mes, fila ' + (i + 2) + ' (' + e.nombre + ', ' + p[1] + '): valores fuera de ' + p[3] + ' a ' + p[4]); return; }
        if(v.some(x => x != null)) { e.mensual = e.mensual || {}; e.mensual[p[0]] = { v, fuente: String(f['Fuente'] ?? '').trim() }; }
      });
      l.forEach(e => { if(!e.mensual) e.mensual = null; });
    } else l.forEach(e => { const a = antes.find(x => x.nombre === e.nombre); if(a && a.mensual) e.mensual = a.mensual; });
    if(malas.length) return 'Revisá: ' + malas.join('; ') + '.';
    return l;
  }

  return { ORIGEN, MESES, PARAM, em, fda, lista, guardar, buscar, esOrigen, tieneRaciones, racionesAño, racionesHa, descargar, leerExcel,
    volverAlOrigen: () => localStorage.removeItem(CLAVES.ESPECIES) };
})();

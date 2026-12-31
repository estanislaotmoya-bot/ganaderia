// ============================================================
// Recorrida de la visita de tambo y feedlot en el celular: qué se mide, en orden, y en qué corral, silo o ración.
// GGRecorrida: pasos, casilleros y lista del campo (la usan el celular y la notebook). No toca la pantalla.
// La lista del campo lleva solo nombres y es opcional: se arma en Campo, "Archivo para el celular", que le suma lo medido (celular-ida.js). Sin ella, los nombres se escriben en el celular.
// Lo de Agricultura está en celular-agro.js.
// ============================================================
const GGRecorrida = (function(){
  // En el orden de los módulos y las pestañas de la notebook. sis: solo en ese sistema.
  const AG = GGAgroCel, PASOS = AG.PASOS.concat([
    { k: 'lote', m: 'Forrajes', nombre: 'Pastura: aro y materia seca', tipo: 'rlote', items: 'lotes', uno: 'lote' },
    { k: 'silo', m: 'Forrajes', nombre: 'Silos: cubicar y muestrear', tipo: 'rsilo', items: 'silos', uno: 'silo' },
    { k: 'guardado', m: 'Forrajes', nombre: 'Rollos, granos y balanceados', tipo: 'rguardado', items: 'guardado', uno: 'alimento' },
    { k: 'agua', m: 'Forrajes', nombre: 'Agua', tipo: 'ragua', items: 'aguas', uno: 'punto de agua' },
    { k: 'animal', m: 'Rodeo', nombre: 'Corrales: animales y condición corporal', tipo: 'ranimal', items: 'corrales', uno: 'corral', sis: 'tambo' },
    { k: 'pesada', m: 'Rodeo', nombre: 'Pesadas de los corrales', tipo: 'rpesada', items: 'corrales', uno: 'corral', sis: 'feedlot', diaria: true },
    { k: 'leche', m: 'Rodeo', nombre: 'Leche del tanque', tipo: 'rleche', sis: 'tambo', diaria: true },
    { k: 'control', m: 'Rodeo', nombre: 'Control lechero, vaca por vaca', tipo: 'rcontrol', sis: 'tambo' },
    { k: 'anotador', m: 'Nutrición', nombre: 'Anotador de raciones', tipo: 'rracion', items: 'corrales', uno: 'corral' },
    { k: 'mezcladora', m: 'Nutrición', nombre: 'Mezcladora de balanceado', tipo: 'rmezcladora', items: 'balanceados', uno: 'balanceado' },
    { k: 'penn', m: 'Nutrición', nombre: 'Penn State', tipo: 'rpenn', items: 'raciones', uno: 'ración' },
    { k: 'mixer', m: 'Balance', nombre: 'Mixer: kilos entregados en el día', tipo: 'rmixer', items: 'raciones', uno: 'corral', diaria: true },
    { k: 'carga', m: 'Balance', nombre: 'Mixer: una carga con cronómetro', tipo: 'rcarga', items: 'raciones', uno: 'corral' },
    { k: 'mezcla', m: 'Balance', nombre: 'Mixer: capacidad, tiempos y cuchillas', tipo: 'rmezcla' },
    { k: 'comedero', m: 'Balance', nombre: 'Comederos', tipo: 'rcomedero', items: 'raciones', uno: 'corral', diaria: true }
  ]);
  // modo: en Carga diaria va solo lo de todos los días; la situación inicial del lote, solo en el relevamiento inicial
  const pasos = (sis, modo) => PASOS.filter(p => (!p.sis || p.sis === (sis || GG.sistema())) && (!modo || (modo === 'diaria' ? p.diaria : !p.solo || p.solo === modo)));
  const esTipo = t => PASOS.some(p => p.tipo === t), pasoDe = (t, sis) => pasos(sis).find(p => p.tipo === t) || PASOS.find(p => p.tipo === t);
  // Los tiempos de una carga, de los toques del cronómetro (los mismos que guarda carga-mixer.js), en minutos
  const tiempos = z => Object.fromEntries([['carga', 'ini', 'cargado'], ['mezcla', 'cargado', 'mezclado'], ['reparto', 'mezclado', 'fin']].filter(([, a, b]) => z && z[a] && z[b]).map(([k, a, b]) => [k, Math.round((z[b] - z[a]) / 6000) / 10]));
  // Las mismas opciones que Mezcla pareja en la notebook (mezcla.js)
  const MARCAS = [['sal', 'Sal (%)'], ['mineral', 'Otro mineral (%)'], ['proteina', 'Proteína (%)'], ['fibra', 'Fibra, FDN (%)'], ['medio', 'Penn State, 8 a 19 mm (%)'], ['fondo', 'Penn State, fondo (%)'], ['ms', 'Materia seca (%)']], PAREJA = 'Mezcla pareja: diez muestras de la descarga';
  const DE_A_UNO = 'Pesarlos uno por uno';
  // Fotos con nombre: van al informe
  const FOTOS = { ragua: [['bebedero', 'Foto del bebedero'], ['conductimetro', 'Foto del conductímetro']] };
  const VALE = 'Lo demás del vale', ANALISIS = 'Análisis del vale';
  // Las mismas notas que Balance: cada sistema con su escala
  const NOTAS = { tambo: [['0', '0. Limpio'], ['1', '1. Menos de 5%'], ['2', '2. Cerca de 10%'], ['3', '3. Cerca de 25%'], ['4', '4. Cerca de 50%'], ['5', '5. Sin tocar']],
    feedlot: [['0', '0. Lambido, sin sobrante'], ['0.5', '0,5. Migas, menos de 2%'], ['1', '1. Capa fina, de 2 a 5%'], ['2', '2. Sobrante moderado, de 5 a 10%'], ['3', '3. Sobrante alto, de 10 a 20%'], ['4', '4. Intacto, más de 20%']] };
  const TOMAN_FEEDLOT = [['destete', 'Terneros de destete'], ['engorde', 'Engorde']];
  const TOMAN = [['ordene', 'Vacas en ordeñe'], ['prenadas', 'Preñadas o preparto'], ['secas', 'Secas'], ['guachera', 'Guachera'], ['recria', 'Recría'], ['toros', 'Toros']];

  // Cubicar: las mismas medidas que pide Forrajes para cada forma de silo
  const FORMAS = [['Bolsa', 'Bolsa'], ['Bunker / Trinchera', 'Búnker o trinchera'], ['Puente / Torta', 'Puente o torta']], CUB = 'Cubicar: medidas del silo';
  const MEDIDAS = ['anchos', 'altos', 'abajo', 'arriba', 'largoSup', 'copete', 'rampa', 'contorno', 'apoyo'];
  function cubicar(n, item){
    const e = item._est, m = (k, nombre, max) => n(k, nombre, 0, max, { g: CUB }), tres = (k, nombre, max) => ({ k, g: CUB, n: nombre, t: 'filas', col: [['v', 'Metros']], uno: 'medida', min: 0, max, de: 3 });
    return [!item.id && { k: 'que', g: CUB, n: 'Qué está ensilado', t: 'txt' }, { k: 'est', g: CUB, n: 'Forma del silo', t: 'op', op: FORMAS, fijo: item.est }].concat(
      e === 'Bolsa' ? [tres('anchos', 'Ancho de punta a punta, en 3 lugares (m)', 10), tres('altos', 'Alto, en 3 lugares (m)', 10), m('contorno', 'Otra forma: cinta por encima, de piso a piso (m)', 20), m('apoyo', 'y ancho que apoya en el piso (m)', 10)] :
      e ? [m('abajo', 'Ancho en el piso (m)', 100), m('arriba', e === 'Puente / Torta' ? 'Ancho de la parte plana de arriba; si termina en punta, 0 (m)' : 'Ancho arriba (m)', 100)]
        .concat(e === 'Puente / Torta' ? [m('largoSup', 'Largo de la parte plana de arriba (m)', 500)] : [], tres('altos', e === 'Puente / Torta' ? 'Alto, en 3 lugares (m)' : 'Alto junto a la pared, en 3 lugares (m)', 30),
          e === 'Puente / Torta' ? [] : [m('copete', 'Copete sobre la pared (m)', 10), m('rampa', 'Largo de la rampa (m)', 100)]) : []).filter(Boolean);
  }
  const midio = v => MEDIDAS.some(k => v[k] !== undefined), vals = l => (l || []).map(x => x.v);
  // Las medidas tomadas, con los nombres que usa Forrajes
  function silo(v){
    const l = v.largo || 0;
    return { tipoEstructura: v.est, diametroM: GGSilos.prom(vals(v.anchos)), anchoSupM: v.arriba || 0, anchoInfM: v.abajo || 0, altoM: GGSilos.prom(vals(v.altos)), largoRemM: l,
      medidas: { anchos: vals(v.anchos), altos: vals(v.altos), largoRef: l, largoSup: v.largoSup ?? null, copete: v.copete ?? null, rampa: v.rampa ?? null, contorno: v.contorno ?? null, apoyo: v.apoyo ?? null, volDron: null } };
  }
  const volumen = v => midio(v) && v.est ? GGSilos.volumen(silo(v)) : 0;
  const pinchazos = v => (v.pinchazos || []).map(p => ({ lugar: p.lugar || 'Medio', profCm: p.prof ?? null, pesoG: p.peso ?? null, tempC: p.temp ?? null }));
  function densidad(v){ const l = pinchazos(v).map(p => GGSilos.densidad(p, v.calador || 5)).filter(Boolean); return l.length ? Math.round(prom(l)) : null; }
  // Kilos de materia seca por hectárea: todo lo cortado en el marco, llevado a materia seca
  function biomasa(v){ const l = (v.cortes || []).filter(c => c.p > 0 && c.m > 0), ms = materiaSeca(v, 'rlote'); return l.length && ms !== null ? Math.round(prom(l.map(c => c.p / c.m * 10)) * ms / 100) : null; }

  // Pesada del corral: por tandas en la balanza (cabezas y kilos juntos) o el promedio ya sacado. null si no hay peso.
  function pesada(v){
    const l = (v.tandas || []).filter(x => x.cab > 0 && x.kg > 0), cab = l.reduce((s, x) => s + x.cab, 0);
    if(l.length) return { peso: Math.round(l.reduce((s, x) => s + x.kg, 0) / cab * 10) / 10, cabezas: cab, fuente: 'balanza' };
    return v.peso > 0 ? { peso: v.peso, cabezas: v.cabezas ?? null, fuente: v.con || 'balanza' } : null;
  }

  // Casilleros de cada paso. t: num, op (elegir una), filas (varias muestras), multi, si, fecha
  // Escrito a mano (sin id) no se sabe qué es: se piden todos los casilleros. Lo ya cargado se ve siempre.
  function campos(tipo, item){
    item = item || {};
    if(AG.es(tipo)) return AG.campos(tipo, item);
    const feed = (item.sis || GG.sistema()) === 'feedlot';
    const va = (cual, ...ks) => !item.id || !!item[cual] || ks.some(k => (item._tiene || []).includes(k));
    const n = (k, nombre, min, max, mas) => Object.assign({ k, n: nombre, t: 'num', min, max }, mas);
    const kg = [n('total', 'Total entregado en el día, si tenés solo el total (kg)', 0, 200000), n('sobranteKg', 'Lo que sobró, pesado (kg)', 0, 100000)];
    const tiene = (...ks) => ks.some(k => (item._tiene || []).includes(k));
    const seco = { k: 'muestras', n: 'Muestras de materia seca, en gramos y sin el recipiente', t: 'filas', col: [['f', 'Fresco', 'g'], ['s', 'Seco', 'g']], uno: 'muestra', max: 5000 };
    const ms = n('ms', 'Materia seca, si ya la tenés (%)', 1, 99);
    switch(tipo){
      case 'rcomedero': return [
        n('frente', 'Largo del comedero que usan; si comen de los dos lados, los dos sumados (m)', 0, 2000),
        { k: feed ? 'nota' : 'notaP', n: 'Score visual del comedero, antes de servir', t: 'op', op: feed ? NOTAS.feedlot : NOTAS.tambo },
        n('sobrante', 'Sobrante, a ojo (%)', 0, 50), n('pesaKg', 'Metros pesados: kilos que sobraron en ese tramo (kg)', 0, 100000), n('pesaM', 'Metros pesados: largo de ese tramo (m)', 0.1, 2000),
        { k: 'batea', n: 'Estado del comedero', t: 'op', op: [['limpio', 'Limpio'], ['con_fermentacion', 'Restos fermentados o calientes'], ['barro_agua', 'Agua o barro']] }].filter(c => !['sobrante', 'batea'].includes(c.k) || tiene(c.k)) // solo score visual o metros pesados
        .concat(tiene('compet') ? [{ k: 'compet', n: 'Competencia al servir', t: 'op', op: [['sin_competencia', 'Comen parejo'], ['moderada', 'Moderada al servir'], ['alta', 'Alta, se amontonan']] }] : []);
      // Anotador: kilos aproximados, no cambia la ración de Nutrición
      case 'rracion': return [{ k: 'por', n: 'Los kilos son', t: 'op', op: [['animal', feed ? 'Por animal' : 'Por vaca'], ['corral', 'Todo el corral']], fijo: 'animal', corto: true },
        { k: 'base', n: 'Los kilos están en', t: 'op', op: [['tc', 'Tal cual'], ['ms', 'Materia seca']], fijo: 'tc', corto: true },
        { k: 'comidas', n: 'Kilos por día', t: 'filas', col: [['al', 'Alimento', 'txt'], ['kg', 'Kilos', 'g']], uno: 'alimento', max: 100000, pre: (item.mezcla || []).length ? item.mezcla.map(x => x.nombre) : ['Silo', 'Alfalfa', 'Balanceado'] },
        n('cab', 'Animales que comen', 1, 20000)];
      case 'rmezcladora': return [n('tam', 'Tamaño de la mezcladora (kg por mezcla)', 1, 100000),
        { k: 'ing', n: 'Lo que se carga en una mezcla', t: 'filas', col: [['al', 'Ingrediente', 'txt'], ['kg', 'Kilos', 'g']], uno: 'ingrediente', max: 100000, de: 3, pre: item.ing || [] },
        n('mezclas', 'Mezclas por día', 0, 100), n('min', 'Cuánto mezcla (min)', 0, 240)];
      case 'rmezcla': return [n('capacidad', 'Capacidad del mixer (kg)', 200, 40000), { k: 'turnos', n: 'Entregas por día', t: 'op', op: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], corto: true }, n('tiempo', 'Mezcla con todo cargado (min)', 0, 120), n('ciclo', 'Vuelta completa, con la carga y el reparto (min)', 0, 600),
        { k: 'cuchillas', n: 'Cuchillas y picado', t: 'op', op: [['ok', 'Normal'], ['desgaste', 'Cuchillas gastadas'], ['sobrepicado', 'Sobrepicado']] }];
      case 'rpenn': return [n('t19', 'Más de 19 mm', 0, 5000), n('t8', '8 a 19 mm', 0, 5000), n('t4', '4 a 8 mm', 0, 5000), n('pan', 'Fondo', 0, 5000), n('grano', 'Grano que quedó en las tres cribas (opcional)', 0, 5000)];
      case 'rcarga': return [{ k: 'crono', n: 'Cronómetro', t: 'crono' }].concat((item.mezcla || []).map(x => n('kg:' + x.key, x.nombre + ', balanza en esta carga (kg)', 0, 100000)),
        !feed && !tiene('mzMarca', 'mzVals') ? [] : [{ k: 'mzMarca', g: PAREJA, n: 'Qué se midió', t: 'op', op: MARCAS, corto: true }, { k: 'mzVals', g: PAREJA, n: 'Una muestra cada 10 a 12 metros, de 300 a 400 gramos', t: 'filas', col: [['v', 'Valor']], uno: 'muestra', min: 0, max: 100, de: 10 }]);
      case 'rmixer': return (item.mezcla || []).map(x => n('kg:' + x.key, x.nombre + ' (kg en el día)', 0, 100000)).concat(kg);
      case 'rsilo': return [n('largo', item._est === 'Bunker / Trinchera' ? 'Largo que queda, sin la rampa (m)' : 'Largo que queda, en el piso (m)', 0, 500)].concat(cubicar(n, item), seco, ms, n('ph', 'pH', 0, 14), n('temp', 'Temperatura del frente (°C)', -5, 90), n('amb', 'Temperatura del ambiente (°C)', -15, 55), n('avance', 'Avance del frente (cm/día)', 0, 500),
        { k: 'pinchazos', g: 'Densidad con el calador', n: 'Pinchazos: peso recién calado', t: 'filas', col: [['lugar', 'Lugar', 'sel', ['Arriba', 'Medio', 'Abajo', 'Costado']], ['prof', 'Hondo, cm'], ['peso', 'Peso, g', 'g'], ['temp', '°C']], uno: 'pinchazo', max: 5000 },
        n('calador', 'Diámetro de adentro del calador (cm)', 1, 30, { g: 'Densidad con el calador', fijo: item.calador || 5 }));
      case 'rlote': return [seco, ms, { k: 'cortes', n: 'Cortes con marco: peso fresco de todo lo cortado', t: 'filas', col: [['p', 'Peso, g', 'g'], ['m', 'Marco, m²']], uno: 'corte', max: 50000 }, n('altura', 'Altura de corte (cm)', 0, 300), n('cobertura', 'Cobertura (%)', 0, 100), n('plantas', 'Plantas por m²', 0, 5000)];
      case 'rguardado': return [n('cantidad', 'Cuánto queda' + (item.unidad ? ' (' + item.unidad + ')' : ''), 0, 1000000)]
        .concat(va('rollo', 'pesoUno', 'pesos', 'capa', 'guardado') ? [n('pesoUno', 'Peso de cada rollo o fardo, aproximado (kg)', 1, 2000), { k: 'pesos', g: DE_A_UNO, n: 'Rollos o fardos pesados (kg cada uno)', t: 'filas', col: [['v', 'Kilos']], uno: 'peso', min: 1, max: 2000 }, n('capa', 'Capa de afuera dañada (cm)', 0, 100),
          { k: 'guardado', n: 'Cómo están guardados los rollos', t: 'op', op: [['galpon', 'En galpón'], ['tapado_alto', 'Tapados, sin tocar el suelo'], ['tapado_suelo', 'Tapados, sobre el suelo'], ['aire_alto', 'Sin tapar, sin tocar el suelo'], ['aire_suelo', 'Sin tapar, sobre el suelo']] }] : [], seco, ms);
      case 'ragua': return [{ k: 'corral', n: 'Corral', t: 'corral', fijo: item.corral || '' }, n('ce', 'Conductividad', 0, 100000), { k: 'unidad', n: 'Unidad del aparato', t: 'op', op: [['us', 'µS/cm'], ['ms', 'mS/cm'], ['ppm', 'ppm']], fijo: item.unidad || 'us', corto: true },
        n('ph', 'pH', 0, 14), n('temp', 'Temperatura (°C)', 0, 60),
        { k: 'donde', n: 'Dónde se midió', t: 'op', op: [['bebedero', 'Bebedero'], ['tanque', 'Tanque'], ['pozo', 'Salida del pozo'], ['represa', 'Represa'], ['rio', 'Río o canal'], ['red', 'Red o canilla']], fijo: item.donde || '', corto: true },
        { k: 'sol', n: 'Sol o sombra', t: 'op', op: [['sol', 'Al sol'], ['sombra', 'A la sombra']], corto: true },
        { k: 'toma', n: 'Quién la toma', t: 'multi', op: feed ? TOMAN_FEEDLOT : TOMAN, fijo: item.toma || [], corto: true },
        { k: 'algas', n: 'Algas o verdín a la vista', t: 'si' }, { k: 'sedimento', n: 'Sedimento o agua turbia', t: 'si' },
        n('largo', 'Largo del bebedero (m)', 0.1, 200), n('ancho', 'Ancho del bebedero (m)', 0.1, 50)];
      case 'ranimal': {
        // Bosta, rumia y competencia al servir ya no se piden (24-12-2026): se ven solo en lo que se cargó antes
        const vacas = (k, nombre, min, max) => ({ k, n: nombre, t: 'filas', col: [['v', 'Valor'], ['car', 'Caravana (opcional)', 'txt']], uno: 'vaca', min, max });
        const bosta = { k: 'bosta', n: 'Nota de bosta', t: 'op', op: [['1', '1. Muy líquida'], ['2', '2. Blanda, sin forma'], ['3', '3. Torta de 3 a 4 cm'], ['4', '4. Firme'], ['5', '5. Muy dura']] };
        const rumia = [n('miradas', (feed ? 'Animales mirados' : 'Vacas miradas') + ' para la rumia', 1, 5000), n('rumiando', feed ? 'De esos, cuántos rumiaban' : 'De esas, cuántas rumiaban', 0, 5000)];
        const viejo = tiene('bosta', 'miradas', 'rumiando') ? [bosta].concat(rumia) : [];
        if(feed) return viejo;
        const lote = (va('lote', 'cantidad', 'peso') || item.cant ? [n('cantidad', 'Cantidad de animales', 1, 20000), n('peso', 'Peso promedio, a ojo (kg)', 20, 1200)] : [])
          .concat(va('cant', 'litros') ? [n('litros', 'Litros por vaca y por día, los que informan', 0.1, 80)] : []);
        const lugar = [{ k: 'sombra', g: 'Sombra y piso', n: 'Sombra', t: 'op', op: [['si', 'Hay'], ['no', 'No hay']], corto: true }, { k: 'piso', g: 'Sombra y piso', n: 'Piso', t: 'op', op: [['seco', 'Seco'], ['barro', 'Con barro']], corto: true }];
        if(item.guachera) return lote.concat(lugar);
        return lote.concat(viejo, vacas('cc', 'Condición corporal (1 a 5), una por vaca', 1, 5))
          .concat(va('preparto', 'orina', 'sales', 'salesG') ? [vacas('orina', 'pH de orina en el preparto, uno por vaca', 4, 9.5),
            { k: 'sales', n: 'Sales aniónicas en el preparto', t: 'op', op: [['si', 'Les dan'], ['no', 'No les dan']], corto: true }, n('salesG', 'Sales por vaca (g por día)', 0, 2000)] : [], lugar);
      }
      case 'rpesada': return [{ k: 'tandas', n: 'Por tandas en la balanza: cabezas y kilos de todas juntas', t: 'filas', col: [['cab', 'Cabezas'], ['kg', 'Kilos juntos', 'g']], uno: 'tanda', min: 0, max: 100000 },
        n('peso', 'O el peso promedio, si ya lo tenés (kg por cabeza)', 20, 1500), n('cabezas', 'Cabezas pesadas', 1, 20000), { k: 'con', n: 'Peso tomado con', t: 'op', op: [['balanza', 'Balanza'], ['estimado', 'A ojo']], fijo: 'balanza', corto: true }];
      case 'rcontrol': return [{ k: 'dia', n: 'Día del control', t: 'fecha' }, { k: 'vacas', n: 'Litros de cada vaca. Si tenés solo el total del día, ponelo en Mañana', t: 'filas', col: [['car', 'Caravana', 'txt'], ['am', 'Mañana'], ['pm', 'Tarde']], uno: 'vaca', max: 80 }];
      case 'rleche': return [{ k: 'dia', n: 'Día del vale', t: 'fecha' }, n('litros', 'Litros del tanque', 1, 500000), n('temp', 'Temperatura (°C)', 0, 40),
        { k: 'inhib', g: VALE, n: 'Inhibidores', t: 'op', op: [['-', 'Negativo'], ['+', 'Positivo']], corto: true }, n('crios', 'Crioscopía, con o sin el signo menos', -1, 1, { g: VALE }), n('aguado', 'Aguado (%)', 0, 100, { g: VALE }),
        n('grasa', 'Grasa butirosa (%)', 0, 15, { g: ANALISIS }), n('proteina', 'Proteína (%)', 0, 15, { g: ANALISIS }), n('ccs', 'Células somáticas (cel/ml)', 0, 100000000, { g: ANALISIS }), n('mesofilos', 'Mesófilos (UFC/ml)', 0, 1000000000, { g: ANALISIS }), n('urea', 'Urea (mg/dl)', 0, 200, { g: ANALISIS })];
    }
    return [];
  }

  const prom = l => l.reduce((s, v) => s + v, 0) / l.length, coma = (v, d) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: d ?? 2 });
  // Materia seca: cada muestra vale igual. Las que no tienen el peso seco quedan pendientes.
  function materiaSeca(v, tipo){
    const l = (v.muestras || []).filter(m => m.f > 0 && m.s > 0);
    // En la pastura, Forrajes junta las muestras y cuentan según lo que pesan
    if(l.length && tipo === 'rlote') return Number((l.reduce((s, m) => s + m.s, 0) / l.reduce((s, m) => s + m.f, 0) * 100).toFixed(2));
    if(l.length) return Number(prom(l.map(m => m.s / m.f * 100)).toFixed(2));
    return v.ms > 0 ? v.ms : null;
  }
  const faltaSeco = v => (v.muestras || []).some(m => m.f > 0 && !(m.s > 0));
  const rumia = v => v.miradas > 0 && v.rumiando !== undefined ? Math.round(v.rumiando / v.miradas * 100) : null;

  const BANDEJAS = ['t19', 't8', 't4', 'pan'], suma = l => (l || []).reduce((s, x) => s + (x.kg || 0), 0);
  const caravana = s => String(s ?? '').trim().toLowerCase().replace(/[\s\-_]/g, '').replace(/^([a-z]*)0+(?=\d)/, '$1');
  const litros = l => (l || []).map(x => (x.am || 0) + (x.pm || 0));
  // Lo que no puede ser, antes de guardar. '' si está bien. Lo que falta no frena: ver limpio.
  function error(tipo, v, item){
    if(AG.es(tipo)) return AG.error(tipo, v || {}, item);
    if(tipo === 'rcontrol'){
      const l = (v.vacas || []).filter(x => caravana(x.car)), c = l.map(x => caravana(x.car)), rep = l.find((x, i) => c.indexOf(c[i]) !== i);
      if(rep) return 'La caravana ' + rep.car + ' está dos veces.';
      if(litros(v.vacas).some(x => !(x > 0))) return 'Hay una vaca con 0 litros: sacala o corregila.';
    }
    if(tipo === 'rpesada'){
      if((v.tandas || []).some(x => x.cab % 1) || v.cabezas % 1) return 'Las cabezas van sin decimales.';
      const p = pesada(v);
      if(p && !(p.peso >= 20 && p.peso <= 1500)) return 'Da ' + coma(p.peso, 0) + ' kg por cabeza: revisá las cabezas y los kilos de cada tanda.';
    }
    if(tipo === 'ranimal' && v.cantidad % 1 || tipo === 'rracion' && v.cab % 1) return 'La cantidad de animales va sin decimales.';
    if(tipo === 'ranimal' && v.salesG > 0 && v.sales === 'no') return 'Dice que no les dan sales y hay gramos cargados.';
    if(tipo === 'rpenn'){
      if(BANDEJAS.every(x => v[x] === 0)) return 'Las cuatro bandejas están en 0.';
      if(v.grano > v.t19 + v.t8 + v.t4) return 'El grano no puede pesar más que lo que quedó en las tres cribas.';
    }
    if(tipo === 'rcomedero' && v.pesaM > v.frente) return 'Pesaste más metros que los del comedero.';
    if((v.muestras || []).some(m => m.s > m.f)) return 'El peso seco no puede ser mayor que el fresco.';
    if(v.rumiando > v.miradas) return 'No pueden rumiar más animales que los mirados.';
    return '';
  }
  // Se guarda aunque falten datos. Devuelve lo que ya sirve (v) y qué falta para usar el resto (faltan).
  function limpio(tipo, v0){
    if(AG.es(tipo)) return AG.limpio(tipo, v0 || {});
    const v = Object.assign({}, v0), faltan = [], hay = k => v[k] !== undefined;
    const sacar = (t, ...ks) => { faltan.push(t); ks.forEach(k => { delete v[k]; }); };
    const filas = (k, sirve, t) => { const l = v[k] || [], bien = l.filter(sirve); if(bien.length === l.length) return; faltan.push(t); if(bien.length) v[k] = bien; else delete v[k]; };
    filas('muestras', m => m.f > 0, 'el peso fresco de una muestra');
    filas('pinchazos', p => p.peso === undefined || p.prof > 0, 'la profundidad de un pinchazo');
    filas('cortes', c => c.p > 0 && c.m > 0, 'el peso o el marco de un corte');
    if(tipo === 'rcontrol') filas('vacas', x => caravana(x.car), 'la caravana de una vaca');
    if(tipo === 'rpesada'){
      filas('tandas', x => x.cab > 0 && x.kg > 0, 'las cabezas o los kilos de una tanda');
      if(!pesada(v) && hay('cabezas')) sacar('el peso', 'cabezas');
    }
    if(tipo === 'rpenn' && BANDEJAS.concat('grano').some(hay) && !BANDEJAS.every(hay)) sacar('las cuatro bandejas (si una quedó vacía va 0)', ...BANDEJAS, 'grano');
    if(tipo === 'rcomedero' && hay('pesaKg') !== hay('pesaM')) sacar(hay('pesaKg') ? 'los metros del tramo pesado' : 'los kilos del tramo pesado', 'pesaKg', 'pesaM');
    if(tipo === 'rcarga' && (v.mzVals || []).length && !v.mzMarca) sacar('qué se midió en las muestras de mezcla pareja', 'mzVals');
    if(tipo === 'rsilo' && midio(v) && (!v.est || !(v.largo > 0) || v.est !== 'Bolsa' && (!(v.abajo > 0) || !hay('arriba')) || !(volumen(v) > 0)))
      sacar('para cubicar, ' + (!v.est ? 'la forma del silo' : !(v.largo > 0) ? 'el largo que queda' : v.est === 'Bolsa' ? 'el ancho, o la cinta por encima con el ancho que apoya' : !(v.abajo > 0) || !hay('arriba') ? 'el ancho en el piso o el de arriba' : 'el alto'), ...MEDIDAS);
    if(hay('rumiando') !== hay('miradas')) sacar('los animales mirados o cuántos rumiaban', 'rumiando', 'miradas');
    if(tipo === 'rleche' && !hay('litros') && Object.keys(v).some(k => k !== 'dia')) sacar('los litros');
    return { v, faltan };
  }
  const falta = (tipo, v) => { const l = limpio(tipo, v || {}).faltan; return l.length ? 'Falta cargar: ' + l.join('; ') + '.' : ''; };
  // La cuenta que se ve mientras se carga
  function cuenta(tipo, v, item){
    if(AG.es(tipo)) return AG.cuenta(tipo, v, item);
    if(tipo === 'rcontrol'){ const l = litros(v.vacas); return l.length ? l.length + (l.length === 1 ? ' vaca, ' : ' vacas, ') + coma(prom(l), 1) + ' litros por vaca.' : ''; }
    if(tipo === 'rpenn'){
      const k = ['t19', 't8', 't4', 'pan'], t = k.reduce((s, x) => s + (v[x] || 0), 0);
      return t > 0 && k.every(x => v[x] !== undefined) ? 'En % del total: ' + k.map(x => coma(v[x] / t * 100, 0)).join(' / ') + '.' : 'En gramos o en %, las cuatro bandejas.';
    }
    if(tipo === 'rracion' && (v.comidas || []).length){
      const t = suma(v.comidas), todo = v.por === 'corral', a = item && item.sis === 'feedlot' || !(item && item.sis) && GG.sistema() === 'feedlot' ? 'animal' : 'vaca';
      return 'Suman ' + coma(t, 1) + ' kg ' + (todo ? 'en el corral' : 'por ' + a) + (v.cab > 0 ? ', ' + coma(todo ? t / v.cab : t * v.cab, todo ? 1 : 0) + ' kg ' + (todo ? 'por ' + a : 'en el corral') : '') + '.';
    }
    if(tipo === 'rmezcladora' && (v.ing || []).length){ const t = suma(v.ing); return 'Suman ' + coma(t, 1) + ' kg por mezcla' + (v.mezclas > 0 ? ', ' + coma(t * v.mezclas, 0) + ' kg por día' : '') + '.'; }
    if(tipo === 'rpesada'){ const p = (v.tandas || []).length ? pesada(v) : null; return p ? 'Promedio: ' + coma(p.peso, 1) + ' kg por cabeza, en ' + p.cabezas + (p.cabezas === 1 ? ' cabeza.' : ' cabezas.') : ''; }
    if(tipo === 'rcomedero' && v.pesaKg !== undefined && v.pesaM > 0) return coma(v.pesaKg / v.pesaM, 1) + ' kg por metro' + (v.frente > 0 ? ', ' + coma(v.pesaKg / v.pesaM * v.frente, 0) + ' kg en todo el comedero.' : '. Para llevarlo a todo el comedero hace falta el largo.');
    if(tipo === 'rcarga'){ const l = vals(v.mzVals), k = Object.keys(v).filter(x => x.startsWith('kg:')); return [k.length && 'Cargado: ' + coma(k.reduce((s, x) => s + v[x], 0), 0) + ' kg.', l.length && 'Mezcla pareja: ' + l.length + ' de 10 muestras, de ' + coma(Math.min(...l)) + ' a ' + coma(Math.max(...l)) + '.'].filter(Boolean).join(' '); }
    if(['rsilo', 'rlote', 'rguardado'].includes(tipo)){
      const m = materiaSeca(v, tipo), t = [];
      if(tipo === 'rsilo'){
        const vol = volumen(v), d = densidad(v), dens = d || (m !== null ? GGSilos.densidadSinMedir(m) : null), av = midio(v) && v.est ? GGSilos.aviso(silo(v)) : '';
        if(vol > 0) t.push('Quedan ' + coma(vol, 0) + ' m³' + (dens ? ', ' + coma(vol * dens / 1000, 0) + ' toneladas frescas' + (m !== null ? ' y ' + coma(vol * dens * m / 100000, 0) + ' de materia seca' : '') + (d ? '' : ', con densidad estimada') : '') + '.');
        if(d) t.push('Densidad: ' + coma(d, 0) + ' kg/m³.');
        if(av) t.push(av);
      }
      if(tipo === 'rlote' && (v.cortes || []).length) t.push(biomasa(v) !== null ? 'Hay ' + coma(biomasa(v), 0) + ' kg de materia seca por hectárea.' : 'Para los kilos por hectárea falta la materia seca.');
      if((v.pesos || []).length) t.push('Promedio: ' + coma(prom(vals(v.pesos)), 0) + ' kg cada uno.');
      const uno = pesoRollo(v); if(uno && v.cantidad > 0) t.push('Quedan ' + coma(uno * v.cantidad / 1000, 1) + ' toneladas.');
      return t.map(x => x + ' ').join('') + (m !== null ? 'Materia seca: ' + coma(m, 1) + '%. ' : '') + (faltaSeco(v) ? 'Falta el peso seco: podés guardar y completarlo después.' : '');
    }
    if(tipo === 'ranimal'){
      const r = rumia(v), l = (v.cc || []).map(x => x.v).filter(x => x > 0), o = (v.orina || []).map(x => x.v).filter(x => x > 0);
      return [r !== null && 'Rumiando: ' + r + '%.', l.length && 'Condición corporal: ' + coma(prom(l)) + ' en ' + l.length + (l.length === 1 ? ' vaca.' : ' vacas.'), o.length && 'pH de orina: ' + coma(prom(o), 1) + '.'].filter(Boolean).join(' ');
    }
    return '';
  }

  const x_ = l => l.length + (l.length === 1 ? ' muestra' : ' muestras') + ', de ' + coma(Math.min(...vals(l))) + ' a ' + coma(Math.max(...vals(l)));
  // Kilos de cada rollo: los pesados mandan sobre el aproximado
  const pesoRollo = v => (v.pesos || []).length ? Math.round(prom(vals(v.pesos))) : v.pesoUno || null;
  // Lo cargado, en palabras. Sirve en el celular y en la notebook.
  function texto(tipo, v, item){
    v = v || {};
    if(AG.es(tipo)) return AG.texto(tipo, v);
    const l = campos(tipo, Object.assign({}, item, { _est: v.est, _tiene: Object.keys(v) })), conocidas = new Set(l.map(c => c.k));
    if(tipo === 'rmixer') Object.keys(v.nombres || {}).forEach(k => { if(!conocidas.has('kg:' + k) && v['kg:' + k] !== undefined) l.unshift({ k: 'kg:' + k, n: v.nombres[k] + ' (kg en el día)', t: 'num' }); });
    if(tipo === 'rcarga') Object.keys(v.nombres || {}).forEach(k => { if(!conocidas.has('kg:' + k) && v['kg:' + k] !== undefined) l.splice(1, 0, { k: 'kg:' + k, n: v.nombres[k] + ' (kg)', t: 'num' }); });

    const unidad = c => (c.k === 'ce' ? { us: ' µS/cm', ms: ' mS/cm', ppm: ' ppm' }[v.unidad || 'us'] : c.k === 'cantidad' && v.en ? ' ' + v.en : (c.n.match(/\((kg|g por día|cm\/día|cm|min|m|%|°C)\b|\((%|°C)\)/) || ['', ''])[0].replace('(', ' ').replace(')', ''));
    const cub = tipo === 'rsilo' && volumen(v) > 0, d = tipo === 'rsilo' ? densidad(v) : null;
    return l.filter(c => v[c.k] !== undefined && c.k !== 'unidad' && !(c.k === 'est' && !midio(v)) && !(c.k === 'calador' && !d)).map(c => {
      const x = v[c.k], nom = c.n.replace(/ \(.*\)/, '').split(/[,;]/)[0], elegido = k => (c.op.find(o => o[0] === k) || [])[1] || k;
      if(c.k === 'crono'){ const t = tiempos(x), N = v.nombres || {};
        return [x.marcas.length && 'Orden: ' + x.marcas.map(m => N[m[0]] || m[0]).join(', '), t.carga !== undefined && 'carga ' + coma(t.carga, 1) + ' min', t.mezcla !== undefined && 'mezcla ' + coma(t.mezcla, 1) + ' min', t.reparto !== undefined && 'reparto ' + coma(t.reparto, 1) + ' min', !x.fin && 'cronómetro sin terminar'].filter(Boolean).join(' · '); }
      if(c.k === 'mzMarca') return v.mzVals ? 'Mezcla pareja, ' + elegido(x) + ': ' + x_(v.mzVals) : '';
      if(c.k === 'mzVals') return v.mzMarca ? '' : 'Mezcla pareja: ' + x_(x);
      if(c.k === 'por' || c.k === 'base') return '';
      if(c.k === 'comidas' || c.k === 'ing') return x.map(y => (y.al || 'Sin nombre') + ' ' + coma(y.kg, 1) + ' kg').join(', ') + (c.k === 'ing' ? ' por mezcla' : (v.por === 'corral' ? ' en el corral' : ' por animal') + (v.base === 'ms' ? ', en materia seca' : ''));
      if(c.k === 'vacas') return cuenta(tipo, v).slice(0, -1);
      if(c.k === 'tandas') return x.length + (x.length === 1 ? ' tanda. ' : ' tandas. ') + cuenta(tipo, v).slice(0, -1);
      if(c.k === 'con' && !(v.peso > 0)) return '';
      if(c.k === 'peso' && tipo === 'rpesada') return 'Peso promedio: ' + coma(x, 1) + ' kg';
      if(c.t === 'op') return nom + ': ' + elegido(x);
      if(c.t === 'multi') return x.length ? nom + ': ' + x.map(elegido).join(', ') : '';
      if(c.t === 'si') return x ? nom : '';
      if(c.t === 'fecha') return nom + ': ' + x.split('-').reverse().join('/');
      if(c.t === 'txt' || c.t === 'corral') return x ? nom + ': ' + x : '';
      if(c.k === 'pinchazos') return x.length + (x.length === 1 ? ' pinchazo' : ' pinchazos') + (d ? ', densidad ' + coma(d, 0) + ' kg/m³' : '');
      if(c.k === 'cortes') return x.length + (x.length === 1 ? ' corte' : ' cortes') + (biomasa(v) !== null ? ', ' + coma(biomasa(v), 0) + ' kg de materia seca por hectárea' : '');
      if(c.k === 'pesos') return x.length + (x.length === 1 ? ' pesado' : ' pesados') + ', ' + coma(prom(vals(x)), 0) + ' kg cada uno';
      if(c.k === 'anchos' || c.k === 'altos') return (c.k === 'anchos' ? 'Ancho: ' : 'Alto: ') + coma(prom(vals(x))) + ' m en ' + x.length + (x.length === 1 ? ' lugar' : ' lugares');
      if(c.t === 'filas') return c.k === 'muestras' ? x.length + (x.length === 1 ? ' muestra' : ' muestras') + (faltaSeco(v) ? ', falta el peso seco' : ', materia seca ' + coma(materiaSeca(v, tipo), 1) + '%')
        : nom + ': ' + coma(prom(x.map(y => y.v))) + ' en ' + x.length + (x.length === 1 ? ' vaca' : ' vacas');
      if(c.k === 'miradas' && rumia(v) === null) return 'Animales mirados: ' + x;
      if(c.k === 'miradas') return 'Rumiando: ' + rumia(v) + '% (' + v.rumiando + ' de ' + v.miradas + ')';
      if(c.k === 'rumiando') return '';
      return nom + ': ' + coma(x, c.k === 'crios' ? 4 : 2) + unidad(c);
    }).concat(cub ? ['Volumen: ' + coma(volumen(v), 0) + ' m³'] : []).filter(Boolean);
  }

  // Lista del campo abierto, con los nombres que usa cada módulo. Sin cantidades ni resultados.
  function armarLista(){
    const est = GG.establecimiento();
    if(!est) return null;
    const suyo = x => !x.establishmentId || String(x.establishmentId) === String(est.id), r = GG.rodeo() || {};
    const b = ((GG.leer(CLAVES.FORRAJE) || {}).byEstab || {})[est.id] || {}, bal = GG.leer(CLAVES.BALANCE_PUENTE) || {};
    const puente = String(bal.establishmentId) === String(est.id) ? bal.corrales || {} : {};
    const grupos = (r.corrales || []).concat(r.corralesNRC || []).filter(c => c.nombreCorral || c.nombre || c.categoria);
    // La guachera va solo si se lleva por cantidad: se cuentan y se pesan los terneros
    const gua = c => /guachera|terner/i.test((c.categoria || '') + ' ' + (c.nombreCorral || c.nombre || '')), lote = c => (r.corralesNRC || []).includes(c);
    const pre = c => c.etapa === 'preparto' || /pre ?-?parto/i.test((c.categoria || '') + ' ' + (c.nombreCorral || c.nombre || ''));
    // Ordeñe sin caravanas cargadas: la cantidad, el peso y los litros son los de todo el corral, como en Rodeo
    const con = new Set((r.animales || []).filter(a => a.activo !== false).map(a => String(a.corralId))), cant = c => !lote(c) && !con.has(String(c.id)) && !pre(c) && c.etapa !== 'seca' && !/\bsecas?\b/i.test(c.nombre || '');
    const corrales = grupos.filter(c => lote(c) || !gua(c)).map(c => ({ cant: cant(c) || undefined, id: String(c.id), nombre: c.nombreCorral || c.nombre || c.categoria, preparto: pre(c) || undefined, lote: lote(c) || undefined, guachera: gua(c) || undefined }));
    // Feedlot: los corrales con animales en la fecha de la visita o hoy. La tropa que ya salió no se mide.
    const feed = GG.esFeedlot(), dias = [GG.fechaVisita(), GG.hoy()], esta = id => dias.some(f => GG.tropaPresente(id, f));
    const tropas = feed ? GG.feedlotAl(dias[0]).filter((c, i) => c.cab > 0 || GG.feedlotAl(dias[1])[i].cab > 0).map(c => ({ id: c.id, nombre: c.nombre })) : [];
    const raciones = ((GG.leer(CLAVES.NUTRICION) || {}).categorias || []).filter(c => suyo(c) && (!feed || esta(c.corralM4Id)) && c.istate !== 'guachera' && (c.ingredientes || []).some(i => i.alimentoKey))
      .map(c => ({ id: String(c.corralM4Id || c.id), nombre: c.nombre, mezcla: (puente[c.corralM4Id || c.id] || {}).mezcla || [] }));
    const UN = { tn_TC: 'toneladas', kg_TC: 'kg', tn_MS: 'toneladas de materia seca', kg_MS: 'kg de materia seca' };
    const aguas = {};
    (b.aguas || []).slice().sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).forEach(a => { aguas[a.punto] = { id: a.punto, nombre: a.punto, donde: a.donde || undefined, corral: a.corral || undefined, toma: a.toma || [] }; });
    const nut = GG.leer(CLAVES.NUTRICION) || {}, tam = GG.mezcladoraKg(est.id), ali = k => ((nut.baseAlimentos || {})[k] || {}).nombre;
    const balanceados = (nut.balanceados || []).filter(suyo).map(x => ({ id: String(x.id), nombre: x.nombre, tam: tam || undefined, ing: [...new Set((x.ingredientes || []).map(i => (ali(i.alimentoKey) || '').replace(/ \([\d.,]+% MS\)$/, '')).filter(Boolean))] }));
    const m1 = GG.leer(CLAVES.CAMPO) || {}, simple = l => (l || []).map(x => ({ id: String(x.id), nombre: x.nombre }));
    return Object.assign({
      tipo: 'gg-lista', version: 1, creado: new Date().toISOString(), campo: { id: est.id, name: est.name || est.nombre, system: est.system || est.sistema || '' },
      corrales: feed ? tropas : corrales, raciones, balanceados, silos: (b.silos || []).map(s => ({ id: String(s.id), nombre: s.nombre, est: FORMAS.some(f => f[0] === s.tipoEstructura) ? s.tipoEstructura : 'Puente / Torta', cubicado: GGSilos.volumen(s) > 0 || undefined, calador: s.calDiamCm || undefined })), lotes: simple(b.lotes),
      guardado: (b.rollos || []).map(x => ({ rollo: true, id: String(x.id), nombre: x.nombre, unidad: (x.formato || 'rollo').toLowerCase() + 's' })).concat((b.granos || []).map(x => ({ id: String(x.id), nombre: x.nombre, unidad: UN[x.unidadCarga] || 'toneladas' }))),
      aguas: Object.values(aguas), potreros: (m1.lots || []).filter(l => l.establishmentId === est.id).map(l => l.name).filter(Boolean)
    }, AG.lista());
  }
  const LISTAS = 'gg_celular_listas';
  const listas = () => GG.leer(LISTAS) || {};
  function guardarLista(x){
    if(!x || x.tipo !== 'gg-lista' || !x.campo || !x.campo.id) throw new Error('No es la lista de un campo');
    const t = listas(); t[x.campo.id] = x; localStorage.setItem(LISTAS, JSON.stringify(t));
  }
  return { PASOS, FOTOS, limpio, falta, pesoRollo, pasos, pesada, tiempos, esTipo, pasoDe, campos, error, cuenta, texto, materiaSeca, midio, silo, volumen, pinchazos, densidad, biomasa, vals, caravana, faltaSeco, rumia, prom, armarLista, listas, guardarLista };
})();

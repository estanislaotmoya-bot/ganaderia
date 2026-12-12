// ============================================================
// Gráficos comunes (usa libs/chart.umd.min.js).
// ============================================================
const Graf = {
  // Orden fijo, elegido para que se distinga también con daltonismo.
  COLORES: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  OTROS: '#94A39A',
  UNO: '#2F6B4F',
  vivos: {},

  caja(id, titulo, alto, nota){
    return `<div class="card" style="padding:16px;margin:0;min-width:0"><h3 style="margin:0 0 8px;font-size:14px">${titulo}</h3>
      <div style="position:relative;height:${alto || 240}px"><canvas id="${id}"></canvas></div>
      ${nota ? `<p class="note" style="margin:8px 0 0;font-size:12px">${nota}</p>` : ''}</div>`;
  },
  grilla(cajas){
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:14px;margin:14px 0">${cajas.join('')}</div>`;
  },

  dibujar(id, tipo, data, extra){
    const c = document.getElementById(id);
    if(!c || typeof Chart === 'undefined') return;
    if(Graf.vivos[id]) Graf.vivos[id].destroy();
    const e = extra || {};
    const eje = (titulo, mas) => Object.assign({ beginAtZero: true, grid: { color: '#e7e7e7' }, border: { color: '#c2c2c2' }, ticks: { color: '#666', precision: 0 },
      title: { display: !!titulo, text: titulo, color: '#666' } }, mas || {});
    data.datasets.forEach(d => {
      if(tipo === 'bar') Object.assign(d, { maxBarThickness: 34, borderRadius: 4, borderColor: '#fff', borderWidth: e.apilado ? 1 : 0 });
    });
    const horizontal = !!e.horizontal;
    const ejeVal = eje(e.ejeValor, { stacked: !!e.apilado, suggestedMax: e.max });
    const ejeCat = eje(e.ejeCat, { stacked: !!e.apilado, grid: { display: false } });
    if(tipo === 'scatter') ejeCat.type = 'linear';
    Graf.vivos[id] = new Chart(c, { type: tipo, data, options: {
      responsive: true, maintainAspectRatio: false, animation: false, indexAxis: horizontal ? 'y' : 'x',
      plugins: {
        legend: { display: data.datasets.length > 1, position: 'bottom', labels: { color: '#666', boxWidth: 12 } },
        tooltip: { callbacks: e.texto ? { label: e.texto } : {} }
      },
      scales: tipo === 'doughnut' ? {} : (horizontal ? { x: ejeVal, y: ejeCat } : { x: ejeCat, y: ejeVal })
    } });
  }
};

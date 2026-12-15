// ============================================================
// Forrajes: primero se ve lo cargado; la ficha para cargar se abre con un botón.
// ============================================================
(function(){
  const FICHAS = { Lote: 'Cargar una pastura', Silo: 'Cargar un silo', Rollo: 'Cargar rollos o fardos', Grano: 'Cargar un grano o subproducto' };
  Object.entries(FICHAS).forEach(([nom, texto]) => {
    const form = $('form' + nom);
    if(!form) return;
    const ficha = form.closest('.card'), lista = ficha.nextElementSibling;
    ficha.parentElement.insertBefore(lista, ficha);
    const abrir = () => { ficha.classList.remove('hidden'); };
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.onclick = () => { abrir(); ficha.scrollIntoView({ behavior: 'smooth' }); };
    lista.querySelector('.card-header').append(b);
    // Con un borrador sin guardar, la ficha queda a la vista
    if(!form.querySelector('[data-aviso-borrador]')) ficha.classList.add('hidden');
    // Al guardar o limpiar, se vuelve a la lista
    form.addEventListener('reset', () => ficha.classList.add('hidden'));
    $('btnReset' + nom + 'Form').textContent = 'Cancelar';
    const editar = window['editar' + nom];
    window['editar' + nom] = id => { abrir(); editar(id); };
  });
})();

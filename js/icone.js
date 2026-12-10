// Icone a linea (stile COMKEY: tratto spesso, angoli arrotondati, colore del testo).
// Testi fissi scritti qui, mai dati dell'utente: per questo si possono inserire come SVG.

const DISEGNI = {
  buca: '<path d="M4 10a4 4 0 0 1 8 0v9H4zM12 10h8v9h-8M8 19v3M16 6V3h3"/>',
  vetrina: '<path d="M3 4h18v12H3zM3 20h18M8 4v12"/>',
  mano: '<path d="M7 11V6a2 2 0 0 1 4 0v4M11 9V4a2 2 0 0 1 4 0v6M15 9a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-3-5a2 2 0 0 1 3-2l2 2"/>',
  spunta: '<polyline points="4 12 10 18 20 6"/>',
  divieto: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  indietro: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  chiudi: '<path d="M6 6l12 12M18 6 6 18"/>',
  mappa: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  elenco: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  posizione: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  aggiorna: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  attesa: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cerca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'
};

/** Restituisce un elemento <svg> con l'icona richiesta (decorativa: i lettori di schermo la saltano). */
export function icona(nome, lato = 22, spessore = 2.4) {
  const t = document.createElement('template');
  t.innerHTML = '<svg width="' + lato + '" height="' + lato + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="' + spessore + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    (DISEGNI[nome] || '') + '</svg>';
  return t.content.firstChild;
}

/** Nome breve e icona per i valori "dove" del foglio (Buca delle lettere, Sotto la vetrina, Consegna a mano). */
export function descriviDove(valore) {
  const v = String(valore || '').toLowerCase();
  if (v.includes('buca')) return { breve: 'Buca', icona: 'buca' };
  if (v.includes('vetrina')) return { breve: 'Vetrina', icona: 'vetrina' };
  if (v.includes('mano')) return { breve: 'A mano', icona: 'mano' };
  return { breve: valore, icona: null };
}

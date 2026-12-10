// Filtri per zona e categoria: valgono per la mappa, per l'elenco e per i contatori in alto.
// I valori arrivano dalle colonne "Zona" e "Categoria" del foglio. "Bar" e "bar " contano come uguali.
import { leggi, scrivi } from './archivio.js';
import { normalizza } from './elenco.js';
import { FILTRI_STATO } from './campagne/lettere.js';

const SENZA = '__senza__'; // valore del filtro per "senza zona" / "senza categoria"
let scelti = { zona: '', categoria: '', stato: '', ...(leggi('filtri') || {}) };

const campi = [
  { campo: 'zona', select: document.getElementById('filtro-zona'), tutte: 'Zona', senza: 'Senza zona' },
  { campo: 'categoria', select: document.getElementById('filtro-categoria'), tutte: 'Categoria', senza: 'Senza categoria' }
];

export const filtriAttivi = () => Boolean(scelti.zona || scelti.categoria);

/** Filtro "Stato": con "Tutte" passano tutte tranne le chiuse/inesistenti. */
export function applicaStato(attivita, statoDi) {
  const voce = FILTRI_STATO.find((v) => v.valore === scelti.stato) || FILTRI_STATO[0];
  return attivita.filter((a) => voce.passa(statoDi(a)));
}

function passa(a, campo) {
  const scelto = scelti[campo];
  if (!scelto) return true;
  const chiave = normalizza(a[campo]);
  return scelto === SENZA ? !chiave : chiave === scelto;
}

/** Le attività che passano i filtri scelti. */
export function applicaFiltri(attivita) {
  if (!filtriAttivi()) return attivita;
  return attivita.filter((a) => passa(a, 'zona') && passa(a, 'categoria'));
}

/**
 * Riempie i due menu con i valori presenti nei dati (e il numero di attività per ognuno).
 * Ogni menu conta le attività che passano l'ALTRO filtro: così "Piumazzo (30)" con "Bar" scelto
 * vuol dire 30 bar a Piumazzo. La barra resta nascosta finché nel foglio non ci sono zone né categorie.
 */
export function disegnaFiltri(attivita, alCambio) {
  let qualcosa = false;
  for (const { campo, select, tutte, senza } of campi) {
    const altro = campo === 'zona' ? 'categoria' : 'zona';
    const base = attivita.filter((a) => passa(a, altro));
    const gruppi = new Map(); // chiave -> { etichetta, n }
    let vuote = 0;
    for (const a of base) {
      const chiave = normalizza(a[campo]);
      if (!chiave) { vuote++; continue; }
      const g = gruppi.get(chiave);
      if (g) g.n++;
      else gruppi.set(chiave, { etichetta: String(a[campo]).trim(), n: 1 });
    }
    if (attivita.some((a) => normalizza(a[campo]))) qualcosa = true;

    const opzioni = [['', tutte]]; // senza numero: nel menu chiuso il testo deve stare in mezza riga
    [...gruppi.entries()]
      .sort((x, y) => x[1].etichetta.localeCompare(y[1].etichetta, 'it'))
      .forEach(([chiave, g]) => opzioni.push([chiave, g.etichetta + ' (' + g.n + ')']));
    if (vuote) opzioni.push([SENZA, senza + ' (' + vuote + ')']);
    // Un filtro scelto che non esiste più (es. zona rinominata nel foglio) resta visibile con 0.
    if (scelti[campo] && !opzioni.some(([v]) => v === scelti[campo])) {
      opzioni.push([scelti[campo], scelti[campo] + ' (0)']);
    }

    select.replaceChildren(...opzioni.map(([valore, testo]) => {
      const o = document.createElement('option');
      o.value = valore;
      o.textContent = testo;
      return o;
    }));
    select.value = scelti[campo];
    select.classList.toggle('filtro-acceso', Boolean(scelti[campo]));
    select.onchange = () => {
      scelti = { ...scelti, [campo]: select.value };
      scrivi('filtri', scelti);
      alCambio();
    };
  }
  // Menu "Stato": voci fisse. A menu chiuso "Tutte" si legge "Stato".
  const sel = document.getElementById('filtro-stato');
  sel.replaceChildren(...FILTRI_STATO.map((v) => {
    const o = document.createElement('option');
    o.value = v.valore;
    o.textContent = v.valore ? v.testo : 'Stato';
    return o;
  }));
  sel.value = FILTRI_STATO.some((v) => v.valore === scelti.stato) ? scelti.stato : '';
  sel.classList.toggle('filtro-acceso', Boolean(sel.value));
  sel.onchange = () => {
    scelti = { ...scelti, stato: sel.value };
    scrivi('filtri', scelti);
    alCambio();
  };
  document.getElementById('barra-filtri').hidden = false;
}

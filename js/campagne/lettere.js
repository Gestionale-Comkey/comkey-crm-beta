// Regole della campagna "lettere cartacee".
// Ogni campagna futura (email, visite, telefonate...) avrà un file come questo con i suoi stati.

export const STATI = {
  dafare:          { etichetta: 'Da fare',         singolare: 'da fare',         plurale: 'da fare',         colore: '#7a7a7a' },
  consegnata:      { etichetta: 'Consegnata',      singolare: 'consegnata',      plurale: 'consegnate',      colore: '#2e7d32' },
  sollecito:       { etichetta: 'Da sollecitare',  singolare: 'da sollecitare',  plurale: 'da sollecitare',  colore: '#e65100' },
  // Contatto ancora valido, da ricontattare in un altro modo: sempre visibile, in viola.
  nonconsegnabile: { etichetta: 'Non accessibile', singolare: 'non accessibile', plurale: 'non accessibili', colore: '#7b1fa2' },
  // Attività "morte" (chiusa o inesistente): resta nel foglio, ma sulla mappa si vede solo col filtro apposito.
  chiusa:          { etichetta: 'Chiusa',          singolare: 'chiusa',          plurale: 'chiuse',          colore: '#3A3F45' }
};

/** Motivi (colonna "Non consegnabile") che vogliono dire "attività che non c'è più". */
export const MOTIVI_CHIUSA = ['Chiusa', 'Non esiste'];

/** Spiegazione breve sotto ogni motivo. */
export const SPIEGAZIONE_MOTIVO = {
  'Chiusa': 'L\'attività non lavora più',
  'Non esiste': 'Il posto non c\'è',
  'Non accessibile': 'Lavora, ma non c\'è modo di lasciare la lettera'
};

/**
 * Stato di un'attività per questa campagna.
 * Arancione = data sollecito arrivata o passata (oggi compreso) ed esito ancora vuoto:
 * è la stessa regola che colora la cella nel foglio.
 * oggi: testo "AAAA-MM-GG".
 */
export function statoLettera(attivita, oggi) {
  if (attivita.dataSollecito && attivita.dataSollecito <= oggi && !attivita.esito) return 'sollecito';
  if (attivita.consegnata) return 'consegnata';
  if (attivita.nonConsegnabile) return MOTIVI_CHIUSA.includes(attivita.nonConsegnabile) ? 'chiusa' : 'nonconsegnabile';
  return 'dafare';
}

/** Voci del menu "Stato" (valgono per mappa ed elenco). '' = Tutte: le chiuse restano nascoste. */
export const FILTRI_STATO = [
  { valore: '', testo: 'Tutte', passa: (s) => s !== 'chiusa' },
  { valore: 'dafare', testo: 'Da fare (grigi)', passa: (s) => s === 'dafare' },
  { valore: 'consegnate', testo: 'Consegnate (verdi)', passa: (s) => s === 'consegnata' || s === 'sollecito' },
  { valore: 'nonaccessibili', testo: 'Non accessibili', passa: (s) => s === 'nonconsegnabile' },
  { valore: 'chiuse', testo: 'Chiuse o inesistenti', passa: (s) => s === 'chiusa' }
];

// Regole della campagna "lettere cartacee".
// Ogni campagna futura (email, visite, telefonate...) avrà un file come questo con i suoi stati.

export const STATI = {
  dafare:          { etichetta: 'Da fare',        singolare: 'da fare',        plurale: 'da fare',        colore: '#7a7a7a' },
  consegnata:      { etichetta: 'Consegnata',     singolare: 'consegnata',     plurale: 'consegnate',     colore: '#2e7d32' },
  sollecito:       { etichetta: 'Da sollecitare', singolare: 'da sollecitare', plurale: 'da sollecitare', colore: '#e65100' },
  // Nella grafica nuova si chiama "Impossibile" (deciso da Leonardo); nel foglio resta "Non consegnabile".
  nonconsegnabile: { etichetta: 'Impossibile',    singolare: 'impossibile',    plurale: 'impossibili',    colore: '#7b1fa2' }
};

/** Motivo che richiede una nota scritta. */
export const MOTIVO_CON_NOTA = 'Altro';

/**
 * Stato di un'attività per questa campagna.
 * Arancione = data sollecito arrivata o passata (oggi compreso) ed esito ancora vuoto:
 * è la stessa regola che colora la cella nel foglio.
 * oggi: testo "AAAA-MM-GG".
 */
export function statoLettera(attivita, oggi) {
  if (attivita.dataSollecito && attivita.dataSollecito <= oggi && !attivita.esito) return 'sollecito';
  if (attivita.consegnata) return 'consegnata';
  if (attivita.nonConsegnabile) return 'nonconsegnabile';
  return 'dafare';
}

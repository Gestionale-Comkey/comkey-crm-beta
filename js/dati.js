// I dati delle attività come li vede l'app: copia del foglio + modifiche ancora in coda.
import { leggi, scrivi } from './archivio.js';
import { piuGiorni } from './date.js';

const DOVE_PREDEFINITI = ['Buca delle lettere', 'Sotto la vetrina', 'Consegna a mano'];
const MOTIVI_PREDEFINITI = ['Nessuna buca né vetrina', 'Chiuso o inaccessibile', 'Altro'];

const stato = {
  attivita: [],
  giorniSollecito: 10,
  valoriDove: DOVE_PREDEFINITI,
  valoriNonConsegnabile: MOTIVI_PREDEFINITI
};
const ascoltatori = [];

/** f() viene chiamata ogni volta che i dati cambiano. */
export function alCambio(f) {
  ascoltatori.push(f);
}

function cambiato() {
  scrivi('attivita', stato.attivita);
  scrivi('impostazioni', {
    giorniSollecito: stato.giorniSollecito,
    valoriDove: stato.valoriDove,
    valoriNonConsegnabile: stato.valoriNonConsegnabile
  });
  ascoltatori.forEach((f) => f());
}

/** All'avvio: l'ultima copia salvata sul telefono (se c'è) più le modifiche in coda. */
export function caricaCopiaLocale(inAttesa) {
  const copia = leggi('attivita');
  const imp = leggi('impostazioni');
  if (imp) Object.assign(stato, imp);
  if (!copia) return false;
  stato.attivita = copia;
  inAttesa.forEach(applica);
  cambiato();
  return true;
}

export const elenco = () => stato.attivita;
export const trova = (id) => stato.attivita.find((a) => a.id === id);
export const valoriDove = () => stato.valoriDove;
export const valoriNonConsegnabile = () => stato.valoriNonConsegnabile;

/** Risposta di "elenco" dal foglio. Le modifiche non ancora inviate restano sopra. */
export function daElencoServer(r, inAttesa) {
  stato.attivita = r.attivita;
  if (typeof r.giorniSollecito === 'number') stato.giorniSollecito = r.giorniSollecito;
  if (Array.isArray(r.valoriDove) && r.valoriDove.length) stato.valoriDove = r.valoriDove;
  if (Array.isArray(r.valoriNonConsegnabile) && r.valoriNonConsegnabile.length) {
    stato.valoriNonConsegnabile = r.valoriNonConsegnabile;
  }
  inAttesa.forEach(applica);
  cambiato();
}

/** Un'attività appena salvata, come la restituisce il foglio. */
export function daServer(attivita, inAttesa) {
  const i = stato.attivita.findIndex((a) => a.id === attivita.id);
  if (i === -1) stato.attivita.push(attivita);
  else stato.attivita[i] = attivita;
  inAttesa.filter((op) => idDi(op) === attivita.id).forEach(applica);
  cambiato();
}

/** Mostra subito una modifica appena fatta, prima ancora che arrivi al foglio. */
export function modificaLocale(op) {
  applica(op);
  cambiato();
}

function idDi(op) {
  return op.azione === 'nuova' ? op.dati.attivita.id : op.dati.id;
}

function applica(op) {
  if (op.azione === 'aggiorna') {
    const a = trova(op.dati.id);
    if (!a) return;
    Object.assign(a, op.dati.campi);
    if ('dataConsegna' in op.dati.campi) {
      // Stessa regola della formula nel foglio: data consegna + giorni delle Impostazioni.
      const d = op.dati.campi.dataConsegna;
      a.dataSollecito = d && typeof stato.giorniSollecito === 'number' ? piuGiorni(d, stato.giorniSollecito) : '';
    }
  } else if (op.azione === 'nuova') {
    if (!trova(op.dati.attivita.id)) {
      stato.attivita.push({
        categoria: '', via: '', civico: '', consegnata: false, dataConsegna: '', dove: '',
        nonConsegnabile: '', notaNonConsegna: '', dataSollecito: '', esito: '', note: '', zona: '', riga: null,
        ...op.dati.attivita
      });
    }
  }
}

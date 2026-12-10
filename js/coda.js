// Coda dei salvataggi: ogni modifica viene prima salvata sul telefono, poi inviata al foglio.
// Se non c'è campo, riprova da sola (dopo 5 s, 10 s, 20 s... fino a ogni minuto)
// e subito quando il telefono torna in rete o l'app torna in primo piano.
import { chiama } from './api.js';
import { leggi, scrivi } from './archivio.js';

let coda = leggi('coda', []);
let inCorso = false;
let timer = null;
let attesa = 0;
let avvisi = {};

/**
 * avvisi: {
 *   alSuccesso(op, risposta)  salvataggio arrivato nel foglio
 *   alErrore(op, errore)      il foglio ha rifiutato la modifica (non si riprova)
 *   alPassword()              la password non è più valida
 *   alCambio(numeroInAttesa)  è cambiato il numero di salvataggi in attesa
 * }
 */
export function avviaCoda(a) {
  avvisi = a;
  window.addEventListener('online', () => elabora());
  avvisi.alCambio?.(coda.length);
  elabora();
}

export const inAttesa = () => coda.slice();

/** Aggiunge un salvataggio alla coda e prova subito a inviarlo. Restituisce l'operazione. */
export function aggiungi(azione, dati) {
  const op = {
    n: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    azione,
    dati,
    creata: new Date().toISOString()
  };
  coda.push(op);
  salva();
  avvisi.alCambio?.(coda.length);
  elabora();
  return op;
}

function salva() {
  scrivi('coda', coda);
}

/** Invia, uno alla volta e in ordine, i salvataggi in attesa. */
export async function elabora() {
  if (inCorso) return;
  clearTimeout(timer);
  inCorso = true;
  try {
    while (coda.length) {
      const op = coda[0];
      try {
        const risposta = await chiama(op.azione, op.dati);
        coda.shift();
        salva();
        attesa = 0;
        avvisi.alSuccesso?.(op, risposta);
      } catch (err) {
        if (err.codice === 'rete') {
          riprovaPiuTardi();
          break;
        }
        if (err.codice === 'password') {
          avvisi.alPassword?.();
          break;
        }
        // Errore che non si risolve riprovando (es. attività cancellata dal foglio): la tolgo.
        coda.shift();
        salva();
        avvisi.alErrore?.(op, err);
      }
      avvisi.alCambio?.(coda.length);
    }
  } finally {
    inCorso = false;
    avvisi.alCambio?.(coda.length);
  }
}

function riprovaPiuTardi() {
  attesa = Math.min(attesa ? attesa * 2 : 5000, 60000);
  timer = setTimeout(elabora, attesa);
}

// Comunicazione con lo script Google collegato al foglio.
import { CONFIG } from './config.js';
import { leggi } from './archivio.js';
import { chiamaDemo, modoDemo } from './demo.js';

export class ErroreApi extends Error {
  constructor(messaggio, codice) {
    super(messaggio);
    this.codice = codice; // 'password', 'rete', 'nontrovata', 'dati', 'config', ...
  }
}

const ATTESA_MASSIMA = 25000; // con campo debolissimo meglio rinunciare e riprovare dopo

/** Manda una richiesta allo script e restituisce la risposta. Lancia ErroreApi se qualcosa va storto. */
export async function chiama(azione, dati = {}, password = leggi('password')) {
  const json = modoDemo() ? await chiamaDemo(azione, dati) : await chiamaScript(azione, dati, password);
  if (!json.ok) throw new ErroreApi(json.errore || 'Errore sconosciuto.', json.codice || 'errore');
  return json;
}

async function chiamaScript(azione, dati, password) {
  if (!CONFIG.scriptUrl) throw new ErroreApi('Manca l\'indirizzo dello script in config.js.', 'config');
  if (navigator.onLine === false) throw new ErroreApi('Nessuna connessione.', 'rete');

  const controllo = new AbortController();
  const timer = setTimeout(() => controllo.abort(), ATTESA_MASSIMA);
  let risposta;
  try {
    risposta = await fetch(CONFIG.scriptUrl, {
      method: 'POST',
      // text/plain evita controlli extra del browser che lo script Google non gestisce
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...dati, azione, password }),
      redirect: 'follow',
      signal: controllo.signal
    });
  } catch {
    throw new ErroreApi('Nessuna connessione.', 'rete');
  } finally {
    clearTimeout(timer);
  }
  if (!risposta.ok) throw new ErroreApi('Il server ha risposto con errore ' + risposta.status + '.', 'rete');

  try {
    return await risposta.json();
  } catch {
    throw new ErroreApi('Risposta non valida dallo script.', 'rete');
  }
}

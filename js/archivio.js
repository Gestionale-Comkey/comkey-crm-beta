// Piccolo archivio sul telefono (localStorage): password, ultima copia dei dati, coda dei salvataggi.
import { CONFIG } from './config.js';

// In modalità demo i dati stanno in uno spazio separato, così non si mescolano mai con quelli veri.
// La demo grande (?demo=1500) ha uno spazio suo, separato dalla demo piccola (?demo).
const parametri = new URLSearchParams(location.search);
const demo = CONFIG.soloDemo || parametri.has('demo');
const spazioDemo = demo ? 'demo:' + (Number(parametri.get('demo')) > 0 ? parametri.get('demo') + ':' : '') : '';
const chiave = (nome) => CONFIG.prefissoArchivio + spazioDemo + nome;

export function leggi(nome, predefinito = null) {
  try {
    const t = localStorage.getItem(chiave(nome));
    return t === null ? predefinito : JSON.parse(t);
  } catch {
    return predefinito;
  }
}

export function scrivi(nome, valore) {
  localStorage.setItem(chiave(nome), JSON.stringify(valore));
}

export function cancella(nome) {
  localStorage.removeItem(chiave(nome));
}

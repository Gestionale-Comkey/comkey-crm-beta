// MODALITÀ DEMO: si attiva solo aggiungendo ?demo all'indirizzo della pagina.
// Usa attività INVENTATE in un "foglio finto" tenuto in memoria (si azzera ricaricando la pagina):
// non legge e non scrive mai il Google Sheet. Quello che l'app salva sul telefono in demo
// (coda, copia dei dati) sta in uno spazio separato ("comkey-crm:demo:...").
// Serve a provare l'app senza toccare i dati veri.
// Per simulare l'assenza di campo: aggiungere anche &senzarete all'indirizzo
// (oppure, per le prove automatiche, window.demoSenzaRete = true / false).

import { CONFIG } from './config.js';

// Nella BETA la demo è sempre accesa (CONFIG.soloDemo), anche senza ?demo nell'indirizzo.
export function modoDemo() {
  return CONFIG.soloDemo || new URLSearchParams(location.search).has('demo');
}

if (modoDemo() && new URLSearchParams(location.search).has('senzarete')) window.demoSenzaRete = true;

function dataLocale(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function giorni(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dataLocale(d);
}

const GIORNI_SOLLECITO = 10;
const VALORI_DOVE = ['Buca delle lettere', 'Sotto la vetrina', 'Consegna a mano'];

// Stessi centri dello script (punti di OpenStreetMap): servono per le zone delle attività finte.
const CENTRI = [
  { nome: 'Capoluogo', lat: 44.5949142, lng: 11.0528786 },
  { nome: 'Piumazzo', lat: 44.5462630, lng: 11.0697170 },
  { nome: 'Cavazzona', lat: 44.5753676, lng: 11.1163401 },
  { nome: 'Manzolino', lat: 44.5944553, lng: 11.1004474 },
  { nome: 'Riolo', lat: 44.6161566, lng: 11.0880526 },
  { nome: 'Rastellino', lat: 44.6333495, lng: 11.0977803 },
  { nome: 'Recovato', lat: 44.6383523, lng: 11.0631631 },
  { nome: 'Panzano', lat: 44.6209385, lng: 11.0405308 },
  { nome: 'Gaggio in Piano', lat: 44.6348180, lng: 11.0131193 },
  { nome: 'San Cesario sul Panaro', lat: 44.5611362, lng: 11.0332180 }
];

function zonaVicina(lat, lng) {
  let migliore = '', minima = Infinity;
  for (const c of CENTRI) {
    const d = Math.hypot((lat - c.lat) * 111000, (lng - c.lng) * 79000);
    if (d < minima) { minima = d; migliore = c.nome; }
  }
  return minima <= 2500 ? migliore : '';
}

/**
 * Con ?demo=1500 genera 1.500 attività finte sparse tra capoluogo e frazioni, per provare la velocità.
 * Sempre le stesse a ogni apertura (numeri casuali "fissi").
 */
function generaTante(n) {
  let seme = 20261210;
  const caso = () => {
    seme = (seme + 0x6D2B79F5) | 0;
    let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const categorie = ['Bar', 'Ristorante', 'Abbigliamento', 'Parrucchiere', 'Estetista', 'Farmacia', 'Alimentari',
    'Ferramenta', 'Studio professionale', 'Ottica', 'Edicola', 'Fiorista', 'Palestra', 'Officina'];
  const lista = [];
  for (let i = 1; i <= n; i++) {
    const centro = caso() < 0.55 ? CENTRI[0] : CENTRI[1 + Math.floor(caso() * (CENTRI.length - 1))];
    const raggio = centro === CENTRI[0] ? 900 : 400; // metri
    const ang = caso() * 2 * Math.PI, dist = Math.sqrt(caso()) * raggio;
    const lat = +(centro.lat + (dist * Math.sin(ang)) / 111000).toFixed(6);
    const lng = +(centro.lng + (dist * Math.cos(ang)) / 79000).toFixed(6);
    const categoria = caso() < 0.02 ? '' : categorie[Math.floor(caso() * categorie.length)];
    const a = { id: 'demo' + i, nome: '[DEMO] ' + (categoria || 'Attività') + ' ' + i, categoria,
      via: 'Via finta ' + (1 + Math.floor(caso() * 40)), civico: String(1 + Math.floor(caso() * 90)),
      lat, lng, zona: caso() < 0.03 ? '' : centro.nome, consegnata: false };
    const s = caso();
    if (s < 0.25) {
      const fa = Math.floor(caso() * 20);
      Object.assign(a, { consegnata: true, dataConsegna: giorni(-fa), dove: VALORI_DOVE[Math.floor(caso() * 3)],
        dataSollecito: giorni(GIORNI_SOLLECITO - fa), esito: fa > 12 && caso() < 0.3 ? 'Interessato' : '' });
    } else if (s < 0.30) {
      const r = caso();
      a.nonConsegnabile = r < 0.6 ? 'Non accessibile' : r < 0.85 ? 'Chiusa' : 'Non esiste';
    }
    lista.push(a);
  }
  return lista;
}

const quante = Number(new URLSearchParams(location.search).get('demo')) || 0;

const attivitaDemo = (quante > 0 ? generaTante(Math.min(quante, 5000)) : [
  { id: 'demo1', nome: '[DEMO] Bar finto 1',     via: 'Corso Martiri', civico: '1', lat: 44.5961, lng: 11.0475, consegnata: false },
  { id: 'demo2', nome: '[DEMO] Negozio finto 2', via: 'Corso Martiri', civico: '2', lat: 44.5957, lng: 11.0492, consegnata: true, dataConsegna: giorni(-3), dove: 'Buca delle lettere', dataSollecito: giorni(7) },
  { id: 'demo3', nome: '[DEMO] Negozio finto 3', via: 'Via finta',     civico: '3', lat: 44.5951, lng: 11.0481, consegnata: true, dataConsegna: giorni(-12), dove: 'Sotto la vetrina', dataSollecito: giorni(-2) },
  { id: 'demo4', nome: '[DEMO] Bar finto 4',     via: 'Via finta',     civico: '4', lat: 44.5966, lng: 11.0501, consegnata: false },
  { id: 'demo5', nome: '[DEMO] Studio finto 5',  via: 'Via finta',     civico: '5', lat: 44.5947, lng: 11.0469, consegnata: true, dataConsegna: giorni(-15), dove: 'Consegna a mano', dataSollecito: giorni(-5), esito: 'Interessato' },
  { id: 'demo6', nome: '[DEMO] Laboratorio finto 6', via: 'Via finta', civico: '6', lat: 44.5970, lng: 11.0482, consegnata: false, nonConsegnabile: 'Non accessibile' },
  { id: 'demo7', nome: '[DEMO] Negozio chiuso 7', via: 'Via finta', civico: '7', lat: 44.5955, lng: 11.0462, consegnata: false, nonConsegnabile: 'Chiusa', notaNonConsegna: 'Vetrine vuote' }
]).map((a, i) => ({ categoria: '', dataConsegna: '', dove: '', nonConsegnabile: '', notaNonConsegna: '',
  dataSollecito: '', esito: '', note: '', zona: '', riga: i + 2, ...a }));

/** Registro delle richieste arrivate al "foglio finto", utile per le prove. */
window.demoRichieste = [];

export async function chiamaDemo(azione, dati = {}) {
  await new Promise((r) => setTimeout(r, 300)); // simula la rete
  if (window.demoSenzaRete) return { ok: false, codice: 'rete', errore: 'Nessuna connessione (simulata).' };
  window.demoRichieste.push({ azione, dati: structuredClone(dati) });

  if (azione === 'ping') return { ok: true };
  if (azione === 'elenco') {
    return {
      ok: true,
      attivita: structuredClone(attivitaDemo),
      giorniSollecito: GIORNI_SOLLECITO,
      valoriDove: VALORI_DOVE,
      valoriNonConsegnabile: ['Chiusa', 'Non esiste', 'Non accessibile'],
      aggiornatoAlle: new Date().toISOString()
    };
  }
  if (azione === 'aggiorna') {
    const a = attivitaDemo.find((x) => x.id === dati.id);
    if (!a) return { ok: false, codice: 'nontrovata', errore: 'Attività non trovata.' };
    Object.assign(a, dati.campi);
    if ('dataConsegna' in dati.campi) {
      const d = dati.campi.dataConsegna;
      if (d) {
        const [y, m, g] = d.split('-').map(Number);
        a.dataSollecito = dataLocale(new Date(y, m - 1, g + GIORNI_SOLLECITO, 12));
      } else {
        a.dataSollecito = '';
      }
    }
    return { ok: true, attivita: structuredClone(a) };
  }
  if (azione === 'nuova') {
    let a = attivitaDemo.find((x) => x.id === dati.attivita.id);
    if (!a) {
      a = { categoria: '', consegnata: false, dataConsegna: '', dove: '', dataSollecito: '', esito: '', note: '',
        nonConsegnabile: '', notaNonConsegna: '', zona: zonaVicina(dati.attivita.lat, dati.attivita.lng),
        riga: attivitaDemo.length + 2, ...dati.attivita };
      attivitaDemo.push(a);
    }
    return { ok: true, attivita: structuredClone(a) };
  }
  return { ok: false, codice: 'azione', errore: 'Azione sconosciuta: ' + azione };
}

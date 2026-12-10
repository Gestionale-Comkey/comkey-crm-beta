// Vista elenco: ricerca per nome (o via) e filtro per stato.
// Se la posizione è attiva, le attività più vicine vengono prima; altrimenti in ordine alfabetico.
import { STATI } from './campagne/lettere.js';
import { dataItaliana } from './date.js';

const lista = document.getElementById('elenco');
const filtri = document.getElementById('filtri');
const info = document.getElementById('elenco-info');

/** Toglie maiuscole e accenti, così "caffe" trova anche "Caffè". */
export function normalizza(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Distanza in metri tra due punti (formula dell'emisenoverso). */
function distanza(lat1, lng1, lat2, lng2) {
  const r = 6371000;
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

/** 1500 -> "1.500" */
const migliaia = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function testoDistanza(m) {
  return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
}

/**
 * Disegna l'elenco.
 * o: { attivita, statoDi(a), filtro ('tutte' o chiave di STATI), cerca, posizione ({lat,lng} o null),
 *      inAttesa(id) -> bool, alFiltro(chiave), alTocco(id),
 *      limite (quante righe mostrare), alMostraAltre() }
 * Con 1.500 attività disegnarle tutte rallenterebbe il telefono: se ne mostrano "limite" alla volta.
 */
export function disegnaElenco(o) {
  // Filtri con il numero di attività per stato
  const conteggio = { tutte: o.attivita.length };
  for (const k of Object.keys(STATI)) conteggio[k] = 0;
  for (const a of o.attivita) conteggio[o.statoDi(a)]++;

  filtri.replaceChildren();
  for (const [chiave, etichetta, colore] of [['tutte', 'Tutte', null],
    ...Object.entries(STATI).map(([k, s]) => [k, s.etichetta, s.colore])]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filtro' + (o.filtro === chiave ? ' filtro-attivo' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(o.filtro === chiave));
    if (colore) {
      const p = document.createElement('span');
      p.className = 'pallino';
      p.style.background = colore;
      b.append(p);
    }
    b.append(document.createTextNode(etichetta + ' ' + migliaia(conteggio[chiave])));
    b.addEventListener('click', () => o.alFiltro(chiave));
    filtri.append(b);
  }

  // Filtro + ricerca
  const testo = normalizza(o.cerca);
  let righe = o.attivita.filter((a) =>
    (o.filtro === 'tutte' || o.statoDi(a) === o.filtro) &&
    (!testo || normalizza(a.nome).includes(testo) || normalizza(a.via).includes(testo)));

  // Ordine: per distanza se so dove sei, altrimenti alfabetico
  const conPosizione = (a) => typeof a.lat === 'number' && typeof a.lng === 'number';
  const perNome = (x, y) => String(x.a.nome || '').localeCompare(String(y.a.nome || ''), 'it');
  if (o.posizione) {
    righe = righe.map((a) => ({ a, d: conPosizione(a) ? distanza(o.posizione.lat, o.posizione.lng, a.lat, a.lng) : Infinity }))
      .sort((x, y) => (x.d === y.d ? 0 : x.d - y.d) || perNome(x, y));
  } else {
    righe = righe.map((a) => ({ a, d: null })).sort(perNome);
  }

  info.textContent = righe.length === 0 ? '' :
    migliaia(righe.length) + ' attività' +
    (o.posizione ? ' · le più vicine per prime' : ' · in ordine alfabetico');

  lista.replaceChildren();
  if (!righe.length) {
    const vuoto = document.createElement('li');
    vuoto.className = 'elenco-vuoto';
    vuoto.textContent = o.attivita.length
      ? 'Nessuna attività corrisponde alla ricerca.'
      : 'Il foglio non ha ancora attività. Aggiungile dalla mappa tenendo premuto il dito.';
    lista.append(vuoto);
    return;
  }

  const limite = o.limite || righe.length;
  for (const { a, d } of righe.slice(0, limite)) {
    const stato = o.statoDi(a);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'riga';
    b.addEventListener('click', () => o.alTocco(a.id));

    const pallino = document.createElement('span');
    pallino.className = 'pallino riga-pallino';
    pallino.style.background = STATI[stato].colore;

    const corpo = document.createElement('span');
    corpo.className = 'riga-corpo';
    const nome = document.createElement('span');
    nome.className = 'riga-nome';
    nome.textContent = a.nome;
    const indirizzo = document.createElement('span');
    indirizzo.className = 'riga-dettaglio';
    indirizzo.textContent = ([a.via, a.civico].filter(Boolean).join(' ') || 'Indirizzo non indicato') +
      (a.zona ? ' · ' + a.zona : '');
    const dettaglio = document.createElement('span');
    dettaglio.className = 'riga-dettaglio riga-stato';
    dettaglio.textContent = descriviStato(a, stato) + (o.inAttesa(a.id) ? ' · da inviare' : '') +
      (conPosizione(a) ? '' : ' · senza posizione');
    corpo.append(nome, indirizzo, dettaglio);

    b.append(pallino, corpo);
    if (d !== null && d !== Infinity) {
      const km = document.createElement('span');
      km.className = 'riga-distanza';
      km.textContent = testoDistanza(d);
      b.append(km);
    }
    li.append(b);
    lista.append(li);
  }

  if (righe.length > limite) {
    const li = document.createElement('li');
    const altre = document.createElement('button');
    altre.type = 'button';
    altre.className = 'bottone bottone-secondario bottone-altre';
    altre.textContent = 'Mostra altre ' + Math.min(100, righe.length - limite) + ' (ne restano ' + (righe.length - limite) + ')';
    altre.addEventListener('click', o.alMostraAltre);
    li.append(altre);
    lista.append(li);
  }
}

function descriviStato(a, stato) {
  if (stato === 'sollecito') return 'Da sollecitare dal ' + dataItaliana(a.dataSollecito);
  if (stato === 'consegnata') return 'Consegnata il ' + dataItaliana(a.dataConsegna) + (a.dove ? ' · ' + a.dove : '');
  if (stato === 'nonconsegnabile') return 'Impossibile · ' + a.nonConsegnabile;
  return 'Da fare';
}

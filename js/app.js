// Avvio dell'app: accesso con password, caricamento dei dati, mappa, consegne.
import { chiama } from './api.js';
import { leggi, scrivi, cancella } from './archivio.js';
import { modoDemo } from './demo.js';
import { oggi, dataItaliana } from './date.js';
import { STATI, statoLettera } from './campagne/lettere.js';
import * as dati from './dati.js';
import * as coda from './coda.js';
import {
  creaMappa, disegnaPin, evidenzia, centraSu, inquadra, mostraPosizione, mettiSegnaposto, togliSegnaposto
} from './mappa.js';
import { apriScheda, chiudiScheda, apriNuova, riempiIndirizzo } from './scheda.js';
import { impostaPosizione, seguiPosizione, ultimaPosizione } from './posizione.js';
import { suggerisciIndirizzo } from './indirizzo.js';
import { disegnaElenco } from './elenco.js';
import { applicaFiltri, disegnaFiltri } from './filtri.js';
import { icona } from './icone.js';

const $ = (id) => document.getElementById(id);

let selezionata = null;     // id dell'attività aperta nella scheda
let caricamento = false;
let salvataggiRiusciti = 0; // serve a capire se un elenco è arrivato "vecchio"
let mappaPronta = false;
let codaAvviata = false;

const statoDi = (a) => statoLettera(a, oggi());

// ---------- Accesso ----------
function mostraAccesso(messaggio = '') {
  $('app').hidden = true;
  $('accesso').hidden = false;
  $('accesso-messaggio').textContent = messaggio;
  $('campo-password').value = '';
  $('campo-password').focus();
}

$('modulo-accesso').addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = $('campo-password').value;
  const bottone = $('modulo-accesso').querySelector('button');
  bottone.disabled = true;
  $('accesso-messaggio').textContent = 'Controllo…';
  try {
    await chiama('ping', {}, password);
    scrivi('password', password);
    $('accesso-messaggio').textContent = '';
    avviaApp();
  } catch (err) {
    $('accesso-messaggio').textContent =
      err.codice === 'password' ? 'Password sbagliata.' :
      err.codice === 'rete' ? 'Nessuna connessione. Riprova quando hai campo.' :
      err.message;
  } finally {
    bottone.disabled = false;
  }
});

function passwordNonValida() {
  cancella('password');
  mostraAccesso('La password è cambiata: inseriscila di nuovo. Le consegne non ancora inviate restano salvate.');
}

// ---------- Avvio ----------
function avviaApp() {
  $('accesso').hidden = true;
  $('app').hidden = false;
  if (!mappaPronta) {
    creaMappa($('mappa'), {
      alToccoVuoto(lat, lng) {
        if (nuova) spostaNuova(lat, lng); // durante l'inserimento un tocco sposta il segnaposto
        else chiudi();
      },
      alPressioneLunga: iniziaNuova
    });
    mappaPronta = true;
  }
  // Prima mostra subito l'ultima copia salvata sul telefono, poi aggiorna dal foglio.
  dati.caricaCopiaLocale(coda.inAttesa());
  ricarica();
  if (!codaAvviata) {
    codaAvviata = true;
    coda.avviaCoda({
      alSuccesso(op, risposta) {
        salvataggiRiusciti++;
        if (risposta.attivita) dati.daServer(risposta.attivita, coda.inAttesa());
      },
      alErrore(op, err) {
        mostraAvviso('Un salvataggio è stato rifiutato dal foglio: ' + err.message + ' Ricarico i dati.');
        ricarica();
      },
      alPassword: passwordNonValida,
      alCambio: mostraInAttesa
    });
  } else {
    coda.elabora();
  }
}

async function ricarica() {
  if (caricamento) return;
  caricamento = true;
  $('bottone-aggiorna').classList.add('gira');
  let ripeti = false;
  try {
    const riuscitiPrima = salvataggiRiusciti;
    const r = await chiama('elenco');
    if (salvataggiRiusciti !== riuscitiPrima) {
      ripeti = true; // nel frattempo è arrivato un salvataggio: questo elenco potrebbe non contenerlo
    } else {
      mostraAvviso('');
      dati.daElencoServer(r, coda.inAttesa());
    }
  } catch (err) {
    if (err.codice === 'password') passwordNonValida();
    else if (err.codice === 'rete') mostraAvviso('Senza connessione: vedi i dati dell\'ultimo aggiornamento.');
    else mostraAvviso('Errore: ' + err.message);
  } finally {
    caricamento = false;
    $('bottone-aggiorna').classList.remove('gira');
  }
  if (ripeti) ricarica();
}

// ---------- Disegno ----------
dati.alCambio(ridisegna);

function ridisegna() {
  const tutte = dati.elenco();
  const filtrate = applicaFiltri(tutte);
  disegnaFiltri(tutte, () => {
    limiteElenco = PASSO_ELENCO;
    ridisegna();
    inquadra(applicaFiltri(dati.elenco())); // la mappa va dove sono le attività filtrate
  });
  disegnaPin(filtrate, {
    coloreDi: (a) => STATI[statoDi(a)].colore,
    fattaDi: (a) => ['consegnata', 'nonconsegnabile'].includes(statoDi(a)),
    alTocco: apri
  });
  evidenzia(selezionata);
  aggiornaContatori(filtrate, tutte);
  if (vista === 'elenco') ridisegnaElenco();
  if (selezionata) {
    if (dati.trova(selezionata)) mostraScheda(selezionata);
    else chiudi();
  }
}

/** Contatori in alto: contano solo le attività che passano i filtri di zona e categoria. */
function aggiornaContatori(filtrate, tutte) {
  const conteggio = {};
  for (const chiave of Object.keys(STATI)) conteggio[chiave] = 0;
  for (const a of filtrate) conteggio[statoDi(a)]++;
  // "Fatte" = tutte quelle non più da fare (consegnate, da sollecitare, impossibili): riempiono la barra rossa.
  const fatte = filtrate.length - conteggio.dafare;
  const numero = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); // 1500 -> 1.500
  $('numero-fatte').textContent = numero(fatte);
  $('numero-totale').textContent = numero(filtrate.length);
  $('barra-piena').style.width = (filtrate.length ? (100 * fatte) / filtrate.length : 0) + '%';
  const box = $('contatori');
  box.replaceChildren();
  for (const chiave of Object.keys(STATI)) {
    if (chiave !== 'dafare' && !conteggio[chiave]) continue; // compaiono solo se ce ne sono
    const voce = document.createElement('span');
    voce.className = 'contatore';
    const pallino = document.createElement('span');
    pallino.className = 'pallino';
    pallino.style.background = STATI[chiave].colore;
    const n = conteggio[chiave];
    voce.append(pallino, document.createTextNode(numero(n) + ' ' + (n === 1 ? STATI[chiave].singolare : STATI[chiave].plurale)));
    box.append(voce);
  }
  const senzaCoordinate = tutte.filter((a) => typeof a.lat !== 'number' || typeof a.lng !== 'number').length;
  if (!tutte.length && $('avviso').hidden) {
    mostraAvviso('Per aggiungere un\'attività tieni premuto il dito sul punto giusto della mappa.', true);
  } else if (senzaCoordinate && $('avviso').hidden) {
    mostraAvviso(senzaCoordinate + (senzaCoordinate === 1 ? ' attività non ha' : ' attività non hanno') +
      ' le coordinate e non compare sulla mappa.', true);
  }
}

function mostraInAttesa(numero) {
  const b = $('in-attesa');
  b.hidden = numero === 0;
  b.replaceChildren(icona('attesa', 16, 2.6), document.createTextNode(numero + ' da inviare'));
  if (numero === 0 && $('avviso').textContent.startsWith('Senza connessione')) mostraAvviso('');
  if (vista === 'elenco') ridisegnaElenco();
  if (selezionata) mostraScheda(selezionata);
}

function mostraAvviso(testo, morbido = false) {
  const box = $('avviso');
  box.textContent = testo;
  box.hidden = !testo;
  box.classList.toggle('avviso-morbido', morbido);
}

// ---------- Scheda e consegne ----------
// Scelta del motivo "non consegnabile" in corso (resta anche se la scheda si ridisegna).
let bozza = nuovaBozza();
function nuovaBozza() {
  return { motiviAperti: false, altroAperto: false, altroAppenaAperto: false, nota: '' };
}

function apri(id) {
  if (nuova || !dati.trova(id)) return; // mentre inserisci una nuova attività i pin non si aprono
  if (id !== selezionata) bozza = nuovaBozza();
  selezionata = id;
  evidenzia(id);
  mostraScheda(id);
}

function chiudi() {
  selezionata = null;
  bozza = nuovaBozza();
  evidenzia(null);
  chiudiScheda();
}

function mostraScheda(id) {
  const a = dati.trova(id);
  const valori = dati.valoriDove();
  let dove = leggi('ultimoDove');
  if (!valori.includes(dove)) dove = valori[0];
  apriScheda(a, {
    stato: statoDi(a),
    inAttesa: coda.inAttesa().some((op) => (op.azione === 'nuova' ? op.dati.attivita.id : op.dati.id) === id),
    valoriDove: valori,
    doveScelto: dove,
    valoriNonConsegnabile: dati.valoriNonConsegnabile(),
    bozza,
    alCambioDove(v) {
      scrivi('ultimoDove', v);
      mostraScheda(id);
    },
    alConsegna(v) {
      // Consegnare toglie anche un eventuale "non consegnabile".
      salva(id, { consegnata: true, dataConsegna: oggi(), dove: v, nonConsegnabile: '', notaNonConsegna: '' });
      if (navigator.vibrate) navigator.vibrate(40);
    },
    alAnnulla() {
      if (a.dataConsegna && a.dataConsegna !== oggi() &&
          !confirm('Annullare la consegna del ' + dataItaliana(a.dataConsegna) + '?')) return;
      salva(id, { consegnata: false, dataConsegna: '', dove: '' });
    },
    alApriMotivi() {
      bozza.motiviAperti = true;
      mostraScheda(id);
    },
    alChiudiMotivi() {
      bozza = nuovaBozza();
      mostraScheda(id);
    },
    alScegliAltro() {
      bozza.altroAperto = true;
      bozza.altroAppenaAperto = true;
      mostraScheda(id);
      bozza.altroAppenaAperto = false;
    },
    alNota(testo) {
      bozza.nota = testo;
    },
    alNonConsegnabile(motivo, nota) {
      bozza = nuovaBozza();
      salva(id, { nonConsegnabile: motivo, notaNonConsegna: nota, consegnata: false, dataConsegna: '', dove: '' });
      if (navigator.vibrate) navigator.vibrate(40);
    },
    alAnnullaNonConsegnabile() {
      salva(id, { nonConsegnabile: '', notaNonConsegna: '' });
    },
    alVediMappa: vista === 'elenco' && typeof a.lat === 'number' && typeof a.lng === 'number'
      ? () => { mostraVista('mappa'); centraSu(a.lat, a.lng, 18, $('scheda').offsetHeight); }
      : null
  });
}

function salva(id, campi) {
  const op = coda.aggiungi('aggiorna', { id, campi });
  dati.modificaLocale(op); // si vede subito, anche senza campo
}

// ---------- Nuova attività (pressione lunga sulla mappa) ----------
let nuova = null; // { lat, lng } mentre il modulo è aperto

function iniziaNuova(lat, lng) {
  if (nuova) { // già aperto: la pressione lunga sposta solo il segnaposto
    spostaNuova(lat, lng);
    return;
  }
  selezionata = null;
  bozza = nuovaBozza();
  evidenzia(null);
  nuova = { lat, lng };
  apriNuova({ alSalva: salvaNuova, alAnnulla: annullaNuova });
  mettiSegnaposto(lat, lng, spostaNuova, $('scheda').offsetHeight); // visibile sopra il modulo
  if (navigator.vibrate) navigator.vibrate(30);
  cercaIndirizzo();
}

function spostaNuova(lat, lng) {
  nuova = { lat, lng };
  mettiSegnaposto(lat, lng, spostaNuova);
  cercaIndirizzo();
}

let ricercaIndirizzo = 0;
async function cercaIndirizzo() {
  const numero = ++ricercaIndirizzo;
  const { lat, lng } = nuova;
  riempiIndirizzo(null, 'Cerco l\'indirizzo…');
  const trovato = await suggerisciIndirizzo(lat, lng);
  if (numero !== ricercaIndirizzo || !nuova) return; // nel frattempo hai spostato il segnaposto o chiuso
  riempiIndirizzo(trovato, trovato ? 'Indirizzo suggerito dalla mappa: controllalo.' : 'Indirizzo non trovato: scrivilo tu.');
}

function salvaNuova({ nome, via, civico }) {
  const casuale = crypto.getRandomValues(new Uint8Array(8));
  const id = 'a' + Array.from(casuale, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 11);
  const attivita = {
    id, nome, via, civico,
    lat: Math.round(nuova.lat * 1e6) / 1e6,
    lng: Math.round(nuova.lng * 1e6) / 1e6
  };
  const op = coda.aggiungi('nuova', { attivita });
  annullaNuova();
  dati.modificaLocale(op);
  apri(id); // così puoi segnare subito la consegna
}

function annullaNuova() {
  nuova = null;
  ricercaIndirizzo++;
  togliSegnaposto();
  chiudiScheda();
}

// ---------- La mia posizione ----------
let centraAlProssimo = false;
impostaPosizione({
  alPosizione(lat, lng, precisione) {
    mostraPosizione(lat, lng, precisione);
    if (centraAlProssimo) {
      centraAlProssimo = false;
      centraSu(lat, lng);
      $('bottone-posizione').classList.remove('cerca');
    }
  },
  alErrore(messaggio) {
    centraAlProssimo = false;
    $('bottone-posizione').classList.remove('cerca');
    mostraAvviso(messaggio);
  }
});

$('bottone-posizione').addEventListener('click', () => {
  const p = ultimaPosizione();
  if (p) centraSu(p.lat, p.lng);
  else {
    centraAlProssimo = true;
    $('bottone-posizione').classList.add('cerca');
  }
  seguiPosizione();
});

// ---------- Vista elenco ----------
let vista = 'mappa';
let filtro = 'tutte';
const PASSO_ELENCO = 100;      // righe mostrate alla volta nell'elenco
let limiteElenco = PASSO_ELENCO;

function mostraVista(v) {
  if (nuova) annullaNuova(); // passando all'elenco si lascia perdere l'inserimento in corso
  vista = v;
  $('vista-elenco').hidden = v !== 'elenco';
  $('bottone-posizione').hidden = v !== 'mappa';
  for (const [id, quale] of [['vai-mappa', 'mappa'], ['vai-elenco', 'elenco']]) {
    $(id).classList.toggle('nav-attiva', v === quale);
    $(id).setAttribute('aria-pressed', String(v === quale));
  }
  if (v === 'elenco') ridisegnaElenco();
  if (selezionata) mostraScheda(selezionata); // aggiorna il pulsante "Vedi sulla mappa"
}

function ridisegnaElenco() {
  const attese = coda.inAttesa();
  const idInAttesa = new Set(attese.map((op) => (op.azione === 'nuova' ? op.dati.attivita.id : op.dati.id)));
  disegnaElenco({
    attivita: applicaFiltri(dati.elenco()),
    statoDi,
    filtro,
    cerca: $('cerca').value,
    posizione: ultimaPosizione(),
    inAttesa: (id) => idInAttesa.has(id),
    alFiltro(chiave) {
      filtro = chiave;
      limiteElenco = PASSO_ELENCO;
      ridisegnaElenco();
    },
    alTocco: apri,
    limite: limiteElenco,
    alMostraAltre() {
      limiteElenco += PASSO_ELENCO;
      ridisegnaElenco();
    }
  });
}

$('vai-mappa').addEventListener('click', () => mostraVista('mappa'));
$('vai-elenco').addEventListener('click', () => mostraVista('elenco'));
$('cerca').addEventListener('input', () => {
  limiteElenco = PASSO_ELENCO;
  ridisegnaElenco();
});
// "Cerca" sulla tastiera chiude la tastiera, così vedi tutto l'elenco
$('cerca').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('cerca').blur(); });

// ---------- Altezze di testata e scheda ----------
// La testata galleggia sulla mappa: l'elenco parte sotto di lei. Il pulsante "dove sono" sta sopra la scheda.
const radice = document.documentElement.style;
new ResizeObserver(() => {
  radice.setProperty('--alto-testata', $('testata').offsetHeight + 'px');
  radice.setProperty('--alto-scheda', ($('scheda').hidden ? 0 : $('scheda').offsetHeight) + 'px');
}).observe($('testata'));
new ResizeObserver(() => {
  radice.setProperty('--alto-scheda', ($('scheda').hidden ? 0 : $('scheda').offsetHeight) + 'px');
}).observe($('scheda'));

// ---------- Pulsanti e eventi ----------
$('scheda-chiudi').addEventListener('click', () => (nuova ? annullaNuova() : chiudi()));
$('bottone-aggiorna').addEventListener('click', () => {
  coda.elabora();
  ricarica();
});
$('in-attesa').addEventListener('click', () => coda.elabora());

// Quando riapri l'app dopo un po': invia ciò che è in coda e ricarica i dati.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('app').hidden) {
    coda.elabora();
    ricarica();
  }
});

// ---------- Avvio senza rete e aggiornamenti (service worker) ----------
let nuovaVersione = false;

function ricaricaSeLibero() {
  if (!nuovaVersione) return;
  const occupato = !$('scheda').hidden || nuova ||
    ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
  // Con la scheda aperta o mentre scrivi non ricarico: aspetto che tu chiuda o esca dall'app.
  if (!occupato || document.visibilityState === 'hidden') location.reload();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let attesa = null;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.tipo !== 'nuova-versione') return;
    nuovaVersione = true;
    clearTimeout(attesa); // arrivano più avvisi insieme (uno per file): ricarico una volta sola
    attesa = setTimeout(ricaricaSeLibero, 1500);
  });
  setInterval(ricaricaSeLibero, 5000);
  document.addEventListener('visibilitychange', ricaricaSeLibero);
}

// ---------- Partenza ----------
if (modoDemo() || leggi('password')) avviaApp();
else mostraAccesso();

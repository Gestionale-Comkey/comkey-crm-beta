// La mappa (Leaflet + OpenStreetMap): pin delle attività, la mia posizione, il segnaposto per una nuova attività.
import { CONFIG } from './config.js';
import { leggi, scrivi } from './archivio.js';

let mappa;
let livelloPin;
const pinPerId = new Map();
let idEvidenziato = null;
let ultimaPressioneLunga = 0;

/**
 * Crea la mappa.
 * alToccoVuoto(): tocco sulla mappa fuori dai pin.
 * alPressioneLunga(lat, lng): dito tenuto premuto sulla mappa (o clic destro sul computer).
 */
export function creaMappa(elemento, { alToccoVuoto, alPressioneLunga }) {
  const vista = leggi('vistaMappa');
  // Su Android Chrome la pressione lunga genera già da sola l'evento "contextmenu".
  mappa = L.map(elemento, { zoomControl: false })
    .setView(vista ? vista.centro : CONFIG.centroMappa, vista ? vista.zoom : CONFIG.zoomIniziale);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mappa);

  // Pin raggruppati quando la mappa è lontana (con 1.500 attività resta veloce anche sul telefono).
  // Da vicino (zoom 17, livello strada) il raggruppamento si spegne: si vede ogni pin col suo colore.
  livelloPin = L.markerClusterGroup({
    disableClusteringAtZoom: 17,
    maxClusterRadius: 60,
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: false,
    chunkedLoading: true,
    iconCreateFunction: iconaGruppo
  }).addTo(mappa);

  // Ricorda dove stavi guardando, così alla prossima apertura riparti da lì.
  mappa.on('moveend', () => {
    const c = mappa.getCenter();
    scrivi('vistaMappa', { centro: [c.lat, c.lng], zoom: mappa.getZoom() });
  });
  mappa.on('click', (e) => {
    // Alcuni telefoni, dopo la pressione lunga, mandano anche un tocco normale: lo ignoro.
    if (Date.now() - ultimaPressioneLunga < 800) return;
    alToccoVuoto(e.latlng.lat, e.latlng.lng);
  });
  mappa.on('contextmenu', (e) => {
    if (Date.now() - ultimaPressioneLunga < 800) return; // evita il doppio evento
    ultimaPressioneLunga = Date.now();
    alPressioneLunga(e.latlng.lat, e.latlng.lng);
  });
  return mappa;
}

/** Bolla di un gruppo: quante attività contiene. Verde se sono tutte già fatte. */
function iconaGruppo(gruppo) {
  const pin = gruppo.getAllChildMarkers();
  const daFare = pin.filter((p) => !p.options.fatta).length;
  const lato = pin.length < 10 ? 40 : pin.length < 100 ? 48 : 56;
  return L.divIcon({
    className: 'gruppo' + (daFare === 0 ? ' gruppo-fatto' : ''),
    html: '<span>' + pin.length + '</span>',
    iconSize: [lato, lato]
  });
}

function iconaPin(colore, evidenziato) {
  return L.divIcon({
    className: 'pin' + (evidenziato ? ' pin-evidenziato' : ''),
    html: '<span class="pin-punto" style="background:' + colore + '"></span>',
    iconSize: [44, 44], // area di tocco grande, il pallino dentro è più piccolo
    iconAnchor: [22, 22]
  });
}

let alToccoPin = () => {};

function creaPin(a, colore, fatta) {
  const pin = L.marker([a.lat, a.lng], {
    icon: iconaPin(colore, a.id === idEvidenziato),
    title: a.nome,
    alt: a.nome,
    fatta
  });
  pin.on('click', (e) => {
    L.DomEvent.stopPropagation(e);
    alToccoPin(a.id);
  });
  return pin;
}

/**
 * Disegna un pin per ogni attività con coordinate. Ridisegna solo quello che è cambiato
 * (dopo una consegna cambia un pin, non 1.500).
 * o: { coloreDi(a) -> colore, fattaDi(a) -> true se non c'è più niente da fare, alTocco(id) }
 */
export function disegnaPin(attivita, o) {
  alToccoPin = o.alTocco;
  const visti = new Set();
  const nuovi = [];
  const daTogliere = [];
  const cambiati = [];
  for (const a of attivita) {
    if (typeof a.lat !== 'number' || typeof a.lng !== 'number') continue;
    visti.add(a.id);
    const colore = o.coloreDi(a);
    const fatta = o.fattaDi(a);
    const c = pinPerId.get(a.id);
    if (c && c.lat === a.lat && c.lng === a.lng && c.nome === a.nome) {
      if (c.colore !== colore || c.pin.options.fatta !== fatta) {
        c.colore = colore;
        c.pin.options.fatta = fatta;
        c.pin.setIcon(iconaPin(colore, a.id === idEvidenziato));
        cambiati.push(c.pin);
      }
      continue;
    }
    if (c) daTogliere.push(c.pin); // spostata o rinominata: rifaccio il pin
    const pin = creaPin(a, colore, fatta);
    pinPerId.set(a.id, { pin, colore, lat: a.lat, lng: a.lng, nome: a.nome });
    nuovi.push(pin);
  }
  for (const [id, c] of pinPerId) {
    if (!visti.has(id)) {
      daTogliere.push(c.pin);
      pinPerId.delete(id);
    }
  }
  if (daTogliere.length) livelloPin.removeLayers(daTogliere);
  if (nuovi.length) livelloPin.addLayers(nuovi);
  if (cambiati.length) livelloPin.refreshClusters(cambiati);
}

/** Evidenzia il pin dell'attività aperta (null = nessuno). */
export function evidenzia(id) {
  idEvidenziato = id;
  for (const [pid, { pin }] of pinPerId) {
    const el = pin.getElement(); // null se il pin è dentro un gruppo
    if (el) el.classList.toggle('pin-evidenziato', pid === id);
  }
}

/** Sposta e avvicina la mappa in modo da vedere tutte queste attività (es. dopo aver scelto una zona). */
export function inquadra(attivita) {
  const punti = attivita.filter((a) => typeof a.lat === 'number' && typeof a.lng === 'number').map((a) => [a.lat, a.lng]);
  if (!punti.length) return;
  mappa.fitBounds(L.latLngBounds(punti), { padding: [30, 30], maxZoom: 17 });
}

/** Centra la mappa sul punto; con spazioCopertoSotto lo tiene nella parte visibile sopra la scheda. */
export function centraSu(lat, lng, zoomMinimo = 17, spazioCopertoSotto = 0) {
  const zoom = Math.max(mappa.getZoom(), zoomMinimo);
  const punto = mappa.project([lat, lng], zoom).add([0, spazioCopertoSotto / 2]);
  mappa.setView(mappa.unproject(punto, zoom), zoom);
}

// ---------- La mia posizione (pallino blu con cerchio di precisione) ----------
let pallinoPosizione = null;
let cerchioPrecisione = null;

export function mostraPosizione(lat, lng, precisioneMetri) {
  if (!pallinoPosizione) {
    cerchioPrecisione = L.circle([lat, lng], {
      radius: precisioneMetri, color: '#1a73e8', weight: 1, fillColor: '#1a73e8', fillOpacity: 0.12, interactive: false
    }).addTo(mappa);
    pallinoPosizione = L.circleMarker([lat, lng], {
      radius: 9, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1, interactive: false
    }).addTo(mappa);
  } else {
    pallinoPosizione.setLatLng([lat, lng]);
    cerchioPrecisione.setLatLng([lat, lng]).setRadius(precisioneMetri);
  }
}

// ---------- Segnaposto della nuova attività (si può trascinare per correggere) ----------
let segnaposto = null;

/**
 * Mette il segnaposto blu. Con spazioCopertoSotto > 0 sposta la mappa in modo che il segnaposto
 * stia al centro della parte ancora visibile (sopra la scheda).
 */
export function mettiSegnaposto(lat, lng, alSpostamento, spazioCopertoSotto = 0) {
  togliSegnaposto();
  segnaposto = L.marker([lat, lng], {
    draggable: true,
    autoPan: true,
    icon: L.divIcon({ className: 'segnaposto', html: '<span class="segnaposto-punta"></span>', iconSize: [44, 56], iconAnchor: [22, 56] }),
    title: 'Nuova attività: trascinami per spostarmi'
  }).addTo(mappa);
  segnaposto.on('dragend', () => {
    const p = segnaposto.getLatLng();
    alSpostamento(p.lat, p.lng);
  });
  if (spazioCopertoSotto > 0) {
    const punto = mappa.project([lat, lng]).add([0, spazioCopertoSotto / 2]);
    mappa.panTo(mappa.unproject(punto));
  }
}

export function togliSegnaposto() {
  if (segnaposto) segnaposto.remove();
  segnaposto = null;
}

// La mia posizione dal GPS del telefono. Si attiva solo quando tocchi il pulsante "dove sono".
// Mentre l'app è in secondo piano il GPS si ferma (risparmio batteria) e riparte quando torni.

let idControllo = null;
let attivo = false;
let ultima = null;
let avvisi = {};

/** avvisi: { alPosizione(lat, lng, precisione), alErrore(messaggio) } */
export function impostaPosizione(a) {
  avvisi = a;
  document.addEventListener('visibilitychange', () => {
    if (!attivo) return;
    if (document.visibilityState === 'hidden') ferma();
    else avvia();
  });
}

export const ultimaPosizione = () => ultima;

/** Accende il GPS (se non lo è già). */
export function seguiPosizione() {
  if (!('geolocation' in navigator)) {
    avvisi.alErrore?.('Questo browser non può leggere la posizione.');
    return;
  }
  attivo = true;
  avvia();
}

function avvia() {
  if (idControllo !== null) return;
  idControllo = navigator.geolocation.watchPosition(
    (p) => {
      ultima = { lat: p.coords.latitude, lng: p.coords.longitude, precisione: p.coords.accuracy };
      avvisi.alPosizione?.(ultima.lat, ultima.lng, ultima.precisione);
    },
    (err) => {
      if (err.code === 1) {
        attivo = false;
        ferma();
        avvisi.alErrore?.('Il permesso per la posizione è negato. In Chrome tocca l\'icona accanto all\'indirizzo → Autorizzazioni → Posizione → Consenti.');
      } else if (err.code === 2) {
        avvisi.alErrore?.('Posizione non disponibile: controlla che la localizzazione del telefono sia accesa.');
      } else {
        avvisi.alErrore?.('La posizione ci sta mettendo troppo. Riprova tra poco.');
      }
    },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
  );
}

function ferma() {
  if (idControllo !== null) navigator.geolocation.clearWatch(idControllo);
  idControllo = null;
}

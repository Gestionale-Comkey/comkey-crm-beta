// Service worker: fa partire l'app anche senza campo e la tiene aggiornata.
//
// - File dell'app (pagina, stile, codice, icone): li prende subito dalla copia sul telefono (veloce,
//   funziona senza rete) e intanto controlla online se ci sono novità. Se un file è cambiato, avvisa
//   la pagina, che si ricarica da sola appena non stai facendo niente.
// - Leaflet (la libreria della mappa): versione fissa, scaricata una volta e tenuta.
// - Riquadri della mappa (OpenStreetMap): tiene quelli già visti (massimo ~1500, rinnovati dopo 7 giorni),
//   così la mappa si vede anche con poco campo. Non scarica mai zone che non hai guardato.
// - Le chiamate al foglio Google e a Nominatim NON passano di qui: vanno sempre in rete.
// - Carattere Montserrat (Google Fonts): scaricato una volta e tenuto, così funziona anche senza campo.
//
// BETA: tutte le cache hanno nomi che iniziano con "comkey-beta-" e questo service worker cancella
// SOLO quelle. Le cache dell'app attuale ("comkey-app-v1", ecc.) non vengono mai toccate.

const PREFISSO = 'comkey-beta-';
const CACHE_APP = PREFISSO + 'app-v1';
const CACHE_LIBRERIE = PREFISSO + 'librerie-v1';
const CACHE_MAPPA = PREFISSO + 'mappa-v1';
const MAX_RIQUADRI = 1500;
const GIORNI_RIQUADRI = 7;

const FILE_APP = [
  './', 'manifest.webmanifest', 'css/app.css', 'icone/icona-192.png', 'icone/icona-512.png',
  'js/app.js', 'js/api.js', 'js/archivio.js', 'js/coda.js', 'js/config.js', 'js/date.js', 'js/dati.js',
  'js/demo.js', 'js/elenco.js', 'js/filtri.js', 'js/indirizzo.js', 'js/mappa.js', 'js/posizione.js',
  'js/scheda.js', 'js/icone.js', 'js/campagne/lettere.js'
];
const LIBRERIE = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const app = await caches.open(CACHE_APP);
    const librerie = await caches.open(CACHE_LIBRERIE);
    // Uno alla volta: se un file non arriva, gli altri vengono salvati lo stesso.
    await Promise.all([
      ...FILE_APP.map((f) => fetch(f, { cache: 'no-cache' }).then((r) => r.ok && app.put(f, r)).catch(() => {})),
      ...LIBRERIE.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && librerie.put(u, r)).catch(() => {}))
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const tenere = [CACHE_APP, CACHE_LIBRERIE, CACHE_MAPPA];
    for (const nome of await caches.keys()) {
      if (nome.startsWith(PREFISSO) && !tenere.includes(nome)) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin && url.pathname.startsWith(new URL('./', self.location).pathname)) {
    if (url.pathname.endsWith('/sw.js')) return;
    e.respondWith(fileApp(req, url, e));
  } else if (url.hostname === 'unpkg.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(libreria(req));
  } else if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(riquadro(req, e));
  }
  // tutto il resto (foglio Google, Nominatim): rete normale
});

// ---------- File dell'app ----------
async function fileApp(req, url, evento) {
  // Le pagine (anche con ?demo) usano sempre la stessa copia di index.html
  const chiave = req.mode === 'navigate' || url.pathname.endsWith('/index.html')
    ? new URL('./', self.location).href
    : url.origin + url.pathname;
  const cache = await caches.open(CACHE_APP);
  const salvata = await cache.match(chiave);
  // Copia per il confronto fatta subito: la pagina "consuma" la risposta che le diamo.
  const aggiornamento = aggiorna(cache, chiave, salvata ? salvata.clone() : null);
  if (salvata) {
    evento.waitUntil(aggiornamento.catch(() => {}));
    return salvata;
  }
  try {
    return await aggiornamento;
  } catch {
    return new Response('Senza connessione e senza copia salvata.', { status: 503 });
  }
}

async function aggiorna(cache, chiave, vecchia) {
  const nuova = await fetch(chiave, { cache: 'no-cache' });
  if (!nuova.ok) return nuova;
  await cache.put(chiave, nuova.clone());
  if (vecchia && !(await uguali(vecchia, nuova.clone()))) avvisaPagine();
  return nuova;
}

async function uguali(a, b) {
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  if (x.byteLength !== y.byteLength) return false;
  const p = new Uint8Array(x), q = new Uint8Array(y);
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
  return true;
}

async function avvisaPagine() {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ tipo: 'nuova-versione' });
}

// ---------- Leaflet ----------
async function libreria(req) {
  const cache = await caches.open(CACHE_LIBRERIE);
  const salvata = await cache.match(req.url);
  if (salvata) return salvata;
  const r = await fetch(req);
  if (r.ok) cache.put(req.url, r.clone());
  return r;
}

// ---------- Riquadri della mappa ----------
async function riquadro(req, evento) {
  const cache = await caches.open(CACHE_MAPPA);
  const salvato = await cache.match(req.url);
  const eta = salvato ? Date.now() - Number(salvato.headers.get('x-salvato') || 0) : Infinity;
  if (salvato && eta < GIORNI_RIQUADRI * 864e5) return salvato;
  try {
    const r = await fetch(req.url, { mode: 'cors' });
    if (r.ok) evento.waitUntil(salvaRiquadro(cache, req.url, r.clone()));
    return r;
  } catch (err) {
    if (salvato) return salvato; // vecchio ma meglio di niente
    throw err;
  }
}

async function salvaRiquadro(cache, url, r) {
  const intestazioni = new Headers(r.headers);
  intestazioni.set('x-salvato', String(Date.now()));
  await cache.delete(url); // così torna in fondo alla lista (la più recente)
  await cache.put(url, new Response(await r.blob(), { status: r.status, headers: intestazioni }));
  const chiavi = await cache.keys();
  for (let i = 0; i < chiavi.length - MAX_RIQUADRI; i++) await cache.delete(chiavi[i]);
}

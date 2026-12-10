// Suggerisce via e civico di un punto della mappa usando Nominatim (servizio gratuito di OpenStreetMap).
// È solo un aiuto: se non risponde (niente campo, servizio lento) i campi restano vuoti e li scrivi tu.
// Si usa una volta per ogni nuova attività, come chiede la politica d'uso di Nominatim (max 1 richiesta al secondo).

export async function suggerisciIndirizzo(lat, lng) {
  const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=it' +
    '&lat=' + lat.toFixed(6) + '&lon=' + lng.toFixed(6);
  const controllo = new AbortController();
  const timer = setTimeout(() => controllo.abort(), 6000);
  try {
    const r = await fetch(url, { signal: controllo.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const a = j.address || {};
    return {
      via: a.road || a.pedestrian || a.square || a.footway || '',
      civico: a.house_number || ''
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

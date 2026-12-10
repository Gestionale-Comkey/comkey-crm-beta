// Impostazioni della BETA (nuova grafica). È l'unico file da toccare per cambiare collegamento o zona.

export const CONFIG = {
  // BETA: per ora usa SOLO i dati demo (attività inventate). Non legge e non scrive il foglio Google.
  // Si collegherà ai dati veri solo quando Leonardo lo dirà: allora si mette soloDemo: false
  // e si rimette qui l'indirizzo /exec dello script (lo stesso dell'app attuale).
  soloDemo: true,
  scriptUrl: '',

  // Dove si apre la mappa la prima volta: centro storico di Castelfranco Emilia.
  centroMappa: [44.5958, 11.0487],
  zoomIniziale: 17,

  // Prefisso dei dati salvati sul telefono. DIVERSO da quello dell'app attuale ('comkey-crm:'),
  // così la beta non legge, non sovrascrive e non cancella mai i dati dell'app vera.
  prefissoArchivio: 'comkey-crm-beta:'
};

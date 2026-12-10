// Date come testo "AAAA-MM-GG" (stesso formato usato dallo script Google).

function dueCifre(n) {
  return String(n).padStart(2, '0');
}

/** Data di oggi sul telefono. */
export function oggi() {
  const d = new Date();
  return d.getFullYear() + '-' + dueCifre(d.getMonth() + 1) + '-' + dueCifre(d.getDate());
}

/** "2026-12-09" + 10 giorni -> "2026-12-19" */
export function piuGiorni(t, giorni) {
  const [a, m, g] = t.split('-').map(Number);
  const d = new Date(a, m - 1, g + giorni, 12); // mezzogiorno: niente sorprese con l'ora legale
  return d.getFullYear() + '-' + dueCifre(d.getMonth() + 1) + '-' + dueCifre(d.getDate());
}

/** "2026-12-09" -> "09/12/2026" */
export function dataItaliana(t) {
  if (!t) return '';
  const [a, m, g] = t.split('-');
  return g + '/' + m + '/' + a;
}

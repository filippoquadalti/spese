// Dati finti in memoria, per provare l'app con "?demo". Non tocca il database.
import { oggi, spostaMese, semplifica } from './logica.js'
const C = (ambito, nome, icona, limite, parole = '') => ({ id: crypto.randomUUID(), ambito, nome, icona, limite, ordine: 1, riserva: nome === 'Altro', archiviata: false, parole })
const categorie = [
  C('personale', 'Spesa', '🛒', 350, 'esselunga,coop,pane'), C('personale', 'Ristoranti e bar', '🍕', 150, 'pizza,bar,cena,caffe'), C('personale', 'Trasporti', '🚗', 180, 'benzina,treno'),
  C('personale', 'Casa e bollette', '🏠', null, 'enel,affitto'), C('personale', 'Salute', '💊', null, 'farmacia'), C('personale', 'Shopping', '🛍️', 100, 'amazon'), C('personale', 'Abbonamenti', '🔁', 40, 'netflix,spotify'), C('personale', 'Altro', '📦', null),
  C('negozio', 'Merce', '📦', 2000, 'fornitore'), C('negozio', 'Imballaggi', '🛍️', 100, 'sacchetti,buste'), C('negozio', 'Affitto e utenze', '🏬', null, 'affitto'), C('negozio', 'Altro', '📎', null)]
const regole = categorie.flatMap(c => c.parole.split(',').filter(Boolean).map(parola => ({ ambito: c.ambito, parola, categoria_id: c.id, appresa: false })))
let spese = [], chiave = null
const m0 = oggi().slice(0, 7)
const fisse = new Set(['Affitto', 'Netflix', 'Spotify', 'Affitto negozio'])
for (let k = 0; k < 4; k++) for (const [g, imp, d, n, a, met] of [[1, 700, 'Affitto', 'Casa e bollette', 'personale', 'bonifico'], [2, 13.99, 'Netflix', 'Abbonamenti', 'personale', 'carta'], [3, 64.2, 'Esselunga', 'Spesa', 'personale', 'applepay'], [5, 28, 'Pizza', 'Ristoranti e bar', 'personale', 'contanti'], [8, 60, 'Benzina', 'Trasporti', 'personale', 'applepay'], [11, 71.35, 'Esselunga', 'Spesa', 'personale', 'applepay'], [14, 11.99, 'Spotify', 'Abbonamenti', 'personale', 'carta'], [16, 42 + k * 9, 'Cena da Mario', 'Ristoranti e bar', 'personale', 'carta'], [18, 23.4, 'Farmacia Centrale', 'Salute', 'personale', 'contanti'], [20, 54.9, 'Amazon', 'Shopping', 'personale', 'carta'], [23, 65, 'Cena con gli amici', 'Ristoranti e bar', 'personale', 'carta'], [24, 88.1, 'Esselunga', 'Spesa', 'personale', 'applepay'], ...[4, 6, 9, 10, 12, 13, 17, 19, 21, 22].map(g => [g, 3.5, 'Bar Centrale', 'Ristoranti e bar', 'personale', 'contanti']), ...(k ? [] : [[19, 189, 'Regalo di Natale', 'Shopping', 'personale', 'carta'], [24, 95, 'Esselunga', 'Spesa', 'personale', 'contanti'], [24, 95, 'Spesa vigilia', 'Spesa', 'personale', 'applepay']]), ...(k ? [[10, 25, 'Libro', 'Shopping', 'personale', 'carta']] : []), [1, 900, 'Affitto negozio', 'Affitto e utenze', 'negozio', 'bonifico'], [9, 640.5, 'Fornitore Rossi', 'Merce', 'negozio', 'bonifico'], [15, 112, 'Sacchetti', 'Imballaggi', 'negozio', 'contanti']]) {
  const data = spostaMese(m0, -k) + '-' + String(g).padStart(2, '0')
  if (data <= oggi()) spese.push({ id: crypto.randomUUID(), data, importo: fisse.has(d) ? imp : Math.round(imp * (1 + ((g * 7 + k * 13) % 9 - 4) / 12) * 100) / 100, descrizione: d, ambito: a, categoria_id: categorie.find(c => c.nome === n && c.ambito === a).id, metodo: met, carta: null, origine: met === 'applepay' ? 'applepay' : 'app', creata_il: data })
}
const metti = (l, r) => { const i = l.findIndex(x => x.id === r.id); i < 0 ? l.push(r) : Object.assign(l[i], r); return { ...(i < 0 ? r : l[i]) } }
export const api = {
  dentro: () => true, entra: async () => {}, esci: async () => {},
  carica: async () => structuredClone({ categorie, regole, spese: spese.toSorted((a, b) => b.data.localeCompare(a.data)) }),
  salvaSpesa: async s => metti(spese, s),
  eliminaSpesa: async id => { spese = spese.filter(s => s.id !== id) },
  salvaCategoria: async c => metti(categorie, c),
  impara: async (t, id) => { const c = categorie.find(c => c.id === id); regole.push({ ambito: c.ambito, parola: semplifica(t), categoria_id: id, appresa: true }) },
  creaChiave: async () => { chiave = new Date().toISOString(); return 'spese_esempio_non_funzionante' },
  statoChiave: async () => chiave,
  revocaChiave: async () => { chiave = null },
  dimentica: async r => { regole.splice(regole.findIndex(x => x.appresa && x.parola === r.parola && x.ambito === r.ambito), 1) },
}

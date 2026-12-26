// Calcoli puri, senza schermo e senza rete.
const fEuro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
export const euro = n => fEuro.format(n)
export const oggi = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date())
export const spostaMese = (m, d) => { const [a, b] = m.split('-').map(Number); return new Date(Date.UTC(a, b - 1 + d, 1)).toISOString().slice(0, 7) }
const giorno = d => new Date(d + 'T12:00:00Z')
export const nomeMese = m => new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(giorno(m + '-01'))
export function nomeGiorno(d) {
  if (d === oggi()) return 'Oggi'
  const ieri = giorno(oggi()); ieri.setUTCDate(ieri.getUTCDate() - 1)
  if (d === ieri.toISOString().slice(0, 10)) return 'Ieri'
  return new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(giorno(d))
}
export const somma = l => Math.round(l.reduce((t, s) => t + Math.round(s.importo * 100), 0)) / 100

export function leggiImporto(t) {
  const s = String(t).replace(/[\s€]/g, '')
  if (!/^\d[\d.,]*$/.test(s)) return null
  const m = s.match(/^(.*)[.,](\d{1,2})$/)
  const n = m ? Number(m[1].replace(/[.,]/g, '') + '.' + m[2]) : Number(s.replace(/[.,]/g, ''))
  return n > 0 && n < 1e7 ? n : null
}

export const semplifica = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim()

// Stessa regola usata dal database per il widget: correzioni, poi parole di base (la più lunga), poi "Altro".
export function scegliCategoria(testo, ambito, categorie, regole) {
  const t = ` ${semplifica(testo)} `
  const vive = new Map(categorie.filter(c => c.ambito === ambito && !c.archiviata).map(c => [c.id, c]))
  const r = regole.filter(r => vive.has(r.categoria_id) && t.includes(` ${r.parola} `))
    .sort((a, b) => b.appresa - a.appresa || b.parola.length - a.parola.length)[0]
  return r ? r.categoria_id : [...vive.values()].find(c => c.riserva)?.id
}

export function statoLimite(cat, spese, mese) {
  const speso = somma(spese.filter(s => s.categoria_id === cat.id && s.data.startsWith(mese)))
  const quota = cat.limite ? speso / cat.limite : 0
  return { speso, quota, livello: !cat.limite ? '' : quota > 1 ? 'oltre' : quota >= .8 ? 'vicino' : 'bene' }
}

export function csv(spese, categorie) {
  const nomi = new Map(categorie.map(c => [c.id, c.nome]))
  const cella = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"` }
  const righe = spese.map(s => [s.data, String(s.importo).replace('.', ','), s.descrizione, nomi.get(s.categoria_id), s.ambito, s.metodo, s.carta, s.origine])
  return '\ufeff' + [['Data', 'Importo', 'Descrizione', 'Categoria', 'Ambito', 'Metodo', 'Carta', 'Origine'], ...righe].map(r => r.map(cella).join(';')).join('\r\n')
}

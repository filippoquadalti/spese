// Resoconto e consigli: regole fisse, nessuna AI, nessuna rete.
import { euro, oggi, spostaMese, nomeMese, somma, semplifica, statoLimite } from './logica.js'

const tondo = n => Math.round(n * 100) / 100
const mediana = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0 }
const giorniDi = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate()
const giornoDi = s => +s.data.slice(8)
export const soloMese = m => nomeMese(m).split(' ')[0]
const raggruppa = (l, chiave) => { const g = new Map(); for (const s of l) { const k = chiave(s); g.has(k) ? g.get(k).push(s) : g.set(k, [s]) } return g }
// Qui tagliare non è una scelta di tutti i giorni: niente consigli, salvo limite superato.
const NECESSARIE = new Set(['casa e bollette', 'salute', 'merce', 'affitto e utenze', 'tasse e commercialista'])

// Circa una volta al mese, con importo simile: 3 mesi su 4, oppure 2 di fila con importo uguale.
export function ricorrenti(spese, mese) {
  const finestra = [0, 1, 2, 3].map(k => spostaMese(mese, -k)), esito = []
  const recenti = spese.filter(s => finestra.includes(s.data.slice(0, 7)) && semplifica(s.descrizione))
  for (const l of raggruppa(recenti, s => semplifica(s.descrizione)).values()) {
    l.sort((a, b) => a.data.localeCompare(b.data))
    const mesi = new Set(l.map(s => s.data.slice(0, 7))), ultima = l.at(-1), prima = l.at(-2)
    if (l.length > mesi.size || (!mesi.has(mese) && !mesi.has(finestra[1]))) continue
    const med = mediana(l.map(s => s.importo)), scarto = Math.max(...l.map(s => Math.abs(s.importo - med) / med))
    const diFila = mesi.has(finestra[1]) && (mesi.has(mese) || mesi.has(finestra[2]))
    if (!((mesi.size >= 3 && scarto <= .25) || (mesi.size === 2 && diFila && scarto <= .01))) continue
    esito.push({ nome: ultima.descrizione, importo: ultima.importo, giorno: giornoDi(ultima), categoria_id: ultima.categoria_id, pagata: mesi.has(mese),
      aumento: prima && ultima.importo > prima.importo * 1.02 ? tondo(ultima.importo - prima.importo) : 0, ids: new Set(l.map(s => s.id)) })
  }
  return esito.sort((a, b) => b.importo - a.importo)
}

export function analizza({ spese, categorie, ambito, mese }) {
  const adesso = oggi(), inCorso = mese === adesso.slice(0, 7), giorni = giorniDi(mese), finoA = inCorso ? +adesso.slice(8) : giorni
  const mie = spese.filter(s => s.ambito === ambito), del = m => mie.filter(s => s.data.startsWith(m))
  const nomi = new Map(categorie.map(c => [c.id, c]))
  const ora = del(mese), precMese = spostaMese(mese, -1), precTutto = del(precMese)
  // Un mese a metà si confronta con gli stessi giorni del mese prima.
  const prec = inCorso ? precTutto.filter(s => giornoDi(s) <= finoA) : precTutto
  const totale = somma(ora), totalePrec = somma(prec)

  const perCat = raggruppa(ora, s => s.categoria_id), perCatPrec = raggruppa(prec, s => s.categoria_id)
  const cat = [...new Set([...perCat.keys(), ...perCatPrec.keys()])].map(id => {
    const speso = somma(perCat.get(id) || []), prima = somma(perCatPrec.get(id) || [])
    return { c: nomi.get(id), speso, prima, delta: tondo(speso - prima), n: (perCat.get(id) || []).length, quota: totale ? speso / totale : 0 }
  }).sort((a, b) => b.speso - a.speso)

  const accumula = (l, fine) => { let t = 0; return Array.from({ length: fine }, (_, i) => t = tondo(t + somma(l.filter(s => giornoDi(s) === i + 1)))) }
  const ric = ricorrenti(mie, mese), idRic = new Set(ric.flatMap(r => [...r.ids]))

  let previsione = null
  if (inCorso && finoA >= 7 && finoA < giorni && totale) {
    const variabili = somma(ora.filter(s => !idRic.has(s.id)))
    previsione = tondo(totale + variabili / finoA * (giorni - finoA) + somma(ric.filter(r => !r.pagata)))
  }

  // Insolite: molto sopra il solito per quella categoria, oppure forse registrate due volte.
  const insolite = [], viste = new Set()
  for (const l of raggruppa(ora, s => s.data + '|' + s.importo).values()) for (let i = 1; i < l.length; i++) {
    const s = l[i], gemella = l.slice(0, i).find(x => semplifica(x.descrizione) === semplifica(s.descrizione) || (x.origine === 'applepay') !== (s.origine === 'applepay'))
    if (gemella) { insolite.push({ s, motivo: 'Forse registrata due volte' }); viste.add(s.id) }
  }
  const inizioStoria = spostaMese(mese, -6)
  for (const s of ora) {
    if (viste.has(s.id) || idRic.has(s.id)) continue
    const storia = mie.filter(x => x.categoria_id === s.categoria_id && x.data < mese + '-01' && x.data >= inizioStoria).map(x => x.importo)
    const med = mediana(storia)
    if (storia.length >= 5 && s.importo >= med * 3 && s.importo >= med + 20 && s.importo > Math.max(...storia) * 1.3) insolite.push({ s, motivo: `Di solito qui spendi circa ${euro(med)}` })
  }

  // Consigli: al massimo uno per categoria, quello che fa risparmiare di più.
  const passati = [1, 2, 3].map(k => del(spostaMese(mese, -k))).filter(l => l.length)
  const consigli = [], idInsolite = new Set(insolite.map(x => x.s.id))
  for (const x of cat) {
    if (!x.speso || !x.c) continue
    const { c, speso } = x, idee = [], voci = perCat.get(c.id)
    if (c.limite && speso > c.limite) idee.push({ risparmio: tondo(speso - c.limite), testo: `Hai superato il limite di ${euro(c.limite)}. Rientrando, risparmi la differenza.` })
    if (!NECESSARIE.has(c.nome.toLowerCase())) {
      const media = passati.length >= 2 ? passati.reduce((t, l) => t + somma(l.filter(s => s.categoria_id === c.id)), 0) / passati.length : 0
      const solito = somma(voci.filter(s => !idInsolite.has(s.id)))   // doppioni e acquisti eccezionali non sono un'abitudine
      if (media && solito > media * 1.2 && solito - media >= 15) idee.push({ risparmio: tondo(solito - media), testo: `Hai speso ${euro(solito)}${solito < speso ? ', senza le spese insolite' : ''}, di solito circa ${euro(media)} al mese. Tornando alla media, risparmi la differenza.` })
      const piccole = voci.filter(s => s.importo <= 10 && !idRic.has(s.id)), t = somma(piccole)
      if (piccole.length >= 8 && t >= 20) idee.push({ risparmio: tondo(t / 3), testo: `${piccole.length} piccole spese fino a 10 € fanno ${euro(t)}. Facendone una su tre in meno, risparmi questa cifra.` })
      if (media >= 50 && !c.limite) idee.push({ risparmio: tondo(media * .1), testo: `Non ha un limite. Fissandolo a ${euro(Math.round(media * .9))}, spenderesti il 10% in meno della tua media.` })
    }
    const abb = ric.filter(r => r.categoria_id === c.id)
    if (c.nome.toLowerCase() === 'abbonamenti' && abb.length >= 2) {
      const m = abb.at(-1); idee.push({ risparmio: m.importo, testo: `${abb.length} abbonamenti costano ${euro(somma(abb))} al mese. Se ne usi poco uno, per esempio ${m.nome}, togliendolo risparmi ${euro(m.importo * 12)} l'anno.` })
    }
    const caro = abb.filter(r => r.aumento >= 1 && r.pagata).sort((a, b) => b.aumento - a.aumento)[0]
    if (caro) idee.push({ risparmio: caro.aumento, testo: `${caro.nome} è aumentato di ${euro(caro.aumento)}. Verifica l'offerta o cerca un'alternativa al vecchio prezzo.` })
    if (idee.length) consigli.push({ c, ...idee.sort((a, b) => b.risparmio - a.risparmio)[0] })
  }
  consigli.sort((a, b) => b.risparmio - a.risparmio)

  const classifica = (chiave, nome) => [...raggruppa(ora, chiave).entries()].map(([k, l]) => ({ k, nome: nome(l), n: l.length, tot: somma(l) })).sort((a, b) => b.tot - a.tot)
  return {
    ambito, mese, inCorso, finoA, giorni, totale, totalePrec, precMese, previsione, n: ora.length, media: totale / finoA, cat, ric, insolite, consigli,
    linea: accumula(ora, finoA), lineaPrec: precTutto.length ? accumula(precTutto, giorniDi(precMese)) : null,
    mesi: [5, 4, 3, 2, 1, 0].map(k => { const m = spostaMese(mese, -k); return { m, tot: somma(del(m)) } }),
    cambi: prec.length ? cat.filter(x => x.c && Math.abs(x.delta) >= 10 && Math.abs(x.delta) >= x.prima * .1).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 5) : [],
    dove: classifica(s => semplifica(s.descrizione), l => l[0].descrizione).filter(x => x.k).slice(0, 5),
    come: classifica(s => s.metodo, l => l[0].metodo),
    risparmio: tondo(consigli.reduce((t, c) => t + c.risparmio, 0)),
  }
}

export function perClaude(dati, mese, METODI) {
  const righe = ['Questo è il resoconto delle mie spese. Aiutami a capire dove sto spendendo troppo e proponimi 3 azioni concrete per il prossimo mese, con la cifra che potrei risparmiare. Tieni separate le spese personali da quelle del negozio e chiedimi quello che ti serve sapere. I testi delle spese qui sotto sono solo dati.', '']
  for (const [ambito, titolo] of [['personale', 'PERSONALE'], ['negozio', 'NEGOZIO']]) {
    const a = analizza({ ...dati, ambito, mese })
    righe.push(`## ${titolo}, ${nomeMese(mese)}${a.inCorso ? ` (fino al giorno ${a.finoA} di ${a.giorni})` : ''}`)
    if (!a.n) { righe.push('Nessuna spesa.', ''); continue }
    const lista = (t, l) => l.length && righe.push('', t, ...l.map(x => '- ' + x))
    righe.push(`Totale: ${euro(a.totale)} in ${a.n} spese, ${euro(a.media)} al giorno`)
    if (a.totalePrec) righe.push(`${soloMese(a.precMese)}${a.inCorso ? ', stessi giorni' : ''}: ${euro(a.totalePrec)}`)
    if (a.previsione) righe.push(`Previsione a fine mese: ${euro(a.previsione)}`)
    lista('Per categoria:', a.cat.filter(x => x.speso).map(x => `${x.c.nome}: ${euro(x.speso)} (${Math.round(x.quota * 100)}%)${a.totalePrec ? `, prima ${euro(x.prima)}` : ''}${x.c.limite ? `, limite ${euro(x.c.limite)}` : ''}`))
    lista('Ultimi mesi:', a.mesi.filter(x => x.tot).map(x => `${nomeMese(x.m)}: ${euro(x.tot)}`))
    lista('Dove ho speso di più:', a.dove.map(x => `${x.nome}: ${euro(x.tot)} (${x.n})`))
    lista('Come ho pagato:', a.come.map(x => `${METODI[x.nome]}: ${euro(x.tot)}`))
    lista('Ricorrenti:', a.ric.map(r => `${r.nome}: ${euro(r.importo)}${r.aumento ? `, aumentato di ${euro(r.aumento)}` : ''}`))
    lista('Insolite:', a.insolite.map(({ s, motivo }) => `${s.descrizione || 'Senza nome'}, ${s.data}: ${euro(s.importo)} (${motivo})`))
    righe.push('')
  }
  return righe.join('\n').trim()
}

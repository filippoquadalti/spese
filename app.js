import { euro, oggi, spostaMese, nomeMese, nomeGiorno, somma, leggiImporto, semplifica, scegliCategoria, statoLimite, csv } from './logica.js'
import { analizza, perClaude, soloMese } from './analisi.js'
const demo = new URLSearchParams(location.search).has('demo')
const { api, configurata = true } = await import(demo ? './demo.js' : './api.js')

const METODI = { contanti: 'Contanti', carta: 'Carta', applepay: 'Apple Pay', bonifico: 'Bonifico', altro: 'Altro' }
const S = { categorie: [], spese: [], regole: [], ambito: localStorage.getItem('ambito') || 'personale', mese: oggi().slice(0, 7), vista: 'spese', cerca: '', pronta: false }
const radice = document.getElementById('app')

// ── Mattoncini ──
function h(tag, attr = {}, ...figli) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e && typeof v !== 'string') e[k] = v
    else e.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v)
  }
  e.append(...figli.flat(9).filter(f => f != null && f !== false))
  return e
}
function icona(d) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s
}
const I = { analisi: 'M5 20v-7M12 20V4M19 20v-11', spese: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', limiti: 'M4 17a8 8 0 1 1 16 0M12 17l4-6', altro: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', piu: 'M12 5v14M5 12h14', indietro: 'M15 5l-7 7 7 7', avanti: 'M9 5l7 7-7 7' }
let timer
function avviso(testo, tipo = '') {
  const a = document.getElementById('avviso'); a.textContent = testo
  if (a.showPopover) { if (a.matches(':popover-open')) a.hidePopover(); a.showPopover() }   // sopra anche alle finestre aperte
  a.className = 'su ' + tipo
  clearTimeout(timer); timer = setTimeout(() => a.className = '', tipo ? 5000 : 3000)
}
async function prova(fai, bottone) {
  if (bottone) bottone.disabled = true
  try { await fai(); return true }
  catch (e) { if (e.uscita) { document.querySelector('dialog')?.close(); S.pronta = false; accesso() } avviso(e.message || 'Qualcosa non ha funzionato.', 'male'); return false }
  finally { if (bottone) bottone.disabled = false }
}
const cat = id => S.categorie.find(c => c.id === id)
const vive = ambito => S.categorie.filter(c => c.ambito === ambito && !c.archiviata)
const metti = (l, r) => { const i = l.findIndex(x => x.id === r.id); i < 0 ? l.push(r) : l[i] = r }
const segmenti = (voci, scelta, cambia, nome) => h('div', { cls: 'segmenti', role: 'group', 'aria-label': nome },
  Object.entries(voci).map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === scelta), onclick: () => cambia(v) }, t)))

// ── Accesso ──
function accesso() {
  document.body.dataset.ambito = 'personale'
  if (!configurata) return radice.replaceChildren(h('main', { cls: 'ingresso' }, h('h1', {}, 'Spese'), h('p', {}, 'Manca il collegamento al database.'), h('a', { cls: 'pieno', href: '?demo' }, "Prova l'app con dati finti")))
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true })
  const pass = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true })
  const b = h('button', { cls: 'pieno' }, 'Accedi')
  radice.replaceChildren(h('main', { cls: 'ingresso' }, h('h1', {}, 'Spese'), h('p', {}, 'Accedi per vedere i tuoi conti.'),
    h('form', { onsubmit: e => { e.preventDefault(); prova(async () => { await api.entra(email.value.trim(), pass.value); await carica() }, b) } },
      h('label', {}, 'Email', email), h('label', {}, 'Password', pass), b)))
}
async function carica() { Object.assign(S, await api.carica()); S.pronta = true; disegna() }

// ── Struttura ──
function disegna() {
  document.body.dataset.ambito = S.ambito
  const mesi = S.vista !== 'altro'
  const viste = { spese: vistaSpese, analisi: vistaAnalisi, limiti: vistaLimiti, altro: vistaAltro }
  const { testa, corpo } = viste[S.vista]()
  const adesso = oggi().slice(0, 7)
  radice.replaceChildren(
    h('header', {},
      segmenti({ personale: 'Personale', negozio: 'Negozio' }, S.ambito, v => { S.ambito = v; localStorage.setItem('ambito', v); disegna() }, 'Conto'),
      mesi && h('div', { cls: 'mese' },
        h('button', { 'aria-label': 'Mese precedente', onclick: () => { S.mese = spostaMese(S.mese, -1); disegna() } }, icona(I.indietro)),
        h('span', {}, nomeMese(S.mese)),
        h('button', { 'aria-label': 'Mese successivo', disabled: S.mese >= adesso, onclick: () => { S.mese = spostaMese(S.mese, 1); disegna() } }, icona(I.avanti))),
      testa),
    h('main', {}, demo && h('p', { cls: 'nota' }, 'Stai provando con dati finti: niente viene salvato.'), corpo),
    h('nav', { 'aria-label': 'Sezioni' },
      scheda('spese', 'Spese'), scheda('analisi', 'Analisi'), scheda('limiti', 'Limiti'), scheda('altro', 'Altro'),
      h('button', { cls: 'nuova', 'aria-label': 'Nuova spesa', onclick: () => schedaSpesa() }, icona(I.piu))))
}
const scheda = (v, t) => h('button', { 'aria-current': S.vista === v ? 'page' : null, onclick: () => { S.vista = v; disegna(); scrollTo(0, 0) } }, icona(I[v]), t)

// ── Spese ──
function vistaSpese() {
  const mie = S.spese.filter(s => s.ambito === S.ambito && s.data.startsWith(S.mese))
  const tot = somma(mie)
  const giorni = S.mese === oggi().slice(0, 7) ? +oggi().slice(8) : new Date(Date.UTC(+S.mese.slice(0, 4), +S.mese.slice(5), 0)).getUTCDate()
  const elenco = h('div')
  const riempi = () => {
    const q = semplifica(S.cerca)
    const l = mie.filter(s => !q || semplifica(s.descrizione + ' ' + cat(s.categoria_id)?.nome).includes(q))
      .sort((a, b) => b.data.localeCompare(a.data) || String(b.creata_il).localeCompare(String(a.creata_il)))
    const gruppi = [...new Set(l.map(s => s.data))].map(d => [d, l.filter(s => s.data === d)])
    elenco.replaceChildren(...(gruppi.length ? gruppi.map(([d, voci]) => h('section', { cls: 'giorno' },
      h('h2', {}, h('span', {}, nomeGiorno(d)), h('span', {}, euro(somma(voci)))), h('div', { cls: 'foglio' }, voci.map(rigaSpesa))))
      : [h('p', { cls: 'vuoto' }, q ? 'Nessuna spesa trovata.' : 'Nessuna spesa in questo mese. Tocca + per aggiungere la prima.')]))
  }
  riempi()
  const allarmi = vive(S.ambito).map(c => ({ c, ...statoLimite(c, S.spese, S.mese) })).filter(x => x.livello === 'vicino' || x.livello === 'oltre')
  return {
    testa: [h('p', { cls: 'totale' }, euro(tot)), h('p', { cls: 'sotto' }, mie.length ? `${mie.length} ${mie.length === 1 ? 'spesa' : 'spese'}, in media ${euro(tot / giorni)} al giorno` : 'Ancora niente')],
    corpo: [allarmi.map(({ c, speso, livello }) => h('button', { cls: 'allarme ' + livello, onclick: () => { S.vista = 'limiti'; disegna() } },
      h('b', {}, `${c.icona} ${c.nome}`), h('span', {}, livello === 'oltre' ? `Limite superato di ${euro(speso - c.limite)}` : `Restano ${euro(c.limite - speso)}`))),
      mie.length > 8 && h('input', { cls: 'cerca', type: 'search', placeholder: 'Cerca nel mese', 'aria-label': 'Cerca nel mese', value: S.cerca, oninput: e => { S.cerca = e.target.value; riempi() } }), elenco],
  }
}
const rigaSpesa = s => {
  const c = cat(s.categoria_id)
  return h('button', { cls: 'riga', onclick: () => schedaSpesa(s) }, h('span', { cls: 'emoji', 'aria-hidden': 'true' }, c?.icona),
    h('span', { cls: 'cosa' }, h('b', {}, s.descrizione || c?.nome), h('small', {}, `${c?.nome}, ${METODI[s.metodo].toLowerCase().replace('apple pay', 'Apple Pay')}`)), h('span', { cls: 'cifra' }, euro(s.importo)))
}

// ── Finestre ──
function finestra(titolo, azione, contenuto, salva) {
  const b = h('button', { cls: 'forte' }, azione)
  const d = h('dialog', { 'aria-label': titolo, onclose: () => d.remove() },
    h('form', { novalidate: true, onsubmit: async e => { e.preventDefault(); if (await prova(salva, b)) { d.close(); disegna() } } },
      h('div', { cls: 'barra' }, h('button', { type: 'button', onclick: () => d.close() }, 'Annulla'), h('h2', {}, titolo), b), contenuto))
  document.body.append(d); d.showModal(); return d
}
const campo = (nome, el) => h('label', { cls: 'campo' }, h('span', {}, nome), el)

function schedaSpesa(orig) {
  const v = orig ? { ...orig } : { id: crypto.randomUUID(), ambito: S.ambito, data: oggi(), metodo: localStorage.getItem('metodo') || 'contanti', origine: 'app', carta: null }
  let aMano = !!orig
  const importo = h('input', { cls: 'grande', inputmode: 'decimal', autocomplete: 'off', placeholder: '0,00', 'aria-label': 'Importo in euro', value: orig ? orig.importo.toFixed(2).replace('.', ',') : '' })
  const descr = h('input', { autocomplete: 'off', maxLength: 200, placeholder: 'es. pizza', value: orig?.descrizione || '', oninput: () => scelte() })
  const data = h('input', { type: 'date', max: oggi(), value: v.data })
  const zona = h('div'), ambiti = h('div'), modi = h('div')
  const proposta = () => scegliCategoria(descr.value, v.ambito, S.categorie, S.regole)
  function scelte() {
    if (!aMano) v.categoria_id = proposta()
    const l = vive(v.ambito); const c = cat(v.categoria_id); if (c && !l.includes(c)) l.push(c)
    zona.replaceChildren(h('p', { cls: 'etichetta' }, 'Categoria', !aMano && h('small', {}, ' scelta in automatico, tocca per cambiarla')),
      h('div', { cls: 'pillole' }, l.map(c => h('button', { type: 'button', 'aria-pressed': String(c.id === v.categoria_id), onclick: () => { v.categoria_id = c.id; aMano = true; scelte() } }, `${c.icona} ${c.nome}`))))
  }
  const disAmbiti = () => ambiti.replaceChildren(segmenti({ personale: 'Personale', negozio: 'Negozio' }, v.ambito, a => { if (a === v.ambito) return; v.ambito = a; aMano = false; disAmbiti(); scelte() }, 'Conto'))
  const disModi = () => modi.replaceChildren(h('p', { cls: 'etichetta' }, 'Pagata con'), h('div', { cls: 'pillole' }, Object.entries(METODI).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === v.metodo), onclick: () => { v.metodo = k; disModi() } }, t))))
  disAmbiti(); scelte(); disModi()

  const d = finestra(orig ? 'Modifica spesa' : 'Nuova spesa', 'Salva', [h('div', { cls: 'importo' }, importo, h('span', { 'aria-hidden': 'true' }, '€')), campo('Cosa', descr), ambiti, zona, modi, campo('Quando', data),
    orig && h('button', { type: 'button', cls: 'elimina', onclick: async e => {
      if (!confirm(`Eliminare questa spesa di ${euro(orig.importo)}?`)) return
      if (await prova(async () => { await api.eliminaSpesa(orig.id); S.spese = S.spese.filter(s => s.id !== orig.id) }, e.target)) { d.close(); disegna(); avviso('Spesa eliminata') }
    } }, 'Elimina spesa')], async () => {
    const n = leggiImporto(importo.value)
    if (!n) { importo.focus(); throw new Error('Scrivi un importo, per esempio 12,50') }
    if (!data.value || data.value > oggi()) throw new Error('Scegli una data fino a oggi')
    const testo = descr.value.trim(), suggerita = proposta()
    const { id, ambito, categoria_id, metodo, carta, origine } = v
    const r = await api.salvaSpesa({ id, ambito, categoria_id, metodo, carta, origine, importo: n, descrizione: testo, data: data.value })
    metti(S.spese, r)
    if (!orig) localStorage.setItem('metodo', metodo)
    const spostata = !!orig && orig.ambito !== ambito
    let nota = ''
    if (semplifica(testo) && ((aMano && categoria_id !== suggerita && categoria_id !== orig?.categoria_id) || spostata)) {
      try {
        await api.impara(testo, categoria_id, spostata)
        const parola = semplifica(testo)
        S.regole = S.regole.filter(x => !(x.appresa && x.parola === parola && (x.ambito === ambito || spostata)))
        S.regole.push({ ambito, parola, categoria_id, appresa: true }); nota = `. Ricorderò "${testo}"`
      } catch { nota = '. Correzione non ricordata' }
    }
    if (!orig) { S.ambito = ambito; S.mese = r.data.slice(0, 7); localStorage.setItem('ambito', ambito) }
    const c = cat(categoria_id), l = statoLimite(c, S.spese, r.data.slice(0, 7))
    if (l.livello === 'oltre') avviso(`${c.nome}: limite superato di ${euro(l.speso - c.limite)}`, 'male')
    else if (l.livello === 'vicino') avviso(`${c.nome}: restano solo ${euro(c.limite - l.speso)}`, 'occhio')
    else avviso('Salvata in ' + c.nome + nota)
  })
  if (!orig) importo.focus()
}

// ── Limiti ──
function vistaLimiti() {
  const l = vive(S.ambito).map(c => ({ c, ...statoLimite(c, S.spese, S.mese) }))
  const con = l.filter(x => x.c.limite), senza = l.filter(x => !x.c.limite)
  const totL = con.reduce((t, x) => t + x.c.limite, 0), totS = Math.round(con.reduce((t, x) => t + x.speso, 0) * 100) / 100
  const riga = x => {
    const barra = h('i'); barra.style.width = Math.min(100, x.quota * 100) + '%'
    return h('button', { cls: 'riga limite ' + x.livello, onclick: () => schedaCategoria(x.c) }, h('span', { cls: 'emoji', 'aria-hidden': 'true' }, x.c.icona),
      h('span', { cls: 'cosa' }, h('b', {}, x.c.nome), x.c.limite ? h('span', { cls: 'pista' }, barra) : null,
        h('small', {}, !x.c.limite ? 'Tocca per mettere un limite' : x.livello === 'oltre' ? `Superato di ${euro(x.speso - x.c.limite)}` : `Restano ${euro(x.c.limite - x.speso)} su ${euro(x.c.limite)}`)), h('span', { cls: 'cifra' }, euro(x.speso)))
  }
  return {
    testa: con.length ? [h('p', { cls: 'totale' }, euro(Math.abs(totL - totS))), h('p', { cls: 'sotto' }, totS > totL ? 'oltre la somma dei tuoi limiti' : `ancora disponibili su ${euro(totL)}`)]
      : [h('p', { cls: 'titolo' }, 'Nessun limite'), h('p', { cls: 'sotto' }, 'Tocca una categoria per fissarne uno')],
    corpo: [con.length > 0 && h('section', {}, h('h2', {}, 'Con un limite mensile'), h('div', { cls: 'foglio' }, con.sort((a, b) => b.quota - a.quota).map(riga))),
      senza.length > 0 && h('section', {}, h('h2', {}, 'Senza limite'), h('div', { cls: 'foglio' }, senza.map(riga))),
      h('button', { cls: 'vuotoBtn', onclick: () => schedaCategoria() }, 'Aggiungi categoria')],
  }
}
function schedaCategoria(orig) {
  const nome = h('input', { maxLength: 40, value: orig?.nome || '', autocomplete: 'off' })
  const ic = h('input', { maxLength: 8, value: orig?.icona || '🏷️', autocomplete: 'off' })
  const lim = h('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: 'Nessun limite', value: orig?.limite ? orig.limite.toFixed(2).replace('.', ',') : '' })
  const salva = async cambi => metti(S.categorie, await api.salvaCategoria({ id: orig?.id || crypto.randomUUID(), ambito: orig?.ambito || S.ambito, nome: orig?.nome, icona: orig?.icona, limite: orig?.limite ?? null, ordine: orig?.ordine ?? 50, riserva: orig?.riserva || false, archiviata: false, ...cambi }))
  const d = finestra(orig ? orig.nome : 'Nuova categoria', 'Salva', [campo('Limite al mese', lim), campo('Nome', nome), campo('Icona', ic),
    orig && !orig.riserva && h('button', { type: 'button', cls: 'elimina', onclick: async e => {
      if (!confirm(`Nascondere "${orig.nome}"? Le spese già registrate restano.`)) return
      if (await prova(() => salva({ archiviata: true }), e.target)) { d.close(); disegna() }
    } }, 'Nascondi categoria')], async () => {
    const n = lim.value.trim() ? leggiImporto(lim.value) : null
    if (lim.value.trim() && !n) throw new Error('Il limite deve essere una cifra, per esempio 150')
    if (!nome.value.trim()) throw new Error('Scrivi un nome')
    const vecchia = S.categorie.find(c => c.ambito === (orig?.ambito || S.ambito) && c.nome.toLowerCase() === nome.value.trim().toLowerCase() && c.id !== orig?.id)
    if (vecchia && !vecchia.archiviata) throw new Error('Esiste già una categoria con questo nome.')
    if (vecchia && !orig) orig = vecchia   // era nascosta: torna visibile
    else if (vecchia) throw new Error('Questo nome è di una categoria nascosta: scegline un altro.')
    await salva({ nome: nome.value.trim(), icona: ic.value.trim() || '🏷️', limite: n }); avviso('Categoria salvata')
  })
}

// ── Analisi ──
function svg(tag, attr = {}, ...figli) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v)
  e.append(...figli); return e
}
const euroCorto = n => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' }).format(n)
function scala(max) {
  const p = 10 ** Math.floor(Math.log10(max || 1)), passo = [.5, 1, 2, 2.5, 5].map(x => x * p).find(x => max / x <= 4) || 5 * p
  return { passo, cima: Math.max(passo, Math.ceil(max / passo) * passo) }
}
function graficoMese(a) {
  const L = 340, A = 190, sx = 40, dx = 8, su = 10, giu = 24, prec = a.lineaPrec
  const giorni = Math.max(a.giorni, prec?.length || 0), { passo, cima } = scala(Math.max(...a.linea, ...(prec || [0])))
  const X = g => sx + (g - 1) / (giorni - 1) * (L - sx - dx), Y = v => su + (1 - v / cima) * (A - su - giu)
  const via = l => l.map((v, i) => `${i ? 'L' : 'M'}${X(i + 1).toFixed(1)} ${Y(v).toFixed(1)}`).join('')
  const g = svg('svg', { viewBox: `0 0 ${L} ${A}`, class: 'grafico', role: 'img', 'aria-label': `Spesa accumulata: ${euro(a.totale)} al giorno ${a.finoA}` })
  for (let v = 0; v <= cima + passo / 2; v += passo) { const t = svg('text', { x: sx - 6, y: Y(v) + 4, 'text-anchor': 'end' }); t.textContent = euroCorto(v); g.append(svg('line', { x1: sx, x2: L - dx, y1: Y(v), y2: Y(v), class: 'griglia' }), t) }
  for (const d of [1, 10, 20, giorni]) { const t = svg('text', { x: X(d), y: A - 6, 'text-anchor': d === giorni ? 'end' : 'middle' }); t.textContent = d; g.append(t) }
  if (prec) g.append(svg('path', { d: via(prec), class: 'linea prima' }))
  g.append(svg('path', { d: via(a.linea), class: 'linea' }))
  const asta = svg('line', { y1: su, y2: A - giu, class: 'asta' }), punto = svg('circle', { r: 5, class: 'punto' }); g.append(asta, punto)
  const lettura = h('p', { cls: 'lettura', 'aria-live': 'off' })
  const segna = d => {
    const v = a.linea[Math.min(d, a.finoA) - 1]
    asta.setAttribute('x1', X(d)); asta.setAttribute('x2', X(d)); punto.setAttribute('cx', X(Math.min(d, a.finoA))); punto.setAttribute('cy', Y(v)); punto.style.opacity = d <= a.finoA ? 1 : 0
    lettura.replaceChildren(h('span', {}, `Al giorno ${d}`), d <= a.finoA && h('span', { cls: 'chiave' }, `${soloMese(a.mese)} `, h('b', {}, euro(v))) || '', prec ? h('span', { cls: 'chiave prima' }, `${soloMese(a.precMese)} `, h('b', {}, euro(prec[Math.min(d, prec.length) - 1]))) : '')
  }
  const tocca = e => { const r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * L; segna(Math.max(1, Math.min(giorni, Math.round((x - sx) / (L - sx - dx) * (giorni - 1)) + 1))) }
  g.addEventListener('pointerdown', tocca); g.addEventListener('pointermove', tocca); g.addEventListener('pointerleave', () => segna(a.finoA))
  segna(a.finoA)
  return h('div', { cls: 'foglio carta' }, lettura, g)
}
function vistaAnalisi() {
  const a = analizza({ spese: S.spese, categorie: S.categorie, ambito: S.ambito, mese: S.mese })
  const blocco = (titolo, ...c) => h('section', {}, h('h2', {}, titolo), ...c)
  const largo = (cls, q) => { const i = h('i', { cls }); i.style.width = Math.max(1, q * 100) + '%'; return i }
  const diff = a.totale - a.totalePrec
  const frase = !a.n ? 'Nessuna spesa da analizzare' : !a.totalePrec ? `${a.n} ${a.n === 1 ? 'spesa' : 'spese'}, ${euro(a.media)} al giorno`
    : Math.abs(diff) < 1 ? `Come ${soloMese(a.precMese)}` : `${euro(Math.abs(diff))} in ${diff > 0 ? 'più' : 'meno'} di ${soloMese(a.precMese)}${a.inCorso ? ', stessi giorni' : ''}`
  const testa = [h('p', { cls: 'totale' }, euro(a.totale)), h('p', { cls: 'sotto' }, frase)]
  const copia = h('button', { cls: 'pieno', onclick: async () => {
    const testo = perClaude({ spese: S.spese, categorie: S.categorie }, S.mese, METODI)
    try { await navigator.clipboard.writeText(testo); avviso('Resoconto copiato: incollalo in Claude') }
    catch { const t = h('textarea', { readonly: true, rows: 16, 'aria-label': 'Resoconto' }); t.value = testo; finestra('Resoconto', 'Fatto', [h('p', { cls: 'spiega' }, 'Seleziona tutto e copia.'), t], async () => {}); t.select() }
  } }, 'Copia resoconto per Claude')
  if (!a.n && !a.mesi.some(m => m.tot)) return { testa, corpo: h('p', { cls: 'vuoto' }, 'I grafici compaiono appena registri le prime spese.') }
  const piu = Math.max(...a.cat.map(x => x.speso), 1), alto = Math.max(...a.mesi.map(m => m.tot), 1)
  const spesoCat = a.cat.filter(x => x.speso)
  const voce = (emoji, nome, sotto, cifra, cls = '') => h('div', { cls: 'riga ' + cls }, emoji && h('span', { cls: 'emoji', 'aria-hidden': 'true' }, emoji), h('span', { cls: 'cosa' }, h('b', {}, nome), sotto && h('small', {}, sotto)), h('span', { cls: 'cifra' }, cifra))
  return { testa, corpo: [
    a.n > 0 && blocco('Andamento nel mese', graficoMese(a), a.previsione && h('p', { cls: 'spiega' }, `A questo ritmo chiudi il mese a circa ${euro(Math.round(a.previsione)).replace(',00', '')}.`)),
    a.n > 0 && blocco('Per categoria', h('div', { cls: 'foglio' }, spesoCat.map(x => h('div', { cls: 'riga' }, h('span', { cls: 'emoji', 'aria-hidden': 'true' }, x.c.icona), h('span', { cls: 'cosa' }, h('span', { cls: 'duo' }, h('b', {}, x.c.nome), h('span', { cls: 'cifra' }, euro(x.speso))), h('span', { cls: 'barraCat' }, largo('', x.speso / piu)), h('small', {}, `${Math.round(x.quota * 100)}% del totale, ${x.n} ${x.n === 1 ? 'spesa' : 'spese'}`)))))),
    blocco('Confronto tra mesi', h('div', { cls: 'foglio carta colonne' }, a.mesi.map(({ m, tot }) => { const i = h('i'); i.style.height = tot ? Math.max(2, tot / alto * 100) + '%' : '0'
      return h('button', { 'aria-pressed': String(m === S.mese), 'aria-label': `${nomeMese(m)}: ${euro(tot)}`, onclick: () => { S.mese = m; disegna() } }, h('span', { cls: 'torre' }, h('small', {}, tot ? euroCorto(tot) : '–'), i), h('span', {}, soloMese(m).slice(0, 3))) }))),
    a.consigli.length > 0 && blocco('Dove puoi risparmiare', h('div', { cls: 'risparmio' }, h('span', {}, 'Fino a'), h('b', {}, euro(a.risparmio)), h('span', {}, 'al mese')), h('div', { cls: 'foglio' }, a.consigli.map(x => voce(x.c.icona, x.c.nome, x.testo, euro(x.risparmio), 'consiglio')))),
    a.cambi.length > 0 && blocco(`Cosa è cambiato rispetto a ${soloMese(a.precMese)}`, h('div', { cls: 'foglio' }, a.cambi.map(x => voce(x.c.icona, x.c.nome, `Da ${euro(x.prima)} a ${euro(x.speso)}`, (x.delta > 0 ? '+' : '−') + euro(Math.abs(x.delta)))))),
    a.insolite.length > 0 && blocco('Spese insolite', h('div', { cls: 'foglio' }, a.insolite.map(({ s, motivo }) => h('button', { cls: 'riga', onclick: () => schedaSpesa(s) }, h('span', { cls: 'emoji', 'aria-hidden': 'true' }, cat(s.categoria_id).icona), h('span', { cls: 'cosa' }, h('b', {}, s.descrizione || cat(s.categoria_id).nome), h('small', {}, `${nomeGiorno(s.data)}. ${motivo}`)), h('span', { cls: 'cifra' }, euro(s.importo)))))),
    a.ric.length > 0 && blocco('Spese ricorrenti', h('div', { cls: 'foglio' }, a.ric.map(r => voce(cat(r.categoria_id).icona, r.nome, (r.pagata ? `Pagata il ${r.giorno}` : `Di solito intorno al ${r.giorno}`) + (r.aumento ? `, aumentata di ${euro(r.aumento)}` : ''), euro(r.importo))))),
    a.dove.length > 0 && blocco('Dove hai speso di più', h('div', { cls: 'foglio' }, a.dove.map(x => voce(null, x.nome, `${x.n} ${x.n === 1 ? 'volta' : 'volte'}`, euro(x.tot))))),
    a.come.length > 0 && blocco('Come hai pagato', h('div', { cls: 'foglio' }, a.come.map(x => voce(null, METODI[x.nome], `${Math.round(x.tot / a.totale * 100)}% del totale`, euro(x.tot))))),
    a.n > 0 && !a.lineaPrec && h('p', { cls: 'spiega' }, 'Confronti, spese ricorrenti e consigli diventano più precisi dopo due o tre mesi di spese.'),
    h('p', { cls: 'spiega' }, 'Il resoconto contiene cifre e nomi dei negozi, sia personali sia del negozio.'), copia] }
}

// ── Altro ──
async function scarica(nome, testo, tipo) {
  const f = new File([testo], nome, { type: tipo })
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f] }) } catch (e) { if (e.name !== 'AbortError') throw e } return }
  const u = URL.createObjectURL(f); h('a', { href: u, download: nome }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000)
}
// La chiave si vede solo appena creata: non viene salvata né nell'app né, in chiaro, nel database.
function sezioneWidget() {
  const zona = h('div')
  const stato = async () => {
    zona.replaceChildren(h('p', { cls: 'spiega' }, 'Controllo…'))
    try { mostra(await api.statoChiave()) } catch (e) { zona.replaceChildren(h('p', { cls: 'spiega' }, e.message)) }
  }
  const crea = async e => {
    if (e.target.dataset.nuova && !confirm('Quella attuale smetterà di funzionare e dovrai incollare la nuova nei Comandi Rapidi. Continuare?')) return
    await prova(async () => {
      const k = await api.creaChiave()
      const c = h('input', { readonly: true, value: k, 'aria-label': 'Chiave segreta', onfocus: e => e.target.select() })
      zona.replaceChildren(h('p', { cls: 'spiega' }, 'Copiala ora: non potrai più rivederla. Non mandarla a nessuno.'), c,
        h('button', { cls: 'pieno', onclick: async () => { try { await navigator.clipboard.writeText(k); avviso('Chiave copiata') } catch { c.focus(); avviso('Tieni premuto sulla chiave e scegli Copia', 'occhio') } } }, 'Copia chiave'),
        h('button', { cls: 'vuotoBtn', onclick: stato }, 'Ho finito'))
    }, e.target)
  }
  const mostra = quando => zona.replaceChildren(
    h('p', { cls: 'spiega' }, quando ? `Chiave attiva dal ${new Date(quando).toLocaleDateString('it-IT')}. Può solo aggiungere spese.` : 'Per aggiungere spese dalla Home o con Apple Pay serve una chiave segreta.'),
    h('button', { cls: 'vuotoBtn', 'data-nuova': quando ? '1' : null, onclick: crea }, quando ? 'Sostituisci chiave' : 'Crea chiave'),
    quando ? h('button', { cls: 'elimina', onclick: e => { if (confirm('Disattivare la chiave? Widget e Apple Pay smetteranno di aggiungere spese.')) prova(async () => { await api.revocaChiave(); mostra(null) }, e.target) } }, 'Disattiva chiave') : '')
  stato()
  return h('section', { cls: 'widget' }, h('h2', {}, 'Widget e Apple Pay'), zona)
}
function vistaAltro() {
  const imparate = S.regole.filter(r => r.appresa && r.ambito === S.ambito)
  return {
    testa: h('p', { cls: 'titolo' }, 'Altro'),
    corpo: [
      h('section', {}, h('h2', {}, 'Aspetto'), segmenti({ auto: 'Automatico', light: 'Chiaro', dark: 'Scuro' }, localStorage.getItem('tema') || 'auto', v => { localStorage.setItem('tema', v); applicaTema(); disegna() }, 'Tema')),
      sezioneWidget(),
      h('section', {}, h('h2', {}, 'Correzioni ricordate'), imparate.length ? h('div', { cls: 'foglio' }, imparate.map(r => h('div', { cls: 'riga' }, h('span', { cls: 'cosa' }, h('b', {}, r.parola), h('small', {}, `va in ${cat(r.categoria_id)?.nome}`)),
        h('button', { cls: 'togli', onclick: e => prova(async () => { await api.dimentica(r); S.regole = S.regole.filter(x => x !== r); disegna() }, e.target) }, 'Dimentica')))) : h('p', { cls: 'vuoto' }, 'Quando cambi la categoria di una spesa, la ritrovi qui.')),
      h('section', {}, h('h2', {}, 'Backup'), h('p', { cls: 'spiega' }, 'Contiene tutte le spese, personali e del negozio.'),
        h('div', { cls: 'coppia' }, h('button', { cls: 'vuotoBtn', onclick: () => prova(() => scarica(`spese-${oggi()}.json`, JSON.stringify({ esportato: oggi(), categorie: S.categorie, spese: S.spese, regole: S.regole }, null, 1), 'application/json')) }, 'Backup completo'),
          h('button', { cls: 'vuotoBtn', onclick: () => prova(() => scarica(`spese-${oggi()}.csv`, csv(S.spese, S.categorie), 'text/csv')) }, 'Per Excel'))),
      !demo && h('button', { cls: 'elimina', onclick: async () => { if (confirm('Uscire da questo dispositivo?')) { await api.esci(); Object.assign(S, { categorie: [], spese: [], regole: [], pronta: false }); accesso() } } }, 'Esci')],
  }
}

// ── Avvio ──
if (!demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
function errore(m) { radice.replaceChildren(h('main', { cls: 'ingresso' }, h('h1', {}, 'Spese'), h('p', {}, m), h('button', { cls: 'pieno', onclick: avvia }, 'Riprova'))) }
async function avvia() {
  if (!configurata || !api.dentro()) return accesso()
  radice.replaceChildren(h('main', { cls: 'ingresso' }, h('h1', {}, 'Spese'), h('p', {}, 'Carico i tuoi conti…')))
  try { await carica() } catch (e) { e.uscita ? accesso() : errore(e.message) }
}
// Quando si riapre l'app, mostra anche le spese arrivate nel frattempo dal widget.
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.pronta && !demo && !document.querySelector('dialog')) carica().catch(e => { if (e.uscita) { S.pronta = false; accesso() } }) })
avvia()

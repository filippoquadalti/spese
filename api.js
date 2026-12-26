// Dialogo con Supabase: accesso e dati, senza librerie.
import { URL_PROGETTO as U, CHIAVE_PUBBLICA as K } from './config.js'
export const configurata = !!(U && K)
const POSTO = 'sessione'
let sessione = null, rinnovo = null
try { sessione = JSON.parse(localStorage.getItem(POSTO)) } catch {}

export class Errore extends Error { constructor(m, uscita = false) { super(m); this.uscita = uscita } }

function tieni(s) {
  sessione = s && { access_token: s.access_token, refresh_token: s.refresh_token, scade: Date.now() + s.expires_in * 1000 }
  sessione ? localStorage.setItem(POSTO, JSON.stringify(sessione)) : localStorage.removeItem(POSTO)
}
async function vai(percorso, opz) {
  try { return await fetch(U + percorso, { ...opz, signal: AbortSignal.timeout(20000) }) }
  catch { throw new Errore('Connessione assente. Riprova tra poco.') }
}
async function gettone(tipo, corpo) {
  const r = await vai('/auth/v1/token?grant_type=' + tipo, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
  if (r.ok) return tieni(await r.json())
  if (r.status === 429) throw new Errore('Troppi tentativi. Aspetta qualche minuto.')
  if (r.status >= 500) throw new Errore('Il database non risponde. Riprova tra poco.')
  if (tipo === 'refresh_token') { tieni(null); throw new Errore('Sessione scaduta: accedi di nuovo.', true) }
  throw new Errore('Email o password non corretti.')
}
async function chiama(percorso, opz = {}, ripeti = true) {
  if (!sessione) throw new Errore('Accedi per continuare.', true)
  if (sessione.scade < Date.now() + 60000) await (rinnovo ??= gettone('refresh_token', { refresh_token: sessione.refresh_token }).finally(() => rinnovo = null))
  const r = await vai('/rest/v1/' + percorso, { ...opz, headers: { apikey: K, Authorization: 'Bearer ' + sessione.access_token, 'Content-Type': 'application/json', ...opz.headers } })
  if (r.status === 401 && ripeti) { if (sessione) sessione.scade = 0; return chiama(percorso, opz, false) }
  const t = await r.text()
  if (!r.ok) {
    let codice; try { codice = JSON.parse(t).code } catch {}
    throw new Errore(codice === '23505' ? 'Esiste già una categoria con questo nome.' : `Operazione non riuscita (${codice || r.status}).`)
  }
  return t ? JSON.parse(t) : null
}
const rpc = (nome, dati = {}) => chiama('rpc/' + nome, { method: 'POST', body: JSON.stringify(dati) })
const salva = (tab, riga) => chiama(tab + '?on_conflict=id', { method: 'POST', body: JSON.stringify(riga), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }).then(r => r[0])
async function tutte(percorso) {
  const l = []
  for (;;) { const p = await chiama(`${percorso}&limit=1000&offset=${l.length}`); l.push(...p); if (p.length < 1000) return l }
}

export const api = {
  dentro: () => !!sessione,
  entra: (email, password) => gettone('password', { email, password }),
  async esci() {
    const s = sessione; tieni(null)
    if (s) await vai('/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token } }).catch(() => {})
  },
  async carica() {
    let categorie = await tutte('categorie?select=*&order=ordine,nome,id')
    if (!categorie.length) { await rpc('inizializza'); categorie = await tutte('categorie?select=*&order=ordine,nome,id') }
    const [spese, regole] = await Promise.all([tutte('spese?select=*&order=data.desc,creata_il.desc,id'), tutte('regole?select=*&order=parola,ambito,appresa')])
    return { categorie, spese, regole }
  },
  salvaSpesa: s => salva('spese', s),
  eliminaSpesa: id => chiama('spese?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }),
  salvaCategoria: c => salva('categorie', c),
  impara: (testo, categoria, sposta) => rpc('impara', { p_testo: testo, p_categoria: categoria, p_sposta: sposta }),
  creaChiave: () => rpc('crea_chiave_widget'),
  statoChiave: () => rpc('stato_chiave_widget'),
  revocaChiave: () => rpc('revoca_chiave_widget'),
  dimentica: r => chiama(`regole?appresa=is.true&ambito=eq.${r.ambito}&parola=eq.${encodeURIComponent(r.parola)}`, { method: 'DELETE' }),
}

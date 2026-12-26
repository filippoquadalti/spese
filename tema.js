// Applica il tema prima di disegnare la pagina, per evitare lampi di colore.
window.applicaTema = () => {
  const t = localStorage.getItem('tema') || 'auto'
  if (t === 'auto') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = t
}
applicaTema()

// Resolve the palette before loading CSS so a saved theme also applies on first paint.
const siteTheme = (() => {
  const key = 'clashlite-theme'
  const system = matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  let mode
  function apply(value) {
    mode = value === 'light' || value === 'dark' ? value : 'system'
    root.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode
    document.dispatchEvent(new Event('themechange'))
  }
  function restore() {
    let saved
    try { saved = localStorage.getItem(key) } catch {}
    apply(saved)
  }
  restore()
  system.addEventListener('change', () => { if (mode === 'system') apply(mode) })
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) restore()
  })
  window.addEventListener('pageshow', e => { if (e.persisted) restore() })
  return {
    get mode() { return mode },
    choose(value) {
      apply(value)
      try { localStorage.setItem(key, mode) } catch {}
    }
  }
})()

let expanded = false
let versions = []
const older = $('#older')
function showNotes() {
  const badge = $('#release-badge')
  badge.hidden = !versions.length
  badge.querySelector('strong').textContent = versions[0]?.tag || ''
  const list = $('#notes')
  list.replaceChildren()
  for (const {tag, date, body} of versions.slice(0, expanded ? versions.length : 1)) {
    const article = document.createElement('article')
    const heading = document.createElement('h3')
    heading.textContent = tag
    const time = document.createElement('small')
    time.textContent = date || ''
    heading.append(time)
    article.append(heading)
    const items = document.createElement('ol')
    for (const raw of body.split(/\r?\n/)) {
      const line = raw.trim().replace(/^(?:\d+[.、]|[-*])\s+/,'')
      if (!line || line.startsWith('|') || line.startsWith('<!--')) continue
      const item = document.createElement('li')
      const title = line.match(/^\*\*(.+?)\*\*[：:\s]*/)
      if (title) {
        const strong = document.createElement('strong')
        strong.textContent = title[1].replace(/[：:]$/, '')+'：'
        item.append(strong)
      }
      item.append(line.slice(title?.[0].length || 0).replace(/\*\*|\x60/g,''))
      items.append(item)
    }
    article.append(items)
    list.append(article)
  }
  older.hidden = !versions.length
  older.setAttribute('aria-expanded',expanded)
  older.textContent = expanded ? t('收起历史版本','Show latest only') : t('查看更多','Show more')
}
older.onclick = () => {
  expanded = !expanded
  showNotes()
  if (!expanded) $('.history').scrollIntoView({block:'start'})
  else {
    $('#notes article:nth-child(2)')?.scrollIntoView({block:'nearest'})
    loadHistory()
  }
}
const api = 'https://api.github.com/repos/ClashLite/Clash-Lite/releases'
const stable = r => r?.tag_name && !r.draft && !r.prerelease
const compare = (a,b) => b.tag.localeCompare(a.tag,'en',{numeric:true})
let archive = {}
let historyFor = null

async function request(url) {
  try {
    const response = await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(10000)})
    if (response.ok) return await response.json()
  } catch {
    // Keep the last successful result if GitHub is unreachable.
  }
  return null
}
function note(release) {
  const tag = release.tag_name
  const raw = release.body || ''
  const summary = raw.split(/^##[ \t]+(?:本版更新|更新内容|Release notes|Changelog)[ \t]*\r?$/im)[1]
  const body = summary?.split(/^## /m)[0].trim() || archive[tag] ||
    raw.split(/^## (?:下载|安装)/m)[0].trim() || tag
  return {tag, date:release.published_at?.slice(0,10), body}
}
async function loadHistory() {
  const current = versions[0]
  if (!current || historyFor === current.tag) return
  historyFor = current.tag
  const entries = new Map(versions.slice(1).map(item=>[item.tag,item]))
  for (let page=1; ;page++) {
    const batch = await request(api+'?per_page=100&page='+page)
    if (versions[0]?.tag !== current.tag) return
    if (!Array.isArray(batch)) { historyFor = null; return }
    for (const release of batch.filter(stable)) {
      if (release.tag_name !== current.tag) entries.set(release.tag_name,note(release))
    }
    versions = [versions[0], ...[...entries.values()].sort(compare)]
    showNotes()
    if (batch.length < 100) return
  }
}

// One stable release drives all three locations, even if a pre-release was published later.
async function refreshRelease() {
  const release = await request(api+'/latest')
  if (!stable(release)) return
  assets = release.assets || []
  downloads()
  const current = note(release)
  versions = [current,...versions.filter(item=>item.tag!==current.tag && compare(current,item)<0)]
  showNotes()
  if (expanded) loadHistory()
}
async function loadNotes() {
  archive = await request('data/notes.json') || {}
  versions = Object.keys(archive).map(tag=>({tag,body:archive[tag]})).sort(compare)
  showNotes()
  refreshRelease()
  const interval = 30 * 60 * 1000
  let lastCheck = Date.now()
  function checkVisible() {
    if (!document.hidden && Date.now() - lastCheck >= interval) {
      lastCheck = Date.now()
      refreshRelease()
    }
  }
  setInterval(checkVisible,interval)
  document.addEventListener('visibilitychange',checkVisible)
}
loadNotes()

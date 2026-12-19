// Changelog page: every stable release, newest first. Release bodies come from GitHub;
// data/notes.json covers older releases and the case where GitHub cannot be reached.
let versions = []
let historyLoaded = false

function showNotes() {
  const list = $('#notes')
  list.replaceChildren()
  const index = $('#versions')
  index.replaceChildren()
  for (const {tag, date, body} of versions) {
    const chip = document.createElement('a')
    chip.href = '#'+tag
    chip.textContent = tag
    index.append(chip)

    const article = document.createElement('article')
    article.id = tag
    const heading = document.createElement('h2')
    const link = document.createElement('a')
    link.href = '#'+tag
    link.textContent = tag
    heading.append(link)
    if (date) {
      const time = document.createElement('small')
      time.textContent = date
      heading.append(time)
    }
    article.append(heading)
    const items = document.createElement('ol')
    for (const [head, text] of noteItems(body)) {
      const item = document.createElement('li')
      if (head) {
        const strong = document.createElement('strong')
        strong.textContent = head+t('：',': ')
        item.append(strong)
      }
      item.append(text)
      items.append(item)
    }
    article.append(items)
    list.append(article)
  }
  $('#notes-status').hidden = versions.length > 0
}
function merge(entries) {
  const byTag = new Map(versions.map(item => [item.tag,item]))
  for (const entry of entries) byTag.set(entry.tag, entry)
  versions = [...byTag.values()].sort(compare)
}
async function loadHistory() {
  if (historyLoaded) return
  historyLoaded = true
  for (let page=1; ;page++) {
    const batch = await request(api+'?per_page=100&page='+page)
    if (!Array.isArray(batch)) return
    merge(batch.filter(stable).map(note))
    showNotes()
    if (batch.length < 100) break
  }
}
// Keep the reader on the version they linked to once the list has been rebuilt.
let jumped = false
function jump() {
  if (jumped || !location.hash) return
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
  if (!target) return
  jumped = true
  target.scrollIntoView({block:'start'})
}

onLang.push(showNotes)
onRelease.push(() => {
  merge(archived())
  if (latest) merge([latest])
  showNotes()
  jump()
  loadHistory().then(jump)
})
showNotes()
loadRelease()

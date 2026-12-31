// Changelog page: every stable release, newest first. Release bodies come from GitHub;
// data/notes.json covers older releases and the case where GitHub cannot be reached.
let versions = []
let historyLoaded = false
let picked = false

function linkedTag() {
  try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' }
}

function showNotes() {
  const list = $('#notes')
  // The archive, GitHub history and language changes can each render the list.
  // Follow the newest version only until the reader makes a choice.
  const hash = linkedTag()
  const previous = hash && document.getElementById(hash)?.getBoundingClientRect()
  const initial = versions.find(entry => entry.tag === hash) || versions[0]
  const expanded = picked
    ? new Set([...list.querySelectorAll('details[open]')].map(row => row.id))
    : new Set([initial?.tag])
  list.replaceChildren()
  const index = $('#versions')
  index.replaceChildren()
  for (const {tag, date, body} of versions) {
    const row = document.createElement('details')
    row.id = tag
    const summary = document.createElement('summary')
    const heading = document.createElement('h2')
    heading.textContent = tag
    if (date) {
      const time = document.createElement('time')
      time.textContent = date
      heading.append(time)
    }
    summary.append(heading)
    summary.onclick = () => { picked = true }
    row.append(summary)
    function populate() {
      if (!row.open || row.childElementCount > 1) return
      const items = document.createElement('ol')
      fillNotes(items, body)
      row.append(items)
    }
    row.open = expanded.has(tag)
    row.ontoggle = populate
    populate()
    list.append(row)

    const chip = document.createElement('a')
    chip.href = '#'+encodeURIComponent(tag)
    chip.textContent = tag
    chip.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      // Open before the anchor scrolls, including repeat clicks on the same hash.
      picked = true
      row.open = true
      populate()
    }
    index.append(chip)
  }
  $('#notes-status').hidden = versions.length > 0
  if (hash && initial?.tag === hash) {
    // History may insert more versions above a link that was already visible.
    const target = document.getElementById(hash)
    if (!previous) target.scrollIntoView({block:'start'})
    else if (previous.bottom > 0 && previous.top < innerHeight) {
      window.scrollBy(0, target.getBoundingClientRect().top - previous.top)
    }
  }
}
function merge(entries) {
  const byTag = new Map(versions.map(item => [item.tag,item]))
  for (const entry of entries) {
    if (entry.date || !byTag.has(entry.tag)) byTag.set(entry.tag, entry)
  }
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

onLang.push(showNotes)
onRelease.push(() => {
  merge(archived())
  if (latest) merge([latest])
  showNotes()
  loadHistory()
})
showNotes()
loadRelease()

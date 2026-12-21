// Home page: hero download button, the interactive preview's state and the two teaser cards.
// Sections that moved to their own pages keep their old home-page links working.
{
  const id = location.hash.slice(1)
  if (id === 'updates') location.replace('changelog.html')
  else if (id === 'download') location.replace('download.html')
  else if (platforms.some(p => p[2] === id)) location.replace('download.html#'+id)
}
const tabs = [...document.querySelectorAll('aside button')]
let page = 0, running = true, proxy = true, tun = false, selected = 0

function heroDownload() {
  const primary = $('#primary')
  const label = $('#primary span')
  if (preferred < 0) {
    primary.href = 'download.html'
    label.textContent = t('下载桌面端','Download')
    return
  }
  const [os, arch, id, name, , formats] = platforms[preferred]
  const file = packageFile(os, arch, formats[0])
  primary.href = file ? file.browser_download_url : 'download.html#'+id
  label.textContent = t('下载 '+name+' 版','Download for '+name)
}
function menu(open) {
  $('#platforms').hidden = !open
  $('#more').setAttribute('aria-expanded',open)
}
$('#more').onclick = () => menu($('#platforms').hidden)
document.addEventListener('click',e => { if (!e.target.closest('#more')) menu(false) })
document.addEventListener('keydown',e => {
  if (e.key === 'Escape' && !$('#platforms').hidden) { menu(false); $('#more').focus() }
})

function teasers() {
  const current = latest || archived()[0]
  const badge = $('#release-badge')
  badge.hidden = !current
  if (!current) return
  badge.querySelector('strong').textContent = current.tag
  $('#release-heading strong').textContent = current.tag
  fillNotes($('#release-dialog ol'), current.body)
  $('#latest-version').textContent = current.tag + (current.date ? ' · '+current.date : '')
  const list = $('#latest-notes')
  list.replaceChildren()
  const items = noteItems(current.body)
  for (const [head, body] of items.slice(0,4)) {
    const item = document.createElement('li')
    item.textContent = head || body
    list.append(item)
  }
  $('#latest-more').hidden = items.length <= 4
  $('#latest-more').textContent = t('另有 '+(items.length-4)+' 项更新','and '+(items.length-4)+' more')
}

const releaseDialog = $('#release-dialog')
function openNotes(event) {
  if (!$('#release-dialog ol').childElementCount) return
  event.preventDefault()
  releaseDialog.showModal()
  $('#release-dialog ol').scrollTop = 0
}
$('#release-badge').onclick = $('#full-notes').onclick = openNotes
releaseDialog.querySelector('button').onclick = () => releaseDialog.close()
releaseDialog.onclick = event => {
  if (event.target !== releaseDialog) return
  const {left,right,top,bottom} = releaseDialog.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) releaseDialog.close()
}

onLang.push(heroDownload, teasers, () => render())
onRelease.push(heroDownload, teasers)
heroDownload()
loadRelease()

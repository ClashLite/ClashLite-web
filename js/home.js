// Home page: hero download button, the interactive preview's state and release notes.
// Sections that moved to their own pages keep their old home-page links working.
{
  const id = location.hash.slice(1)
  if (id === 'updates') location.replace('changelog.html')
  else if (id === 'download') location.replace('download.html')
  else if (id === 'android' || platforms.some(p => p[2] === id)) location.replace('download.html#'+id)
}
const tabs = [...document.querySelectorAll('aside button')]
let page = 0, running = true, proxy = true, tun = false, selected = 0

function heroDownload() {
  const primary = $('#primary')
  const label = $('#primary span')
  if (preferred < 0) {
    primary.href = 'download.html'
    label.textContent = t('选择安装包','Choose a package')
    return
  }
  const [os, arch, id, name, , formats] = platforms[preferred]
  const file = packageFile(os, arch, formats[0])
  primary.href = file ? file.browser_download_url : 'download.html#'+id
  label.textContent = os === 'android' ? t('下载 ','Download ')+androidLabel() : t('下载 '+name+' 版','Download for '+name)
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

function releaseNotes() {
  const current = latest || archived()[0]
  const badge = $('#release-badge')
  badge.hidden = !current
  if (!current) return
  badge.querySelector('strong').textContent = current.tag
  $('#release-heading strong').textContent = current.tag
  fillNotes($('#release-dialog ol'), current.body)
  $('#latest-version').textContent = current.tag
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

onLang.push(heroDownload, releaseNotes, () => render())
onRelease.push(heroDownload, releaseNotes)
heroDownload()
loadRelease()

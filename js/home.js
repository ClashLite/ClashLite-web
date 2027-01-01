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
  label.textContent = os === 'android' ? t('下载 Android 版','Download for Android') : t('下载 '+name+' 版','Download for '+name)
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

// Keep the page width and scroll position when a modal hides a classic scrollbar.
// Overlay scrollbars already take up no space, so they need no reserved gutter.
if (window.innerWidth > document.documentElement.clientWidth) {
  document.documentElement.style.scrollbarGutter = 'stable'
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

// One small revision index covers both themes and languages. A delayed or missing
// index must never keep the original, static home images from being displayed.
const previewNames = new Map()
let previewVersions
function showPreview(img, name) {
  previewNames.set(img, name)
  if (previewVersions === undefined) return
  const hash = previewVersions?.[name]
  const url = 'assets/' + name + (/^[a-f0-9]{64}$/.test(hash) ? '?v=' + hash.slice(0,16) : '')
  if (img.getAttribute('src') !== url) img.src = url
}
function refreshPreviewFiles(index) {
  previewVersions = index || null
  for (const [img,name] of previewNames) showPreview(img,name)
}
const previewFallback = setTimeout(()=>refreshPreviewFiles(null),500)
request('data/previews.json').then(index=>{
  clearTimeout(previewFallback)
  refreshPreviewFiles(index)
})

const phoneViewer = $('#phone-viewer')
function syncPhonePreview(light) {
  const file = 'android-' + t('zh','en') + '-' + (light ? 'light' : 'dark') + '.webp'
  const trigger = $('.android-shot')
  trigger.setAttribute('aria-label', t('放大 Android 首页','Enlarge Android home screen'))
  phoneViewer.querySelector('button').setAttribute('aria-label', t('关闭','Close'))
  for (const img of [trigger.querySelector('img'), phoneViewer.querySelector('img')]) {
    showPreview(img,file)
    img.alt = t('Clash Lite 安卓版首页，显示实时网速和连接状态','Clash Lite for Android showing transfer speeds and connection status')
  }
}
$('.android-shot').onclick = () => phoneViewer.showModal()
phoneViewer.onclick = event => { if (event.target === phoneViewer) phoneViewer.close() }

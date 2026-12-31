// Shared by every page: language, header, platform detection and release data.
const $ = selector => document.querySelector(selector)
const repo = 'https://github.com/ClashLite/Clash-Lite'
const api = 'https://api.github.com/repos/ClashLite/Clash-Lite/releases'
// [os, arch, anchor id, name, detail, formats, short label for menus]
const platforms = [
  ['windows','x64','windows','Windows','10 / 11 · x64',['EXE','ZIP'],'x64 · EXE'],
  ['windows','arm64','windows-arm64','Windows','11 · ARM64',['EXE','ZIP'],'ARM64 · EXE'],
  ['macos','arm64','mac','macOS','13+ · Apple Silicon',['DMG','PKG','ZIP'],'Apple Silicon · DMG'],
  ['macos','x64','mac-intel','macOS','13+ · Intel',['DMG','PKG','ZIP'],'Intel · DMG'],
  ['linux','x64','linux','Linux','x64 · GTK 4.14+',['DEB','RPM','APPIMAGE','TAR.GZ','ZIP'],'x64 · DEB / AppImage'],
  ['linux','arm64','linux-arm64','Linux','ARM64 · GTK 4.14+',['DEB','RPM','APPIMAGE','TAR.GZ','ZIP'],'ARM64 · DEB / AppImage']
]
const agent = navigator.userAgent
const arm = /aarch64|arm64/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const host = /Android/i.test(agent) ? 'android' : /Windows/.test(agent) ? 'windows' : /Macintosh|Mac OS/.test(agent) ? 'macos' : /Linux/.test(agent) ? 'linux' : ''
let preferred = platforms.findIndex(([os, arch]) => os === host && arch === (arm ? 'arm64' : 'x64'))

let en = false
try { en = localStorage.getItem('clashlite-lang') === 'en' } catch {}
const t = (zh, english) => en ? english : zh
const text = [...document.querySelectorAll('[data-en]')].map(el => [el,el.textContent])
const title = [document.title, document.documentElement.dataset.titleEn || document.title]
// Page scripts register re-render callbacks here.
const onLang = []
const onRelease = []

function applyLang() {
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  $('#lang').textContent = t('EN','中文')
  $('#lang').lang = t('en','zh-CN')
  document.title = en ? title[1] : title[0]
  for (const [el,zh] of text) el.lastChild.textContent = t(zh,el.dataset.en)
  quickItems()
  for (const render of onLang) render()
}
$('#lang').onclick = () => {
  en = !en
  try { localStorage.setItem('clashlite-lang', en ? 'en' : 'zh') } catch {}
  applyLang()
}

// Header: pinned style on scroll, quick download menu, page menu on narrow screens.
const topbar = $('#topbar')
const quick = $('.quick button')
const quickMenu = $('#quick-menu')
const pageMenu = $('#menu')
function platformLink([,, id, name, , , label]) {
  const link = document.createElement('a')
  link.href = 'download.html#'+id
  const small = document.createElement('small')
  small.textContent = label
  link.append(name+' ', small)
  return link
}
function quickItems() {
  quickMenu.replaceChildren(...platforms.map(platformLink))
  const all = document.createElement('a')
  all.href = 'download.html'
  all.textContent = t('全部下载','All downloads')
  quickMenu.append(all)
}
function showQuick(open) {
  quickMenu.hidden = !open
  quick.setAttribute('aria-expanded',open)
}
function showPages(open) {
  topbar.classList.toggle('open',open)
  pageMenu.setAttribute('aria-expanded',open)
}
quick.onclick = () => showQuick(quickMenu.hidden)
pageMenu.onclick = () => showPages(!topbar.classList.contains('open'))
document.addEventListener('click', e => {
  if (!quick.contains(e.target)) showQuick(false)
  if (!pageMenu.contains(e.target)) showPages(false)
})
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  if (!quickMenu.hidden) { showQuick(false); quick.focus() }
  if (topbar.classList.contains('open')) { showPages(false); pageMenu.focus() }
})
function pinHeader() {
  const pinned = window.scrollY > 64
  topbar.classList.toggle('pinned',pinned)
  if (!pinned && !quickMenu.hidden) showQuick(false)
}
window.addEventListener('scroll',pinHeader,{passive:true})
pinHeader()
// Links like faq.html#tun should land on an expanded answer in every browser.
function openTarget() {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
  if (target?.tagName === 'DETAILS') target.open = true
}
window.addEventListener('hashchange',openTarget)
openTarget()
quickItems()
if (en) applyLang()

// Release data. Only the latest stable release drives the site; previews live on GitHub.
let assets = []
let latest = null
let archive = {}
const stable = r => r?.tag_name && !r.draft && !r.prerelease
const compare = (a,b) => b.tag.localeCompare(a.tag,'en',{numeric:true})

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
function archived() {
  return Object.keys(archive).map(tag=>({tag,body:archive[tag]})).sort(compare)
}
// Splits a release body into [title, text] items. Titles come from **bold** prefixes.
function noteItems(body) {
  const items = []
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim().replace(/^(?:\d+[.、]|[-*])\s+/,'')
    if (!line || line.startsWith('|') || line.startsWith('<!--') || line.startsWith('#')) continue
    const head = line.match(/^\*\*(.+?)\*\*[：:\s　]*/)
    items.push([head ? head[1].replace(/[：:]$/,'') : '', line.slice(head?.[0].length || 0).replace(/\*\*|\x60/g,'')])
  }
  return items
}
function fillNotes(items, body) {
  items.replaceChildren()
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
}
function packageSuffix(format) {
  const name = format.toLowerCase()
  if (name === 'exe') return '-setup.exe'
  if (name === 'tar.gz') return '.tar.gz'
  return '.'+name
}
function packageFile(os, arch, format) {
  if (os === 'android') return androidFile
  return assets.find(a => {
    const filename = a.name.toLowerCase()
    return filename.includes('-'+os+'-') && filename.includes('-'+arch) &&
      filename.endsWith(packageSuffix(format)) &&
      a.browser_download_url.startsWith(repo+'/releases/download/')
  })
}
async function loadRelease() {
  const [saved, manifest] = await Promise.all([request('data/notes.json'), updateManifest])
  archive = saved || {}
  for (const item of Array.isArray(manifest) ? manifest : []) {
    if (item.platform === 'android') continue
    if (/^\d+\.\d+\.\d+$/.test(item.version) && item.version_channel?.includes('stable') && item.notes) {
      archive['v'+item.version] = item.notes
    }
  }
  for (const render of onRelease) render()
  const release = await request(api+'/latest')
  if (!stable(release)) return
  assets = release.assets || []
  latest = note(release)
  for (const render of onRelease) render()
}

// Desktop-only releases must not hide the latest compatible APK.
let androidFile = null
function androidPackage(releases) {
  if (!Array.isArray(releases)) return null
  const candidates = []
  for (const release of releases) {
    const tag = release?.tag_name
    if (release?.draft !== false || !Array.isArray(release.assets) || typeof tag !== 'string') continue
    const version = tag.replace(/^v/,'')
    if (version.length > 80 || !/^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}(?:-[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/.test(version)) continue
    if (version.includes('-') !== release.prerelease || /(?:^|\.)0\d+(?:\.|$)/.test(version.slice(version.indexOf('-')+1))) continue
    const name = 'ClashLite-'+version+'-android-arm64-v8a.apk'
    const url = repo+'/releases/download/'+tag+'/'+name
    for (const file of release.assets) {
      if (file?.browser_download_url !== url) continue
      if (file.state !== 'uploaded' || !Number.isSafeInteger(file.size) || file.size <= 0 ||
          file.size > 128*1024*1024 || !/^sha256:[a-f0-9]{64}$/i.test(file.digest)) continue
      candidates.push({ ...file, tag, version, preview: release.prerelease })
    }
  }
  return preferredAndroid(candidates)
}
function preferredAndroid(files) {
  return files.filter(Boolean).sort((a,b) => Number(a.preview)-Number(b.preview) ||
    b.version.localeCompare(a.version,'en',{numeric:true}))[0] || null
}
function androidLabel() {
  return 'Android '+androidFile.tag+(androidFile.preview ? t(' 预览版',' preview') : '')
}
const updateManifest = request('update.json')
function manifestAndroid(rows) {
  if (!Array.isArray(rows)) return null
  return androidPackage(rows.filter(row => row?.platform === 'android' &&
    Array.isArray(row.abis) && row.abis.includes('arm64-v8a') &&
    Array.isArray(row.version_channel) && row.version_channel.includes('stable') &&
    typeof row.version === 'string' && !row.version.includes('-')).map(row => ({
    tag_name: 'v'+row.version, draft: false, prerelease: false,
    assets: [{state:'uploaded', browser_download_url:row.url, size:row.size, digest:'sha256:'+row.sha256}]
  })))
}
async function loadAndroid() {
  const releases = request(api+'?per_page=30')
  const saved = manifestAndroid(await updateManifest)
  if (saved) showAndroid(saved)
  const current = preferredAndroid([androidPackage(await releases), saved])
  if (current && current !== saved) showAndroid(current)
}
function showAndroid(file) {
  const first = !androidFile
  androidFile = file
  if (!first) {
    for (const render of onRelease) render()
    return
  }
  const android = ['android','arm64','android','Android','ARM64 · Android 9.0+',['APK'],'ARM64 · APK']
  platforms.push(android)
  if (host === 'android') preferred = platforms.length-1
  quickItems()
  const menu = $('#platforms')
  if (menu) {
    const item = document.createElement('li')
    item.append(platformLink(android))
    menu.insertBefore(item, menu.lastElementChild)
  }
  for (const render of onRelease) render()
  if (location.hash === '#android') $('#android')?.scrollIntoView()
}
loadAndroid()

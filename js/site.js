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
// Keep all destinations directly visible in the narrow page menu.
const chevronDown = 'm6 9 6 6 6-6'
const destinations = [
  ['benchmark','性能实验室','Benchmarks','M3 3v17h18 M7 15l4-6 4 3 6-8'],
  ['rules','规则中心','Rules','M4 6h6m4 0h6M4 18h6m4 0h6M10 4v4h4V4zM10 16v4h4v-4zM4 12h16'],
  ['labs','实验中心','Labs','M9 3h6M10 3v6L4 18q-1 3 2 3h12q3 0 2-3l-6-9V3M7 14h10'],
  ['status','服务状态','Service status','M2 12h5l3-9 4 18 3-9h5'],
  ['release','发布检查','Release checks','M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8.5 11.5l2.5 2.5 5-5']
]
const resourceLinks = [
  ['brand','品牌资源','Brand assets','M3 7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z M3 16l5-5 4 4 3-3 6 6 M15 7h.1',
    ['图标、插画与壁纸','Icons, artwork and wallpapers']],
  ['https://github.com/ershisiqiaomingyue/liquid-glass-compose','Liquid Glass Compose','Liquid Glass Compose',
    'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    ['Android 与桌面端液态玻璃组件库','Glass UI for Android and desktop']]
]
const communityLinks = [
  ['roadmap','开发路线图','Roadmap','M4 3v18M4 4h10l1 3h6l-3 5 3 5h-8l-1-3H4'],
  ['contributors','贡献者','Contributors','M15 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a3.5 3.5 0 0 1 0 7 M18 14q4 1 4 6'],
  ['https://github.com/orgs/ClashLite/discussions','讨论区','Discussions','M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2M7 9h10M7 13h5'],
  [repo+'/issues/new/choose','反馈问题','Report an issue','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6M12 17v.1'],
  ['https://t.me/+aDylVteIMMJhZGU1','Telegram','Telegram','m3 10 18-7-4 18-6-6-3 3v-5l8-6-9 6z']
]
function addNavGroup(id,zh,english,links) {
  const group = document.createElement('div')
  group.className = 'nav-group'
  group.innerHTML = `
    <button id="${id}-toggle" type="button" aria-expanded="false" aria-controls="${id}-links">
      <span data-en="${english}">${zh}</span>${themeIcon(chevronDown)}
    </button>
    <div class="nav-links" id="${id}-links">${links.map(([slug,name,label,path,description]) => {
      const external = slug.startsWith('https://')
      const current = document.body.dataset.page === slug
      const title = `<span data-en="${label}">${name}</span>`
      const caption = description ? `<span>${title}<small data-en="${description[1]}">${description[0]}</small></span>` : title
      return `<a href="${external ? slug : slug+'.html'}"${current ? ' aria-current="page"' : ''}>
        ${themeIcon(path)}${caption}${external ? themeIcon('M6 18 18 6M7 6h11v11') : ''}</a>`
    }).join('')}</div>`
  $('#pages').append(group)
  const button = group.querySelector('button')
  button.onclick = () => {
    const opening = button.getAttribute('aria-expanded') !== 'true'
    closeNavGroups()
    button.setAttribute('aria-expanded',opening)
  }
  return button
}
const navGroups = [
  addNavGroup('explore','探索','Explore',destinations),
  addNavGroup('resources','资源','Resources',resourceLinks),
  addNavGroup('community','社区','Community',communityLinks)
]
function closeNavGroups() {
  for (const button of navGroups) button.setAttribute('aria-expanded','false')
}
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

// Shared appearance picker. Keep the demo's own settings independent.
const appearance = $('.appearance')
const themes = [
  ['system','跟随系统','System','M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M8 21h8 M12 17v4'],
  ['light','初晴','Daybreak','M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5'],
  ['dark','星夜','Starry night','M20.8 14.4A9.5 9.5 0 0 1 9.6 3.2a9.1 9.1 0 1 0 11.2 11.2z M17 2.5Q17.4 6.1 21 6.5Q17.4 6.9 17 10.5Q16.6 6.9 13 6.5Q16.6 6.1 17 2.5z']
]
function themeIcon(path) {
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
}
appearance.innerHTML = `
  <button id="theme-toggle" type="button" aria-expanded="false" aria-controls="theme-options"></button>
  <div id="theme-options" role="group" hidden>
    ${themes.map(([mode,,,path]) => `<button type="button" data-mode="${mode}">${themeIcon(path)}<span></span></button>`).join('')}
  </div>`
const themeToggle = $('#theme-toggle')
const themeOptions = $('#theme-options')
function updatePicker() {
  // A missing palette script should not interrupt navigation or downloads.
  if (typeof siteTheme === 'undefined') {
    appearance.hidden = true
    return
  }
  const label = t('外观','Appearance')
  themeOptions.setAttribute('aria-label',label)
  themes.forEach(([mode,zh,english,path],i) => {
    const button = themeOptions.children[i]
    const selected = siteTheme.mode === mode
    const name = t(zh,english)
    button.querySelector('span').textContent = name
    button.setAttribute('aria-pressed',selected)
    // The trigger reflects the visible sky. The menu retains the user's preference.
    if (mode === document.documentElement.dataset.theme) {
      themeToggle.innerHTML = themeIcon(path) + themeIcon(chevronDown)
    }
    if (selected) {
      themeToggle.title = label + ' · ' + name
      themeToggle.setAttribute('aria-label',themeToggle.title)
    }
  })
}
function showAppearance(open) {
  themeOptions.hidden = !open
  themeToggle.setAttribute('aria-expanded',open)
}
themeToggle.onclick = () => showAppearance(themeOptions.hidden)
themeOptions.onclick = e => {
  const button = e.target.closest('button')
  if (!button) return
  siteTheme.choose(button.dataset.mode)
  showAppearance(false)
  themeToggle.focus({preventScroll:true})
}
document.addEventListener('themechange',updatePicker)
document.addEventListener('focusin',e => {
  if (!appearance.contains(e.target)) showAppearance(false)
})
onLang.push(updatePicker)
updatePicker()

// Header: pinned style on scroll, quick download menu, page menu on narrow screens.
const topbar = $('#topbar')
const quick = $('.quick button')
const quickMenu = $('#quick-menu')
const pageMenu = $('#menu')
document.addEventListener('focusin',e => {
  for (const button of navGroups) {
    if (!button.parentElement.contains(e.target)) button.setAttribute('aria-expanded','false')
  }
  if (!topbar.contains(e.target)) showPages(false)
})
matchMedia('(max-width:980px)').addEventListener('change', () => {
  closeNavGroups()
  showPages(false)
})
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
pageMenu.onclick = event => {
  const open = !topbar.classList.contains('open')
  showPages(open)
  // The links precede the mobile trigger in document order.
  if (open && event.detail === 0) $('#pages a').focus({preventScroll:true})
}
document.addEventListener('click', e => {
  if (!e.target.closest('.nav-group > button')) closeNavGroups()
  if (!appearance.contains(e.target)) showAppearance(false)
  if (!quick.contains(e.target)) showQuick(false)
  if (!pageMenu.contains(e.target)) showPages(false)
})
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  const group = navGroups.find(button => button.getAttribute('aria-expanded') === 'true')
  if (group) { closeNavGroups(); group.focus() }
  if (!themeOptions.hidden) { showAppearance(false); themeToggle.focus() }
  if (!quickMenu.hidden) { showQuick(false); quick.focus() }
  if (topbar.classList.contains('open')) { showPages(false); pageMenu.focus() }
})
let pinned = false
function pinHeader() {
  const next = window.scrollY > 64
  if (pinned === next) return
  pinned = next
  topbar.classList.toggle('pinned',pinned)
  if (!pinned && !quickMenu.hidden) showQuick(false)
}
window.addEventListener('scroll',pinHeader,{passive:true})
pinHeader()
// Links like faq.html#tun should land on an expanded answer in every browser.
function openTarget() {
  let id
  try { id = decodeURIComponent(location.hash.slice(1)) } catch { return }
  const target = id && document.getElementById(id)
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
// Scope headings are data. Legacy releases keep their original list.
function noteItems(body) {
  const items = []
  const names = {android:'Android',macos:'macOS',linux:'Linux',windows:'Windows',
    '桌面端':t('桌面端','Desktop'),'全平台':t('全平台','All platforms')}
  for (const raw of body.split(/\r?\n/)) {
    let value = raw.trim()
    const bracket = value.match(/^(?:###\s+)?\[([^\]]+)\]\s*[:：]\s*(.*)$/)
    if (bracket) {
      const group = bracket[1].split(/[、，,+]/).map(key => names[key.trim().toLowerCase()])
      if (group.every(label => typeof label === 'string')) {
        items.push([group.join(t('、',', ')), '', true])
        value = bracket[2]
      }
    }
    if (!value || /^(?:\||<!--|#)/.test(value)) continue
    const numbered = /^\d{1,3}\.(?!\d)/.test(value)
    for (const part of numbered ? value.split(/\s+(?=\d{1,3}\.(?!\d)\s*\S)/) : [value]) {
      const line = part.replace(/^(?:\d+[.、](?!\d)\s*|[-*]\s+)/,'')
      const head = line.match(/^\*\*(.+?)\*\*[：:\s　]*/)
      items.push([head ? head[1].replace(/[：:]$/,'') : '', line.slice(head?.[0].length || 0).replace(/\*\*|\x60/g,'')])
    }
  }
  return items
}
function fillNotes(items, body) {
  items.replaceChildren()
  let first = false
  for (const [head, text, group] of noteItems(body)) {
    const item = document.createElement('li')
    if (group) {
      item.className = 'note-platform'
      const label = document.createElement('h3')
      label.textContent = head
      item.append(label)
      first = true
    } else {
      if (first) item.value = 1
      first = false
      if (head) {
        const strong = document.createElement('strong')
        strong.textContent = head+t('：',': ')
        item.append(strong)
      }
      item.append(text)
    }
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
// A -fix build is a stable update. Keep GitHub and cached manifest selection in sync.
function releaseTrack(version) {
  if (typeof version !== 'string' || version.length > 80) return null
  const match = /^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}(?:-fix|-(alpha|beta|rc)\.[1-9]\d*)?$/.exec(version)
  return match ? (match[1] ? 'preview' : 'stable') : null
}
// data/notes.json contains complete releases. Each manifest row is intentionally
// narrower, so use those rows only to fill missing stable versions.
function archivedNotes(saved, manifest) {
  const result = {...saved}, missing = new Map()
  const systems = ['windows','macos','linux','android']
  for (const item of Array.isArray(manifest) ? manifest : []) {
    if (!systems.includes(item?.platform) || releaseTrack(item.version) !== 'stable' ||
        !item.version_channel?.includes('stable') ||
        typeof item.notes !== 'string' || !item.notes.trim() ||
        item.url?.startsWith('https://github.com/ClashLite/ClashLite-Android/')) continue
    const tag = 'v'+item.version
    if (result[tag]) continue
    if (!missing.has(tag)) missing.set(tag, new Map())
    const groups = missing.get(tag), text = item.notes.trim()
    if (!groups.has(text)) groups.set(text,new Set())
    groups.get(text).add(item.platform)
  }
  for (const [tag,groups] of missing) {
    result[tag] = [...groups].map(([text,platforms])=>{
      const targets = systems.filter(key=>platforms.has(key))
      const title = targets.length===4 ? '全平台' : targets.length===3 && !platforms.has('android') ?
        '桌面端' : targets.join('、')
      return '['+title+']:\n'+text
    }).join('\n\n')
  }
  return result
}
async function loadRelease() {
  const [saved, manifest] = await Promise.all([request('data/notes.json'), updateManifest])
  archive = archivedNotes(saved,manifest)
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
    if (!tag.startsWith('v')) continue
    const version = tag.slice(1)
    const track = releaseTrack(version)
    if (!track || (track === 'preview') !== release.prerelease) continue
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
const ancillary = document.body.hasAttribute('data-page')
const updateManifest = ancillary ? null : request('update.json')
function manifestAndroid(rows) {
  if (!Array.isArray(rows)) return null
  return androidPackage(rows.filter(row => row?.platform === 'android' &&
    Array.isArray(row.abis) && row.abis.includes('arm64-v8a') &&
    Array.isArray(row.version_channel) && row.version_channel.includes('stable') &&
    releaseTrack(row.version) === 'stable').map(row => ({
    tag_name: 'v'+row.version, draft: false, prerelease: false,
    assets: [{state:'uploaded', browser_download_url:row.url, size:row.size, digest:'sha256:'+row.sha256}]
  })))
}
async function loadAndroid() {
  // The ancillary pages only need the local manifest for the quick menu.
  const releases = ancillary ? [] : request(api+'?per_page=30')
  const saved = manifestAndroid(await (updateManifest || request('update.json')))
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
if (ancillary) quick.addEventListener('click',loadAndroid,{once:true})
else loadAndroid()

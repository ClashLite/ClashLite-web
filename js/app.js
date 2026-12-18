const $ = selector => document.querySelector(selector)
const tabs = [...document.querySelectorAll('aside button')]
const repo = 'https://github.com/ClashLite/Clash-Lite'
const platforms = [
  ['windows','x64','windows','Windows','10 / 11 · x64', ['EXE','ZIP']],
  ['windows','arm64','windows-arm64','Windows','10 / 11 · ARM64', ['EXE','ZIP']],
  ['macos','arm64','mac','macOS','13+ · Apple Silicon',['DMG','PKG','ZIP']],
  ['macos','x64','mac-intel','macOS','13+ · Intel',['DMG','PKG','ZIP']],
  ['linux','x64','linux','Linux','x64 · GTK 4.14+',['DEB','RPM','APPIMAGE','TAR.GZ','ZIP']],
  ['linux','arm64','linux-arm64','Linux','ARM64 · GTK 4.14+',['DEB','RPM','APPIMAGE','TAR.GZ','ZIP']]
]
const agent = navigator.userAgent
const arm = /aarch64|arm64/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const host = /Windows/.test(agent) ? 'windows' : /Macintosh|Mac OS/.test(agent) ? 'macos' : /Linux/.test(agent) ? 'linux' : ''
const preferred = platforms.findIndex(([os, arch]) => os === host && arch === (arm ? 'arm64' : 'x64'))
let en = false, page = 0, running = true, proxy = true, tun = false, selected = 0
const t = (zh, english) => en ? english : zh
const text = [...document.querySelectorAll('[data-en]')].map(el => [el,el.textContent])
let assets = []

function packageSuffix(format) {
  const name = format.toLowerCase()
  if (name === 'exe') return '-setup.exe'
  if (name === 'tar.gz') return '.tar.gz'
  return '.'+name
}
function downloads() {
  const root = $('#packages')
  root.replaceChildren()
  let familyOs = ''
  let list = null
  platforms.forEach(([os,arch,id,name,detail,formats],i) => {
    if (os !== familyOs) {
      const family = document.createElement('section')
      family.className = 'family'
      const heading = document.createElement('h3')
      heading.textContent = name
      list = document.createElement('ul')
      family.append(heading, list)
      root.append(family)
      familyOs = os
    }
    const row = document.createElement('li')
    row.className = 'os'
    row.id = id
    const label = document.createElement('strong')
    label.textContent = detail
    const links = document.createElement('div')
    links.className = 'links'
    row.append(label, links)
    for (const format of formats) {
      const file = assets.find(a => {
        const filename = a.name.toLowerCase()
        return filename.includes('-'+os+'-') && filename.includes('-'+arch) &&
          filename.endsWith(packageSuffix(format)) &&
          a.browser_download_url.startsWith(repo+'/releases/download/')
      })
      if (!file) continue
      const link = document.createElement('a')
      link.textContent = format === 'APPIMAGE' ? 'AppImage' : format
      link.href = file.browser_download_url
      links.append(link)
    }
    if (!links.children.length) {
      const fallback = document.createElement('a')
      fallback.href = repo+'/releases/latest'
      fallback.textContent = t('查看发布页','View releases')+' ↗'
      links.append(fallback)
    }
    list.append(row)
    if (i === preferred) {
      const direct = links.firstChild && links.firstChild.textContent === (formats[0] === 'APPIMAGE' ? 'AppImage' : formats[0])
      $('#primary').href = direct ? links.firstChild.href : '#'+row.id
      $('#primary span').textContent = t('下载 '+name+' 版','Download for '+name)
    }
  })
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
$('#lang').onclick = () => {
  en = !en
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  $('#lang').textContent = t('EN','中文')
  $('#lang').lang = t('en','zh-CN')
  document.title = 'Clash Lite · '+t('轻量桌面代理客户端','A lightweight desktop proxy')
  for (const [el,zh] of text) el.lastChild.textContent = t(zh,el.dataset.en)
  downloads()
  render()
  showNotes()
}

downloads()
const topbar = $('#topbar')
const quick = $('.quick button')
const quickMenu = $('#quick-menu')
for (const link of document.querySelectorAll('#platforms a[href^="#"]')) {
  quickMenu.append(link.cloneNode(true))
}
function showPlatforms(open) {
  quickMenu.hidden = !open
  quick.setAttribute('aria-expanded',open)
}
quick.onclick = () => showPlatforms(quickMenu.hidden)
document.addEventListener('click', e => {
  if (!quick.contains(e.target)) showPlatforms(false)
})
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && !quickMenu.hidden) { showPlatforms(false); quick.focus() }
})
function pinHeader() {
  const pinned = window.scrollY > 64
  topbar.classList.toggle('pinned',pinned)
  if (!pinned && !quickMenu.hidden) showPlatforms(false)
}
window.addEventListener('scroll',pinHeader,{passive:true})
pinHeader()

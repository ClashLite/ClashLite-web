const $ = selector => document.querySelector(selector)
const tabs = [...document.querySelectorAll('aside button')]
const repo = 'https://github.com/ClashLite/Clash-Lite'
const platforms = [
  ['windows','Windows','10 / 11 · x64', ['EXE','ZIP']],
  ['macos','macOS','13+ · Apple Silicon',['DMG','PKG','ZIP']],
  ['linux','Linux','x64 · GTK 4.14+',['DEB','RPM','TAR.GZ','ZIP']]
]
const preferred = /Windows/.test(navigator.userAgent) ? 0 :
  /Macintosh/.test(navigator.userAgent) ? 1 : /Linux x86_64/.test(navigator.userAgent) ? 2 : -1
let en = false, page = 0, running = true, proxy = true, tun = false, selected = 0
const t = (zh, english) => en ? english : zh
const text = [...document.querySelectorAll('[data-en]')].map(el => [el,el.textContent])
let assets = []

function downloads() {
  $('#packages').replaceChildren()
  platforms.forEach(([os,name,arch,formats],i) => {
    const row = document.createElement('div')
    row.className = 'os'
    row.id = ['windows','mac','linux'][i]
    row.innerHTML = '<strong>'+name+'</strong><small>'+arch+'</small><div class="links"></div>'
    const links = row.querySelector('.links')
    for (const format of formats) {
      const file = assets.find(a => a.name.includes('-'+os+'-') &&
        a.name.endsWith('.'+format.toLowerCase()) &&
        a.browser_download_url.startsWith(repo+'/releases/download/'))
      if (!file) continue
      const link = document.createElement('a')
      link.textContent = format
      link.href = file.browser_download_url
      links.append(link)
    }
    if (!links.children.length) links.innerHTML = '<a href="'+repo+'/releases/latest">'+t('查看发布页','View releases')+' ↗</a>'
    $('#packages').append(row)
    if (i === preferred) {
      const direct = assets.length && i !== 2 && links.firstChild.textContent === formats[0]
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

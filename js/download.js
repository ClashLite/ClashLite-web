// Download page: full package list per platform plus the visitor's own package up top.
function packages() {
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
    if (i === preferred) row.classList.add('mine')
    const label = document.createElement('strong')
    label.textContent = detail
    if (i === preferred) {
      const mine = document.createElement('small')
      mine.textContent = t('本机','This device')
      label.append(' ', mine)
    }
    const links = document.createElement('div')
    links.className = 'links'
    row.append(label, links)
    for (const format of formats) {
      const file = packageFile(os, arch, format)
      if (!file) continue
      const link = document.createElement('a')
      link.textContent = format === 'APPIMAGE' ? 'AppImage' : format
      link.href = file.browser_download_url
      links.append(link)
    }
    if (os === 'android') {
      const info = document.createElement('a')
      info.href = androidRepo+'/releases/tag/'+androidFile.tag
      info.textContent = androidLabel()+' ↗'
      links.append(info)
      const digest = document.createElement('small')
      digest.style.overflowWrap = 'anywhere'
      digest.textContent = 'SHA-256 · '+androidFile.digest.slice(7)
      digest.style.display = 'block'
      label.append(digest)
    }
    if (!links.children.length) {
      const fallback = document.createElement('a')
      fallback.href = repo+'/releases/latest'
      fallback.textContent = t('查看发布页','View releases')+' ↗'
      links.append(fallback)
    }
    list.append(row)
  })
  const sums = assets.find(a => a.name === 'SHA256SUMS.txt')
  $('#sums').href = sums ? sums.browser_download_url : repo+'/releases/latest'
}
function primary() {
  const button = $('#primary')
  const label = $('#primary span')
  const version = $('#version')
  version.textContent = latest
    ? t('最新正式版 ','Latest release ')+latest.tag+(latest.date ? ' · '+latest.date : '')
    : t('最新正式版见 GitHub 发布页','See GitHub for the latest release')
  if (preferred < 0) {
    button.href = '#packages'
    label.textContent = t('选择安装包','Choose a package')
    return
  }
  const [os, arch, id, name, detail, formats] = platforms[preferred]
  if (os === 'android') version.textContent = androidLabel()
  const file = packageFile(os, arch, formats[0])
  button.href = file ? file.browser_download_url : '#'+id
  label.textContent = t('下载 '+name+' 版','Download for '+name)
  $('#primary small').textContent = detail+' · '+(formats[0] === 'APPIMAGE' ? 'AppImage' : formats[0])
}

onLang.push(packages, primary)
onRelease.push(packages, primary)
packages()
primary()
loadRelease()

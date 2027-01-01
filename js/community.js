// Share only issue links and public project fields. Drafts, descriptions and
// other metadata from GitHub never enter the page.
const communityFeed = (() => {
  const path = /^https:\/\/github\.com\/ClashLite\/(?!\.{1,2}\/)([\w.-]+)\/(issues|pull)\/([1-9]\d*)$/
  const stages = ['收集建议','已确认','开发中','测试中','已发布']
  const priorities = ['测试中','开发中','已确认','收集建议','','已发布']
  const repos = ['Clash-Lite','ClashLite-web','ClashLite-Rules','scoop-bucket','homebrew-tap','.github']
  function normalize(items) {
    const unique = new Map()
    for (const item of items) {
      if (!item || typeof item.title !== 'string' || !item.title.trim() || typeof item.url !== 'string') continue
      const m = path.exec(item.url)
      if (!m) continue
      unique.set(item.url,{
        title:item.title.trim(), url:item.url, repo:m[1], number:m[3],
        status:stages.includes(item.status) ? item.status : '',
        module:typeof item.module === 'string' ? item.module : '',
        platforms:Array.isArray(item.platforms) ? item.platforms.filter(v => typeof v === 'string') : []
      })
    }
    return [...unique.values()].sort((a,b) =>
      priorities.indexOf(a.status) - priorities.indexOf(b.status) || Number(b.number) - Number(a.number))
  }
  function projectItems(rows) {
    return normalize(rows.filter(row => !row?.archived_at && !row?.is_archived &&
      !row?.content?.draft && !row?.content?.private && !row?.content?.repository?.private &&
      /^(issue|pull_?request)$/i.test(row?.content_type ?? 'issue') && path.test(row?.content?.html_url)).map(row => {
      const names = key => {
        const field = row.fields?.find(f => f.name === key)
        if (!field) throw new Error('Project fields changed')
        return [field.value].flat().map(v => v?.name?.raw).filter(v => typeof v === 'string')
      }
      return {url:row.content.html_url, title:row.content.title,
        status:names('Status')[0], module:names('模块')[0], platforms:names('平台')}
    }))
  }
  function contributors(rows,repo) {
    return rows.filter(row => Number.isSafeInteger(row?.id) && row.id > 0 && typeof row.login === 'string' &&
      /^[a-z\d][a-z\d-]{0,38}$/i.test(row.login) && row.repos).map(row => {
      const parts = repos.filter(name => (!repo || name === repo) &&
        Number.isSafeInteger(row.repos[name]) && row.repos[name] > 0)
      return {login:row.login, id:row.id, repos:parts, commits:parts.reduce((sum,name)=>sum+row.repos[name],0)}
    }).filter(x => x.commits > 0)
  }
  return {stages,repos,normalize,projectItems,contributors}
})()

if (typeof document !== 'undefined') {
  const graphic = {
    chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2M7 9h10m-10 4h5',
    bug:'M7 9a5 5 0 0 1 10 0v7a5 5 0 0 1-10 0zM8 5 6 3m10 2 2-2M7 10h10m-5 4v6M3 8l4 3H3m18-3-4 3h4M3 19l4-3m14 3-4-3',
    lab:'M9 3h6M10 3v6L4 18q-1 3 2 3h12q3 0 2-3l-6-9V3M7 14h10',
    code:'m8 7-5 5 5 5M16 7l5 5-5 5m-2-13-4 16',
    flag:'M5 21V4h10l1 3h5l-3 4 3 4h-8l-1-3H5'
  }
  const glyph = key => graphic[key] ? themeIcon(graphic[key]) : hub.icon(key)
  for (const el of document.querySelectorAll('[data-glyph]')) {
    const head = el.closest('.join-links') || el.id === 'refresh'
    el.insertAdjacentHTML(head ? 'afterbegin' : 'beforeend',glyph(el.dataset.glyph))
    if (el.closest('.join-links')) el.insertAdjacentHTML('beforeend',hub.icon(el.host === location.host ? 'arrow' : 'external'))
  }

  const node = (tag,name,label) => {
    const el = document.createElement(tag)
    if (name) el.className = name
    if (label != null) el.textContent = label
    return el
  }
  const english = {
    '收集建议':'Proposed','已确认':'Confirmed','开发中':'In progress','测试中':'Testing','已发布':'Released',
    '界面与交互':'Interface','内核与网络':'Core & network','分流规则':'Routing',
    '性能':'Performance','官网与文档':'Website & docs','安装与更新':'Installation'
  }
  const local = s => t(s,english[s] || s)
  const isBoard = document.body.dataset.page === 'roadmap'
  const container = isBoard ? $('#issue-list') : $('#people')
  const stamp = $('#updated')
  let data, error = false, stage = ''
  const options = (el,label,values) => {
    const current = el.value
    el.replaceChildren(new Option(label,''), ...values.map(value => new Option(local(value),value)))
    if (values.includes(current)) el.value = current
    el.hidden = !values.length
  }
  function updateStamp(value) {
    const date = new Date(value)
    stamp.textContent = t('更新于 ','Updated ')+date.toLocaleDateString(t('zh-CN','en-US'),
      {year:'numeric',month:'short',day:'numeric'})
    stamp.title = date.toLocaleString(t('zh-CN','en-US'))
  }
  function renderRows(items) {
    const chosen = items.filter(i => (!stage || i.status === stage) &&
      (!$('#module-filter').value || i.module === $('#module-filter').value) &&
      (!$('#platform-filter').value || i.platforms.includes($('#platform-filter').value)))
    $('#stage-name').textContent = stage ? local(stage) : t('全部事项','All items')
    $('#item-count').textContent = chosen.length
    $('#reset-stages').hidden = !stage && !$('#module-filter').value && !$('#platform-filter').value
    for (const b of $('#stages').children) b.setAttribute('aria-pressed', b.dataset.stage === stage)
    const links = chosen.map(item => {
      const link = node('a','issue-row')
      link.href = item.url
      const text = node('div','issue-copy')
      const meta = node('div','issue-meta')
      meta.append(node('span','',item.repo+' #'+item.number))
      if (item.module) meta.append(node('span','',local(item.module)))
      if (item.platforms.length) meta.append(node('span','',item.platforms.join(' · ')))
      const title = node('h3','',item.title.replace(/^\[(feature|bug)\]\s*/i,'') || item.title)
      title.dir = 'auto'
      text.append(title,meta)
      const status = node('span','phase',local(item.status) || t('待分类','Unsorted'))
      status.dataset.index = communityFeed.stages.indexOf(item.status)
      link.append(text,status)
      link.insertAdjacentHTML('beforeend',hub.icon('external'))
      return link
    })
    if (!links.length) links.push(node('p','empty-list',t('暂无符合条件的事项','No matching items')))
    container.replaceChildren(...links)
    container.setAttribute('aria-busy','false')
  }

  function renderBoard() {
    const {items} = data
    const values = key => [...new Set(items.flatMap(item=>item[key]).filter(Boolean))]
    options($('#module-filter'), t('全部模块','All areas'), values('module'))
    options($('#platform-filter'), t('全部平台','All platforms'), values('platforms'))
    $('#platform-label').hidden = $('#platform-filter').hidden
    const stages = $('#stages')
    const icons = ['chat','check','code','lab','flag']
    const steps = communityFeed.stages.map((s,i) => {
      const button = node('button','step')
      button.type = 'button'
      button.dataset.index = i
      button.dataset.stage = s
      const icon = node('span','step-icon')
      icon.insertAdjacentHTML('beforeend',glyph(icons[i]))
      const count = items.filter(item=>item.status === s).length
      button.append(icon,node('span','step-name',local(s)),node('span','step-count',count))
      button.onclick = () => {
        stage = stage === s ? '' : s
        renderRows(items)
      }
      return button
    })
    stages.replaceChildren(...steps)
    $('#module-filter').onchange = $('#platform-filter').onchange = () => renderRows(items)
    $('#reset-stages').onclick = () => {
      stage = $('#module-filter').value = $('#platform-filter').value = ''
      renderRows(items)
      steps[0].focus({preventScroll:true})
    }
    renderRows(items)
  }

  function renderPeople() {
    const select = $('#repo-filter')
    const rows = data.contributors
    options(select,t('全部仓库','All repositories'),communityFeed.repos.filter(r=>rows.some(x=>x.repos[r])))
    const people = communityFeed.contributors(rows,select.value)
    const peopleCards = people.map(person => {
      const link = node('a','person hub-panel')
      link.href = 'https://github.com/'+person.login
      const avatar = node('span','avatar',person.login.substring(0,2).toUpperCase())
      const img = node('img')
      img.width = img.height = 72
      img.alt = ''
      img.referrerPolicy = 'no-referrer'
      img.decoding = 'async'
      img.onerror = () => img.remove()
      img.src = 'https://avatars.githubusercontent.com/u/'+person.id+'?s=144&v=4'
      avatar.setAttribute('aria-hidden','true')
      avatar.append(img)
      const name = node('h3','',person.login)
      const count = person.commits.toLocaleString(t('zh-CN','en-US'))
      const detail = node('p','contribution-total',t(count+' 次提交',count+(person.commits===1 ? ' commit' : ' commits')))
      if (!select.value) detail.append(' · '+t(person.repos.length+' 个仓库',
        person.repos.length+(person.repos.length===1?' repository':' repositories')))
      link.append(avatar,name,detail)
      link.insertAdjacentHTML('beforeend',hub.icon('external'))
      return link
    })
    $('#person-count').textContent = peopleCards.length
    container.replaceChildren(...peopleCards)
    container.setAttribute('aria-busy','false')
    select.onchange = renderPeople
  }

  function renderCommunity() {
    if (error) {
      const box = node('div','hub-panel placeholder')
      box.append(node('p','',t('暂时无法读取社区数据','Community data is unavailable')))
      const retry = node('button','hub-button',t('重试','Retry'))
      retry.onclick = load
      box.append(retry)
      container.replaceChildren(box)
      container.setAttribute('aria-busy','false')
      return
    }
    if (!data) return
    updateStamp((isBoard ? data.roadmapUpdated : data.contributorsUpdated) || data.updated)
    if (isBoard) renderBoard()
    else renderPeople()
  }

  async function refreshBoard() {
    const trigger = $('#refresh')
    if (trigger.disabled || !data) return
    trigger.disabled = true
    trigger.setAttribute('aria-busy','true')
    try {
      const url = 'https://api.github.com/orgs/ClashLite/projectsV2/1/items?per_page=100&fields='+data.fields.join(',')
      const rows = []
      for (let page=1;page<=10;page++) {
        const batch = await request(url+'&page='+page)
        if (!Array.isArray(batch)) throw new Error('Project unavailable')
        rows.push(...batch)
        if (batch.length<100) break
        if (page===10) throw new Error('Incomplete project')
      }
      const next = communityFeed.projectItems(rows)
      if (!next.length) throw new Error('Empty roadmap')
      data.items = next
      data.roadmapUpdated = new Date().toISOString()
      renderCommunity()
      hub.notify(t('已同步 GitHub 看板','Synced with GitHub'))
    } catch {
      hub.notify(t('同步失败，已保留上次的进度','Refresh failed. Showing the last saved roadmap.'))
    } finally {
      trigger.disabled = false
      trigger.removeAttribute('aria-busy')
    }
  }
  async function load() {
    container.setAttribute('aria-busy','true')
    const result = await request('data/community.json')
    error = !Array.isArray(result?.items) || !Array.isArray(result?.contributors) ||
      !Array.isArray(result?.fields) || result.fields.length!==3 ||
      !result.fields.every(Number.isSafeInteger) || !Number.isFinite(Date.parse(result?.updated))
    if (!error) {
      data = {...result, items:communityFeed.normalize(result.items)}
      if (isBoard) {
        $('#refresh').disabled = false
        $('#refresh').onclick = refreshBoard
      }
    }
    renderCommunity()
  }
  onLang.push(renderCommunity)
  load()
}

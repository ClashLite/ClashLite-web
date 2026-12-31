// Both pages consume a single sample. Static deployments fetch the public
// report branch, retaining the bundled sample if it is newer or offline.
const health = (() => {
  const { icon, notify } = hub
  const panel = $('#report')
  const endpoint = 'data/health.json'
  const remote = 'https://raw.githubusercontent.com/ClashLite/ClashLite-web/health-data/health.json'
  const sources = {
    web: 'https://clashlite.github.io/ClashLite-web/', releases: repo+'/releases',
    update: 'https://clashlite.github.io/ClashLite-web/update.json',
    rules: 'https://github.com/ClashLite/ClashLite-Rules/tree/main/presets',
    desktop:'download.html#packages', android:'download.html#android',
    scoop:'https://github.com/ClashLite/scoop-bucket/blob/main/bucket/clashlite.json',
    homebrew:'https://github.com/ClashLite/homebrew-tap/blob/main/Casks/clashlite.rb',
    geo:repo+'/blob/main/scripts/geodata.lock', core:repo+'/blob/main/scripts/concord.lock'
  }
  const recommendations = {
    asset:['核对发布标签，补齐缺失或未上传的安装包。','Check the tag and publish the missing assets.'],
    hash:['对照官方 SHA-256，核对文件与包管理器的校验值。','Compare checksums with the official release assets.'],
    sums:['检查校验文件是否完整，并核对 GitHub 上的摘要。','Check the published checksum list against the GitHub digest.'],
    download:['检查下载地址、响应状态和文件大小。','Check the download URL, HTTP status and reported size.'],
    manifest:['检查线上 update.json 的版本、架构、大小与摘要，确认部署已完成。','Check the live update manifest for the correct version, architecture, size and digest.'],
    growth:['比上个同通道版本大 25% 以上且增幅超过 1 MiB，请复核打包内容。','Size rose by more than 25% and 1 MiB since the previous build. Review the package contents.'],
    channel:['核对发布通道、最新标签及 GitHub API 的访问状态。','Check the channel, latest tag and GitHub API availability.'],
    recipe:['检查包管理器配置、架构映射和下载链接。','Check the package recipe, architecture mapping and download URL.'],
    sync:['包管理器还未同步到稳定版，请检查同步任务。','The package manager is behind the stable release. Check the sync job.'],
    rules:['检查境内、境外两份预设的下载与规则内容。','Check both preset downloads and their rule lists.'],
    geo:['核对 GeoSite 与 GeoIP 的数据源。','Check the data sources for GeoSite and GeoIP.'],
    core:['核对 Concord 锁定版本的各平台资源。','Check each platform asset for the pinned Concord release.'],
    web:['检查官网首页、下载页及各平台入口。','Check the home page, download page and platform links.'],
    readme:['检查中英文 README 的官网、稳定版、预览版和 Android 链接。','Check site, stable, preview and Android links in both README files.'],
    notes:['在 GitHub Release 中补充更新说明。','Add release notes to the GitHub release.']
  }
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'","&#39;")
  const tone = state => ['ok','warn','fail','skip'].includes(state) ? state : 'unknown'
  function badge(state,label) {
    const text = label || ({ok:t('正常','Up'),warn:t('待同步','Pending'),fail:t('异常','Failed'),
      skip:t('不适用','N/A'),unknown:t('未检测','Unknown')})[tone(state)]
    return `<span class="badge tone-${tone(state)}">${text}</span>`
  }
  function advice(issues) {
    return issues.map(key => Object.hasOwn(recommendations,key) ? t(...recommendations[key]) : '').filter(Boolean).join(' ')
  }
  function dateTime(stamp) {
    return new Date(stamp).toLocaleString(en?'en-GB':'zh-CN',
      {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
  }
  const stale = report => Date.now()-Date.parse(report.at) > 12*3600000
  function measured(report) {
    const origin = report.source === 'actions' ? 'GitHub Actions' : t('本机检测','Local check')
    return `<time datetime="${escape(report.at)}" title="${escape(report.at)}">${dateTime(report.at)}</time> · ${origin}`
  }
  function summary(report,state,title,sub,action='') {
    const old = stale(report)
    return `<div class="report-summary tone-${old?'warn':state}">
      <span class="summary-mark">${icon(old?'info':state==='ok'?'check':'alert')}</span>
      <div><h2>${old?t('检测记录已过期','Stale report'):title}</h2>
        <p>${old?t('上次检测','Last check')+' · '+measured(report):sub}</p></div>
      ${action || `<img alt="" width="106" height="106" src="assets/brand/${state==='ok'&&!old?'success':'inspect'}.png">`}
    </div>`
  }
  let preview = false, data, draw, busy = false, offline = false
  function render() {
    if (!data) return
    panel.innerHTML = (offline ? `<p class="report-notice">${t('暂时无法获取最新记录，正在显示已保存的报告。','Latest sample unavailable. Showing a saved report.')}</p>` : '') + draw(data)
  }
  // A report can come from a separately published branch. Treat the payload
  // as data only, including the historical values used for charts and titles.
  function valid(report) {
    if (report?.version !== 1 || !Number.isFinite(Date.parse(report.at)) ||
        !report.services || !report.history || !report.channels || !Array.isArray(report.events)) return false
    const count = value => Number.isSafeInteger(value) && value >= 0
    const rows = Object.values(report.services)
    return rows.length > 0 && rows.every(row =>
      count(row.ms) && count(row.passed) && count(row.total) &&
      Array.isArray(row.http) && Array.isArray(row.issues)) &&
      Object.entries(report.history).every(([day,values]) => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
        Object.values(values).every(point => Array.isArray(point) && point.length===2 && point.every(count))) &&
      report.events.every(event => Array.isArray(event.issues) && Number.isFinite(Date.parse(event.start)) &&
        (!event.end || Number.isFinite(Date.parse(event.end)))) &&
      Object.values(report.channels).every(channel => typeof channel.tag === 'string' && channel.checks &&
        Array.isArray(channel.rows) && channel.rows.every(row => Array.isArray(row.issues) &&
          (!row.files || row.files.every(file => Array.isArray(file.issues)))))
  }
  async function read(url,live=false) {
    const response = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(live?120000:10000),
      ...(live ? {method:'POST',headers:{'X-ClashLite-Refresh':'1'}} : {})})
    if (!response.ok) throw new Error('HTTP '+response.status)
    const report = await response.json()
    if (!valid(report)) throw new Error('Invalid report')
    if (url === endpoint) preview = response.headers.get('X-ClashLite-Preview') === '1'
    return report
  }
  async function refresh(manual=false) {
    if (busy) return
    const button = $('#refresh')
    busy = true
    panel.setAttribute('aria-busy','true')
    button?.setAttribute('aria-busy','true')
    button?.setAttribute('aria-disabled','true')
    if (button) button.querySelector('span').textContent = t('刷新中…','Refreshing…')
    const last = data?.at
    try {
      const production = location.hostname === 'clashlite.github.io'
      const local = await read(endpoint,manual && preview).catch(() => null)
      if (!data && local) { data = local; if (production) render() }
      const fresh = production ? await read(remote).catch(() => null) : local
      offline = !fresh
      if (fresh && (!data || Date.parse(fresh.at) >= Date.parse(data.at))) data = fresh
      if (!data) throw new Error('No report')
      render()
      if (manual) notify(offline ? t('未能刷新，请稍后重试','Could not refresh. Please retry.') :
        data.at === last ? t('已是最新记录','Already up to date') : t('检测报告已更新','Report updated'))
    } catch {
      panel.innerHTML = `<div class="hub-panel placeholder">${t('暂时无法读取检测报告。','Unable to read the report.')}
        <button id="retry-report" class="hub-button">${t('重新加载','Retry')}</button></div>`
      $('#retry-report').onclick = () => refresh()
    } finally {
      busy = false
      panel.setAttribute('aria-busy','false')
      button?.removeAttribute('aria-busy')
      button?.removeAttribute('aria-disabled')
      if (button) button.querySelector('span').textContent = t('刷新','Refresh')
    }
  }
  function start(renderer) {
    draw = renderer
    onLang.push(render)
    $('#refresh')?.addEventListener('click',() => refresh(true))
    refresh()
  }
  return { start, render, sources, escape, dateTime, badge, advice, measured, summary, get data(){return data} }
})()

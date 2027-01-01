(() => {
  const {icon,save,copy} = hub
  const {escape:esc,sources,badge,measured,summary,advice} = health
  const labels = {
    windows:['Windows','x64 / ARM64','EXE · ZIP','desktop'],
    macos:['macOS','Intel / Apple Silicon','DMG','desktop'],
    linux:['Linux','x64 / ARM64','DEB · RPM · AppImage · TAR.GZ · ZIP','desktop'],
    android:['Android','ARM64','APK','android'],
    scoop:['Scoop','scoop-bucket','bucket / clashlite.json','package'],
    homebrew:['Homebrew','homebrew-tap','Cask / clashlite.rb','package']
  }
  const checks = {
    channel:['发布通道','Release channel',sources.releases],
    manifest:['在线更新清单','Update manifest',sources.update],
    web:['官网下载入口','Website downloads','download.html'],
    readme:['中英文 README','Both READMEs',repo+'#readme'],
    notes:['更新说明','Release notes',sources.releases]
  }
  const panel = $('#report')
  const mib = n => typeof n === 'number' ? (n/1048576).toFixed(1)+' MiB' : '—'
  const tagURL = tag => repo+'/releases/tag/'+encodeURIComponent(tag)
  let channel = location.hash === '#preview' ? 'preview' : 'stable'

  function fileDetails(file) {
    const growth = file.previous>0 && file.size>0 ? Math.round((file.size/file.previous-1)*1000)/10 : null
    const change = growth===null ? '' : ' · '+(growth>0?'+':'')+growth+'%'
    const sha = /^[a-f0-9]{64}$/.test(file.sha256) ? file.sha256 : ''
    return `<li>
      <div class="file-heading">
        <strong>${esc(file.name)}</strong>
        <span>${mib(file.size)}${change}</span>
        ${file.http ? `<span>HTTP ${+file.http}</span>`:t('无响应','No response')}
      </div>
      ${sha?`<div class="digest"><code>${sha}</code>
        <button type="button" class="icon-action" data-copy="${sha}" aria-label="${t('复制校验值','Copy checksum')}">${icon('copy')}</button></div>`:''}
      ${file.issues.length?`<p class="explain">${advice(file.issues)}</p>`:''}
    </li>`
  }
  function releaseRow(row) {
    const [title,subtitle,formats,path] = labels[row.id]
    const skipped = row.status==='skip'
    const ready = row.status==='ok'
    const mismatch = row.issues.some(i=>['hash','sums'].includes(i))
    const absent = skipped || row.issues.some(i=>['sync','recipe','asset'].includes(i))
    const checksums = absent ? '—' : mismatch ? t('不符','Mismatch') : t('匹配','Match')
    const label = skipped ? t('不适用','N/A') : ready ? t('通过','Passed') :
      row.status === 'warn' ? t('待复核','Review') : t('未通过','Failed')
    const arches = [['arm64-v8a','ARM64'],['armeabi-v7a','ARMv7'],['x86_64','x86_64']]
    const info = row.id==='android' && row.files?.length
      ? arches.filter(([abi]) => row.files.some(file => typeof file.name === 'string' && file.name.endsWith('-'+abi+'.apk'))).map(([,label]) => label).join(' / ') || subtitle
      : subtitle
    const heading = `<span class="target">${icon(path)}<span><strong>${title}</strong><small>${info}</small></span></span>
      <span class="target-version">${esc(row.tag || '—')}</span>
      <span class="target-formats">${formats}</span>
      <span class="sha-state tone-${absent?'unknown':mismatch?'fail':'ok'}">
        ${absent?'':icon(mismatch?'alert':'check')}<span class="mobile-label">SHA-256 </span>${checksums}</span>
      ${badge(row.status,label)}${skipped?'':icon('arrow')}`
    if (skipped) return `<div class="release-line skipped">${heading}</div>`
    const address = sources[row.id] && !row.files ? sources[row.id] : row.tag ? tagURL(row.tag) : sources.releases
    const compare = row.previous ? `${t('体积对比','Size vs.')} ${esc(row.previous)}` : ''
    const manager = row.id==='scoop' ? 'Windows x64 / ARM64 · ZIP' : 'macOS Intel / Apple Silicon · DMG'
    const rowAdvice = advice(row.issues.filter(issue => !row.files?.some(file => file.issues.includes(issue))))
    return `<details class="release-row" ${ready?'':'open'}>
      <summary class="release-line">${heading}</summary>
      <div class="target-body">
        <div class="target-source"><span>${row.files ? compare : manager}</span>
          <a href="${address}">${row.files?t('查看发布文件','View release assets'):t('查看配置文件','View recipe')} ${icon('external')}</a>
        </div>
        ${rowAdvice?`<p class="explain">${rowAdvice}</p>`:''}
        ${row.files?.length ? `<ul>${row.files.map(fileDetails).join('')}</ul>`:''}
      </div>
    </details>`
  }
  function pageChecks(result) {
    return Object.entries(checks).map(([key,[zh,english,url]]) => {
      const ok = result.checks[key]
      if (key==='notes') url = tagURL(result.tag)
      return `<div class="link-check">
        <a href="${url}">${t(zh,english)} ${icon('external')}</a>
        ${badge(ok?'ok':'fail',ok?t('通过','Passed'):t('未通过','Failed'))}
        ${ok?'':`<p class="explain">${advice([key])}</p>`}
      </div>`
    }).join('')
  }
  function render(report) {
    document.querySelectorAll('[data-channel]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.channel===channel))
    const result = report.channels[channel]
    if (!result) return `<div class="hub-panel placeholder">
        ${report.channels.stable?t('本次没有可检查的预览版。','No preview release in this sample.'):
          t('本次未能获取完整的发布信息。','Release information was unavailable for this check.')}
        <a class="hub-button" href="status.html">${t('查看服务状态','Check service status')}</a></div>`
    const rows = Object.keys(labels).map(id=>result.rows.find(row=>row.id===id) || {id,status:'skip',issues:[]})
    const failures = rows.filter(row=>row.status==='fail').length+Object.values(result.checks).filter(x=>!x).length
    const reviews = rows.filter(row=>row.status==='warn').length
    const count = result.rows.reduce((n,row)=>n+(row.files?.length || 0),0)
    const title = failures ? t(failures+' 项检查未通过',failures+' failed checks') :
      reviews ? t(reviews+' 项待复核',reviews+' checks to review') : t('发布检查全部通过','All release checks passed')
    const sub = count+t(' 个安装包',' packages')+' · '+measured(report)
    const action = `<button id="export-report" class="hub-button">${icon('download')}${t('下载报告','Save report')}</button>`
    const apkTag = rows.find(row=>row.id==='android')?.tag
    return summary(report,failures?'fail':reviews?'warn':'ok',title,sub,action)+`
      <section class="hub-panel distribution">
        <div class="hub-heading">
          <h2>${t('分发渠道','Distribution')}</h2>
          <div class="report-versions">
            <a href="${tagURL(result.tag)}">${t('桌面版','Desktop')} ${esc(result.tag)} ${icon('external')}</a>
            ${apkTag?`<a href="${tagURL(apkTag)}">Android ${esc(apkTag)} ${icon('external')}</a>`:''}
          </div>
        </div>
        <div class="release-line table-head" aria-hidden="true">
          <span>${t('平台 / 渠道','Platform / Channel')}</span><span>${t('版本','Version')}</span>
          <span>${t('分发格式','Format')}</span><span>SHA-256</span><span>${t('检查结果','Result')}</span>
        </div>
        ${rows.map(releaseRow).join('')}
        ${channel==='preview'?`<p class="method">${apkTag?'':t('本次预览版未单独发布 Android 包。','No separate preview APK in this sample. ')}
          ${t('Scoop 和 Homebrew 仅跟随稳定版。','Scoop and Homebrew track stable releases only.')}</p>`:''}
      </section>
      <section class="hub-panel site-review">
        <h2>${t('发布信息与下载入口','Release information & links')}</h2>
        ${pageChecks(result)}
        <p class="method">${report.full ? t('本次完整下载了安装包并计算 SHA-256。','This sample downloaded and hashed each package.') :
          t('本次核对 GitHub 摘要、发布校验文件和更新清单，并抽取文件开头验证下载与大小。未重新计算整包摘要。',
          'Checks GitHub digests against checksum lists and the update manifest. Probes download access and size without rehashing full packages.')}
          ${t('未执行安装测试。','No installation tests were run.')}</p>
      </section>`
  }
  panel.addEventListener('click',e => {
    const value = e.target.closest('[data-copy]')?.dataset.copy
    if (value) copy(value)
    if (e.target.closest('#export-report')) {
      const {at,source,full,channels} = health.data
      const report = {at,source,full,channel,...channels[channel]}
      save(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}),'Clash-Lite-'+report.tag+'.json')
    }
  })
  window.addEventListener('hashchange',() => {
    channel = location.hash==='#preview' ? 'preview' : 'stable'
    health.render()
  })
  document.querySelectorAll('[data-channel]').forEach(button => {
    button.onclick = () => {
      if (channel !== button.dataset.channel) location.hash = button.dataset.channel
    }
  })
  health.start(render)
})()

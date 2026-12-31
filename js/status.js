(() => {
  const {icon} = hub
  const {sources,badge,measured,summary,advice,dateTime} = health
  const catalog = {
    web:['官方网站','Website','首页与下载页','Home & downloads'],
    releases:['发布服务','Release service','GitHub Releases'],
    desktop:['桌面安装包','Desktop downloads','Windows · macOS · Linux'],
    android:['Android 安装包','Android download','Android APK'],
    update:['在线更新','In-app updates','update.json'],
    rules:['智能分流','Routing rules','境内与境外预设','Both presets'],
    core:['代理内核','Proxy core','Concord'],
    geo:['地理数据','Location data','GeoIP · GeoSite'],
    scoop:['Scoop','Scoop','Windows'],
    homebrew:['Homebrew','Homebrew','macOS']
  }
  const name = key => t(catalog[key][0],catalog[key][1])
  let days = 30, dates = []
  const open = new Set()
  function dayList(at) {
    const end = new Date(at).setUTCHours(0,0,0,0)
    return Array.from({length:days},(_,i) => new Date(end-(days-1-i)*86400000).toISOString().slice(0,10))
  }
  function sample(report,key,day) {
    const [passed,total] = report.history[day]?.[key] || [0,0]
    const state = !total ? 'empty' : passed === total ? 'ok' : passed ? 'warn' : 'fail'
    const label = total ? t(passed+' / '+total+' 次通过',passed+' of '+total+' passed') : t('暂无数据','No samples')
    return {passed,total,state,text:day+' · '+label}
  }
  function service(report,key) {
    const test = report.services[key]
    const points = dates.map(day => sample(report,key,day))
    const [passed,total] = points.reduce(([p,n],item) => [p+item.passed,n+item.total],[0,0])
    const label = total ? (passed===total?'100':(100*passed/total).toFixed(2))+'%' : '—'
    const rate = t('次检测通过','probes passed')
    const [, , zh, english=zh] = catalog[key]
    const description = test.status==='unknown' ? t('上游发布信息缺失，未检测。','Release data unavailable. No probe recorded.') :
      t(`本次 ${test.passed} / ${test.total} 个地址可访问 · 最慢响应 ${test.ms} ms`,
        `${test.passed} of ${test.total} endpoints reached · Slowest response ${test.ms} ms`)
    return `<div class="service-row">
      <button class="service-name" data-toggle="${key}" aria-controls="probe-${key}" aria-expanded="${open.has(key)}">
        ${icon(key)}<span><strong>${name(key)}</strong><small>${t(zh,english)}</small></span>
      </button>
      <div class="day-track" data-history="${key}" role="slider" tabindex="0" aria-label="${name(key)} · UTC"
        aria-valuemin="1" aria-valuemax="${days}" aria-valuenow="${days}" aria-valuetext="${points.at(-1).text}">
        ${points.map(p => `<i aria-hidden="true" class="bar-${p.state}"></i>`).join('')}
        <span class="day-tip" aria-hidden="true"></span>
      </div>
      <span class="pass-rate" title="${passed} / ${total} ${rate}">${label}</span>
      <button class="service-state" data-toggle="${key}" aria-controls="probe-${key}" aria-expanded="${open.has(key)}">
        ${badge(test.status)}${icon('arrow')}<span class="sr">${name(key)}</span>
      </button>
      <div class="probe-detail" id="probe-${key}" ${open.has(key)?'':'hidden'}>
        <div><strong>${description}</strong><p>${passed} / ${total} ${rate} · ${points.filter(p=>p.total).length} ${t('天有记录','days sampled')}</p>
        ${test.http?.length ? `<p>HTTP ${test.http.map(code => +code || t('无响应','no response')).join(' · ')}</p>` : ''}
        ${test.issues.length ? `<p>${advice(test.issues)}</p>` : ''}</div>
        <a href="${sources[key]}">${t('查看来源','View source')} ${icon('external')}</a>
      </div>
    </div>`
  }
  function incidents(report) {
    const events = report.events.filter(event => Object.hasOwn(catalog,event.service) &&
      (!event.end || event.end.slice(0,10) >= dates[0]))
    const title = t('近期事件','Recent incidents')
    return `<section class="hub-panel incidents"><h2>${title}</h2>
      ${events.length ? events.map(event => `<div class="incident">
        <strong>${name(event.service)}</strong>
        ${event.end ? badge('ok',t('已恢复','Recovered')) : badge(event.status)}
        <span>${dateTime(event.start)} → ${event.end ? dateTime(event.end):t('尚未恢复','Ongoing')}</span>
        <p>${advice(event.issues) || t('采样时未能访问服务。','Unavailable during this probe.')}</p>
      </div>`).join('') : `<p>${t('已记录的检测中没有发现异常。','No incidents in the recorded samples.')}</p>`}
    </section>`
  }
  function render(report) {
    dates = dayList(report.at)
    const keys = Object.keys(catalog).filter(k => report.services[k])
    const good = keys.filter(k => report.services[k].status === 'ok').length
    const healthy = good === keys.length
    const headline = healthy ? t('所有服务运行正常','All services operational') :
      t((keys.length-good)+' 项服务需要关注',(keys.length-good)+' services need attention')
    const meta = `${good} / ${keys.length} ${t('项通过','passed')} · ${measured(report)}`
    const tabs = [7,30,90].map(n => `<button data-days="${n}" aria-pressed="${days===n}">${n} ${t('天','days')}</button>`).join('')
    const coverage = dates.filter(d => report.history[d]).length
    return summary(report,healthy?'ok':'warn',headline,meta)+`
      <section class="hub-panel service-board" data-range="${days}">
        <div class="hub-heading">
          <div class="range-title"><h2>${t('服务可用性','Availability')}</h2>
            <small>${t(`已记录 ${coverage} / ${days} 天`,`${coverage} of ${days} days sampled`)}</small>
          </div>
          <div class="segments" role="group" aria-label="${t('时间范围','Time range')}">${tabs}</div>
        </div>
        <div class="service-labels" aria-hidden="true">
          <span>${t('服务','Service')}</span><span>${dates[0]} — ${dates.at(-1)} UTC</span>
          <span>${t('通过率','Pass rate')}</span><span>${t('最近检测','Last check')}</span>
        </div>
        ${keys.map(key => service(report,key)).join('')}
        <div class="legend">
          <span><i class="bar-ok"></i>${t('正常','Up')}</span>
          <span><i class="bar-warn"></i>${t('部分异常','Partial')}</span>
          <span><i class="bar-fail"></i>${t('异常','Failed')}</span>
          <span><i class="bar-empty"></i>${t('暂无数据','No data')}</span>
        </div>
        <p class="method">${t(`近 ${days} 天中有 ${coverage} 天的检测记录。通过率只统计实际检测次数，空白日期不参与计算。`,
          `Sampled on ${coverage} of the last ${days} days. The pass rate excludes unsampled dates.`)}
          ${t('按 UTC 归档，检测时间按本地时区显示。','History uses UTC days. Times are local.')}</p>
      </section>${incidents(report)}`
  }
  const panel = $('#report')
  panel.addEventListener('click',e => {
    const option = e.target.closest('[data-days]')
    if (option) {
      days = +option.dataset.days
      health.render()
      panel.querySelector(`[data-days="${days}"]`).focus({preventScroll:true})
    }
    const key = e.target.closest('[data-toggle]')?.dataset.toggle
    if (!key) return
    open.has(key) ? open.delete(key) : open.add(key)
    $('#probe-'+key).hidden = !open.has(key)
    panel.querySelectorAll(`[data-toggle="${key}"]`).forEach(button => button.setAttribute('aria-expanded',open.has(key)))
  })
  function selectDay(track,i) {
    const index = Math.min(days-1,Math.max(0,i))
    if (track.children[index].classList.contains('selected')) return
    const info = sample(health.data,track.dataset.history,dates[index])
    const tip = track.querySelector('.day-tip')
    tip.textContent = info.text
    track.querySelector('.selected')?.classList.remove('selected')
    track.children[index].classList.add('selected')
    track.setAttribute('aria-valuenow',index+1)
    track.setAttribute('aria-valuetext',info.text)
    tip.style.setProperty('--point',((index+.5)*100/days)+'%')
  }
  function point(e) {
    const track = e.target.closest('[data-history]')
    if (!track) return
    const box = track.getBoundingClientRect()
    selectDay(track,Math.floor((e.clientX-box.left)/box.width*days))
  }
  panel.addEventListener('pointermove',point)
  panel.addEventListener('pointerdown',point)
  panel.addEventListener('focusin',e => {
    if (e.target.matches('[data-history]')) selectDay(e.target,+e.target.getAttribute('aria-valuenow')-1)
  })
  panel.addEventListener('keydown',e => {
    if (!e.target.matches('[data-history]')) return
    const i = +e.target.getAttribute('aria-valuenow')-1
    const to = {Home:0,End:days-1,ArrowLeft:i-1,ArrowDown:i-1,ArrowUp:i+1,ArrowRight:i+1}[e.key]
    if (to !== undefined) { e.preventDefault(); selectDay(e.target,to) }
    if (e.key==='Escape') e.target.blur()
  })
  health.start(render)
})()

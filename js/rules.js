(() => {
  const {icon,esc,select,dialog,load,download} = toolsUI
  const source='https://github.com/ClashLite/ClashLite-Rules'
  const root=$('#rules')
  const departments = {
    all:['全部分类','All categories'],ai:['AI 与模型','AI & models'],office:['办公与协作','Productivity'],
    social:['社交通讯','Social'],media:['影音媒体','Media'],games:['游戏','Games'],shop:['购物与出行','Shopping & travel'],
    dev:['开发与云服务','Development'],lan:['局域网','Local network'],other:['其他','Other']
  }
  const desktop = {windows:'Windows',macos:'macOS',linux:'Linux'}
  const examples = new Map(['github.com','chatgpt.com','qq.com','youtube.com','bilibili.com','telegram.org','google.com','10.0.0.0/8']
    .map((name,i)=>[name,i]))
  const state = {mode:'mainland',group:'PROXY',full:false,platform:'',dns:false}
  let versions, current, db, activeOS=Object.hasOwn(desktop,host)?host:'windows'
  let view='routes', type='all', category='all', search='', page=0, checkText='', checking=false
  const chunk=8
  const count = n=>n.toLocaleString('en-US')+t(' 条规则',' rules')
  const pcCount = () => Object.values(current.apps[activeOS] || {}).flat().length
  const heading = (id,name) => `<label for="${id}">${name}</label>`
  const enabled = yes=>yes?'checked':''
  const badge = (dest,sub=false) => `<span class="tag ${dest==='DIRECT'?'green':sub?'violet':''}">${esc(dest==='DIRECT'?t('直连','DIRECT'):dest)}</span>`
  const modeName = mode=>mode==='mainland'?t('中国大陆','Mainland China'):t('海外回国','Overseas')
  function choose(revision) {
    current=revision
    db=routing.index(current)
    if (!pcCount()) state.platform=''
    if (!current.apps[type] && Object.hasOwn(desktop,type)) type='all'
    page=0
  }
  function preset(id,path,title,summary) {
    const selected=state.mode===id
    return `<button class="hub-panel preset" data-preset="${id}" aria-pressed="${selected}">
      <span class="glyph">${icon(path)}</span>
      <span class="preset-meta"><b>${title}</b><span>${summary}</span>
      <small>${id}.yaml · ${count(current.count)}</small></span>
      <span class="choice">${icon('check')}</span>
    </button>`
  }
  function form() {
    return `<section class="hub-panel rule-options">
      <div class="hub-heading"><h2>${t('导出选项','Export options')}</h2>
      <button class="text-action" id="help">${t('如何使用','How to use')} ${icon('info')}</button></div>
      <div class="rule-field">${heading('group',t('目标代理组','Target group'))}
        <input type="text" value="${esc(state.group)}" id="group" maxlength="100" spellcheck="false" autocomplete="off" aria-describedby="group-error">
        <small id="group-error" role="alert" hidden></small>
      </div>
      <div class="rule-field">${heading('merge',t('合并方式','Merge policy'))}
        ${select('merge',t('合并方式','Merge policy'),[['extend',t('补充现有订阅','Extend subscription')],['full',t('按预设分流','Use preset routing')]],state.full?'full':'extend')}
      </div>
      ${pcCount()?`<div class="rule-switch app-switch">
        <label for="apps">${t('应用程序规则','App rules')}<small id="pc-count">${pcCount()}</small></label>
        <input type="checkbox" role="switch" id="apps" ${enabled(!!state.platform)}>
      </div><div id="platform-pick" ${state.platform?'':'hidden'}>${select('platform',t('进程平台','Process platform'),Object.entries(desktop),activeOS)}</div>`:
        `<p class="minor">${t('这一版只包含域名与网络规则。','This version only includes domain and network rules.')}</p>`}
      <div class="rule-switch"><label for="dns">${t('DNS 分流','Split DNS')}</label>
        <input type="checkbox" role="switch" id="dns" ${enabled(state.dns)}>
      </div>
      <div class="rule-export">
        <button id="export" class="hub-button primary">${icon('download')}${t('下载 YAML 片段','Save YAML snippet')}</button>
        <button id="copy" class="icon-action" aria-label="${t('复制 YAML','Copy YAML')}" title="${t('复制 YAML','Copy YAML')}">${icon('copy')}</button>
      </div></section>`
  }
  function preview() {
    const sub=!state.full
    const rows=[
      [t('本地网络','Local network'),'10.0.0.0/8','private'],
      [t('国内网站','Mainland site'),'qq.com','china'],
      [t('国际网站','Global site'),'github.com','international']
    ]
    if (state.platform) {
      const app=db.find(r=>r.platform===state.platform && /^chatgpt(\.exe)?$/i.test(r.value)) ||
        db.find(r=>r.platform===state.platform && r.area==='international')
      rows.push([t('应用进程','App process'),app.value,app.area])
    }
    rows.push([t('中国大陆 IP','Mainland IP'),'GEOIP,CN','china'],[t('其他流量','Other traffic'),'MATCH',sub?'':'international'])
    return `<div class="routes-grid">
      <div class="route-titles"><span>${t('匹配范围','Scope')}</span><span>${t('示例','Example')}</span><span></span><span>${t('目标','Target')}</span></div>
      ${rows.map(([name,value,area])=>`<div class="route-example">
        <span>${name}</span><code>${esc(value)}</code>${icon('arrow')}
        ${badge(area?routing.target(area,state):t('沿用订阅','Existing'),!area)}</div>`).join('')}
    </div>`
  }
  function renderPreview() {
    const valid=routing.groupOK(state.group)
    $('#export').disabled=$('#copy').disabled=!valid
    $('#group').setAttribute('aria-invalid',!valid)
    $('#group-error').hidden=valid
    $('#group-error').textContent=valid?'':t('请填写已有组名，不能含逗号、首尾空格或保留名称。','Use a group without commas, leading or trailing spaces or reserved names.')
    root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
    const area=$('#output')
    if (!valid) {
      area.innerHTML=`<p class="minor">${t('填写有效组名后即可预览。','Enter a valid group to preview.')}</p>`
    } else if (view==='routes') area.innerHTML=preview()
    else {
      area.innerHTML='<pre tabindex="0" aria-label="YAML"></pre>'
      area.firstChild.textContent=routing.yaml(current,db,state)
    }
    const note=state.full?t('保留内网和自定义例外，再用完整预设替换通用规则与兜底。','Keep local exceptions, then replace general rules and fallback with this preset.'):
      t('片段不含 MATCH。放在原订阅兜底前，已有规则优先。','Insert before the existing fallback. Earlier rules win. MATCH is omitted.')
    $('#policy').innerHTML=icon('info')+`<span>${note}${state.dns?t(' DNS 请合入同一个 dns 节点。',' Merge DNS into one dns section.'):''}</span>`
  }
  function searchTools() {
    const term=t('搜索应用、域名、进程或 IP','Search apps, domains, processes or IPs')
    return `<section id="library" class="hub-panel">
      <div class="hub-heading"><h2>${t('规则查询','Rule lookup')}</h2>
        <div class="hub-actions">
          ${select('revision',t('规则版本','Rules version'),versions.map((v,i)=>[v.rev,(i?t('历史版','Previous'):t('当前版','Current'))+' · '+v.rev.slice(0,7)]),current.rev)}
          <a class="simple-link" href="${source}/commits/main/">${icon('history')}${t('版本记录','History')}</a>
        </div>
      </div>
      <div class="library-tools">
        <label>${icon('search')}<input type="search" id="find" aria-label="${term}" placeholder="${term}" value="${esc(search)}" maxlength="250" spellcheck="false" autocomplete="off"></label>
        ${select('category',t('规则分类','Category'),Object.entries(departments).map(([key,words])=>[key,t(...words)]),category)}
        ${select('kind',t('规则类型','Rule type'),[['all',t('全部类型','All types')],['domain',t('域名与网络','Domains & IPs')],...Object.keys(current.apps).map(k=>[k,desktop[k]+t(' 进程',' apps')])],type)}
      </div>
      <div class="lookup-info"><span id="matches" role="status"></span><span>${current.date} · ${t('仅在本机查询','Local search only')}</span></div>
      <div id="results"></div><div id="paging"></div>
      <div class="lookup-links">
        <a href="${source}/issues/new" class="simple-link">${t('提交规则修正','Report a correction')} ${icon('external')}</a>
        <a href="${source}/tree/${current.rev}" class="simple-link">${t('查看此版源文件','Browse this revision')} ${icon('code')}</a>
      </div>
    </section>`
  }

  function lookup() {
    let query=search.trim().toLowerCase()
    if (/^https?:\/\//.test(query)) {
      try {query=new URL(query).hostname} catch {}
    }
    const found=db.filter(r=>(category==='all' || r.category===category) &&
      (type==='all' || (type==='domain'?!r.platform:type===r.platform)) && routing.matches(r,query))
    if (query) {
      const rank=r=>r.key===query?0:r.kind==='DOMAIN-SUFFIX' && query.endsWith('.'+r.key)?1:r.key.startsWith(query)?2:3
      found.sort((a,b)=>rank(a)-rank(b))
    } else if (category==='all' && type==='all') {
      // Lead with recognizable examples in the catalog only. Keep the original rule order in exports.
      const rank=r=>examples.get(r.key)??examples.size
      found.sort((a,b)=>rank(a)-rank(b))
    }
    const pages=Math.ceil(found.length/chunk)
    const valid=routing.groupOK(state.group)
    page=Math.max(0,Math.min(page,pages-1))
    const included=found.filter(r=>routing.active(r,state)).length
    const total=found.length.toLocaleString('en-US'), selected=included.toLocaleString('en-US')
    $('#matches').textContent=t('匹配 '+total+' 条 · 其中选入 '+selected+' 条',
      total+(found.length===1?' match':' matches')+' · '+selected+' included')
    $('#results').innerHTML=found.slice(page*chunk,page*chunk+chunk).map(r=>{
      const used=routing.active(r,state)
      const description=r.platform?desktop[r.platform]:t(...departments[r.category])
      const mark=r.mark?`<img src="assets/marks/${r.mark}.svg" class="brand-${r.mark}" alt="">`:
        icon(r.platform?'desktop':r.category==='lan'?'nodes':'web')
      return `<div class="lookup-row">
        <span class="lookup-mark">${mark}</span>
        <div><b>${esc(r.value)}</b><small>${r.name?`<span class="app-label">${r.name} · </span>`:''}${description}<span class="rule-kind">${r.kind}</span></small></div>
        <div class="lookup-target">${valid?badge(routing.target(r.area,state)):'—'}${used?'':`<small>${t('未选入','Excluded')}</small>`}</div>
        <button class="icon-action" ${valid?`data-copy-rule="${esc(routing.rule(r,state))}"`:'disabled'} aria-label="${t('复制规则','Copy rule')} ${esc(r.value)}" title="${t('复制规则','Copy rule')}">${icon('copy')}</button>
      </div>`
    }).join('') || `<div class="empty-search"><p>${t('没有匹配的规则','No matching rules')}</p>
      <button class="text-action" id="reset-search">${t('清除筛选','Clear filters')}</button></div>`
    $('#paging').innerHTML=pages>1?`<button id="back-page" class="icon-action" ${page===0?'disabled':''} aria-label="${t('上一页','Previous')}">${icon('arrow')}</button>
      <span><input id="page-number" type="number" inputmode="numeric" min="1" max="${pages}" value="${page+1}" aria-label="${t('跳转到页','Go to page')}"> / ${pages}</span>
      <button id="next-page" class="icon-action" ${page===pages-1?'disabled':''} aria-label="${t('下一页','Next')}">${icon('arrow')}</button>`:''
  }
  function conflictForm() {
    return `<details class="hub-panel conflict-check" ${checking?'open':''}><summary>${icon('shield')}${t('检查已有规则冲突','Check existing rules')}${icon('down')}</summary>
      <p class="minor">${t('只粘贴脱敏后的规则行，每行一条。检查相同条件和域名后缀覆盖，不读取订阅，不上传或保存输入。','Paste only redacted rule lines. Checks identical conditions and domain suffix overlap locally. No profile access, uploads or storage.')}</p>
      <textarea rows="4" maxlength="30000" id="existing" spellcheck="false" autocomplete="off" aria-label="${t('已有规则','Existing rules')}" placeholder="DOMAIN-SUFFIX,github.com,DIRECT&#10;DOMAIN,example.qq.com,PROXY">${esc(checkText)}</textarea>
      <div id="check-result" role="status"></div>
    </details>`
  }
  function compareRules() {
    const out=$('#check-result')
    if (!checkText.trim() || !routing.groupOK(state.group)) {out.replaceChildren();return}
    const {examined,found,skipped,same}=routing.conflicts(checkText,db,state)
    out.innerHTML=`<p class="minor">${t('已比较 '+examined+' 条，目标不同 '+found.length+' 条，目标相同 '+same+' 条，跳过 '+skipped+' 条。',examined+' compared, '+found.length+' different, '+same+' matching, '+skipped+' skipped.')}
      ${t('按顺序首次命中，未检查动态规则集或网段交叠。','First match wins. Dynamic rule sets and network overlap are not evaluated.')}</p>`+
      found.slice(0,20).map(([condition,before,after])=>`<p class="conflicting"><code>${esc(condition)}</code><span>${t('已有','Existing')} ${esc(before)} · ${t('预设','Preset')} ${esc(after)}</span></p>`).join('')+
      (found.length>20?`<p class="minor">${t('仅列出前 20 条。','Showing the first 20.')}</p>`:'')
  }
  function explain() {
    dialog($('#rule-help'),'rule-help-title',t('如何使用这套规则','Using this preset'),
      `<h3>${t('在 Clash Lite 中设置','In Clash Lite')}</h3>
      <p>${t('切换到规则模式，打开「规则 → 智能分流」，在当前订阅下选择「'+modeName(state.mode)+'」，指定已存在的代理组或节点，再点「应用分流」。切回「原订阅规则」并应用即可撤销。',
      'Choose Rule mode, then Rules → Smart routing. Pick '+modeName(state.mode)+' for your subscription, select an existing group or node and apply. Switch back to the original rules to undo.')}</p>
      <h3>${t('手动合并 YAML 片段','Merging a YAML snippet')}</h3>
      <ol><li>${t('备份原配置，把目标组名改成现有组名。片段不包含节点，不能单独作为订阅导入。','Back up your configuration and use the exact name of an existing group. A snippet has no nodes and cannot be imported as a subscription.')}</li>
      <li>${$('#policy span').textContent} ${t('只保留一个 rules 列表，检查 GeoSite 和 Country 数据。','Use a single rules list and check GeoSite and Country data.')}</li>
      <li>${t('先检查内网和拦截规则。域名先于预设进程匹配，进程表仅支持桌面端。核对配置后再应用。','Keep LAN exceptions and blocking rules first. Explicit domains precede desktop process rules. Validate before applying.')}</li></ol>
      <div class="hub-actions"><a class="hub-button primary" href="guide.html#rules">${t('使用手册','Guide')}</a>
        <a class="simple-link" href="${source}/blob/${current.rev}/README.md">${t('预设说明','Readme')}${icon('external')}</a></div>`)
  }
  function refresh() {
    renderPreview()
    lookup()
    compareRules()
  }
  function goToPage(n,focus) {
    page=n
    lookup()
    if ($('#results').getBoundingClientRect().top<74) $('#library').scrollIntoView()
    ($('#paging #'+focus+':not(:disabled)') || $('#page-number'))?.focus({preventScroll:true})
  }
  function render() {
    $('#rule-source').href=source+'/tree/'+current.rev
    root.innerHTML=`<div class="presets" role="group" aria-label="${t('分流预设','Routing preset')}">
      ${preset('mainland','list',t('在中国大陆使用','In mainland China'),t('国内服务直连，其他流量通过代理组。','Connect directly to mainland services and proxy the rest.'))}
      ${preset('overseas','web',t('在海外使用国内服务','Access mainland services abroad'),t('国内服务通过回国组，其他流量直连。','Route mainland services through your group and connect directly elsewhere.'))}
      </div>
      <div class="builder">
        <section class="hub-panel route-output">
          <div class="hub-heading"><h2>${t('分流预览','Routing preview')}</h2>
            <div class="segments" role="group" aria-label="${t('预览方式','Preview as')}">
              <button data-view="routes">${t('分流路径','Routes')}</button><button data-view="yaml">YAML</button>
            </div>
          </div>
          <div id="output"></div><p class="hint outline-note" id="policy"></p>
        </section>${form()}
      </div>${searchTools()}${conflictForm()}`
    $('.conflict-check').ontoggle=e=>{checking=e.target.open}
    refresh()
  }
  root.onclick=e=>{
    const button=e.target.closest('button')
    if (!button) return
    const {preset,view:next,copyRule}=button.dataset
    if (preset) {
      state.mode=preset
      root.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',b===button))
      refresh()
    }
    if (next) {view=next;renderPreview()}
    if (copyRule) hub.copy(copyRule)
    if (button.id==='copy') hub.copy(routing.yaml(current,db,state))
    if (button.id==='export') {
      const name=['ClashLite',state.mode,current.rev.slice(0,7),state.platform,state.full?'preset':'extend',state.dns?'dns':''].filter(Boolean).join('-')
      download(routing.yaml(current,db,state),name+'.yaml','application/yaml')
    }
    if (button.id==='help') explain()
    if (button.id==='reset-search') {
      search=''; category=type='all'; page=0
      $('#find').value=''
      $('#category').value=$('#kind').value='all'
      lookup()
      $('#find').focus()
    }
    if (['back-page','next-page'].includes(button.id)) {
      goToPage(page+(button.id==='next-page'?1:-1),button.id)
    }
  }
  root.oninput=e=>{
    const {id,value}=e.target
    if (id==='group') {state.group=value;refresh()}
    if (id==='find') {search=value;page=0;lookup()}
    if (id==='existing') {checkText=value;compareRules()}
  }
  root.onchange=e=>{
    const {id,value,checked}=e.target
    if (id==='page-number') {
      const n=e.target.valueAsNumber
      if (Number.isInteger(n) && n>0) goToPage(n-1,id)
      else e.target.value=page+1
      return
    }
    if (id==='merge') state.full=value==='full'
    else if (id==='dns') state.dns=checked
    else if (id==='apps') {state.platform=checked?activeOS:''; $('#platform-pick').hidden=!checked}
    else if (id==='platform') {state.platform=activeOS=value; $('#pc-count').textContent=pcCount()}
    else if (id==='kind') {type=value;page=0}
    else if (id==='category') {category=value;page=0}
    else if (id==='revision') {
      choose(versions.find(v=>v.rev===value))
      render()
      $('#revision').focus({preventScroll:true})
      hub.notify(t('已切换预览版本 · ','Preview changed · ')+current.rev.slice(0,7))
      return
    }
    else return
    refresh()
  }
  load(root,['rules'],records=>{
    versions=records
    choose(versions[0])
    onLang.push(render)
    render()
    if (location.hash==='#library') $('#library').scrollIntoView()
  })
})()

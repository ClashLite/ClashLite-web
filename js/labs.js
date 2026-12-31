(() => {
  const {icon,esc,select,dialog,load}=toolsUI
  const root=$('#experiments'), modal=$('#project')
  const issue = n=>repo+'/issues/'+n
  const ideas = name=>issue('new?template=feature.yml&title='+encodeURIComponent('[Feature] '+name+' · '))
  const buildLinks = repo+'/releases'
  let filter='all',preview,file
  function cards() {
    return [
      {id:'cpui',stage:'try',glyph:'layers',platform:t('桌面端','Desktop'),
        title:t('CPUI 框架体验','CPUI desktop preview'),badge:preview.tag,
        summary:t('用相同的窗口和节点列表，比较 CPUI 与 NSH 的滚动、缩放和切页体验。','Compare scrolling, resizing and navigation in CPUI and NSH with the same window and nodes.'),
        steps:[
          t('使用测试配置，记录系统版本、屏幕缩放和节点数量。','Use a test profile and note the OS, display scale and node count.'),
          t('在相同窗口大小下切换首页与节点页，尝试滚动和折叠侧栏。','Use the same window size, switch between Home and Proxies, scroll and collapse the sidebar.'),
          t('对照稳定版，反馈可复现的差异。请先隐去订阅、节点名和 IP。','Compare with stable and report reproducible differences. Redact profiles, node names and IPs.'),
        ],
        caution:t('Alpha 仅供体验，部分功能和界面行为可能不完整。日常使用请选稳定版。','Alpha builds may have missing features and UI issues. Use the stable release for everyday use.'),
        ticket:38, links:[[t('更新说明','Release notes'),buildLinks+'/tag/'+preview.tag],[t('分支提交','Branch commits'),repo+'/commits/feat/cpui/'],[t('稳定版','Stable builds'),'download.html']]},
      {id:'routing',stage:'try',glyph:'split',platform:t('在线工具','Web tool'),
        title:t('应用分流预览','Routing preview'),badge:t('在线体验','Try online'),
        summary:t('搜索网站或应用，切换两套分流预设，检查哪些流量会经过代理。','Find an app or website, switch presets and check which traffic would use your proxy.'),
        steps:[
          t('打开规则中心，选择中国大陆或海外回国。','Open Rules and select the mainland or overseas preset.'),
          t('输入域名或进程名。开启应用程序规则后，可以切换三种桌面系统。','Look up a domain or process. Enable app rules to select one of the three desktop systems.'),
          t('预览分流顺序或检查与已有规则的冲突，再决定是否导出片段。','Review priority or check for conflicts before exporting a snippet.')
        ],
        caution:t('在浏览器中预览，不会连接代理或更改设备的网络设置。','The preview runs in your browser without connecting to a proxy or changing network settings.'),
        action:[t('试用规则中心','Try Rules'),'rules.html'],feedback:'https://github.com/ClashLite/ClashLite-Rules/issues/new',
        links:[[t('规则仓库','Rules repository'),'https://github.com/ClashLite/ClashLite-Rules']]},
      {id:'doctor',stage:'feedback',glyph:'shield',platform:'Windows',
        title:t('网络诊断与恢复','Network diagnostics'),badge:t('征集反馈','Feedback'),
        summary:t('遇到代理残留、端口冲突或 VPN 共存问题时，你最需要哪些排查信息？','Which details help you investigate stale proxy settings, port conflicts or VPN compatibility?'),
        steps:[
          t('先在客户端的「测试 → 诊断」查看已有检测结果。','Review the existing checks in Tests → Diagnostics.'),
          t('描述复现步骤、预期结果，以及希望在修复前核对的改动。','Describe the issue, expected behavior and changes you want to review before a repair.'),
          t('仅提供脱敏后的内容，不要上传真实订阅、内网地址或凭据。','Redact all subscriptions, private network addresses and credentials.')
        ],
        caution:t('增强恢复功能仍在讨论中，网页只提供说明。','Extended recovery is a proposal. This page provides guidance only.'),
        action:[t('查看诊断手册','Diagnostic guide'),'guide.html#tests'],
        links:[[t('现有诊断代码','Current checks'),repo+'/blob/main/src/diagnose.rs']]},
      {id:'android',stage:'results',glyph:'android',platform:'Android',
        title:t('千节点列表实测','Large lists on Android'),badge:t('实测记录','Measured'),
        summary:t('加载 1,200 个节点，再移除界面任务。看看转发仍在运行时，内存有何变化。','Load 1,200 nodes and remove the task. See how much memory is still in use while forwarding continues.'),
        steps:[
          t('小米 Android 17 真机，0.6.3 Dev，VPN 连接到回环测试应用。','Xiaomi hardware running Android 17 and 0.6.3 Dev with VPN connected to loopback test apps.'),
          t('加载至双列末页，合计 PSS 中位数从 152.6 降至 129.2 MiB。','At the end of the grid, median total PSS fell from 152.6 to 129.2 MiB.'),
          t('移除任务后继续转发，合计 PSS 中位数从 113.5 降至 45.9 MiB。','With forwarding active after task removal, median total PSS fell from 113.5 to 45.9 MiB.')
        ],
        caution:t('仅限这台设备和合成订阅，切到后台与移除任务是不同场景。','This test used one device and synthetic profiles. Backgrounding and task removal are different scenarios.'),
        action:[t('查看大列表数据','View large-list data'),'benchmark.html#android-remove_task'],
        links:[[t('Android 手册','Android guide'),'guide.html#android']]},
      {id:'memory',stage:'results',glyph:'chart',platform:'Windows · macOS',
        title:t('桌面端后台占用','Desktop idle memory'),badge:t('实测记录','Measured'),
        summary:t('分开看客户端和内核的内存，了解关闭窗口后哪些资源被释放。','See app and core memory separately and compare what remains after closing the window.'),
        steps:[
          t('Windows 11 ARM64 虚拟机，专用工作集中位数从 40.0 降至 18.6 MiB。','On a Windows 11 ARM64 VM, median private working set fell from 40.0 to 18.6 MiB.'),
          t('Apple M4，窗口进程退出前后，物理内存占用从 55.2 降至 20.2 MiB。','On Apple M4, physical footprint fell from 55.2 to 20.2 MiB after the window process exited.')
        ],
        caution:t('每组各采样 12 次，两个平台的统计口径不同。','12 samples per group. The two systems measure memory differently.'),
        action:[t('查看桌面端数据','View desktop data'),'benchmark.html#windows'],
        links:[[t('原始报告','Reports'),repo+'/tree/main/docs/benchmarks']]},
      {id:'easytier',stage:'feedback',glyph:'nodes',platform:t('社区提案','Community proposal'),
        title:t('EasyTier 配置界面','EasyTier configuration'),badge:t('征集反馈','Feedback'),
        summary:t('讨论虚拟组网中的配置需求，以及与现有代理设置共存的使用场景。','Discuss virtual network configuration and how it should coexist with proxy settings.'),
        ticket:39,steps:[
          t('在已有提案下说明你的平台、使用流程和需要配置的选项。','Describe your platform, workflow and desired controls on the existing proposal.'),
          t('可通过 GitHub 点赞支持，并用脱敏示例补充需求。','Vote with a thumbs-up on GitHub or leave a redacted example.')
        ],
        caution:t('目前仅收集使用场景，尚无独立体验包。','Collecting use cases only. There is no build for this proposal.'),
        links:[[t('开发路线图','Roadmap'),repo+'/blob/main/docs/ROADMAP.md']]}
    ]
  }
  function render() {
    const list=cards().filter(c=>filter==='all'||c.stage===filter)
    $('#filters').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.stage===filter))
    root.innerHTML=list.map(c=>`<article class="hub-panel lab-entry">
      <div><span class="glyph">${icon(c.glyph)}</span><span class="tag ${c.stage==='results'?'green':c.stage==='feedback'?'violet':''}">${esc(c.badge)}</span></div>
      <h3>${c.title}</h3><p>${c.summary}</p>
      <div class="lab-meta"><span>${c.platform}</span>
        <a class="simple-link" href="#${c.id}" aria-label="${c.title} · ${t('查看详情','View details')}">${t('查看详情','View details')} ${icon('arrow')}</a>
      </div>
    </article>`).join('')
  }

  const labels={
    'windows-x64-setup.exe':'Windows x64 · EXE','windows-arm64-setup.exe':'Windows ARM64 · EXE',
    'windows-x64.zip':'Windows x64 · ZIP','windows-arm64.zip':'Windows ARM64 · ZIP',
    'macos-arm64.dmg':'macOS Apple Silicon · DMG','macos-x64.dmg':'macOS Intel · DMG',
    'linux-x64.deb':'Linux x64 · DEB','linux-arm64.deb':'Linux ARM64 · DEB',
    'linux-x64.AppImage':'Linux x64 · AppImage','linux-arm64.AppImage':'Linux ARM64 · AppImage'
  }
  function picker() {
    const versions=Object.entries(labels).filter(([key])=>Object.hasOwn(preview.files,key))
    file ||= versions.find(([key])=>key.startsWith(host+'-'+(arm?'arm64':'x64')))?.[0] || versions[0][0]
    return `<div class="preview-package">
      <div class="hub-heading"><h3>${t('下载体验版','Download preview')}</h3>
        <span class="minor">${esc(preview.tag)} · ${esc(preview.date)}</span></div>
      <div class="package-row">${select('preview-file',t('体验包平台','Preview platform'),versions,file)}
      <a class="hub-button primary" id="get-file">${icon('download')}<span></span></a></div>
      <button class="text-action" id="file-hash">${icon('copy')} SHA-256 <code></code></button>
    </div>`
  }
  function setPackage() {
    file=$('#preview-file').value
    const [bytes,sha]=preview.files[file]
    $('#get-file').href=buildLinks+'/download/'+encodeURIComponent(preview.tag)+'/ClashLite-'+encodeURIComponent(preview.tag.slice(1))+'-'+file
    $('#get-file span').textContent=t('下载','Download')+' · '+(bytes/2**20).toFixed(1)+' MiB'
    $('#file-hash code').textContent=sha.slice(0,12)+'…'+sha.slice(-8)
    $('#file-hash').title=t('复制完整校验值','Copy full checksum')
    $('#file-hash').onclick=()=>hub.copy(sha)
  }
  function show() {
    const c=cards().find(item=>location.hash==='#'+item.id)
    if (!c) { if(modal.open) modal.close();return }
    const feedback=c.ticket?issue(c.ticket):c.feedback||ideas(c.title)
    const link=c.ticket?'GitHub #'+c.ticket+t(' · 反馈与投票',' · Feedback & vote'):t('提交反馈','Give feedback')
    const intro=c.stage==='results'?t('实测结果','Results'):c.stage==='feedback'?t('参与讨论','Join the discussion'):t('体验步骤','How to test')
    dialog(modal,'project-title',c.title,
      `<p>${c.summary}</p><p class="hint">${icon('info')}${c.caution}</p>
      ${c.id==='cpui'?picker():''}
      <h3>${intro}</h3><ol>${c.steps.map(step=>'<li>'+step+'</li>').join('')}</ol>
      <div class="lab-links">${c.links.map(([name,href])=>`<a class="simple-link" href="${href}">${name}${icon('external')}</a>`).join('')}</div>
      <div class="hub-actions">
        ${c.action?`<a class="hub-button primary" href="${c.action[1]}">${c.action[0]}${icon('arrow')}</a>`:''}
        <a class="hub-button" href="${feedback}">${icon('chat')}${link}</a>
        ${c.id==='cpui'?`<a class="simple-link" href="${issue('new?template=bug.yml&version='+encodeURIComponent(preview.tag))}">${t('报告缺陷','Report a bug')}${icon('external')}</a>`:''}
      </div>`)
    if (c.id==='cpui') {
      $('#preview-file').onchange=setPackage
      setPackage()
    }
  }
  load(root,['experiments'],data=>{
    preview=data.cpui
    $('#filters').onclick=e=>{
      const b=e.target.closest('button')
      if (!b) return
      filter=b.dataset.stage
      render()
    }
    modal.onclose=()=>{
      if (cards().some(c=>location.hash==='#'+c.id)) history.replaceState(null,'',location.pathname+location.search)
    }
    window.addEventListener('hashchange',show)
    onLang.push(render)
    render()
    show()
  })
})()

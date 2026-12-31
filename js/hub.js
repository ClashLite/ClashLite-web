// Small shared helpers for the public resource and report pages.
const hub = (() => {
  const paths = {
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    copy: 'M9 9h12v12H9z M15 6V3H3v12h3',
    arrow: 'm9 6 6 6-6 6',
    expand: 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',
    external: 'M6 18 18 6M7 6h11v11',
    check: 'm5 12 4 4 10-10',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.2',
    alert: 'M12 8v5m0 3v.2M10 4 2 18q-1 2 2 2h16q3 0 2-2L14 4q-2-3-4 0Z',
    web: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
    desktop: 'M3 4h18v13H3z M8 21h8M12 17v4',
    android: 'M7 2h10a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 17 22H7a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 7 2M11 18h2',
    update: 'M20 9a8.5 8.5 0 1 0 0 6M20 4v5h-5',
    rules: 'M6 4v12a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 14c0-6 12-2 12-7M15 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
    package: 'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5',
    core: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3',
    geo: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    releases: 'M3 4h10l9 9-9 9-10-10zM8 9h.2'
  }
  const icon = key => themeIcon(paths[key]).replace('<svg ', '<svg class="line-icon" ')
  const toast = document.createElement('div')
  toast.className = 'hub-notice'
  toast.setAttribute('role','status')
  document.body.append(toast)
  let timer
  function notify(message) {
    clearTimeout(timer)
    // Modal dialogs sit above every element in the body, including fixed notices.
    const layer = document.querySelector('dialog[open]') || document.body
    if (toast.parentElement !== layer) layer.append(toast)
    toast.textContent = message
    timer = setTimeout(() => { toast.textContent = '' },3200)
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value)
      notify(t('已复制','Copied'))
    } catch {
      window.prompt(t('请复制以下内容','Copy this value'),value)
    }
  }
  function save(blob,name) {
    const link = document.createElement('a')
    if (!blob) throw new Error('Export unavailable')
    link.href = URL.createObjectURL(blob)
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href),30000)
  }
  return { icon, notify, copy, save }
})()

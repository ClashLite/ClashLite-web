const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const js = readFileSync(require.resolve('../js/site.js'), 'utf8')
const code = js.slice(js.indexOf('function noteItems('), js.indexOf('function packageSuffix('))
function notes(text, english = false) {
  const parse = runInNewContext(code + '\nnoteItems', {t:(a,b)=>english?b:a})
  return JSON.parse(JSON.stringify(parse(text)))
}

test('platform sections, compact numbering and a version can share one line', () => {
  assert.deepEqual(notes('[macos]:1.兼容 13.2 2.菜单\n[windows]：\n1. **窗口**：焦点'), [
    ['macOS','',true],['','兼容 13.2'],['','菜单'],['Windows','',true],['窗口','焦点']
  ])
  assert.deepEqual(notes('### [桌面端]:\n1. **Tray**: saved\n[Linux、Android]:ok\n[全平台]:all',true), [
    ['Desktop','',true],['Tray','saved'],['Linux, Android','',true],['','ok'],['All platforms','',true],['','all']
  ])
})
test('legacy changelogs retain their original rows', () => {
  assert.deepEqual(notes('## Heading\n- **安装**：说明\n|link|\n<!-- ignore -->\n普通文字'), [['安装','说明'],['','普通文字']])
})

test('per-device notes never overwrite a full archive or one another during GitHub outages', () => {
  const fallback = runInNewContext(js.slice(js.indexOf('function archivedNotes('), js.indexOf('async function loadRelease()'))+'\narchivedNotes')
  const rows = ['windows','macos','linux','windows','android'].map(platform=>({
    version:'1.0.0',platform,version_channel:['stable','beta'],notes:platform==='android'?'Mobile':'PC'
  }))
  rows.push({...rows[0],version:'1.1.0-alpha.2',version_channel:['beta']})
  assert.equal(fallback({'v1.0.0':'Full release'},rows)['v1.0.0'],'Full release')
  const result = fallback(null,rows)
  assert.deepEqual(Object.keys(result),['v1.0.0'])
  assert.deepEqual(notes(result['v1.0.0']),[['桌面端','',true],['','PC'],['Android','',true],['','Mobile']])
  assert.deepEqual(notes(fallback({},rows.slice(4))['v1.0.0']),[['Android','',true],['','Mobile']])
})

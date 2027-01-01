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
  const fallback = runInNewContext(js.slice(js.indexOf('function releaseTrack('), js.indexOf('async function loadRelease()'))+'\narchivedNotes')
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

test('a stable ARM64 fix wins over the previous release on GitHub and in the offline manifest', () => {
  const repo = 'https://github.com/ClashLite/Clash-Lite'
  const code = js.slice(js.indexOf('// Release data.'),js.indexOf('async function loadAndroid()'))
  const {androidPackage, manifestAndroid, archivedNotes} = runInNewContext(
    code + '\n;({androidPackage,manifestAndroid,archivedNotes})', {repo, document:{body:{hasAttribute:()=>true}}})
  const file = version => ({
    state:'uploaded',size:4096,digest:'sha256:'+'a'.repeat(64),
    browser_download_url:repo+'/releases/download/v'+version+'/ClashLite-'+version+'-android-arm64-v8a.apk'
  })
  const release = (version,prerelease=false) => ({tag_name:'v'+version,draft:false,prerelease,assets:[file(version)]})
  const row = (version,channels=['stable','beta']) => ({
    platform:'android',abis:['arm64-v8a'],version,version_channel:channels,notes:'Android fix',
    url:file(version).browser_download_url,sha256:'a'.repeat(64),size:4096
  })
  const fix = '0.6.3-fix', preview = '0.7.0-alpha.2'
  assert.equal(androidPackage([release('0.6.3'),release(preview,true),release(fix)]).version,fix)
  assert.equal(androidPackage([release(fix,true),release(preview),release('0.6.4-other')]),null)
  const rows = [row('0.6.3'),row(fix),row(preview,['beta'])]
  assert.equal(manifestAndroid(rows).version,fix)
  assert.deepEqual(notes(archivedNotes({},rows)['v'+fix]),[['Android','',true],['','Android fix']])
  assert.equal(manifestAndroid([row(preview),row('1.0.0-fix.2'),row('1.0.0-rc.1')]),null)
  assert.equal(manifestAndroid([{...row(fix),url:'https://example.invalid/download.apk'}]),null)
  assert.equal(manifestAndroid([{...row(fix),abis:['x86_64']}]),null)
  assert.equal(manifestAndroid([]),null)
})

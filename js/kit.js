// The master PNGs are already compressed. Assemble a ZIP (stored entries)
// on demand so the repository ships each image once and needs no build step.
const crcTable = Uint32Array.from({length:256}, (_,n) => {
  for (let i=0; i<8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0)
  return n
})
function crc32(bytes) {
  let crc = -1
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  return ~crc
}
function fields(...values) {
  const data = new DataView(new ArrayBuffer(values.reduce((sum,item) => sum + (Array.isArray(item) ? 4 : 2),0)))
  let pos = 0
  for (const value of values) {
    if (Array.isArray(value)) {
      data.setUint32(pos,value[0],true)
      pos += 4
    } else {
      data.setUint16(pos,value,true)
      pos += 2
    }
  }
  return data
}
export async function makeKit(files,progress) {
  let offset = 0, size = 0
  const records = [], directory = []
  const encoder = new TextEncoder()
  async function load([name,src]) {
    const response = await fetch(src)
    if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) throw new Error(src)
    const buffer = new Uint8Array(await response.arrayBuffer())
    if (!buffer.length) throw new Error(src)
    progress()
    return [encoder.encode('Clash-Lite/'+name),buffer]
  }
  const entries = []
  for (let i=0; i<files.length; i+=4) {
    entries.push(...await Promise.all(files.slice(i,i+4).map(load)))
  }
  for (const [name,bytes] of entries) {
    // UTF-8, STORE, fixed DOS timestamp (1980-01-01), no extra fields.
    const common = [20,0x800,0,0,33,[crc32(bytes)],[bytes.length],[bytes.length],name.length,0]
    const local = fields([0x04034b50],...common)
    const central = fields([0x02014b50],20,...common,0,0,0,[0],[offset])
    records.push(local,name,bytes)
    directory.push(central,name)
    offset += local.byteLength + name.length + bytes.length
    size += central.byteLength + name.length
  }
  const end = fields([0x06054b50],0,0,entries.length,entries.length,[size],[offset],0)
  return new Blob([...records,...directory,end],{type:'application/zip'})
}

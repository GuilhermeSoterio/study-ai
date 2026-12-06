// Empacota a extensão do Chrome (pasta extension/) em public/extension.zip.
// O zip fica servido pelo site: https://study-ai-snowy.vercel.app/extension.zip
//
//   npm run pack:extension
//
// Sem dependências: escreve o zip "na mão" com zlib (Node >= 22 para zlib.crc32).
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { deflateRawSync, crc32 } from 'node:zlib'

const SRC = 'extension'
const OUT = 'public/extension.zip'
const SKIP = new Set(['README.md', '.DS_Store'])

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return walk(p)
    return SKIP.has(name) ? [] : [p]
  })
}

// Data/hora em formato DOS. Data zerada vira "1601" no Windows e confunde o
// OneDrive/Explorer, então grava a data de modificação real de cada arquivo.
function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  return { time, date }
}

const files = walk(SRC).sort()
const locals = []
const centrals = []
let offset = 0

for (const path of files) {
  const name = Buffer.from(relative(SRC, path).replaceAll('\\', '/'))
  const data = readFileSync(path)
  const comp = deflateRawSync(data, { level: 9 })
  const crc  = crc32(data)
  const { time, date } = dosDateTime(statSync(path).mtime)

  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)          // versão p/ extrair
  local.writeUInt16LE(0x0800, 6)      // nomes em UTF-8
  local.writeUInt16LE(8, 8)           // deflate
  local.writeUInt16LE(time, 10)
  local.writeUInt16LE(date, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(comp.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)
  locals.push(local, name, comp)

  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0x0800, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(time, 12)
  central.writeUInt16LE(date, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(comp.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(name.length, 28)
  central.writeUInt32LE(offset, 42)
  centrals.push(central, name)

  offset += local.length + name.length + comp.length
}

const centralBuf = Buffer.concat(centrals)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(centralBuf.length, 12)
end.writeUInt32LE(offset, 16)

writeFileSync(OUT, Buffer.concat([...locals, centralBuf, end]))
const version = JSON.parse(readFileSync(join(SRC, 'manifest.json'), 'utf8')).version
console.log(`${OUT} · v${version} · ${files.length} arquivos: ${files.map(f => relative(SRC, f)).join(', ')}`)

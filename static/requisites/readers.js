const requisitesBase = () => new URL(window.REQUISITES_STATIC_BASE || '/static/requisites/', location.origin).href
const asset = file => new URL('v/' + file, requisitesBase()).href

function word(buffer) {
 let size = 0
 const files = fflate.unzipSync(new Uint8Array(buffer), {
  filter: entry => {
   if (!/^word\/(document|header\d+|footer\d+)\.xml$/.test(entry.name)) return false
   size += entry.originalSize
   if (size > 6000000) throw Error('Слишком много текста в документе. Загрузите отдельную карточку.')
   return true
  }
 })
 if (!files['word/document.xml']) throw Error('Не удалось открыть Word. Пересохраните файл в формате DOCX.')
 return Object.keys(files).sort().map(key => {
  const xml = new DOMParser().parseFromString(fflate.strFromU8(files[key]), 'application/xml')
  if (xml.querySelector('parsererror')) throw Error('Некорректный файл Word.')
  function walk(n, inCell) {
   if (n.localName === 't') return n.textContent
   if (['del', 'instrText'].includes(n.localName)) return ''
   if (n.localName === 'tab') return ' '
   if (n.localName === 'br' || n.localName === 'cr') return inCell ? ' ' : '\n'
   if (n.localName === 'tc') {
    const cellText = Array.from(n.children, c => walk(c, true)).join('').replace(/\s+/g, ' ').trim()
    return cellText + '\t'
   }
   if (n.localName === 'tr') {
    const rowText = Array.from(n.children, c => walk(c, false)).join('').replace(/\t+$/, '')
    return rowText + '\n'
   }
   const str = Array.from(n.children, c => walk(c, inCell)).join('')
   if (n.localName === 'p') return str + (inCell ? ' ' : '\n')
   return str
  }
  return walk(xml.documentElement, false)
 }).join('\n')
}

function preprocessCanvas(canvas, ctx) {
 try {
  const { width, height } = canvas
  if (!width || !height) return
  const img = ctx.getImageData(0, 0, width, height)
  const d = img.data
  const hist = new Uint32Array(256)
  const total = width * height
  for (let i = 0; i < d.length; i += 4) {
   const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])
   d[i] = d[i + 1] = d[i + 2] = lum
   hist[lum]++
  }
  // Auto-level contrast stretch (2nd to 98th percentile) for crisp OCR on photos & faint scans
  let low = 0, high = 255, acc = 0
  const lowCut = total * 0.02, highCut = total * 0.98
  for (let i = 0; i < 256; i++) {
   acc += hist[i]
   if (acc >= lowCut) { low = i; break }
  }
  acc = 0
  for (let i = 0; i < 256; i++) {
   acc += hist[i]
   if (acc >= highCut) { high = i; break }
  }
  const span = Math.max(1, high - low)
  if (span < 235) {
   const scale = 255 / span
   for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.round((d[i] - low) * scale)))
    d[i] = d[i + 1] = d[i + 2] = v
   }
  }
  ctx.putImageData(img, 0, 0)
 } catch {
  // Ignore if canvas cannot be read
 }
}

function extractPdfPageText(items) {
 const nodes = []
 for (const item of items) {
  const str = item.str
  if (!str || !str.trim()) continue
  const x = item.transform[4]
  const y = item.transform[5]
  const h = Math.max(6, Math.abs(item.height || item.transform[3] || 10))
  const w = Math.max(0, item.width || 0)
  nodes.push({ str, x, y, w, h })
 }
 if (!nodes.length) return ''
 // Group items into visual lines sorted top-to-bottom
 nodes.sort((a, b) => b.y - a.y || a.x - b.x)
 const lines = []
 for (const n of nodes) {
  let line = lines.find(l => Math.abs(n.y - l.y) <= Math.max(3.5, Math.min(l.h, n.h) * 0.55))
  if (!line) {
   line = { y: n.y, h: n.h, items: [] }
   lines.push(line)
  }
  line.items.push(n)
 }
 lines.sort((a, b) => b.y - a.y)
 return lines.map(line => {
  line.items.sort((a, b) => a.x - b.x)
  let out = ''
  let prevEnd = null
  for (const it of line.items) {
   if (prevEnd !== null) {
    const gap = it.x - prevEnd
    if (gap > Math.max(18, line.h * 1.8)) out += '\t'
    else if (gap > 1.5) out += ' '
   }
   out += it.str
   prevEnd = it.x + it.w
  }
  return out.trim()
 }).filter(Boolean).join('\n')
}

async function scan(canvas, status) {
 status('Загружаем модуль распознавания…')
 if (!window.Tesseract) await new Promise((ok, fail) => {
  const lib = document.createElement('script')
  lib.src = asset('tesseract.min.js')
  lib.onload = ok
  lib.onerror = () => fail(Error('Не удалось загрузить распознавание.'))
  document.head.append(lib)
 })
 let worker
 try {
  worker = await Tesseract.createWorker('rus+eng', 1, {
   workerPath: asset('worker.min.js'),
   workerBlobURL: false,
   corePath: asset('tesseract-core-lstm.wasm.js'),
   langPath: asset('').replace(/\/$/, ''),
   cacheMethod: 'none',
   errorHandler: () => {},
   logger: m => {
    if (m.status === 'recognizing text') status('Распознаём текст · ' + Math.round(m.progress * 100) + '%')
   }
  })
  await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
  return (await worker.recognize(canvas)).data.text
 } finally {
  if (worker) await worker.terminate()
 }
}

async function readFile(file, status) {
 if (file.size > 10 * 1024 * 1024) throw Error('Размер файла превышает 10 МБ.')
 const ext = file.name.split('.').pop().toLowerCase()
 if (ext === 'doc') throw Error('Откройте файл в Word и сохраните как DOCX или PDF.')
 if (!['docx', 'pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'txt'].includes(ext)) {
  throw Error('Выберите DOCX, PDF, JPG, PNG или TXT.')
 }
 status('Читаем документ…')
 if (ext === 'txt') return file.text()
 if (ext === 'docx') {
  const raw = word(await file.arrayBuffer())
  if (!raw.trim()) throw Error('В Word нет текста. Если внутри скан, сохраните его как PDF.')
  return raw
 }
 const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
 if (ext === 'pdf') {
  const lib = await import(asset('pdf.min.mjs'))
  lib.GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.mjs')
  const task = lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, useSystemFonts: true, stopAtErrors: true })
  try {
   const doc = await task.promise
   if (doc.numPages > 5) throw Error('Загрузите карточку длиной до 5 страниц.')
   const texts = []
   for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), items = (await page.getTextContent()).items
    let txt = extractPdfPageText(items)
    if (txt.replace(/\s/g, '').length < 24 || (!/\d{6}/.test(txt) && !/[а-я]{3}/i.test(txt))) {
     const v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(2600 / Math.max(v.width, v.height), 3) })
     canvas.width = viewport.width
     canvas.height = viewport.height
     ctx.fillStyle = 'white'
     ctx.fillRect(0, 0, canvas.width, canvas.height)
     await page.render({ canvasContext: ctx, viewport }).promise
     preprocessCanvas(canvas, ctx)
     txt = await scan(canvas, m => status('Стр. ' + i + ' · ' + m))
    }
    texts.push(txt)
   }
   return texts.join('\n')
  } finally {
   await task.destroy()
  }
 }
 const img = await createImageBitmap(file)
 const maxDim = Math.max(img.width, img.height)
 const s = maxDim < 1200 ? Math.min(2.5, 2000 / maxDim) : Math.min(2.0, 2600 / maxDim)
 canvas.width = Math.round(img.width * s)
 canvas.height = Math.round(img.height * s)
 ctx.fillStyle = 'white'
 ctx.fillRect(0, 0, canvas.width, canvas.height)
 ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
 img.close()
 preprocessCanvas(canvas, ctx)
 return scan(canvas, status)
}

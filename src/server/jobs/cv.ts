import { strFromU8, unzipSync } from 'fflate'

export const CV_LIMIT_BYTES = 3_000_000
export type CvKind = 'pdf' | 'docx' | 'txt'
/** The beginning of the file decides, not its name. */
export function kindOf(file: Uint8Array, name: string): CvKind | null {
  const start = String.fromCharCode(...file.subarray(0, 4))
  if (start === '%PDF') return 'pdf'
  if (start === 'PK\u0003\u0004') return /\.docx$/i.test(name) ? 'docx' : null
  return /\.txt$/i.test(name) ? 'txt' : null
}
export const MIME: Record<CvKind, string> = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain' }

const unescape = (text: string) => text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[name]!)
function readDocx(file: Uint8Array) {
  let total = 0
  // A small file may unpack into gigabytes; the text of a CV never does.
  const parts = unzipSync(file, { filter: entry => /^word\/(document|header\d*|footer\d*)\.xml$|^word\/_rels\/document\.xml\.rels$/.test(entry.name) && (total += entry.originalSize) < 5_000_000 })
  const read = (name: string) => (parts[name] ? strFromU8(parts[name]) : '')
  const words = (xml: string) => unescape(xml.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>|<\/w:p>/g, '\n').replace(/<[^<>]+>/g, ''))
  const links = [...read('word/_rels/document.xml.rels').matchAll(/Target="(https?:[^"]+)"/g)].map(match => unescape(match[1]!))
  const names = Object.keys(parts).filter(name => /header|footer/.test(name))
  return [...names.filter(name => name.includes('header')), 'word/document.xml', ...names.filter(name => name.includes('footer'))].map(name => words(read(name))).join('\n') + (links.length ? `\n${links.join('\n')}` : '')
}
async function readPdf(file: Uint8Array) {
  // Loaded on demand: it is large and needed once per CV.
  const { extractLinks, extractTextItems, getDocumentProxy } = await import('unpdf')
  const pdf = await getDocumentProxy(file)
  // The limit holds before reading: a small file may contain thousands of pages.
  const pageNumbers = { pages: Array.from({ length: Math.min(pdf.numPages, 15) }, (_, index) => index + 1) }
  const { items } = await extractTextItems(pdf, pageNumbers)
  // Pieces of text with the same height on the page are one line, read from left to right.
  const pages = items.map(page => {
    const lines: { y: number; parts: { x: number; end: number; text: string }[] }[] = []
    for (const item of page.slice(0, 4000)) {
      if (!item.str.trim()) continue
      let line = lines.find(entry => Math.abs(entry.y - item.y) < Math.max(2, item.height * 0.4))
      if (!line) lines.push(line = { y: item.y, parts: [] })
      line.parts.push({ x: item.x, end: item.x + item.width, text: item.str })
    }
    return lines.sort((a, b) => b.y - a.y).map(line => line.parts.sort((a, b) => a.x - b.x).reduce((text, part, index, all) => text + (index && part.x - all[index - 1]!.end > 1 ? (part.x - all[index - 1]!.end > 12 ? '   ' : ' ') : '') + part.text, '')).join('\n')
  })
  const { links } = await extractLinks(pdf, pageNumbers)
  return [...pages, ...new Set(links.flat())].join('\n')
}
export async function readCv(file: Uint8Array, kind: CvKind): Promise<string> {
  const text = kind === 'pdf' ? await readPdf(file) : kind === 'docx' ? readDocx(file) : new TextDecoder().decode(file)
  // Long gaps carry no meaning and make the search for dates and names slow.
  return text.slice(0, 200_000).replaceAll('\0', '').replace(/[^\S\n]{4,}/g, '   ').split('\n').map(line => line.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 60_000)
}

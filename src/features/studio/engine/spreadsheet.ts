import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { readSheet, type SheetData } from 'read-excel-file/browser'
import { parseCsv, importLimits, questionCsvTemplate } from './import'

const spreadsheetType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const sheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const officeRelationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRelationship = 'http://schemas.openxmlformats.org/package/2006/relationships'
const typesNamespace = 'http://schemas.openxmlformats.org/package/2006/content-types'
const expandedLimit = 2_000_000

function columnNumber(letters: string) {
  return Array.from(letters).reduce((column, letter) => column * 26 + letter.charCodeAt(0) - 64, 0)
}

function validateSheet(xml: XMLDocument) {
  for (const element of xml.getElementsByTagNameNS('*', '*')) {
    const key = element.localName
    if (key === 'f') {
      const cell = element.parentElement?.getAttribute('r') ?? ''
      throw new Error(`Remove the formula in cell ${cell || 'in the worksheet'} and import again. Use values only.`)
    }
    if (key === 'row' && Number(element.getAttribute('r')) > importLimits.rows + 1) {
      throw new Error(`Keep the sheet to ${importLimits.rows} question rows plus a header.`)
    }
    const ref = key === 'c' ? element.getAttribute('r') : key === 'dimension' || key === 'mergeCell' ? element.getAttribute('ref') : null
    for (const address of ref?.split(':') ?? []) {
      const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(address)
      if (!match || columnNumber(match[1]) > importLimits.columns || Number(match[2]) > importLimits.rows + 1) {
        throw new Error(`The worksheet range exceeds ${importLimits.columns} columns or ${importLimits.rows} question rows.`)
      }
    }
  }
}

const headerAliases: Record<string, string> = {
  question_text: 'question', correct_answer: 'correct', answer: 'correct', course: 'language', stable_id: 'id',
}

/** Normalizes a bounded, values-only workbook into the existing CSV import pipeline. */
export async function spreadsheetToCsv(input: ArrayBuffer | Uint8Array) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.byteLength > importLimits.bytes) throw new Error('The spreadsheet exceeds 512 KB.')
  let expanded = 0
  const names = new Set<string>()
  let workbook: Record<string, Uint8Array>
  try {
    workbook = unzipSync(bytes, { filter: entry => {
      expanded += Math.max(entry.originalSize, entry.compression === 0 ? entry.size : 0)
      if (expanded > expandedLimit || names.size >= 64 || names.has(entry.name)) throw new Error()
      names.add(entry.name)
      return true
    } })
  } catch { throw new Error('The spreadsheet is damaged or too large when opened. Save a smaller .xlsx file and try again.') }
  const parser = new DOMParser()
  let sheets = 0
  for (const [path, value] of Object.entries(workbook)) {
    if (!/^[\w./[\]-]+$/.test(path) || path.split('/').includes('..') || /externalLinks|vbaProject|embeddings/i.test(path)) {
      throw new Error('Use a spreadsheet without external links, macros or embedded files.')
    }
    if (!/\.(xml|rels)$/i.test(path)) continue
    const source = strFromU8(value)
    if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('This spreadsheet contains unsupported XML declarations.')
    const xml = parser.parseFromString(source, 'application/xml')
    if (xml.getElementsByTagName('parsererror').length) throw new Error('The spreadsheet contains an unreadable worksheet.')
    if (xml.documentElement.localName === 'worksheet') { sheets++; validateSheet(xml) }
  }
  if (sheets !== 1) throw new Error('Use one worksheet containing your questions.')
  let rows: SheetData
  try { rows = await readSheet(zipSync(workbook, { level: 0 }), { trim: false, worker: false }) }
  catch { throw new Error('Could not read the workbook. Use the Kidquill spreadsheet template.') }
  if (!rows.length || rows.length > importLimits.rows + 1 || rows.some(row => row.length > importLimits.columns)) {
    throw new Error('The worksheet is empty or exceeds the import limits.')
  }
  return rows.map((row, index) => row.map(cell => {
    let value = String(cell ?? '')
    if (index === 0) {
      const key = value.trim().toLowerCase().replace(/\s+/g, '_')
      if (Object.hasOwn(headerAliases, key)) value = headerAliases[key]
    }
    return `"${value.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
}

export function questionSpreadsheetTemplate() {
  const rows = parseCsv(questionCsvTemplate).rows
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const sheet = rows.map((row, index) => `<row r="${index + 1}">${row.map((value, column) =>
    `<c r="${String.fromCharCode(65 + column)}${index + 1}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`
  ).join('')}</row>`).join('')
  const content = {
    '[Content_Types].xml': `<Types xmlns="${typesNamespace}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageRelationship}"><Relationship Id="rId1" Type="${officeRelationship}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNamespace}" xmlns:r="${officeRelationship}"><sheets><sheet name="Questions" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationship}"><Relationship Id="rId1" Type="${officeRelationship}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheetNamespace}"><sheetData>${sheet}</sheetData></worksheet>`,
  }
  const bytes = zipSync(Object.fromEntries(Object.entries(content).map(([path, xml]) => [path, strToU8(xml)])))
  return new Blob([new Uint8Array(bytes)], { type: spreadsheetType })
}

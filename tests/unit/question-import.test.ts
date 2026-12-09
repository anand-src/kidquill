import { expect, it } from 'vitest'
import { bundledCatalog } from '../../src/features/studio/engine/catalog'
import { parseImport } from '../../src/features/studio/engine/content'
import { csvCell, parseCsv, parseQuestionCsv, questionCsvTemplate, questionJsonTemplate } from '../../src/features/studio/engine/import'

it('accepts the shipped templates, rejects duplicate rows and quotes formula prefixes on export', async () => {
  const catalog = await bundledCatalog()
  expect(parseImport(questionJsonTemplate, catalog).items[0].errors).toEqual([])
  const valid = parseQuestionCsv(questionCsvTemplate, catalog)
  expect(valid.rows[0]).toMatchObject({ disposition: 'addition', errors: [] })
  const row = questionCsvTemplate.split('\r\n')[1]
  expect(parseQuestionCsv(`${questionCsvTemplate}\r\n${row}`, catalog).rows[1].errors).toContain('This ID appears more than once in the file.')
  expect(parseQuestionCsv(questionCsvTemplate.replace(',a,The int', ',z,The int'), catalog).rows[0].errors).not.toEqual([])
  expect(parseCsv('x,y\r\n"a\r\nb","a ""quote"""').rows).toEqual([['x','y'],['a\r\nb','a "quote"']])
  expect(parseCsv('x,y\r\n"unclosed').error).toMatch(/unterminated/)
  expect(parseCsv('x,y\r\n"x"extra,y').error).toMatch(/malformed/)
  expect(csvCell(' \t=1+2')).toBe("' \t=1+2")
})

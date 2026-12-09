import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { questions } from '../../src/data/questions/c'
import { supplementalQuestions } from '../../src/data/questions/supplemental'
import { lessons } from '../../src/features/learn/content/c'

const cc = process.env.CC ?? 'gcc'
const available = spawnSync(cc, ['--version']).status === 0
it.skipIf(!available)('compiles and executes every C output question under C17', () => {
  const root = mkdtempSync(join(process.env.OPENCODE_SESSION_ID && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir(), 'codequiz-c-'))
  try {
    const output = [...questions, ...supplementalQuestions].filter(q => q.type === 'output')
    const functions = output.map((q, index) => {
      const code = q.code!
      const [prefix, body] = code.includes('/* Inside main */') ? code.split('/* Inside main */') : ['', code]
      return `${prefix}\nstatic void q${index}(void) {\n${body}\n}`
    })
    const calls = output.map((_, index) => `q${index}(); puts("\\n---END---");`).join('\n')
    const file = join(root, 'output.c')
    const exe = join(root, 'output.exe')
    writeFileSync(file, `#include <stdio.h>\n#include <string.h>\n${functions.join('\n')}\nint main(void) {\n${calls}\nreturn 0;\n}`)
    execFileSync(cc, ['-std=c17', '-pedantic-errors', '-O2', '-Werror=format', '-Werror=array-bounds',
      '-Werror=uninitialized', '-Werror=sequence-point', file, '-o', exe], { timeout: 30_000 })
    // Allow for scanning of a newly built executable on Windows while keeping execution bounded.
    const launchLimit = process.platform === 'win32' ? 45_000 : 15_000
    const printed = execFileSync(exe, [], { encoding: 'utf8', timeout: launchLimit, maxBuffer: 64 * 1024 }).replaceAll('\r\n', '\n').split('\n---END---\n')
    expect(printed).toHaveLength(output.length + 1)
    for (const [index, q] of output.entries()) {
      const answer = q.options.find(o => q.correctOptionIds.includes(o.id))!.text
      expect(printed[index], q.id).toBe(q.id === 'c-io-newline' ? 'A\nB' : q.id === 'c-conditions-zero' ? `${answer}\n` : answer)
      if (q.id === 'c-io-newline') expect(answer).toBe('A and B on separate lines')
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
}, 85_000)

it.skipIf(!available)('compiles and executes every worked lesson example under C17', () => {
  const root = mkdtempSync(join(process.env.OPENCODE_SESSION_ID && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir(), 'kidquill-lessons-'))
  try {
    const examples = Object.entries(lessons)
    const sources = examples.map(([, lesson], index) => `#define main lesson_${index}\n${lesson.example}\n#undef main`)
    const calls = examples.map((_, index) => `if (lesson_${index}() != 0) return 1;\nputs("---END---");`)
    const file = join(root, 'examples.c')
    const exe = join(root, 'examples.exe')
    writeFileSync(file, `${sources.join('\n')}\nint main(void) {\n${calls.join('\n')}\nreturn 0;\n}`)
    execFileSync(cc, ['-std=c17', '-pedantic-errors', '-O2', '-Wall', '-Wextra', '-Werror', file, '-o', exe], { timeout: 30_000 })
    const input = examples.map(([, lesson]) => lesson.input ?? '').join('')
    const output = execFileSync(exe, [], { input, encoding: 'utf8', timeout: 45_000, maxBuffer: 64 * 1024 }).replaceAll('\r\n', '\n')
    expect(output.split('---END---\n')).toEqual([...examples.map(([, lesson]) => lesson.output), ''])
  } finally { rmSync(root, { recursive: true, force: true }) }
}, 85_000)

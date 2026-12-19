import type { Language } from './curriculum'
import type { Question } from './schema'
// Only the catalogue belongs on Home. The bank test checks this projection
// against the source data so title, order and counts cannot silently drift.
const units = [
  ['Printing values', 'Read a print statement and predict its output.'],
  ['Variables and assignment', 'Track a value as statements change it.'],
  ['Integer arithmetic', 'Calculate with whole numbers.'],
  ['Conversions and decimal numbers', 'Distinguish integer arithmetic from decimal arithmetic.'],
  ['Joining text and numbers', 'Decide whether plus adds or joins.'],
  ['Comparisons', 'Test equality and ordering.'],
  ['Boolean logic', 'Combine conditions with AND, OR and NOT.'],
  ['If and else', 'Follow one branch at a time.'],
  ['Switch statements', 'Match a case and follow the break.'],
  ['For loops', 'Trace initialization, condition and update.'],
  ['While and do while', 'Find the final value when a loop stops.'],
  ['Break and continue', 'Identify skipped iterations and early exits.'],
  ['Nested loops', 'Count how often an inner statement runs.'],
  ['Characters and codes', 'Read characters and their numeric values.'],
  ['String methods', 'Use length, character positions and case conversion.'],
  ['Comparing and slicing text', 'Check text content and extract ranges.'],
  ['Arrays and indices', 'Read and change elements by position.'],
  ['Traversing arrays', 'Accumulate and filter values with a loop.'],
  ['Two-dimensional arrays', 'Read a row first and then a column.'],
  ['Math library', 'Use standard numeric methods.'],
  ['Methods and returns', 'Substitute arguments and follow a return value.'],
  ['Object fields', 'Track separate instances and shared references.'],
  ['Constructors', 'Initialize an object with a parameter.'],
  ['ArrayList basics', 'Update a list and track shifting positions.'],
  ['Handling exceptions', 'Trace try, catch and finally.'],
]
const pad = (n:number) => String(n+1).padStart(2,'0')
export const javaCourse: Language = {
  id:'java', name:'Java Programming', mark:'J',
  description:'Learn Java from printing your first value to objects and exception handling.',
  topics:units.map(([title,description],i)=>({id:'java-unit-'+pad(i), title,description,level:i+1,questionCount:400})),
  async load() {
    const { javaQuestions } = await import('./java-questions')
    return bank ??= javaCourse.topics.flatMap((_,i)=>Array.from({length:40},(_,n)=>javaQuestions(i,n)).flat())
  },
}
let bank: Question[] | undefined

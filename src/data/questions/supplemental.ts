import { questionSchema, type Question } from '../schema'

type Item = [id: string, concept: string, prompt: string, options: string[], explanation: string, code?: string]
const structures: Item[] = [
  ['definition', 'aggregate-types', 'Why use a structure for a parcel record?', ['To group fields of different types in one record', 'To require every field to have the same type', 'To open a file when the record is created'], 'A structure groups named members that may have different types.'],
  ['member', 'aggregate-types', 'Which expression reads the shelf member of a Parcel object named item?', ['item.shelf', 'item->shelf', 'Parcel.shelf'], 'Use the dot operator when the expression on the left is a structure object.'],
  ['initializer', 'aggregate-types', 'What number is printed?', ['4', '9', '0'], 'The first initializer sets shelf to 4. The second sets count to 9.', 'struct Parcel { int shelf; int count; };\nstruct Parcel item = {4, 9};\nprintf("%d", item.shelf);'],
  ['tag', 'aggregate-types', 'After declaring struct Parcel, which declaration creates one object without using typedef?', ['struct Parcel item;', 'Parcel item;', 'struct item Parcel;'], 'Without a typedef, refer to a tagged structure type with struct followed by its tag.'],
  ['member-update', 'aggregate-types', 'How do you change just the count in the structure object item to 8?', ['item.count = 8;', 'item = 8;', 'count.item = 8;'], 'A member expression can name a writable member of a modifiable structure object.'],
  ['copy', 'structure-copies', 'When two objects have the same structure type, what does second = first do?', ['Copies the member values into second', 'Makes second another name for first', 'Allocates a new object and stores its address in second'], 'Structure assignment copies values. The two objects remain separate.'],
  ['pointer-member', 'structure-pointers', 'What is printed after the update?', ['12', '4', '16'], 'ptr points to item, so ptr->count names the same member as item.count.', 'struct Parcel { int count; };\nstruct Parcel item = {4};\nstruct Parcel *ptr = &item;\nptr->count = 12;\nprintf("%d", item.count);'],
  ['designated', 'aggregate-types', 'When struct Parcel item = {.count = 4}; omits its int shelf member, what value does shelf have?', ['0', '4', 'An indeterminate value'], 'An omitted arithmetic member in a partially initialized structure is initialized to zero.'],
  ['array-member', 'aggregate-types', 'Which expression accesses the second element of the bins array member in item?', ['item.bins[1]', 'item[1].bins', 'item.bins[2]'], 'Select the member with dot, then use a zero-based array index.'],
  ['parameter', 'structure-copies', 'If a function takes a parcel by value, what happens when it assigns to its parameter’s shelf?', ['Only the parameter’s copy changes', 'The caller’s shelf changes as well', 'Every object with that structure tag changes'], 'A structure parameter declared without a pointer receives a copy, just like a scalar value parameter.'],
]
const files: Item[] = [
  ['read-mode', 'file-streams', 'Which fopen mode opens an existing file for reading without modifying it?', ['"r"', '"w"', '"a"'], 'Mode "r" opens for reading and fails if the file cannot be opened. "w" truncates or creates, and "a" appends or creates.'],
  ['open-check', 'stream-errors', 'What should you check before using the result of fopen?', ['Whether the result is NULL', 'Whether the first character is a newline', 'Whether the filename includes a dot'], 'An open failure returns NULL. Do not pass that value to stream operations.'],
  ['close', 'file-streams', 'After successfully opening a file, which function releases that stream when finished?', ['fclose', 'free', 'clearerr'], 'Use fclose for the stream; it also attempts to flush buffered output.'],
  ['format-stream', 'file-streams', 'How do you format the integer count into the open output stream log?', ['fprintf(log, "%d", count);', 'printf(log, "%d", count);', 'fputs(log, "%d", count);'], 'fprintf takes the destination stream before its format string.'],
  ['append-mode', 'file-streams', 'Which mode directs writes to the end of a file while preserving previous contents?', ['"a"', '"w"', '"r"'], 'Append mode preserves existing contents and sends writes to the end.'],
  ['line-read', 'file-streams', 'Which loop condition uses line only after a successful read from file?', ['fgets(line, sizeof line, file) != NULL', '!feof(file)', 'file != NULL'], 'Test the read operation itself. A non-null stream does not promise another line, and feof is set after an end-of-file read.'],
  ['error-status', 'stream-errors', 'A line read returned NULL. Which check tells you whether the stream’s error indicator is set?', ['ferror(file)', 'feof(file)', 'fclose(file)'], 'ferror checks the error indicator. feof separately checks the end-of-file indicator.'],
  ['close-failure', 'stream-errors', 'Why check the result of fclose after writing?', ['Buffered output can fail during close', 'A successful close rewinds the open stream', 'fclose returns the number of bytes written'], 'A write can be buffered, so closing can expose an output error. fclose reports failure with EOF.'],
  ['readback', 'file-streams', 'What does this program fragment print if the temporary file operations succeed?', ['m', 'n', 'mn'], 'The seek puts the position back at the beginning before reading the first byte.', 'FILE *file = tmpfile();\nif (file == NULL) return;\nif (fputs("mn", file) >= 0 && fseek(file, 0, SEEK_SET) == 0) {\n    int ch = fgetc(file);\n    if (ch != EOF) printf("%c", ch);\n}\nfclose(file);'],
  ['portable-record', 'file-streams', 'Which approach makes a small file of parcel records portable across different C implementations?', ['Write fields explicitly in a documented text format', 'Write raw structure bytes and assume identical padding and integer representation', 'Store the addresses of the fields'], 'A documented format specifies the fields and delimiters. Raw structures can have different padding and representations, and addresses are only meaningful within their originating program.'],
]

function build(items: Item[], topic: string, level: number): Question[] {
  return items.map(([id, concept, question, labels, explanation, code], index) => questionSchema.parse({
    id: `c-${topic}-${id}`, language: 'c', topic, level,
    difficulty: index < 5 ? 'beginner' : 'intermediate',
    type: code ? 'output' : 'single_choice', question, code: code ?? null,
    options: labels.map((text, option) => ({ text, id: String.fromCharCode(97 + option) })),
    correctOptionIds: ['a'], explanation, tags: [topic, concept], version: 1,
    ...(index >= 5 ? { practice: true } : {}),
  }))
}

export const supplementalQuestions = [...build(structures, 'structures', 11), ...build(files, 'files', 12)]

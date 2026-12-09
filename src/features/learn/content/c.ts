import type { LessonId } from '../../../data/lesson-index'

export interface Lesson {
  definition: string
  objectives: { id: string; text: string }[]
  explanation: string
  syntax: string
  example: string
  input?: string
  output: string
  mistakes: string[]
  takeaway: string
  questions: string[]
  references: [title: string, page: string][]
}

export const lessons: Record<LessonId, Lesson> = {
  'program-structure': {
    definition: 'A C program is source text that a compiler translates and a linker helps turn into an executable.',
    objectives: [{ id: 'entry', text: 'Locate the entry point and identify its return value.' }, { id: 'statements', text: 'Distinguish a header, a function body, and a statement.' }],
    explanation: 'In a hosted program, the runtime calls main. Braces group its body; statements inside run in order unless control flow changes that order. Include a header to make declarations such as puts available to the compiler.',
    syntax: '#include <stdio.h>\n\nint main(void) {\n    /* statements */\n    return 0;\n}',
    example: String.raw`#include <stdio.h>

int main(void) {
    puts("Observatory open");
    return 0;
}`,
    output: 'Observatory open\n',
    mistakes: ['Omitting the semicolon after a call or return statement.', 'Assuming execution starts in the first function written in the file.'],
    takeaway: 'Start with a valid main, include declarations you use, and return zero to indicate success.',
    questions: ['c-fundamentals-entry', 'c-fundamentals-semicolon', 'c-fundamentals-tools'],
    references: [['C introduction', 'c_intro.php'], ['C syntax', 'c_syntax.php']],
  },
  'output-comments': {
    definition: 'Output sends text to a stream. Comments document the source without performing any action.',
    objectives: [{ id: 'print', text: 'Print a value with a matching format specifier.' }, { id: 'lines', text: 'Explain how newlines and comments affect output.' }],
    explanation: 'printf replaces placeholders with formatted values. Use \\n to end a line or puts to print a string followed by a newline. Comments explain why the code exists; their words never appear in the output unless you also print them.',
    syntax: 'printf("Label: %d\\n", value);\n// This comment does not print.',
    example: String.raw`#include <stdio.h>

int main(void) {
    /* Count the trays, not the individual seedlings. */
    printf("Trays: %d\n", 6);
    puts("Watering complete");
    return 0;
}`,
    output: 'Trays: 6\nWatering complete\n',
    mistakes: ['Expecting printf to add a newline by itself.', 'Using %d for an argument that is not an int.'],
    takeaway: 'Choose the output function and format first; add comments for the reader.',
    questions: ['c-fundamentals-comments', 'c-fundamentals-hello', 'c-io-newline'],
    references: [['C output', 'c_output.php'], ['C comments', 'c_comments.php'], ['C newlines', 'c_newline.php']],
  },
  'variables-types': {
    definition: 'A variable names an object. Its type tells C how the stored value can be represented and used.',
    objectives: [{ id: 'choose-type', text: 'Choose a suitable type for whole numbers, decimals, and characters.' }, { id: 'initialization', text: 'Initialize an object before reading it and distinguish assignment from initialization.' }],
    explanation: 'Initialize with a value in the declaration, then assign later if the object should change. Use int for small whole counts, double for fractional measurements, and char for a single character. Type sizes and ranges are not identical on every platform.',
    syntax: 'int count = 4;\ndouble length = 2.5;\nchar section = \'B\';',
    example: String.raw`#include <stdio.h>

int main(void) {
    int tickets = 4;
    double fee = 2.50;
    char zone = 'B';
    tickets = tickets + 1;
    printf("%c: %d tickets, %.2f each\n", zone, tickets, fee);
    return 0;
}`,
    output: 'B: 5 tickets, 2.50 each\n',
    mistakes: ['Reading an uninitialized local object.', 'Using "B", a string literal, when you mean the character constant \'B\'.'],
    takeaway: 'Name, type, and initialize each value deliberately.',
    questions: ['c-variables-int', 'c-variables-literal', 'c-variables-assign', 'c-variables-float'],
    references: [['C variables', 'c_variables.php'], ['C data types', 'c_data_types.php']],
  },
  'conversions-constants': {
    definition: 'Conversion changes a value’s type. A const-qualified object may not be modified through its declared name.',
    objectives: [{ id: 'cast-first', text: 'Place a cast before integer division when a fractional result is needed.' }, { id: 'const', text: 'Use const for a value that should not be reassigned.' }],
    explanation: 'When both operands are integers, division truncates toward zero. Convert an operand before dividing to perform floating-point arithmetic. A cast after division cannot recover the discarded fraction.',
    syntax: 'const int portions = 4;\ndouble share = (double)total / portions;',
    example: String.raw`#include <stdio.h>

int main(void) {
    const int people = 4;
    int slices = 11;
    printf("Whole slices: %d\n", slices / people);
    printf("Fair share: %.2f\n", (double)slices / people);
    return 0;
}`,
    output: 'Whole slices: 2\nFair share: 2.75\n',
    mistakes: ['Casting only the already-truncated result.', 'Treating const as permission to modify through a different pointer.'],
    takeaway: 'Make a conversion at the point where it must influence the calculation.',
    questions: ['c-variables-const', 'c-operators-div'],
    references: [['C type conversion', 'c_type_conversion.php'], ['C constants', 'c_constants.php']],
  },
  'operators-booleans': {
    definition: 'Operators combine values. A condition treats zero as false and nonzero as true.',
    objectives: [{ id: 'compare', text: 'Distinguish assignment, equality, and remainder.' }, { id: 'combine', text: 'Combine conditions and recognize short-circuit evaluation.' }],
    explanation: 'Use == to test equality and = to assign. Parentheses express how operations should group. In C17, <stdbool.h> provides bool, true, and false. The right side of && is evaluated only when its left side is true.',
    syntax: 'bool allowed = active && (count < limit);',
    example: String.raw`#include <stdio.h>
#include <stdbool.h>

int main(void) {
    int batteries = 12;
    int per_kit = 4;
    bool exact = per_kit != 0 && batteries % per_kit == 0;
    printf("Exact kits: %s\n", exact ? "yes" : "no");
    return 0;
}`,
    output: 'Exact kits: yes\n',
    mistakes: ['Accidentally assigning in a condition.', 'Replacing logical && with bitwise &, which does not short-circuit.'],
    takeaway: 'Use the appropriate operator and group conditions for readability.',
    questions: ['c-operators-rem', 'c-operators-equal', 'c-operators-precedence', 'c-operators-logic'],
    references: [['C operators', 'c_operators.php'], ['C booleans', 'c_booleans.php']],
  },
  'input-output': {
    definition: 'Standard input supplies data. Standard output carries results.',
    objectives: [{ id: 'check-input', text: 'Check whether a line was read before using it.' }, { id: 'formatted-input', text: 'Explain what a successful formatted assignment returns.' }],
    explanation: 'fgets reads at most one fewer character than the supplied capacity and terminates a successful read with a null character. The if in the example runs its recovery block only when the read returns NULL. A line may include its newline or may be incomplete if the buffer fills. Formatted input is different: scanf returns the number of successful assignments. Never assume a failed read initialized an output variable.',
    syntax: 'if (fgets(line, sizeof line, stdin) != NULL) {\n    fputs(line, stdout);\n}',
    example: String.raw`#include <stdio.h>

int main(void) {
    char label[24];
    if (fgets(label, sizeof label, stdin) == NULL) {
        puts("No label");
        return 1;
    }
    printf("Checked in: %s", label);
    return 0;
}`,
    input: 'Parcel 7\n',
    output: 'Checked in: Parcel 7\n',
    mistakes: ['Using a line buffer after fgets reports failure.', 'Assuming a successful fgets always includes a newline.'],
    takeaway: 'Check the input result before trusting the value it was meant to produce.',
    questions: ['c-io-header', 'c-io-read', 'c-io-return', 'c-io-percent'],
    references: [['C user input', 'c_user_input.php'], ['fgets reference', 'ref_stdio_fgets.php']],
  },
  conditionals: {
    definition: 'A conditional chooses which statements run based on a test.',
    objectives: [{ id: 'branches', text: 'Trace an if / else if / else chain in order.' }, { id: 'cases', text: 'Identify when a switch case falls through.' }],
    explanation: 'An if chain runs the first branch whose condition is true, or the final else if none match. Use switch when an integer expression selects among constant cases. Add break when a case should stop before the next label.',
    syntax: 'if (test) {\n    /* first branch */\n} else {\n    /* fallback */\n}',
    example: String.raw`#include <stdio.h>

int main(void) {
    int seats = 2;
    if (seats == 0) {
        puts("Sold out");
    } else if (seats < 4) {
        puts("Nearly full");
    } else {
        puts("Open seating");
    }
    return 0;
}`,
    output: 'Nearly full\n',
    mistakes: ['Placing a broad condition before a narrower one it would consume.', 'Forgetting a break in an independent switch case.'],
    takeaway: 'Test boundary values and read the branches in execution order.',
    questions: ['c-conditions-zero', 'c-conditions-else', 'c-conditions-break', 'c-conditions-default'],
    references: [['C if and else', 'c_conditions.php'], ['C switch', 'c_switch.php']],
  },
  loops: {
    definition: 'A loop repeats work while its control rules allow another iteration.',
    objectives: [{ id: 'trace', text: 'Trace a loop’s start, stop condition and update.' }, { id: 'control', text: 'Distinguish while, do-while, break, and continue.' }],
    explanation: 'Use for when a counter expresses the iteration clearly. While tests before the body; do-while tests after it. Break exits the current loop. Continue skips the rest of the iteration, including any update manually placed later in a while body.',
    syntax: 'for (int i = 0; i < count; ++i) {\n    /* work for index i */\n}',
    example: String.raw`#include <stdio.h>

int main(void) {
    int steps = 0;
    for (int row = 1; row <= 4; ++row) {
        steps += row;
    }
    printf("Steps: %d\n", steps);
    return 0;
}`,
    output: 'Steps: 10\n',
    mistakes: ['Counting the last iteration twice by mixing < and <=.', 'Forgetting to update the condition variable in a while loop.'],
    takeaway: 'Trace the first and last iteration before relying on the loop.',
    questions: ['c-loops-for', 'c-loops-do', 'c-loops-continue', 'c-loops-count'],
    references: [['C for loops', 'c_for_loop.php'], ['C while loops', 'c_while_loop.php']],
  },
  arrays: {
    definition: 'An array stores a fixed number of elements of one type in index order.',
    objectives: [{ id: 'bounds', text: 'Identify valid zero-based indexes.' }, { id: 'count', text: 'Find an array’s element count where its full type is known.' }],
    explanation: 'The first index is zero and the last is one less than the count. C does not generally check array bounds for you. Dividing sizeof the array by sizeof its first element gives the count in the scope where the expression still has array type.',
    syntax: 'int readings[] = {9, 12, 6};\nsize_t count = sizeof readings / sizeof readings[0];',
    example: String.raw`#include <stdio.h>

int main(void) {
    int readings[] = {9, 12, 6};
    size_t count = sizeof readings / sizeof readings[0];
    int total = 0;
    for (size_t i = 0; i < count; ++i) {
        total += readings[i];
    }
    printf("%zu readings total %d\n", count, total);
    return 0;
}`,
    output: '3 readings total 27\n',
    mistakes: ['Reading at index count, one element past the end.', 'Using the sizeof formula on a pointer parameter as if it were an array.'],
    takeaway: 'Keep the element count alongside the data whenever you pass it to another function.',
    questions: ['c-arrays-index', 'c-arrays-bounds', 'c-arrays-size', 'c-arrays-partial'],
    references: [['C arrays', 'c_arrays.php'], ['C array size', 'c_arrays_size.php']],
  },
  strings: {
    definition: 'A C string is a sequence of characters ending at the first null character, \\0.',
    objectives: [{ id: 'terminator', text: 'Reserve space for the null terminator.' }, { id: 'compare', text: 'Distinguish string content equality from address equality.' }],
    explanation: 'A writable array initialized from a string literal includes the terminator when its size is inferred. strlen counts bytes before the terminator, while sizeof an array measures its full storage. strcmp compares string contents and returns zero for equality.',
    syntax: 'char name[] = "Oak";\nsize_t length = strlen(name);',
    example: String.raw`#include <stdio.h>
#include <string.h>

int main(void) {
    char marker[] = "north";
    marker[0] = 'N';
    printf("%s has %zu letters\n", marker, strlen(marker));
    if (strcmp(marker, "North") == 0) {
        puts("Route matches");
    }
    return 0;
}`,
    output: 'North has 5 letters\nRoute matches\n',
    mistakes: ['Overwriting the only terminator.', 'Using == to compare text stored at different addresses.'],
    takeaway: 'Keep capacity, content length, and terminator separate in your reasoning.',
    questions: ['c-strings-terminator', 'c-strings-length', 'c-strings-literal', 'c-strings-compare'],
    references: [['C strings', 'c_strings.php'], ['C string functions', 'c_strings_functions.php']],
  },
  functions: {
    definition: 'A function names a reusable operation with a declared parameter list and return type.',
    objectives: [{ id: 'contract', text: 'Read a prototype and match arguments to parameters.' }, { id: 'scope', text: 'Explain what pass-by-value and local scope mean.' }],
    explanation: 'A prototype lets the compiler check calls before seeing a function body. A parameter receives a copy of its argument value. Return a result to the caller; changing the copy does not change the original object.',
    syntax: 'int add_labels(int boxes, int extras);\nint count = add_labels(4, 2);',
    example: String.raw`#include <stdio.h>

static int labels_needed(int boxes, int extras);

int main(void) {
    printf("Labels: %d\n", labels_needed(4, 2));
    return 0;
}

static int labels_needed(int boxes, int extras) {
    return boxes + extras;
}`,
    output: 'Labels: 6\n',
    mistakes: ['Declaring a different parameter type from the one in the definition.', 'Assuming a local parameter changes the caller’s variable.'],
    takeaway: 'Give a function a small job and let its signature describe the input and output.',
    questions: ['c-functions-prototype', 'c-functions-pass', 'c-functions-return', 'c-functions-local'],
    references: [['C functions', 'c_functions.php'], ['C function declarations', 'c_functions_decl.php'], ['C scope', 'c_scope.php']],
  },
  pointers: {
    definition: 'A pointer can hold the address of an object. Dereferencing a valid pointer accesses that object.',
    objectives: [{ id: 'address', text: 'Use & to take an address and * to access the pointed-to object.' }, { id: 'lifetime', text: 'Identify null, expired and one-past pointers that must not be dereferenced.' }],
    explanation: 'An int * can point at an int that is still alive. Updating through the pointer changes that same int. Pointer arithmetic within an array counts elements, not bytes; a one-past pointer can mark a boundary but cannot be dereferenced.',
    syntax: 'int count = 3;\nint *position = &count;\n*position = 4;',
    example: String.raw`#include <stdio.h>

static void add_guest(int *count) {
    if (count != NULL) {
        *count += 1;
    }
}

int main(void) {
    int guests = 3;
    add_guest(&guests);
    printf("Guests: %d\n", guests);
    return 0;
}`,
    output: 'Guests: 4\n',
    mistakes: ['Dereferencing an uninitialized, null, or dangling pointer.', 'Returning the address of an ordinary local variable after its lifetime ends.'],
    takeaway: 'Before dereferencing a pointer, know its target and whether that target is still valid.',
    questions: ['c-pointers-address', 'c-pointers-write', 'c-pointers-null', 'c-pointers-offset', 'c-pointers-lifetime'],
    references: [['C memory addresses', 'c_memory_address.php'], ['C pointers', 'c_pointers.php']],
  },
  'structures-files': {
    definition: 'A structure groups related fields. A file stream reads or writes data outside the program’s ordinary variables.',
    objectives: [{ id: 'members', text: 'Define a structure and access its members with a dot.' }, { id: 'streams', text: 'Check the open, write, and close steps for a file stream.' }],
    explanation: 'Use a struct when a record needs several types. Declare an object with struct followed by the tag. Initializers follow declaration order unless you name a member with .member = value; omitted integer members are then zero. Use item.shelf for the object or ptr->shelf for a valid pointer to it. A structure assignment or value parameter copies the members, so editing the copy leaves the original alone. For an array member, item.bins[1] selects its second element.\n\nUse fopen with "r" to read, "w" to create or truncate, or "a" to append. Check for NULL before using the stream. fprintf formats text into the stream; check fclose after writing because buffered output can fail during close. When reading lines, test fgets directly and use ferror to distinguish a read error from end of file. After writing to an update stream, reposition with a successful fseek before reading back. Serialize fields explicitly for portability. The example uses a temporary stream so it does not overwrite a named file.',
    syntax: 'struct Parcel { int shelf; char zone; };\nstruct Parcel item = {2, \'Q\'};\nFILE *log = tmpfile();',
    example: String.raw`#include <stdio.h>

struct Parcel { int shelf; char zone; };

int main(void) {
    struct Parcel item = {2, 'Q'};
    FILE *log = tmpfile();
    if (log == NULL) {
        return 1;
    }
    int written = fprintf(log, "%c%d", item.zone, item.shelf);
    int closed = fclose(log);
    if (written < 0 || closed != 0) {
        return 1;
    }
    printf("Logged shelf %c%d\n", item.zone, item.shelf);
    return 0;
}`,
    output: 'Logged shelf Q2\n',
    mistakes: ['Using a file pointer after an open failure or after closing it.', 'Writing raw structure bytes and assuming another compiler can read them unchanged.'],
    takeaway: 'Keep the in-memory record separate from the format written to the stream.',
    questions: ['c-io-practice-file-error', 'c-functions-practice-return-struct', 'c-io-header'],
    references: [['C structures', 'c_structs.php'], ['C file writing', 'c_files_write.php'], ['C file reading', 'c_files_read.php']],
  },
  'dynamic-memory': {
    definition: 'Allocated storage is requested at runtime and remains allocated until it is released or resized.',
    objectives: [{ id: 'allocate', text: 'Check allocation and initialize elements before reading them.' }, { id: 'release', text: 'Identify the owner and release storage exactly once.' }],
    explanation: 'malloc returns a null pointer on failure. Decide who owns the allocation and free it once after its last use. If you resize a live block to a nonzero size with realloc, keep the original pointer until you know the resize succeeded. Check size calculations when a count comes from input.',
    syntax: 'int *values = malloc(count * sizeof *values);\n/* Check values before use. */\nfree(values);',
    example: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    size_t count = 3;
    int *crates = malloc(count * sizeof *crates);
    if (crates == NULL) {
        return 1;
    }
    for (size_t i = 0; i < count; ++i) {
        crates[i] = (int)i + 4;
    }
    printf("Last crate: %d\n", crates[count - 1]);
    free(crates);
    return 0;
}`,
    output: 'Last crate: 6\n',
    mistakes: ['Reading uninitialized allocated bytes as an initialized value.', 'Losing the only pointer by assigning realloc directly to it.', 'Using or freeing any alias after the block was freed.'],
    takeaway: 'A runtime buffer needs a checked size, a live owner, and a clear cleanup path.',
    questions: ['c-pointers-practice-realloc', 'c-pointers-practice-free-null', 'c-pointers-practice-allocation-overflow', 'c-pointers-practice-ownership'],
    references: [['C memory allocation', 'c_memory_allocate.php'], ['C reallocation', 'c_memory_reallocate.php'], ['C memory mistakes', 'c_memory_mistakes.php']],
  },
}

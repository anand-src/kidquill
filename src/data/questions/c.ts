import { questionSchema } from '../schema'
import type { Question } from '../schema'
import { legacyTopics } from '../curriculum'
import { expandedItems } from './expansion'

type Item = [slug: string, type: Question['type'], prompt: string, options: string[], correct: number[], explanation: string, code?: string, hint?: string]
const lessons: Record<string, Item[]> = {
  fundamentals: [
    ['sum', 'output', 'What will this C code print?', ['10','15','50','5'], [1], '`+` adds the two values. `printf` prints the resulting integer using `%d`.', 'int a = 10;\nint b = 5;\nprintf("%d", a + b);', 'Add the values stored in a and b.'],
    ['entry', 'single_choice', 'Where does a hosted C program begin executing your code?', ['The first function in the file','The main function','The first header file','The last line in the file'], [1], '`main` is the entry point of a hosted C program. Other functions run when called.'],
    ['comments', 'true_false', 'A C comment changes what the program prints at runtime.', ['True','False'], [1], 'Comments explain code to readers. They do not execute.'],
    ['semicolon', 'error', 'What needs to change to make this declaration valid?', ['Add a semicolon at the end','Replace int with void','Add quotes around 7','Remove the equals sign'], [0], 'A declaration like this must end with a semicolon.', 'int count = 7'],
    ['hello', 'fill', 'Which function belongs in the blank?', ['scanf','main','printf','sizeof'], [2], '`printf` writes formatted text to standard output.', '___("Hello!");'],
    ['tools', 'multiple', 'Which are typically involved in building a C executable? Select all that apply.', ['Compiler','Linker','Web browser','Image editor'], [0,1], 'A compiler translates source and a linker combines object code and libraries. A compiler driver often runs both.'],
  ],
  variables: [
    ['int', 'single_choice', 'Which type is intended for whole numbers such as -12?', ['int','char *','void','double *'], [0], '`int` is a signed integer type. It represents whole numbers within its range.'],
    ['literal', 'single_choice', 'Which expression is an ordinary character constant in C?', ['"A"',"'A'",'A','[A]'], [1], "Single quotes enclose a character constant. Double quotes enclose a string literal."],
    ['assign', 'output', 'What does this snippet print?', ['4','9','13','0'], [1], 'The assignment replaces the old value with 9.', 'int x = 4;\nx = 9;\nprintf("%d", x);'],
    ['const', 'error', 'Why is the second line invalid?', ['rate is const','rate must have a decimal point','int cannot store 2','The name contains a keyword'], [0], 'A const-qualified object cannot be assigned through the declared identifier after initialization.', 'const int rate = 2;\nrate = 3;'],
    ['float', 'multiple', 'Which are standard real floating-point types in C?', ['float','double','short','unsigned int'], [0,1], '`float` and `double` store floating-point values. `short` and `unsigned int` are integer types.'],
  ],
  io: [
    ['header', 'single_choice', 'Which header declares printf and scanf?', ['<stdio.h>','<string.h>','<math.h>','<stdbool.h>'], [0], '`<stdio.h>` declares the standard input and output functions.'],
    ['read', 'fill', 'What should replace the blank to read an integer into n?', ['n','&n','*n','"n"'], [1], '`scanf` needs the address of the object where it will store the integer.', 'int n;\nscanf("%d", ___);'],
    ['newline', 'output', 'What does this snippet print?', ['A and B on separate lines','AB on one line','A\\nB literally','Only A'], [0], '`\\n` represents a newline, so B starts on the next line.', 'printf("A\\nB");'],
    ['return', 'single_choice', 'What does scanf("%d", &n) return when it successfully assigns one integer?', ['The integer entered','1','0','Always EOF'], [1], '`scanf` returns the number of successful assignments, or EOF if input fails before the first conversion.'],
    ['percent', 'output', 'What does this snippet print?', ['50%%','50','50%','%50'], [2], '`%%` in a printf format prints one literal percent sign.', 'printf("50%%");'],
  ],
  operators: [
    ['div', 'output', 'What is printed by this integer division?', ['3','3.5','4','1'], [0], 'When both operands are integers, division truncates the fractional part toward zero.', 'printf("%d", 7 / 2);'],
    ['rem', 'output', 'What does this expression print?', ['3','1','2','8'], [2], '`%` gives the remainder. 17 is 3 × 5 plus 2.', 'printf("%d", 17 % 5);'],
    ['equal', 'single_choice', 'Which operator tests whether two values are equal?', ['=','==','!=','<='], [1], '`==` compares values; `=` assigns a value.'],
    ['precedence', 'output', 'What does this code print?', ['20','14','24','10'], [1], 'Multiplication is grouped before addition unless parentheses change the grouping.', 'printf("%d", 2 + 3 * 4);'],
    ['logic', 'multiple', 'Which symbols are binary logical operators in C?', ['&&','||','&','+'], [0,1], '`&&` means logical AND and `||` means logical OR. `&` between two integers is bitwise AND.'],
  ],
  conditions: [
    ['zero', 'output', 'Which branch runs?', ['yes','no','Both','Neither'], [1], 'A zero condition is false, so the else branch runs.', 'if (0) puts("yes");\nelse puts("no");'],
    ['else', 'single_choice', 'When does the else block of a simple if/else run?', ['When the condition is false','Before the condition runs','Every time','When the condition is true'], [0], 'An if/else chooses exactly one branch based on the condition.'],
    ['break', 'fill', 'Which statement stops execution from continuing into the next case?', ['continue','default','break','case'], [2], '`break` exits the switch. Without it, execution can fall through.', 'switch (n) {\ncase 1: puts("one"); ___;\ncase 2: puts("two"); break;\n}'],
    ['default', 'true_false', 'A switch can be valid without a default label.', ['True','False'], [0], 'The default label is optional. With no match and no default, the body is skipped.'],
    ['ternary', 'output', 'What is printed when the condition is false?', ['4','8','0','12'], [1], 'The conditional operator `?:` evaluates its third operand when the condition is false.', 'printf("%d", 5 > 9 ? 4 : 8);'],
  ],
  loops: [
    ['for', 'output', 'What sequence does this loop print?', ['012','123','0123','111'], [0], 'The loop starts at zero and ends before 3 because the test is `i < 3`.', 'for (int i = 0; i < 3; ++i)\n    printf("%d", i);'],
    ['do', 'true_false', 'A do-while loop checks its condition after the body runs.', ['True','False'], [0], 'The body runs first, so a do-while can execute once even if its condition is false.'],
    ['continue', 'single_choice', 'What does continue do in a loop?', ['Leaves the function','Skips the rest of this iteration','Restarts the whole program','Stops the loop immediately'], [1], 'In a for loop, continue goes to the iteration expression before checking the condition again.'],
    ['count', 'output', 'What final value does this print?', ['0','3','4','6'], [3], 'The loop adds 3, then 2, then 1 before n reaches zero.', 'int n = 3, total = 0;\nwhile (n > 0) total += n--;\nprintf("%d", total);'],
    ['test', 'fill', 'Which condition makes the body run while i is smaller than 5?', ['i > 5','i < 5','i == 5','i >= 5'], [1], 'The less-than comparison is true for 0 through 4.', 'for (int i = 0; ___; ++i) puts("tick");'],
  ],
  arrays: [
    ['index', 'output', 'Which value is printed?', ['5','7','9','0'], [1], 'Array indexing starts at 0, so index 1 names the second element.', 'int values[] = {5, 7, 9};\nprintf("%d", values[1]);'],
    ['bounds', 'true_false', 'For int a[3], a[3] is a valid element to read.', ['True','False'], [1], 'Valid indexes are 0, 1, and 2. Reading a[3] has undefined behavior.'],
    ['partial', 'output', 'What does the final element contain?', ['4','0','2','An indeterminate value'], [1], 'When an array has an initializer list, omitted elements are initialized to zero.', 'int a[3] = {4};\nprintf("%d", a[2]);'],
    ['size', 'fill', 'Which expression gives the element count here?', ['sizeof a','sizeof a[0]','sizeof a / sizeof a[0]','sizeof a + sizeof a[0]'], [2], 'Divide the array size in bytes by the size of one element. This works here because a is an array, not a pointer.', 'int a[] = {1, 3, 5, 7};\nsize_t count = ___;'],
    ['write', 'output', 'What value does this code print?', ['1','2','8','9'], [2], 'The assignment to index 0 replaces the first element.', 'int a[] = {1, 2};\na[0] = 8;\nprintf("%d", a[0]);'],
  ],
  strings: [
    ['terminator', 'single_choice', 'Which character marks the end of a C string?', ['A newline','The null character','A space','A tab'], [1], 'C strings end at the first null character, written `\\0`.'],
    ['length', 'output', 'What does this code print?', ['2','3','4','0'], [0], '`strlen` counts bytes before the first null character. The terminator is not counted.', 'char text[] = "Hi";\nprintf("%zu", strlen(text));'],
    ['literal', 'true_false', 'Writing to a string literal through a pointer has defined behavior.', ['True','False'], [1], 'A string literal must not be modified. `char text[] = "Hi";` creates a separate, writable array.'],
    ['compare', 'fill', 'Which expression compares the contents for equality, regardless of where the strings are stored?', ['a == b','strcmp(a, b) == 0','strlen(a) == 0','strcmp(a, b) != 0'], [1], '`strcmp` returns zero for equal contents. `==` on pointers compares addresses.', 'const char *a = "cat";\nconst char *b = "cat";\nif (___) puts("equal");'],
    ['size', 'output', 'How many bytes are in this array?', ['3','4','5','6'], [1], 'The array has room for the three characters and the terminating null character.', 'char word[] = "C99";\nprintf("%zu", sizeof word);'],
  ],
  functions: [
    ['void', 'single_choice', 'What does the return type void mean?', ['The function returns no value','The function takes no parameters','The function returns 0','The function can never be called'], [0], '`void` as the return type means no return value. Parameters have a separate declaration.'],
    ['pass', 'output', 'What is printed after set runs?', ['3','9','12','0'], [0], 'C passes the integer argument by value. The function changes its copy, leaving the caller’s variable alone.', '/* File-scope definition */\nvoid set(int n) { n = 9; }\n\n/* Inside main */\nint value = 3;\nset(value);\nprintf("%d", value);'],
    ['prototype', 'single_choice', 'What does int twice(int x); declare?', ['An integer array','A function that takes and returns an int','A function with no return value','A call to twice'], [1], 'This prototype tells the compiler the parameter type and the return type.'],
    ['return', 'fill', 'How should square send the computed value back to its caller?', ['break x * x','continue','return x * x','void x * x'], [2], '`return` ends the function and sends the expression’s value back.', 'int square(int x) {\n    ___;\n}'],
    ['local', 'true_false', 'An ordinary local variable declared inside a function can be referred to by name from another function.', ['True','False'], [1], 'The name has block scope and is not visible in a different function.'],
  ],
  pointers: [
    ['address', 'fill', 'What assigns the address of number to p?', ['number','*number','&number','sizeof number'], [2], 'Unary `&` gets the address of an object. An `int *` can hold an address of an int.', 'int number = 7;\nint *p = ___;'],
    ['write', 'output', 'What value does this print?', ['3','6','9','0'], [1], '`*p` refers to n, so assigning through the pointer changes n.', 'int n = 3;\nint *p = &n;\n*p = 6;\nprintf("%d", n);'],
    ['null', 'true_false', 'It is safe to read an integer by dereferencing a null pointer.', ['True','False'], [1], 'A null pointer does not point to an object. Dereferencing it to read an integer has undefined behavior.'],
    ['offset', 'output', 'Which value is read through the pointer?', ['4','8','12','0'], [1], 'Adding 1 to a pointer to a[0] advances by one element to a[1].', 'int a[] = {4, 8, 12};\nint *p = a;\nprintf("%d", *(p + 1));'],
    ['lifetime', 'multiple', 'Assume *p reads an int, and p is initialized. In which cases is the read invalid?', ['p is null','p points one past the end of an array','p points to a live initialized int','p points to the first initialized element of a live int array'], [0,1], 'Neither a null pointer nor a one-past pointer designates an element that can be read.'],
  ],
}

export const coreQuestions = legacyTopics.flatMap(topic => lessons[topic.id].map(item => {
  const [slug, type, question, labels, correct, explanation, code, hint] = item
  const options = labels.map((text, index) => ({ id: String.fromCharCode(97 + index), text }))
  return questionSchema.parse({
    id: `c-${topic.id}-${slug}`, language: 'c', topic: topic.id, level: topic.level,
    difficulty: 'beginner', type, question, code: code ?? null, options,
    correctOptionIds: correct.map(index => options[index].id), explanation, hint,
    tags: [topic.id], version: 1,
  })
}))

export const questions = [...coreQuestions, ...legacyTopics.flatMap(topic => expandedItems(topic.id).map(item =>
  questionSchema.parse({
    id: `c-${topic.id}-practice-${item.slug}`, language: 'c', topic: topic.id, level: topic.level,
    difficulty: item.difficulty, type: item.type, question: item.question, code: item.code,
    options: item.labels.map((text, index) => ({ id: String.fromCharCode(97 + index), text })),
    correctOptionIds: ['a'], explanation: item.explanation, tags: [topic.id], version: 1, practice: true,
  }),
))]

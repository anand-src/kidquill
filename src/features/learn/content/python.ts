import type { Lesson } from './c'

/**
 * Python lessons, authored section by section. They are not registered in the
 * lesson index until the complete course passes validation.
 */
export const pythonLessons: Record<string, Lesson> = {
  'python-introduction': {
    definition: 'Python is a general-purpose programming language that an interpreter reads and runs directly from readable source text.',
    objectives: [
      { id: 'run', text: 'Run your first Python program and read its output.' },
      { id: 'print', text: 'Use print() to display text and the result of an expression.' },
      { id: 'interpreter', text: 'Explain what the Python interpreter does with a source file.' },
    ],
    explanation: 'Python reads a program from top to bottom and runs each statement as it goes. A first program needs no header, no main function and no semicolons: print("Hello, World!") is a complete statement. Text inside quotes is a string; an expression such as 2 + 3 is calculated first, and print() shows the result. When you run a file, the Python interpreter turns the source into bytecode and executes it, so you do not run a separate compile command the way you do with C.',
    syntax: 'print("Hello, World!")',
    example: String.raw`print("Hello, World!")
print(2 + 3)`,
    output: String.raw`Hello, World!
5`,
    mistakes: [
      'Forgetting one of the quotes: print("Hello) raises a SyntaxError.',
      'Writing Print with a capital P. Python names are case-sensitive.',
      'Expecting the quotes to appear in the output. print() shows the string value, not its source text.',
    ],
    takeaway: 'A Python program is a sequence of statements. print() displays values, and the interpreter runs the file without a separate compile step.',
    questions: ['py-gs-hello-output', 'py-gs-print-function', 'py-gs-unterminated-string', 'py-gs-no-compile-step', 'py-gs-expression-output'],
    references: [['The Python Tutorial', 'https://docs.python.org/3/tutorial/']],
  },
  'python-syntax-indentation': {
    definition: 'A Python program is a series of statements, and indentation shows which statements belong to the same block.',
    objectives: [
      { id: 'statements', text: 'Write multiple statements on separate lines.' },
      { id: 'blocks', text: 'Indent a block that follows a colon.' },
      { id: 'comments', text: 'Use comments to explain code without changing its behaviour.' },
    ],
    explanation: 'Each statement normally occupies one line. When a line ends with a colon, such as if 3 > 2: or for number in range(2):, the lines below it belong to a block and must be indented by the same amount. Four spaces is the conventional indent. Comments start with # and are ignored by the interpreter. Python is case-sensitive: if must be lowercase, and total and Total are different names.',
    syntax: String.raw`if condition:
    statement_in_block
statement_after_block`,
    example: String.raw`name = "Kidquill"
print(name)
if True:
    print("Indented block")`,
    output: String.raw`Kidquill
Indented block`,
    mistakes: [
      'Mixing tabs and spaces in the same block. Use one style, preferably four spaces.',
      'Forgetting the indent after a line that ends with a colon.',
      'Writing // or /* */ instead of # for a comment.',
      'Starting a keyword with a capital letter, such as If.',
    ],
    takeaway: 'Statements run in order, and indentation groups them into blocks. Consistent indentation is part of Python syntax, not decoration.',
    questions: ['py-syn-comment', 'py-syn-missing-indent', 'py-syn-case-sensitive', 'py-syn-if-output'],
    references: [['Style guide for Python code', 'https://peps.python.org/pep-0008/']],
  },
  'python-input-output': {
    definition: 'Input is the process of receiving data from a user or another source. Output is the process of displaying or returning the result of a program.',
    objectives: [
      { id: 'print', text: 'Display information using print().' },
      { id: 'input', text: 'Accept user input using input().' },
      { id: 'convert', text: 'Convert numeric input into integers.' },
      { id: 'format', text: 'Customize printed output using sep and end.' },
    ],
    explanation: 'Python uses print() to display information, and multiple values passed to print() are separated by spaces by default. The input() function pauses execution until the user enters a line of text, and it always returns a string, even when the entered characters represent a number. Use int() or float() when numerical calculations are required. The sep argument controls the separator between printed values, while end controls what is printed after the last value.',
    syntax: 'print(value1, value2, sep=" ", end="\\n")\nvariable = input("Message: ")\nnumber = int(input())',
    example: String.raw`name = input()
marks = int(input())

print("Student:", name)
print("Updated marks:", marks + 5)
print("Python", "C", sep=" | ")`,
    input: 'Riya\n75',
    output: String.raw`Student: Riya
Updated marks: 80
Python | C`,
    mistakes: [
      'Adding an integer directly to an unconverted input string.',
      'Misspelling input() or print().',
      'Forgetting quotation marks around text.',
      'Entering invalid numeric text when int() is expected.',
    ],
    takeaway: 'Use input() to receive data, convert it when required, and use print() to display results.',
    questions: ['py-io-01', 'py-io-02', 'py-io-03', 'py-io-04', 'py-io-05'],
    references: [['Built-in functions', 'https://docs.python.org/3.13/library/functions.html']],
  },
  'python-variables': {
    definition: 'A variable is a name that refers to a value or object in memory. An identifier is a valid name used to identify a variable, function, class or another program element.',
    objectives: [
      { id: 'assign', text: 'Create variables using assignment.' },
      { id: 'rules', text: 'Follow Python identifier rules.' },
      { id: 'case', text: 'Understand case sensitivity.' },
      { id: 'reassign', text: 'Reassign values and explain what changes.' },
      { id: 'references', text: 'Understand how names refer to objects.' },
    ],
    explanation: 'Python creates or updates a variable binding when an assignment statement executes; an explicit type declaration is not required. Identifiers may contain supported letters, digits and underscores, but cannot start with a digit or be reserved Python keywords. Python is case-sensitive, so age and Age are different names. Assigning one variable to another binds the second name to the same object. Reassigning the first variable does not automatically reassign the second.',
    syntax: 'variable_name = value\nanother_variable = variable_name',
    example: String.raw`student_name = "Riya"
score = 80
previous_score = score

score = 95

print(student_name)
print(previous_score)
print(score)`,
    output: String.raw`Riya
80
95`,
    mistakes: [
      'Starting an identifier with a digit.',
      'Using spaces or hyphens in variable names.',
      'Using reserved keywords as names.',
      'Confusing assignment (=) with equality comparison (==).',
      'Using variables before assigning values.',
    ],
    takeaway: 'Variables are names associated with objects, and assignment updates those associations.',
    questions: ['py-var-01', 'py-var-02', 'py-var-03', 'py-var-04', 'py-var-05'],
    references: [['Identifiers and keywords', 'https://docs.python.org/3.13/reference/lexical_analysis.html#identifiers']],
  },
  'python-data-types': {
    definition: 'A data type describes the kind of value an object represents and determines the operations that can be performed on it.',
    objectives: [
      { id: 'identify', text: 'Identify integers, floating-point numbers, strings and Booleans.' },
      { id: 'none', text: 'Understand None.' },
      { id: 'inspect', text: 'Inspect data types with type().' },
      { id: 'dynamic', text: 'Understand basic dynamic typing.' },
    ],
    explanation: 'Common Python data types are int for whole numbers such as 25, float for floating-point numbers such as 12.5, str for text such as "Python", bool for logical values True and False, and NoneType for the absence of a value, None. Python is dynamically typed, so names can be reassigned to objects of different types. The type() function returns an object’s type. Booleans represent True or False; although bool is a subclass of int, the direct type of True and False is bool.',
    syntax: 'type(value)\ntype(value).__name__',
    example: String.raw`quantity = 10
price = 12.5
subject = "Python"
passed = True
result = None

print(type(quantity).__name__)
print(type(price).__name__)
print(type(subject).__name__)
print(type(passed).__name__)
print(type(result).__name__)`,
    output: String.raw`int
float
str
bool
NoneType`,
    mistakes: [
      'Treating quoted digits as numbers.',
      'Writing true instead of True.',
      'Assuming None is equivalent to zero.',
      'Combining incompatible data types without conversion.',
    ],
    takeaway: 'Choose an appropriate data type for the information being represented.',
    questions: ['py-type-01', 'py-type-02', 'py-type-03', 'py-type-04', 'py-type-05'],
    references: [['Built-in types', 'https://docs.python.org/3.13/library/stdtypes.html']],
  },
  'python-type-conversion': {
    definition: 'Type conversion is the process of obtaining a value of one data type from a value of another compatible data type.',
    objectives: [
      { id: 'convert', text: 'Convert values using int(), float() and str().' },
      { id: 'boolean', text: 'Understand Boolean conversion.' },
      { id: 'errors', text: 'Recognize conversion errors.' },
    ],
    explanation: 'Python provides built-in functions for common conversions: int() converts compatible values to integers, float() converts compatible values to floating-point numbers, str() produces a string representation and bool() converts values according to their truth value. Zero, None and empty collections or strings are generally falsy; non-empty strings are truthy, including the string "False". Converting a floating-point value using int() truncates toward zero rather than rounding. Invalid numeric strings raise ValueError.',
    syntax: 'int(value)\nfloat(value)\nstr(value)\nbool(value)',
    example: String.raw`quantity = int("6")
price = float("12.5")
total = quantity * price

print(total)
print("Total: " + str(total))
print(bool(""))
print(bool("False"))`,
    output: String.raw`75.0
Total: 75.0
False
True`,
    mistakes: [
      'Using int("hello").',
      'Assuming int(4.9) produces 5.',
      'Assuming bool("False") produces False.',
      'Forgetting that int("3.5") is invalid.',
    ],
    takeaway: 'Convert data explicitly when an operation requires a different compatible type.',
    questions: ['py-convert-01', 'py-convert-02', 'py-convert-03', 'py-convert-04', 'py-convert-05'],
    references: [['Built-in functions', 'https://docs.python.org/3.13/library/functions.html']],
  },
  'python-operators': {
    definition: 'An operator is a symbol or keyword that performs an operation on one or more operands.',
    objectives: [
      { id: 'arithmetic', text: 'Perform arithmetic calculations.' },
      { id: 'compare', text: 'Compare values.' },
      { id: 'logical', text: 'Combine logical conditions.' },
      { id: 'assignment', text: 'Understand assignment operators.' },
      { id: 'precedence', text: 'Apply basic operator precedence.' },
    ],
    explanation: 'Arithmetic operators are + (addition), - (subtraction), * (multiplication), / (true division), // (floor division), % (modulo) and ** (exponentiation). Comparison operators include ==, !=, >, <, >= and <=. Logical operators are and, or and not; with Boolean operands they combine or negate conditions, and more generally and and or may return one of their operands. Assignment operators include =, +=, -= and *=. Multiplication and division generally have higher precedence than addition and subtraction, and parentheses make the intended order explicit. Floor division rounds toward negative infinity.',
    syntax: String.raw`result = left + right
quotient = left // right
remainder = left % right
power = base ** exponent
condition = left > right and right > 0`,
    example: String.raw`a = 17
b = 5

print(a // b)
print(a % b)
print(2 ** 4)
print(10 + 2 * 3)
print(a > b and b > 0)
print(-7 // 2)`,
    output: String.raw`3
2
16
16
True
-4`,
    mistakes: [
      'Confusing / with //.',
      'Using ^ for exponentiation instead of **.',
      'Confusing = with ==.',
      'Assuming floor division always truncates toward zero.',
      'Ignoring operator precedence.',
    ],
    takeaway: 'Operators allow programs to calculate values and evaluate conditions.',
    questions: ['py-op-01', 'py-op-02', 'py-op-03', 'py-op-04', 'py-op-05'],
    references: [['Expressions', 'https://docs.python.org/3.13/reference/expressions.html']],
  },
  'python-conditionals': {
    definition: 'A conditional statement controls which block of code executes based on whether a condition is truthy or falsy.',
    objectives: [
      { id: 'branches', text: 'Use if, elif and else.' },
      { id: 'booleans', text: 'Write Boolean conditions.' },
      { id: 'order', text: 'Understand branch ordering.' },
      { id: 'nested', text: 'Create nested conditions.' },
    ],
    explanation: 'An if statement checks a condition. An elif branch checks an additional condition when previous branches have not matched, and an else branch handles the remaining cases. An if-elif-else chain executes only its first matching branch. Conditions may also be nested inside another conditional block, and indentation defines which statements belong to each branch.',
    syntax: 'if condition:\n    statement\nelif another_condition:\n    statement\nelse:\n    statement',
    example: String.raw`marks = 76

if marks >= 90:
    print("Grade A")
elif marks >= 60:
    print("Grade B")
elif marks >= 40:
    print("Grade C")
else:
    print("Needs improvement")`,
    output: 'Grade B',
    mistakes: [
      'Missing the colon after a condition.',
      'Incorrect indentation.',
      'Writing elseif instead of elif.',
      'Placing a broad condition before a more specific condition.',
      'Confusing separate if statements with one if-elif chain.',
    ],
    takeaway: 'Conditional statements allow a program to choose between alternative actions.',
    questions: ['py-if-01', 'py-if-02', 'py-if-03', 'py-if-04', 'py-if-05'],
    references: [['More control flow tools', 'https://docs.python.org/3.13/tutorial/controlflow.html']],
  },
  'python-while-loops': {
    definition: 'A while loop repeatedly executes a block of code while its condition remains truthy.',
    objectives: [
      { id: 'write', text: 'Write while loops.' },
      { id: 'counter', text: 'Update loop counters.' },
      { id: 'accumulate', text: 'Accumulate values.' },
      { id: 'infinite', text: 'Identify infinite-loop mistakes.' },
    ],
    explanation: 'Python checks the condition before each iteration, so if the condition is initially false the loop body does not execute. A loop counter often controls when the loop stops, and an accumulator stores a running result across iterations. A loop can become nonterminating if its condition remains true indefinitely.',
    syntax: 'while condition:\n    statement',
    example: String.raw`number = 1
total = 0

while number <= 5:
    total += number
    number += 1

print(total)`,
    output: '15',
    mistakes: [
      'Forgetting to update the counter.',
      'Updating the counter in the wrong direction.',
      'Incorrect initial counter values.',
      'Accumulating values outside the intended loop body.',
      'Using an incorrect termination condition.',
    ],
    takeaway: 'A while loop is useful when repetition depends on a condition.',
    questions: ['py-while-01', 'py-while-02', 'py-while-03', 'py-while-04', 'py-while-05'],
    references: [['The while statement', 'https://docs.python.org/3.13/reference/compound_stmts.html#the-while-statement']],
  },
  'python-for-loops': {
    definition: 'A for loop iterates over the items of an iterable, such as a sequence, collection or range.',
    objectives: [
      { id: 'iterate', text: 'Iterate using for.' },
      { id: 'range', text: 'Understand range().' },
      { id: 'step', text: 'Use positive and negative steps.' },
      { id: 'nested', text: 'Create nested loops.' },
    ],
    explanation: 'The range() function represents a sequence of integers. range(stop) begins at zero, range(start, stop) begins at the specified start, and range(start, stop, step) uses the specified step. The stop value is excluded and the step cannot be zero. A negative step produces decreasing values when the bounds are appropriate. Nested loops place one loop inside another.',
    syntax: 'for variable in iterable:\n    statement',
    example: String.raw`for number in range(2, 11, 2):
    print(number, end=" ")

print()

for number in range(6, 0, -2):
    print(number, end=" ")`,
    output: '2 4 6 8 10 \n6 4 2 ',
    mistakes: [
      'Assuming the stop value is included.',
      'Using a zero step.',
      'Choosing incompatible start, stop and step values.',
      'Incorrectly indenting a nested loop.',
    ],
    takeaway: 'Use for loops to iterate over available items and range() to represent integer sequences.',
    questions: ['py-for-01', 'py-for-02', 'py-for-03', 'py-for-04', 'py-for-05'],
    references: [['The for statement', 'https://docs.python.org/3.13/tutorial/controlflow.html#for-statements']],
  },
  'python-loop-control': {
    definition: 'Loop-control statements modify the normal execution of a loop. Python provides break, continue and pass for different control-flow needs.',
    objectives: [
      { id: 'break', text: 'Exit a loop using break.' },
      { id: 'continue', text: 'Skip an iteration using continue.' },
      { id: 'pass', text: 'Use pass as a placeholder.' },
      { id: 'effects', text: 'Understand their different effects.' },
    ],
    explanation: 'break terminates the nearest enclosing loop. continue skips the remaining statements of the current iteration and proceeds to the next iteration. pass performs no operation and can appear wherever a statement is syntactically required. In nested loops, break affects the nearest enclosing loop, not every surrounding loop.',
    syntax: 'for item in items:\n    if stop_condition:\n        break\n    if skip_condition:\n        continue\n    statement',
    example: String.raw`for number in range(1, 8):
    if number == 6:
        break

    if number % 2 == 0:
        continue

    print(number)`,
    output: String.raw`1
3
5`,
    mistakes: [
      'Using pass when continue is intended.',
      'Assuming break exits all nested loops.',
      'Placing continue before a necessary while-loop counter update.',
      'Placing unreachable statements immediately after an unconditional break.',
    ],
    takeaway: 'break exits, continue skips the current iteration and pass does nothing.',
    questions: ['py-loop-01', 'py-loop-02', 'py-loop-03', 'py-loop-04', 'py-loop-05'],
    references: [['More control flow tools', 'https://docs.python.org/3.13/tutorial/controlflow.html']],
  },
  'python-strings': {
    definition: 'A string is an immutable sequence of Unicode characters used to represent text.',
    objectives: [
      { id: 'create', text: 'Create and access strings.' },
      { id: 'slice', text: 'Use indexing and slicing.' },
      { id: 'immutable', text: 'Understand string immutability.' },
      { id: 'methods', text: 'Use common string methods.' },
      { id: 'fstrings', text: 'Format values using f-strings.' },
    ],
    explanation: 'Strings are created using quotation marks. Indexing starts at zero, and negative indices access characters from the end. Slicing uses text[start:stop:step], where the stop index is excluded. Strings are immutable, so individual characters cannot be replaced through indexed assignment. Methods such as upper(), lower() and strip() return new strings. F-strings insert values or expressions into text using braces.',
    syntax: 'text[index]\ntext[start:stop]\ntext.upper()\nf"Value: {expression}"',
    example: String.raw`language = "Python"
score = 90

print(language[0])
print(language[-1])
print(language[1:4])
print(language.upper())
print(f"{language}: {score}")`,
    output: String.raw`P
n
yth
PYTHON
Python: 90`,
    mistakes: [
      'Assuming indexing starts at one.',
      'Accessing a nonexistent index.',
      'Assuming the slice stop is included.',
      'Trying to modify individual string characters directly.',
      'Forgetting the f prefix when using formatted expressions.',
    ],
    takeaway: 'Strings support powerful text operations while remaining immutable.',
    questions: ['py-str-01', 'py-str-02', 'py-str-03', 'py-str-04', 'py-str-05'],
    references: [['Text sequence type str', 'https://docs.python.org/3.13/library/stdtypes.html#text-sequence-type-str']],
  },
  'python-lists': {
    definition: 'A list is an ordered, mutable collection that can contain multiple objects, including objects of different data types.',
    objectives: [
      { id: 'create', text: 'Create lists.' },
      { id: 'access', text: 'Access list elements.' },
      { id: 'modify', text: 'Modify list contents.' },
      { id: 'methods', text: 'Use append() and remove().' },
      { id: 'references', text: 'Understand shared list references.' },
    ],
    explanation: 'Lists use square brackets. Unlike strings, lists allow elements to be modified after creation. append() adds one item at the end, and remove() removes the first matching value, raising ValueError when that value is absent. Negative indexing accesses elements from the end. Assigning one list variable to another does not automatically create an independent copy: both names can refer to the same mutable object. Use copy() for a shallow copy when appropriate.',
    syntax: String.raw`items = [first, second]
items.append(value)
items.remove(value)
items[0] = replacement
copy = items.copy()`,
    example: String.raw`marks = [70, 80, 90]

marks.append(95)
marks[0] = 75
marks.remove(80)

backup = marks.copy()
backup.append(100)

print(marks)
print(backup)
print(marks[-1])`,
    output: String.raw`[75, 90, 95]
[75, 90, 95, 100]
95`,
    mistakes: [
      'Accessing an index outside the list.',
      'Confusing remove() with pop().',
      'Assuming remove() deletes every duplicate.',
      'Assuming assignment creates an independent list.',
      'Assigning the result of append() back to the list variable.',
    ],
    takeaway: 'Lists are suitable for ordered collections that need modification.',
    questions: ['py-list-01', 'py-list-02', 'py-list-03', 'py-list-04', 'py-list-05'],
    references: [['More on lists', 'https://docs.python.org/3.13/tutorial/datastructures.html#more-on-lists']],
  },
  'python-tuples-sets': {
    definition: 'A tuple is an ordered, immutable sequence. A set is a collection of distinct hashable elements without a guaranteed iteration order.',
    objectives: [
      { id: 'tuples', text: 'Create and use tuples.' },
      { id: 'sets', text: 'Create empty and populated sets.' },
      { id: 'uniqueness', text: 'Understand uniqueness.' },
      { id: 'operations', text: 'Perform basic set operations.' },
    ],
    explanation: 'Tuples often represent collections whose element references should remain fixed. A one-element tuple requires a trailing comma: (5,). Tuple immutability prevents reassignment of its elements, but an element may itself refer to a mutable object. Sets automatically eliminate duplicates. Create an empty set with set(), because {} creates an empty dictionary. The | operator combines elements from both sets, & finds common elements and - finds elements present in the first set but not the second. Use sorted() when a deterministic display order is required.',
    syntax: String.raw`point = (x, y)
single = (value,)
unique = {value, value}
common = first & second
combined = first | second`,
    example: String.raw`point = (10, 20)
single = (5,)

a = {1, 2, 2, 3}
b = {2, 3, 4}

print(point[0])
print(single)
print(len(a))
print(sorted(a & b))
print(sorted(a | b))`,
    output: String.raw`10
(5,)
3
[2, 3]
[1, 2, 3, 4]`,
    mistakes: [
      'Writing (5) instead of (5,).',
      'Using {} for an empty set.',
      'Attempting indexed access to a set.',
      'Assuming set display order is guaranteed.',
      'Attempting to reassign tuple elements.',
    ],
    takeaway: 'Tuples preserve ordered element references, while sets provide uniqueness and useful membership operations.',
    questions: ['py-set-01', 'py-set-02', 'py-set-03', 'py-set-04', 'py-set-05'],
    references: [['Data structures', 'https://docs.python.org/3.13/tutorial/datastructures.html']],
  },
  'python-dictionaries': {
    definition: 'A dictionary is a mutable mapping that stores values associated with unique, hashable keys.',
    objectives: [
      { id: 'create', text: 'Create dictionaries.' },
      { id: 'access', text: 'Access values using keys.' },
      { id: 'update', text: 'Add and update entries.' },
      { id: 'get', text: 'Use get() safely.' },
      { id: 'iterate', text: 'Iterate over dictionary data.' },
    ],
    explanation: 'Dictionaries use key-value pairs. Values are accessed with dictionary[key], and assignment through a key creates or updates an entry. Direct indexing with a missing key raises KeyError, while the get() method returns a supplied default instead. Repeated keys retain the latest assigned value. The items() method supports iteration over key-value pairs.',
    syntax: 'data = {"key": "value"}\ndata["key"] = "new value"\ndata.get("missing", "default")',
    example: String.raw`student = {
    "name": "Riya",
    "marks": 80
}

student["marks"] = 95
student["course"] = "Python"

print(student["name"])
print(student["marks"])
print(student.get("grade", "Not assigned"))
print(len(student))`,
    output: String.raw`Riya
95
Not assigned
3`,
    mistakes: [
      'Using missing keys without handling KeyError.',
      'Confusing dictionaries with sets.',
      'Assuming duplicate keys create additional entries.',
      'Using an unhashable list as a dictionary key.',
      'Confusing keys with values.',
    ],
    takeaway: 'Dictionaries organize values using meaningful keys instead of numerical positions.',
    questions: ['py-dict-01', 'py-dict-02', 'py-dict-03', 'py-dict-04', 'py-dict-05'],
    references: [['Dictionaries', 'https://docs.python.org/3.13/tutorial/datastructures.html#dictionaries']],
  },
  'python-functions': {
    definition: 'A function is a reusable block of code that performs a specific task and executes when called.',
    objectives: [
      { id: 'define', text: 'Define functions using def.' },
      { id: 'call', text: 'Call functions.' },
      { id: 'parameters', text: 'Understand parameters and arguments.' },
      { id: 'return', text: 'Return results.' },
      { id: 'compose', text: 'Combine function calls.' },
    ],
    explanation: 'Functions organize programs into reusable units. A parameter is a name declared in a function definition; an argument is a value supplied when calling that function. The return statement ends an ordinary function call and sends a result back to its caller. print() displays information but does not replace return. A function without an explicit return value returns None. Functions can call other functions.',
    syntax: 'def function_name(parameter):\n    return result',
    example: String.raw`def calculate_total(price, quantity):
    return price * quantity

def add_fee(amount):
    return amount + 10

subtotal = calculate_total(25, 4)
final_total = add_fee(subtotal)

print(subtotal)
print(final_total)`,
    output: String.raw`100
110`,
    mistakes: [
      'Defining a function without calling it.',
      'Confusing print() with return.',
      'Providing an incorrect number of arguments.',
      'Incorrect indentation.',
      'Forgetting to return a calculated value.',
    ],
    takeaway: 'Functions reduce repetition and make programs easier to understand and maintain.',
    questions: ['py-func-01', 'py-func-02', 'py-func-03', 'py-func-04', 'py-func-05', 'py-func-06'],
    references: [['Defining functions', 'https://docs.python.org/3.13/tutorial/controlflow.html#defining-functions']],
  },
  'python-scope-arguments': {
    definition: 'Scope determines where a name can be accessed. Function arguments supply values to parameters and may be passed positionally or by keyword.',
    objectives: [
      { id: 'scope', text: 'Understand local and global scope.' },
      { id: 'defaults', text: 'Use default parameters.' },
      { id: 'arguments', text: 'Pass positional and keyword arguments.' },
      { id: 'mutable', text: 'Avoid mutable default argument mistakes.' },
    ],
    explanation: 'Names assigned inside an ordinary function are generally local to that function. A global name is defined at module level, and assigning a local name does not automatically change a global name with the same spelling. Default parameter values are used when corresponding arguments are omitted, and keyword arguments identify parameters by name. Default argument objects are evaluated when the function is defined, not on every call, so mutable defaults such as lists may retain changes between calls. Use None as a default and create a new collection inside the function when independent collections are required.',
    syntax: String.raw`def name(parameter=default):
    local_name = parameter
    return local_name

name()
name(parameter=value)`,
    example: String.raw`score = 50

def display(score=100):
    print(score)

def collect(value, items=None):
    if items is None:
        items = []
    items.append(value)
    return items

display()
display(score=80)
print(score)
print(collect(1))
print(collect(2))`,
    output: String.raw`100
80
50
[1]
[2]`,
    mistakes: [
      'Assuming local assignments update global variables.',
      'Using a local variable outside its scope.',
      'Supplying duplicate arguments for one parameter.',
      'Using a mutable default when independent results are required.',
      'Confusing parameter names with supplied argument values.',
    ],
    takeaway: 'Scope controls name visibility, and arguments control the values supplied to functions.',
    questions: ['py-scope-01', 'py-scope-02', 'py-scope-03', 'py-scope-04', 'py-scope-05'],
    references: [['More on defining functions', 'https://docs.python.org/3.13/tutorial/controlflow.html#more-on-defining-functions']],
  },
  'python-modules': {
    definition: 'A module is a unit of Python code that provides reusable definitions and statements. Modules allow functionality to be organized and imported into other programs.',
    objectives: [
      { id: 'import', text: 'Import modules.' },
      { id: 'access', text: 'Access module functions.' },
      { id: 'from', text: 'Import individual definitions.' },
      { id: 'alias', text: 'Use import aliases.' },
      { id: 'reuse', text: 'Understand reusable module files.' },
    ],
    explanation: 'Python includes a standard library containing many useful modules. The math module provides mathematical functions such as sqrt(), factorial(), ceil() and floor(). The import statement makes a module available through a name; from imports selected definitions, and as creates an alternative name. Python files can also be organized into reusable modules: a file named calculations.py defining square() can be imported elsewhere with from calculations import square.',
    syntax: 'import module_name\nimport module_name as alias\nfrom module_name import function_name',
    example: String.raw`import math as m
from math import factorial

print(m.sqrt(81))
print(factorial(5))
print(m.ceil(4.2))
print(m.floor(4.9))`,
    output: String.raw`9.0
120
5
4`,
    mistakes: [
      'Using functions before importing them.',
      'Confusing module names and function names.',
      'Creating local files named after standard-library modules, such as math.py.',
      'Assuming every external module is installed.',
    ],
    takeaway: 'Modules make existing functionality reusable and improve code organization.',
    questions: ['py-module-01', 'py-module-02', 'py-module-03', 'py-module-04', 'py-module-05'],
    references: [['Modules', 'https://docs.python.org/3.13/tutorial/modules.html'], ['math module', 'https://docs.python.org/3.13/library/math.html']],
  },
  'python-exceptions-files': {
    definition: 'An exception is an error condition represented during program execution. File handling allows programs to read information from and write information to persistent files.',
    objectives: [
      { id: 'exceptions', text: 'Understand common exceptions.' },
      { id: 'handle', text: 'Handle exceptions using try and except.' },
      { id: 'modes', text: 'Open files using appropriate modes.' },
      { id: 'io', text: 'Read, write and append text.' },
      { id: 'context', text: 'Use context managers for automatic cleanup.' },
    ],
    explanation: 'Common exceptions include ValueError for an inappropriate value, ZeroDivisionError for division or modulo by zero, NameError for an unresolved name and FileNotFoundError for a missing file. try executes code that may raise an exception, and except handles a matching exception. File modes are r (read an existing file), w (write, creating or truncating), a (append, creating if necessary) and x (create exclusively). Using with open(...) ensures the file is closed when its context exits, and explicit UTF-8 encoding gives predictable text handling.',
    syntax: String.raw`try:
    risky_statement
except SomeError:
    handle_error

with open("file.txt", "w", encoding="utf-8") as file:
    file.write(text)`,
    example: String.raw`try:
    number = int("invalid")
except ValueError:
    print("Invalid number")

with open("notes.txt", "w", encoding="utf-8") as file:
    file.write("Python\n")

with open("notes.txt", "a", encoding="utf-8") as file:
    file.write("Programming")

with open("notes.txt", "r", encoding="utf-8") as file:
    print(file.read())`,
    output: String.raw`Invalid number
Python
Programming`,
    mistakes: [
      'Opening a missing file in read mode without handling errors.',
      'Using write mode when existing content must be preserved.',
      'Forgetting to close a file when not using a context manager.',
      'Catching every exception without understanding its cause.',
      'Writing non-string objects directly to a text file.',
    ],
    takeaway: 'Exception handling improves reliability, while files let information persist beyond a program run.',
    questions: ['py-file-01', 'py-file-02', 'py-file-03', 'py-file-04', 'py-file-05'],
    references: [['Errors and exceptions', 'https://docs.python.org/3.13/tutorial/errors.html'], ['Reading and writing files', 'https://docs.python.org/3.13/tutorial/inputoutput.html#reading-and-writing-files']],
  },
  'python-oop-basics': {
    definition: 'Object-oriented programming organizes code around objects that contain data and behavior. A class defines the structure and behavior shared by its instances.',
    objectives: [
      { id: 'concepts', text: 'Understand classes and objects.' },
      { id: 'define', text: 'Define a class.' },
      { id: 'init', text: 'Initialize instances using __init__.' },
      { id: 'attributes', text: 'Create instance attributes.' },
      { id: 'methods', text: 'Define and call instance methods.' },
      { id: 'state', text: 'Understand independent object state.' },
    ],
    explanation: 'A class describes a type of object, and an instance is an object created from that class. The __init__ method commonly initializes an instance after its creation. self is the conventional first parameter of an instance method and refers to the instance receiving the call. Instance attributes store information associated with individual objects, so different instances can maintain independent values even when they belong to the same class.',
    syntax: 'class ClassName:\n    def __init__(self, value):\n        self.value = value\n\n    def method(self):\n        return self.value',
    example: String.raw`class Student:
    def __init__(self, name, marks):
        self.name = name
        self.marks = marks

    def add_marks(self, amount):
        self.marks += amount

    def display(self):
        print(self.name, self.marks)

first = Student("Riya", 70)
second = Student("Aman", 85)

first.add_marks(10)

first.display()
second.display()`,
    output: String.raw`Riya 80
Aman 85`,
    mistakes: [
      'Misspelling __init__.',
      'Forgetting self in an instance method.',
      'Confusing a class with an instance.',
      'Calling a method without an appropriate instance.',
      'Assuming instance attributes are automatically shared across objects.',
    ],
    takeaway: 'Classes define reusable object behavior, while instances maintain their own associated data.',
    questions: ['py-oop-01', 'py-oop-02', 'py-oop-03', 'py-oop-04', 'py-oop-05'],
    references: [['Classes', 'https://docs.python.org/3.13/tutorial/classes.html']],
  },
}

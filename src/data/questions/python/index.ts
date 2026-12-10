import type { Question } from '../../schema'

// Python question bank, authored lesson by lesson. Questions stay unregistered
// until the whole course passes validation and execution verification.
const base = { language: 'python', level: 1, tags: [] as string[], version: 1 }

const existingQuestions: Question[] = [
  {
    ...base, id: 'py-gs-hello-output', topic: 'py-getting-started', difficulty: 'beginner', type: 'output',
    question: 'What does this program print?', code: 'print("Hello, World!")',
    options: [
      { id: 'a', text: 'Hello, World!' },
      { id: 'b', text: '"Hello, World!"' },
      { id: 'c', text: 'print("Hello, World!")' },
      { id: 'd', text: 'Hello World!' },
    ],
    correctOptionIds: ['a'],
    explanation: 'print() displays the value of the string without its surrounding quotes. The comma and exclamation mark are part of the text, so they appear exactly as written.',
  },
  {
    ...base, id: 'py-gs-print-function', topic: 'py-getting-started', difficulty: 'beginner', type: 'single_choice',
    question: 'Which built-in function displays text in the console?', code: null,
    options: [{ id: 'a', text: 'print()' }, { id: 'b', text: 'input()' }, { id: 'c', text: 'len()' }, { id: 'd', text: 'type()' }],
    correctOptionIds: ['a'],
    explanation: 'print() writes its arguments to standard output. input() reads text from the user, len() returns a length and type() returns an object’s type.',
  },
  {
    ...base, id: 'py-gs-unterminated-string', topic: 'py-getting-started', difficulty: 'beginner', type: 'single_choice',
    question: 'Which line causes a SyntaxError?', code: null,
    options: [
      { id: 'a', text: 'print("Hi")' },
      { id: 'b', text: "print('Hi')" },
      { id: 'c', text: 'print("Hi)' },
      { id: 'd', text: 'print("Hi" + "!")' },
    ],
    correctOptionIds: ['c'],
    explanation: 'A string must end with the same quote that opened it. In option C the string starts with a double quote and never closes it, so Python reports a SyntaxError before running anything.',
  },
  {
    ...base, id: 'py-gs-no-compile-step', topic: 'py-getting-started', difficulty: 'beginner', type: 'true_false',
    question: 'You must run a separate compile command before executing a Python file.', code: null,
    options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }],
    correctOptionIds: ['b'],
    explanation: 'The Python interpreter handles the whole process when you run a file. It compiles to bytecode internally, but the learner does not run a separate compile step as with C.',
  },
  {
    ...base, id: 'py-gs-expression-output', topic: 'py-getting-started', difficulty: 'beginner', type: 'output',
    question: 'What does this program print?', code: 'print(2 + 3)',
    options: [{ id: 'a', text: '5' }, { id: 'b', text: '23' }, { id: 'c', text: '2 + 3' }, { id: 'd', text: 'Error' }],
    correctOptionIds: ['a'],
    explanation: 'Python evaluates the expression 2 + 3 first and passes the result, 5, to print(). Without the quotes, 2 + 3 is arithmetic rather than text.',
  },
  {
    ...base, id: 'py-syn-comment', topic: 'py-getting-started', difficulty: 'beginner', type: 'single_choice',
    question: 'Which symbol starts a single-line comment in Python?', code: null,
    options: [{ id: 'a', text: '#' }, { id: 'b', text: '//' }, { id: 'c', text: '/* */' }, { id: 'd', text: '--' }],
    correctOptionIds: ['a'],
    explanation: 'Everything after # on that line is ignored by Python. // is floor division, /* */ and -- are not Python comment syntax.',
  },
  {
    ...base, id: 'py-syn-missing-indent', topic: 'py-getting-started', difficulty: 'beginner', type: 'error',
    question: 'Which error does this program raise?', code: 'if 3 > 2:\nprint("yes")',
    options: [{ id: 'a', text: 'IndentationError' }, { id: 'b', text: 'NameError' }, { id: 'c', text: 'TypeError' }, { id: 'd', text: 'No error' }],
    correctOptionIds: ['a'],
    explanation: 'A line ending in a colon starts a block, so the next line must be indented. Python reports an IndentationError before running the program.',
  },
  {
    ...base, id: 'py-syn-case-sensitive', topic: 'py-getting-started', difficulty: 'beginner', type: 'true_false',
    question: 'The names total and Total refer to the same variable in Python.', code: null,
    options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }],
    correctOptionIds: ['b'],
    explanation: 'Python is case-sensitive, so total and Total are two different names. Keywords are lowercase too: If is not the same as if.',
  },
  {
    ...base, id: 'py-syn-if-output', topic: 'py-getting-started', difficulty: 'beginner', type: 'output',
    question: 'What does this program print?', code: 'x = 5\nif x > 3:\n    print("big")\nelse:\n    print("small")',
    options: [{ id: 'a', text: 'big' }, { id: 'b', text: 'small' }, { id: 'c', text: '5' }, { id: 'd', text: 'Error' }],
    correctOptionIds: ['a'],
    explanation: 'The condition 5 > 3 is true, so the indented print("big") line runs. The else block is skipped.',
  },
]

// Supplied v1.3.0 question bank. Option order is rotated deterministically from
// the stable id so the correct answer is not always first.
function q(id: string, topic: string, difficulty: Question['difficulty'], type: Question['type'], question: string,
  correct: string, incorrect: string[], explanation: string, code: string | null = null): Question {
  const texts = [correct, ...incorrect]
  const shift = [...id].reduce((total, character) => total + character.charCodeAt(0), 0) % texts.length
  const ordered = [...texts.slice(shift), ...texts.slice(0, shift)]
  return {
    id, language: 'python', topic, level: 1, difficulty, type, question, code,
    options: ordered.map((text, index) => ({ id: String.fromCharCode(97 + index), text })),
    correctOptionIds: [String.fromCharCode(97 + ordered.indexOf(correct))],
    explanation, tags: [], version: 1,
  }
}
const tf = (id: string, topic: string, difficulty: Question['difficulty'], question: string, correct: boolean, explanation: string) =>
  q(id, topic, difficulty, 'true_false', question, correct ? 'True' : 'False', [correct ? 'False' : 'True'], explanation)

// Section 1 · Getting started (lesson 3)
const section1: Question[] = [
  q('py-io-01', 'py-getting-started', 'beginner', 'single_choice', 'Which Python function accepts input from the user?', 'input()', ['print()', 'type()', 'len()'], 'The input() function reads a line of text entered by the user and returns it as a string.'),
  q('py-io-02', 'py-getting-started', 'beginner', 'single_choice', 'What is the default return type of input()?', 'str', ['int', 'float', 'bool'], 'Even when a user enters digits, input() returns a string unless the value is explicitly converted.'),
  q('py-io-03', 'py-getting-started', 'beginner', 'output', 'What does this program print?', 'Python Programming', ['PythonProgramming', 'Python, Programming', 'Programming Python'], 'print() separates multiple arguments with a space by default.', 'print("Python", "Programming")'),
  q('py-io-04', 'py-getting-started', 'beginner', 'output', 'What does this program print when the user enters 19?', '20', ['191', '19', 'TypeError'], 'int() converts the entered string into an integer before addition.', 'age = int(input())\nprint(age + 1)'),
  q('py-io-05', 'py-getting-started', 'intermediate', 'output', 'What does this program print?', 'A-B-C!', ['A B C!', 'A-B-C', 'ABC!'], 'sep controls the separator between arguments, while end controls the characters written after the final argument.', 'print("A", "B", "C", sep="-", end="!")'),
]

// Section 2 · Variables and data (lessons 4-7)
const section2: Question[] = [
  q('py-var-01', 'py-variables-data', 'beginner', 'single_choice', 'Which statement correctly assigns the integer 10 to a variable?', 'x = 10', ['10 = x', 'x == 10', 'int x = 10'], 'Python uses the assignment operator = without requiring an explicit variable-type declaration.'),
  q('py-var-02', 'py-variables-data', 'beginner', 'single_choice', 'Which is a valid Python variable name?', 'student_name', ['2student', 'student-name', 'class'], 'Identifiers may contain letters, digits and underscores, but cannot start with a digit or use a reserved keyword.'),
  q('py-var-03', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '12', ['5', '17', 'NameError'], 'The second assignment changes the value associated with x.', 'x = 5\nx = 12\nprint(x)'),
  tf('py-var-04', 'py-variables-data', 'beginner', 'Python variable names are case-sensitive.', true, 'score, Score and SCORE are treated as different identifiers.'),
  q('py-var-05', 'py-variables-data', 'intermediate', 'output', 'What does this program print?', '20 10', ['20 20', '10 20', '10 10'], 'Reassigning a does not automatically change the value referenced by b.', 'a = 10\nb = a\na = 20\nprint(a, b)'),
  q('py-type-01', 'py-variables-data', 'beginner', 'single_choice', 'Which data type represents whole numbers?', 'int', ['float', 'str', 'bool'], 'Integers represent whole numbers without fractional parts.'),
  q('py-type-02', 'py-variables-data', 'beginner', 'single_choice', 'What is the data type of 12.5?', 'float', ['int', 'str', 'bool'], 'A numeric literal containing a decimal point is normally a floating-point number.'),
  q('py-type-03', 'py-variables-data', 'beginner', 'single_choice', 'Which of the following is a string?', '"25"', ['25', '25.0', 'True'], 'Quotation marks create a string literal, even when the characters are digits.'),
  q('py-type-04', 'py-variables-data', 'beginner', 'single_choice', 'Which value commonly represents the absence of a value in Python?', 'None', ['0', 'False', '"null"'], 'None is a special value of type NoneType and represents the absence of a value.'),
  q('py-type-05', 'py-variables-data', 'intermediate', 'output', 'What does this program print?', 'bool', ['int', 'str', 'True'], 'True is a Boolean value. Although bool is a subclass of int, the direct type of True is bool.', 'print(type(True).__name__)'),
  q('py-convert-01', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '50', ['428', '42', 'TypeError'], 'int() converts the string "42" into an integer before performing addition.', 'print(int("42") + 8)'),
  q('py-convert-02', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '5.0', ['5', '0.5', 'ValueError'], 'float() converts the numeric string into a floating-point number.', 'print(float("5"))'),
  q('py-convert-03', 'py-variables-data', 'beginner', 'single_choice', 'Which function converts an integer into a string?', 'str()', ['int()', 'float()', 'type()'], 'str() returns a string representation of the supplied value.'),
  q('py-convert-04', 'py-variables-data', 'beginner', 'error', 'Which error does this program raise?', 'ValueError', ['NameError', 'SyntaxError', 'IndexError'], 'The string contains no valid integer representation, so int() raises ValueError.', 'number = int("hello")'),
  q('py-convert-05', 'py-variables-data', 'intermediate', 'output', 'What does this program print?', 'True False', ['False False', 'True True', 'False True'], 'A non-empty string is truthy regardless of its text. The integer zero is falsy.', 'print(bool("False"), bool(0))'),
  q('py-op-01', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '20', ['30', '25', '15'], 'Multiplication has higher precedence than addition.', 'print(10 + 5 * 2)'),
  q('py-op-02', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '2', ['3', '12', '3.4'], 'The modulo operator returns the remainder after division.', 'print(17 % 5)'),
  q('py-op-03', 'py-variables-data', 'beginner', 'output', 'What does this program print?', '8', ['6', '9', '5'], 'The ** operator performs exponentiation.', 'print(2 ** 3)'),
  q('py-op-04', 'py-variables-data', 'beginner', 'single_choice', 'Which operator compares two values for equality?', '==', ['=', '!=', '>='], '== checks equality, while = performs assignment.'),
  q('py-op-05', 'py-variables-data', 'intermediate', 'output', 'What does this program print?', '-4', ['-3', '-3.5', '4'], 'Floor division rounds the quotient downward toward negative infinity, not toward zero.', 'print(-7 // 2)'),
]

// Section 3 · Control flow (lessons 8-11)
const section3: Question[] = [
  q('py-if-01', 'py-control-flow', 'beginner', 'single_choice', 'Which keyword begins a conditional statement?', 'if', ['for', 'def', 'return'], 'An if statement executes its associated block when its condition is truthy.'),
  q('py-if-02', 'py-control-flow', 'beginner', 'output', 'What does this program print?', 'Yes', ['No', 'Yes No', 'No output'], 'The condition 8 > 5 evaluates to True.', 'x = 8\nif x > 5:\n    print("Yes")\nelse:\n    print("No")'),
  q('py-if-03', 'py-control-flow', 'beginner', 'single_choice', 'Which keyword checks an additional condition after an if statement?', 'elif', ['elseif', 'else if', 'then'], 'Python uses elif to check another condition when previous branches have not matched.'),
  q('py-if-04', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', 'A', ['B', 'A B', 'C'], 'An if-elif-else chain executes only the first matching branch.', 'x = 10\nif x > 5:\n    print("A")\nelif x > 8:\n    print("B")\nelse:\n    print("C")'),
  q('py-if-05', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', 'Even', ['Odd', 'Even Odd', 'No output'], 'Both the outer condition and the nested even-number condition are true.', 'x = 6\nif x > 2:\n    if x % 2 == 0:\n        print("Even")\n    else:\n        print("Odd")'),
  q('py-while-01', 'py-control-flow', 'beginner', 'single_choice', 'When does a while loop continue executing?', 'While its condition is truthy.', ['Only once.', 'Only when its condition is false.', 'Exactly ten times.'], 'A while loop repeatedly checks its condition before executing the loop body.'),
  q('py-while-02', 'py-control-flow', 'beginner', 'output', 'What does this program print?', '1\n2\n3', ['0\n1\n2', '1\n2\n3\n4', '3\n2\n1'], 'The loop prints the current value and increments it until the condition becomes false.', 'i = 1\nwhile i <= 3:\n    print(i)\n    i += 1'),
  q('py-while-03', 'py-control-flow', 'beginner', 'single_choice', 'Which statement increases i by one?', 'i += 1', ['i == 1', 'i -= 1', 'i + 1'], 'The augmented assignment operator changes the stored value of i.'),
  q('py-while-04', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', '10', ['4', '15', '6'], 'The loop adds 1 + 2 + 3 + 4 to total.', 'i = 1\ntotal = 0\nwhile i <= 4:\n    total += i\n    i += 1\nprint(total)'),
  q('py-while-05', 'py-control-flow', 'intermediate', 'single_choice', 'Why would this loop never terminate normally?', 'x is never updated.', ['print() cannot appear in loops.', 'x is a string.', 'while requires range().'], 'The condition remains true because x stays equal to 1.', 'x = 1\nwhile x < 5:\n    print(x)'),
  q('py-for-01', 'py-control-flow', 'beginner', 'output', 'What does this program print?', '[0, 1, 2, 3]', ['[1, 2, 3, 4]', '[0, 1, 2, 3, 4]', '[4]'], 'range(4) starts at zero and excludes the stop value.', 'print(list(range(4)))'),
  q('py-for-02', 'py-control-flow', 'beginner', 'output', 'What does this program print?', '1\n2\n3', ['1\n2\n3\n4', '0\n1\n2', '4'], 'range(1, 4) produces the values 1, 2 and 3.', 'for i in range(1, 4):\n    print(i)'),
  q('py-for-03', 'py-control-flow', 'beginner', 'single_choice', 'Which statement creates a range of even numbers from 2 through 8?', 'range(2, 9, 2)', ['range(2, 8, 2)', 'range(2, 9)', 'range(1, 9, 2)'], 'The step value is 2, and the stop value is excluded.'),
  q('py-for-04', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', '[5, 3, 1]', ['[5, 3, 1, 0]', '[1, 3, 5]', '[]'], 'A negative step decreases the sequence while stopping before zero.', 'print(list(range(5, 0, -2)))'),
  q('py-for-05', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', '6', ['5', '3', '2'], 'The inner loop runs three times for each of the two outer-loop iterations.', 'count = 0\nfor i in range(2):\n    for j in range(3):\n        count += 1\nprint(count)'),
  q('py-loop-01', 'py-control-flow', 'beginner', 'single_choice', 'Which keyword exits the nearest enclosing loop immediately?', 'break', ['continue', 'pass', 'else'], 'break terminates the nearest loop and continues execution after it.'),
  q('py-loop-02', 'py-control-flow', 'beginner', 'single_choice', 'Which keyword skips the remainder of the current loop iteration?', 'continue', ['break', 'pass', 'return'], 'continue moves execution to the next iteration of the loop.'),
  q('py-loop-03', 'py-control-flow', 'beginner', 'single_choice', 'What does the pass statement do?', 'Nothing; it acts as a placeholder statement.', ['Terminates the loop.', 'Restarts the program.', 'Skips every remaining iteration.'], 'pass is a valid statement used when no action is currently needed.'),
  q('py-loop-04', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', '0\n1\n2', ['0\n1\n2\n3', '1\n2\n3', '0\n1\n2\n3\n4'], 'The break executes before print(i) when i becomes 3.', 'for i in range(5):\n    if i == 3:\n        break\n    print(i)'),
  q('py-loop-05', 'py-control-flow', 'intermediate', 'output', 'What does this program print?', '1\n3', ['0\n2\n4', '0\n1\n2\n3\n4', '1\n2\n3'], 'continue skips printing every even number.', 'for i in range(5):\n    if i % 2 == 0:\n        continue\n    print(i)'),
]

// Section 4 · Strings and collections (lessons 12-15)
const section4: Question[] = [
  q('py-str-01', 'py-collections', 'beginner', 'output', 'What does this program print?', 'P', ['y', 'n', 'Python'], 'Python uses zero-based indexing, so index zero accesses the first character.', 'text = "Python"\nprint(text[0])'),
  q('py-str-02', 'py-collections', 'beginner', 'output', 'What does this program print?', '5', ['4', '6', 'Hello'], 'len() returns the number of characters in this string.', 'print(len("Hello"))'),
  q('py-str-03', 'py-collections', 'beginner', 'single_choice', 'Which method returns an uppercase version of a string?', 'upper()', ['uppercase()', 'capital()', 'large()'], 'upper() returns a string with its applicable characters converted to uppercase.'),
  q('py-str-04', 'py-collections', 'intermediate', 'output', 'What does this program print?', 'yth', ['Pyt', 'ytho', 'tho'], 'The slice starts at index 1 and excludes index 4.', 'text = "Python"\nprint(text[1:4])'),
  q('py-str-05', 'py-collections', 'intermediate', 'output', 'What does this program print?', 'Anand: 16', ['Anand: 8', 'name: 16', 'Anand: score * 2'], 'An f-string evaluates expressions inside braces and inserts their values into the string.', 'name = "Anand"\nscore = 8\nprint(f"{name}: {score * 2}")'),
  q('py-list-01', 'py-collections', 'beginner', 'single_choice', 'Which expression creates a Python list?', '[1, 2, 3]', ['(1, 2, 3)', '{1, 2, 3}', '"1, 2, 3"'], 'Square brackets create a list literal.'),
  q('py-list-02', 'py-collections', 'beginner', 'single_choice', 'Which method adds one item to the end of a list?', 'append()', ['add()', 'push()', 'join()'], 'append() adds its argument as a single item at the end of a list.'),
  q('py-list-03', 'py-collections', 'beginner', 'output', 'What does this program print?', '30', ['10', '20', 'IndexError'], 'Index -1 accesses the final element of a sequence.', 'numbers = [10, 20, 30]\nprint(numbers[-1])'),
  q('py-list-04', 'py-collections', 'intermediate', 'output', 'What does this program print?', '[1, 2, 3]', ['[1, 3]', '[1, 2, 2]', '[2, 2, 3]'], 'remove() removes only the first matching occurrence of the specified value.', 'numbers = [1, 2, 2, 3]\nnumbers.remove(2)\nprint(numbers)'),
  q('py-list-05', 'py-collections', 'intermediate', 'output', 'What does this program print?', '[1, 2, 3]', ['[1, 2]', '[3]', 'NameError'], 'Both variables refer to the same mutable list object.', 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)'),
  q('py-set-01', 'py-collections', 'beginner', 'single_choice', 'Which collection is immutable?', 'Tuple', ['List', 'Set', 'Dictionary'], 'Tuple elements cannot be reassigned after the tuple is created.'),
  q('py-set-02', 'py-collections', 'beginner', 'output', 'What does this program print?', '3', ['4', '2', '1'], 'Sets retain only unique elements.', 'print(len({1, 1, 2, 3}))'),
  q('py-set-03', 'py-collections', 'beginner', 'single_choice', 'Which expression creates an empty set?', 'set()', ['{}', '[]', '()'], 'Empty braces create a dictionary. set() creates an empty set.'),
  q('py-set-04', 'py-collections', 'intermediate', 'output', 'What does this program print?', '[2, 3]', ['[1, 2, 3, 4]', '[1, 4]', '[1, 2, 3]'], 'The & operator finds the intersection of two sets. sorted() makes the displayed order deterministic.', 'a = {1, 2, 3}\nb = {2, 3, 4}\nprint(sorted(a & b))'),
  q('py-set-05', 'py-collections', 'intermediate', 'single_choice', 'Which expression creates a tuple containing exactly one integer?', '(5,)', ['(5)', '[5]', '{5}'], 'A trailing comma is required to distinguish a single-element tuple from a parenthesized expression.'),
  q('py-dict-01', 'py-collections', 'beginner', 'single_choice', 'Which collection stores key-value pairs?', 'Dictionary', ['List', 'Tuple', 'Set'], 'A dictionary maps unique keys to associated values.'),
  q('py-dict-02', 'py-collections', 'beginner', 'output', 'What does this program print?', 'Anand', ['name', '19', 'student'], 'A dictionary value can be accessed using its corresponding key.', 'student = {"name": "Anand", "age": 19}\nprint(student["name"])'),
  q('py-dict-03', 'py-collections', 'beginner', 'single_choice', 'How can an existing dictionary value be updated?', 'student["age"] = 20', ['student("age") = 20', 'student.age = 20', 'student.append(20)'], 'Assignment through a dictionary key creates or updates its associated value.'),
  q('py-dict-04', 'py-collections', 'intermediate', 'output', 'What does this program print?', '0', ['None', '10', 'KeyError'], 'get() returns the supplied default when the requested key is missing.', 'data = {"a": 10}\nprint(data.get("b", 0))'),
  q('py-dict-05', 'py-collections', 'intermediate', 'output', 'What does this program print?', '3 2', ['1 3', '3 3', '1 2'], 'Repeated dictionary keys retain the last assigned value, so the dictionary contains two unique keys.', 'data = {"a": 1, "b": 2, "a": 3}\nprint(data["a"], len(data))'),
]

// Section 5 · Reusable programs (lessons 16-18)
const section5: Question[] = [
  q('py-func-01', 'py-functions', 'beginner', 'single_choice', 'Which keyword defines a function?', 'def', ['function', 'func', 'define'], 'Python uses def followed by a function name and parameter list.'),
  q('py-func-02', 'py-functions', 'beginner', 'single_choice', 'Which keyword sends a value back to a function’s caller?', 'return', ['print', 'break', 'yield'], 'return ends the ordinary function call and provides its return value to the caller.'),
  q('py-func-03', 'py-functions', 'beginner', 'output', 'What does this program print?', 'Hello', ['greet', 'None', 'No output'], 'Calling greet() executes the statements in its body.', 'def greet():\n    print("Hello")\n\ngreet()'),
  q('py-func-04', 'py-functions', 'beginner', 'output', 'What does this program print?', '9', ['45', '20', 'None'], 'The arguments 4 and 5 are passed to the parameters and added.', 'def add(a, b):\n    return a + b\n\nprint(add(4, 5))'),
  q('py-func-05', 'py-functions', 'intermediate', 'output', 'What does this program print?', 'Hi\nNone', ['Hi\nHi', 'None\nHi', 'Hi'], 'A function without an explicit return value returns None.', 'def show():\n    print("Hi")\n\nresult = show()\nprint(result)'),
  q('py-func-06', 'py-functions', 'advanced', 'output', 'What does this program print?', '13', ['11', '16', '10'], 'calculate(4) calls double(5), which returns 10. Adding 3 gives 13.', 'def double(x):\n    return x * 2\n\ndef calculate(x):\n    return double(x + 1) + 3\n\nprint(calculate(4))'),
  q('py-scope-01', 'py-functions', 'beginner', 'single_choice', 'What is a local variable?', 'A variable defined within a function’s local scope.', ['A variable available everywhere automatically.', 'A variable stored permanently in a file.', 'A variable containing only text.'], 'A local variable belongs to the function’s local namespace and is normally accessed within that function.'),
  q('py-scope-02', 'py-functions', 'beginner', 'output', 'What does this program print?', 'Student', ['name', 'None', 'TypeError'], 'The default argument is used because the caller supplies no value.', 'def greet(name="Student"):\n    print(name)\n\ngreet()'),
  q('py-scope-03', 'py-functions', 'beginner', 'single_choice', 'Which call supplies a keyword argument to a function defined as def greet(name):?', 'greet(name="Anand")', ['greet("Anand")', 'greet()', 'greet["Anand"]'], 'A keyword argument explicitly specifies the parameter name.'),
  q('py-scope-04', 'py-functions', 'intermediate', 'output', 'What does this program print?', '20\n10', ['20\n20', '10\n10', '10\n20'], 'The assignment inside change() creates a local x without modifying the global x.', 'x = 10\n\ndef change():\n    x = 20\n    print(x)\n\nchange()\nprint(x)'),
  q('py-scope-05', 'py-functions', 'advanced', 'output', 'What does this program print?', '[1]\n[1, 2]', ['[1]\n[2]', '[1, 2]\n[1, 2]', 'TypeError'], 'Default argument objects are created when the function is defined. The mutable default list is reused between calls.', 'def collect(item, items=[]):\n    items.append(item)\n    return items\n\nprint(collect(1))\nprint(collect(2))'),
  q('py-module-01', 'py-functions', 'beginner', 'single_choice', 'Which keyword makes a module available for use?', 'import', ['include', 'require', 'using'], 'The import statement loads a module and makes its contents accessible through the imported name.'),
  q('py-module-02', 'py-functions', 'beginner', 'output', 'What does this program print?', '5.0', ['5', '625', '25.0'], 'math.sqrt() returns the square root as a floating-point number.', 'import math\nprint(math.sqrt(25))'),
  q('py-module-03', 'py-functions', 'beginner', 'single_choice', 'Which module provides mathematical functions such as sqrt()?', 'math', ['random', 'os', 'time'], 'The math standard-library module provides common mathematical functions and constants.'),
  q('py-module-04', 'py-functions', 'intermediate', 'output', 'What does this program print?', '24', ['16', '10', '4'], 'factorial(4) calculates 4 × 3 × 2 × 1.', 'from math import factorial\nprint(factorial(4))'),
  q('py-module-05', 'py-functions', 'advanced', 'output', 'What does this program print?', '6', ['5', '7', '6.1'], 'ceil(3.2) returns 4, while floor(2.9) returns 2. Their sum is 6.', 'import math as m\nfrom math import floor\n\nprint(m.ceil(3.2) + floor(2.9))'),
]

// Section 6 · Practical Python (lessons 19-20)
const section6: Question[] = [
  q('py-file-01', 'py-practical', 'beginner', 'single_choice', 'Which keyword handles an exception raised inside a try block?', 'except', ['catch', 'error', 'throw'], 'Python uses except clauses to handle matching exceptions.'),
  q('py-file-02', 'py-practical', 'beginner', 'single_choice', 'Which file mode opens an existing text file for reading?', '"r"', ['"w"', '"a"', '"x"'], 'Mode r opens a file for reading. It does not create a missing file.'),
  q('py-file-03', 'py-practical', 'beginner', 'single_choice', 'What is the primary benefit of using with open(...) as file:?', 'The file is closed automatically when the context exits.', ['The file is always encrypted.', 'The file can never produce an error.', 'The file is permanently locked.'], 'The file context manager ensures cleanup even when an exception occurs inside the block.'),
  q('py-file-04', 'py-practical', 'intermediate', 'output', 'What does this program print?', 'Invalid division', ['0', 'Infinity', '10'], 'Dividing by zero raises ZeroDivisionError, which is handled by the except block.', 'try:\n    print(10 / 0)\nexcept ZeroDivisionError:\n    print("Invalid division")'),
  q('py-file-05', 'py-practical', 'advanced', 'output', 'What does this program print?', 'Python C', ['C', 'Python', 'PythonC'], 'Write mode creates or truncates the file. Append mode adds text without removing existing content.', 'with open("sample.txt", "w", encoding="utf-8") as file:\n    file.write("Python")\n\nwith open("sample.txt", "a", encoding="utf-8") as file:\n    file.write(" C")\n\nwith open("sample.txt", "r", encoding="utf-8") as file:\n    print(file.read())'),
  q('py-oop-01', 'py-practical', 'beginner', 'single_choice', 'Which keyword defines a class?', 'class', ['object', 'def', 'struct'], 'The class keyword defines a new class.'),
  q('py-oop-02', 'py-practical', 'beginner', 'single_choice', 'What is an object in object-oriented programming?', 'An instance of a class.', ['Always a function.', 'Always an integer.', 'A programming keyword.'], 'An object created from a class has its own identity and can store attributes and access methods.'),
  q('py-oop-03', 'py-practical', 'beginner', 'single_choice', 'Which method commonly initializes a newly created instance?', '__init__', ['__start__', '__main__', 'init()'], '__init__ initializes an instance after it has been created.'),
  q('py-oop-04', 'py-practical', 'beginner', 'single_choice', 'What does self conventionally refer to inside an instance method?', 'The current instance.', ['The entire Python interpreter.', 'The parent directory.', 'The class name as a string.'], 'self is the conventional first parameter of an instance method and refers to the instance on which it is called.'),
  q('py-oop-05', 'py-practical', 'advanced', 'output', 'What does this program print?', '4 6', ['3 6', '5 5', '4 7'], 'Each Counter instance maintains its own value. Instance a is increased twice, while instance b is increased once.', 'class Counter:\n    def __init__(self, start):\n        self.value = start\n\n    def increase(self):\n        self.value += 1\n\na = Counter(2)\nb = Counter(5)\n\na.increase()\na.increase()\nb.increase()\n\nprint(a.value, b.value)'),
]

export const pythonQuestions: Question[] = [...existingQuestions, ...section1, ...section2, ...section3, ...section4, ...section5, ...section6]

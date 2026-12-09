# Phase 3 C curriculum audit

## Scope and reference

The [W3Schools C tutorial](https://www.w3schools.com/c/index.php) is the coverage reference. Kidquill's explanations and C examples are original. The owner authorized Phase 3 local work while Phase 2 live email verification remains a public-release blocker. The draft plan's review-first sequence was replaced by incremental local implementation and verification across all requested areas.

The [generated map](../artifacts/phase3/curriculum-map.json) lists all 61 stable practice-set sequences, all 320 question IDs with difficulty and supplemental concept tags, and the question and reference links for each reading. `npx vite-node scripts/audit-curriculum.ts` regenerates it. All local sequences matched the checked-in Supabase grading snapshot exactly. [Reference checks](../artifacts/phase3/reference-check.json) returned HTTP 200 for all 32 unique links.

## Coverage and instructional order

| Published practice topic | Sets / questions | Coverage and reading changes |
| --- | ---: | --- |
| `fundamentals` | 4 / 20 | Entry point, statements, build process, headers and basic prints. Split program structure from output and comments so each has a focused objective. |
| `variables` | 6 / 30 | Types, initialization, conversions, scope and constants. Teach variables first, then conversion before learners encounter mixed-type expressions. |
| `io` | 6 / 30 | Output formats, assignment count and bounded input, with isolated stream/error items. Introduce `printf` before input, preview the simple input guard before the dedicated branch lesson, and teach file streams later. |
| `operators` | 7 / 40 | Arithmetic, ordering, comparisons, short-circuiting, bitwise and overflow reasoning. Teach truth values before conditionals; advanced operator cases remain in existing practice. |
| `conditions` | 7 / 40 | Branch order, `switch`, fallthrough and conditional expressions. Moves after truth values in the reading route. |
| `loops` | 7 / 40 | Counted and conditional loops, loop control, invariants and sentinels. Teach loop boundaries before walking arrays. |
| `arrays` | 6 / 30 | Indexes, bounds, count, matrices and parameter decay. Establish zero-based storage and count before strings and pointer arithmetic. |
| `strings` | 6 / 30 | Null termination, capacities, comparison, literals and string functions. Distinguish length and capacity before asking learners to manipulate buffers. |
| `functions` | 6 / 30 | Prototypes, return values, parameter copies and scope, with some recursion, structures and callback questions. Teach value parameters before mutation through pointers. |
| `pointers` | 6 / 30 | Addresses, dereference, aliasing, bounds, lifetimes and allocation. Teach object lifetime and null checks before allocation, ownership and resizing. |
| **Total** | **61 / 320** | No set, question ID, option ID, answer key or scored attempt schema changed. |

### Gaps and dispositions

- **Missing objectives and explanations:** the former lessons were graded sets without explicit reading objectives. The roadmap adds 14 short readings with local completion evidence, including type conversion, constants, file handling, structures, and dynamic memory. Structures/file handling teaches introductory streams and members; it links the existing `file-error` and `return-struct` items and labels the absence of a dedicated quiz. Dynamic memory links into existing pointer sets instead of duplicating them.
- **Prerequisites:** reading order explicitly builds statements → values → truth tests → branches → loops → arrays → strings, then functions → addresses/lifetime → ownership. Simplified `if` and `NULL` are explained inline in input examples; reference/address interpretation is taught later in the pointers reading. The original practice order is still available and no lesson is locked.
- **Duplicates:** there were no exact duplicates by normalized prompt, snippet, and option texts, and each question occupies one position in the stable set snapshot. Repetition of ideas such as one-past indexing and null checks is retained as practice; this is not a claim that no two questions exercise the same concept.
- **Difficulty:** the existing labels place `c-io-practice-puts-diff` (recalling `fputs`) in advanced, although its required reasoning is closer to beginner/intermediate. `c-functions-practice-return-struct` is intermediate but assumes structures that were not previously taught. In contrast, allocation-size overflow and C17 argument evaluation order are appropriate advanced items. These classifications are editorial findings; changing a label currently regroups the ordered sets, so labels were left intact.
- **Remaining topics:** standalone enum/union lessons, larger file projects, callback design and data structures are listed as unavailable. Multidimensional arrays, recursion, and advanced conversions have some practice coverage, but the short readings are not full chapters on them. The reference map does not claim full W3Schools coverage.

## Set-by-set review

Positions below are in the published order within each topic. The JSON map lists the stable question IDs at each position. Prerequisites are recommendations for instructors and learners; every set remains open. Similar objectives across sets are deliberate practice repetitions.

| Topic / set | Published level | Objective and prerequisite findings |
| --- | --- | --- |
| Fundamentals 1 | Beginner | Identify `main`, statements, comments, and tools. The opening output item previews arithmetic and `printf` before either dedicated lesson. |
| Fundamentals 2 | Beginner | Recognize source files, case sensitivity, and brace-delimited blocks after reading program structure. |
| Fundamentals 3 | Beginner | Read identifiers, indentation, block comments, and exit status. Reinforces source reading from sets 1–2. |
| Fundamentals 4 | Intermediate | Explain translation, diagnostics, headers, and implicit success at the end of `main`. Requires the basic build and entry-point model. |
| Variables 1 | Beginner | Choose types and interpret literals, assignment, and `const`. Constant qualification has a separate reading. |
| Variables 2 | Beginner | Distinguish declaration and assignment; choose `double` and reason about unsigned range. Builds on simple variables. |
| Variables 3 | Beginner | Identify initializer syntax, `sizeof` and `bool`. `size_t` and initializer lists preview later array work. |
| Variables 4 | Intermediate | Predict truncation, promotions, shadowing, and initialization by storage duration. Scope is reinforced in Functions. |
| Variables 5 | Intermediate | Reason about casts, range, and `typedef` after types and conversions. Fixed-width availability needs more context than the introductory reading provides. |
| Variables 6 | Advanced | Distinguish signed/unsigned conversion, floating equality, and integer constant expressions. The enum item goes beyond the published readings. |
| I/O 1 | Beginner | Match headers and formats and interpret input return values. Needs basic variables and address syntax for the input item. |
| I/O 2 | Beginner | Pick an output operation or format for text, a character, a number, or a string. Text output is introduced before formatted input. |
| I/O 3 | Beginner | Recognize `stdout`, character input types, input failure, and whitespace behavior. `getchar`/`EOF` extend beyond the reading’s `fgets` example. |
| I/O 4 | Intermediate | Apply field width and precision and reason about bounded line reads. Requires formats and buffer capacity. |
| I/O 5 | Intermediate | Match `double` input formats, handle whitespace, and distinguish standard streams. Requires formatted input and a stream model. |
| I/O 6 | Advanced | Interpret formatting/parsing return values and file errors. Mixes advanced bounds and parsing with simple `fputs` recall. |
| Operators 1 | Beginner | Evaluate division, remainder, comparison, precedence, and logical tests. Uses the prior types and conversion readings. |
| Operators 2 | Beginner | Trace arithmetic, relational tests, logical negation, and prefix update after basic expressions. |
| Operators 3 | Beginner | Trace postfix and compound assignments; use parentheses and identify division by zero. Builds on set 2. |
| Operators 4 | Intermediate | Explain short-circuiting, signed remainder, comma, and bitwise combination. Bitwise operations extend beyond the reading. |
| Operators 5 | Intermediate | Interpret shifts, complement, and associativity after integer expressions and bitwise operators. |
| Operators 6 | Advanced | Recognize dependencies, invalid shifts, and signed overflow; contrast unsigned wrap. Requires integer ranges and bitwise work. |
| Operators 7 | Advanced | Reason about negative parity tests, precedence traps, unevaluated `sizeof`, and compound assignment evaluation. Mixes tracing and C17 evaluation rules. |
| Conditions 1 | Beginner | Predict truth tests and branch selection; identify `break`, `default`, and `?:`. Builds on operators and booleans. |
| Conditions 2 | Beginner | Write and trace `if` chains, including negative truth values and mutually exclusive branches. Reinforces set 1. |
| Conditions 3 | Beginner | Identify valid case labels, switch value types, and false values. Constant-expression details recur at higher difficulty. |
| Conditions 4 | Intermediate | Trace nested branch binding, empty bodies, grouped labels, and fallthrough. Needs branch and switch syntax. |
| Conditions 5 | Intermediate | Find duplicate cases, assignments in conditions, and issues with fallback placement. Needs expression side effects and branch ordering. |
| Conditions 6 | Advanced | Reason about null guards, pointer truth, conditional types, and case promotions. The pointer items assume a later reading. |
| Conditions 7 | Advanced | Trace `break`/`continue` when loops and switches interact, and interpret conditional-expression restrictions. Assumes loops and types. |
| Loops 1 | Beginner | Trace iteration count and test timing, including `do` and `continue`. Needs expressions and truth tests. |
| Loops 2 | Beginner | Identify initialization, update, and termination points in `while` and `for`. Reinforces basic tracing. |
| Loops 3 | Beginner | Use inclusive bounds, multiple-step updates, sentinels, and accumulators. Needs a clear loop control model. |
| Loops 4 | Intermediate | Trace nested scopes, inner exits, and updates after `continue`. Needs all three loop control forms. |
| Loops 5 | Intermediate | Compare equivalent loops and diagnose empty bodies or moving exit conditions. Empty input also relies on I/O. |
| Loops 6 | Advanced | Design unsigned countdowns and explain loop invariants and progress. Needs unsigned arithmetic and tracing. |
| Loops 7 | Advanced | Reason about input loops, range halving, and guard placement when rewriting loops. Requires input checks and array bounds for search. |
| Arrays 1 | Beginner | Identify indexes, bounds, initialization, element sizes, and writes. Builds on variables and iteration. |
| Arrays 2 | Beginner | Declare arrays, infer element counts, and find the last index. Reinforces basic array storage. |
| Arrays 3 | Beginner | Read and update elements and distinguish count from capacity. The input item also needs formatted input. |
| Arrays 4 | Intermediate | Reason about copying, parameter bounds, designated initialization, and matrix indexes. Functions and multidimensional types are prerequisites. |
| Arrays 5 | Intermediate | Pass or trace matrices, swap and shift elements, and initialize maxima safely. Builds on functions, bounds and matrix indexes. |
| Arrays 6 | Advanced | Handle overlapping moves, byte counts, row bounds, and VLAs. Requires pointers, standard-library contracts, and C17 VLA availability. |
| Strings 1 | Beginner | Distinguish null termination, length, storage, and comparison. Assumes arrays and zero-based indexing. |
| Strings 2 | Beginner | Read literals, escapes, empty strings and first characters; estimate required capacity. Reinforces storage and terminators. |
| Strings 3 | Beginner | Trace character edits and literal concatenation and account for newline and terminator space. Needs writable character arrays. |
| Strings 4 | Intermediate | Reason about first-null boundaries, append/copy capacity, and `strcmp` sign. Needs termination and library return conventions. |
| Strings 5 | Intermediate | Search strings and remove newlines. A search result needs null and pointer interpretation from the later pointers reading. |
| Strings 6 | Advanced | Explain bounded operations, terminator search, UTF-8 byte counts, and literal identity. Needs string and pointer semantics. |
| Functions 1 | Beginner | Read prototypes and return types and distinguish pass-by-value from caller state. Assumes declarations and expressions. |
| Functions 2 | Beginner | Distinguish calls, arguments, parameters, and definitions. Reinforces basic signatures. |
| Functions 3 | Beginner | Store results and recognize focused functions and multiargument calls. Builds on prototypes and return values. |
| Functions 4 | Intermediate | Check argument types and trace early returns and simple recursion. Recursion extends beyond the short functions reading. |
| Functions 5 | Intermediate | Predict pointer mutation, static local behavior, structure returns and use across files. Requires pointers, structures and build context. |
| Functions 6 | Advanced | Reason about linkage, callback calls, array return restrictions, and argument evaluation order. Callback and linkage design lack a dedicated reading. |
| Pointers 1 | Beginner | Take addresses, dereference, mutate, and identify null and lifetime constraints. Offset reasoning assumes arrays. |
| Pointers 2 | Beginner | Recognize pointer declarations and trace simple aliases and null checks. Reinforces pointer validity. |
| Pointers 3 | Beginner | Distinguish copying a pointer from copying its target and read multiple declarators. Needs type and expression basics. |
| Pointers 4 | Intermediate | Distinguish const pointer forms and double pointers, subtract related pointers, and check `malloc`. Requires constants, arrays, and allocation. |
| Pointers 5 | Intermediate | Recognize valid `free` arguments, size allocations and identify escaping locals. Needs lifetime and ownership. |
| Pointers 6 | Advanced | Reason about `realloc`, bounds on pointer arithmetic/comparison, allocation overflow, and ownership. Requires allocation and array bounds. |

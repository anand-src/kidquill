export const collections = {
  loops: [String.raw`
while-keyword§Which keyword starts a loop whose condition comes before its body and has no separate update expression?§while§switch§return§while checks the condition before each pass through its body.
iteration§What is one execution of a loop body called?§An iteration§A declaration§A conversion§An iteration is one pass through the body.
while-start§If a while condition is false on its first check, how many times is the body entered?§Zero§Once§Until it becomes true§while tests its condition before entering the body.
for-init§How often does the initialization clause of a for execute on one entry to the loop?§Once§Once per completed pass§Only after the body§The initialization clause sets up the loop before the first condition check.
for-update§Where is the usual counter update written in for (setup; test; update)?§The third clause§The first clause§The condition clause§The third clause is evaluated between a body iteration and the next condition check.
loop-break§Which statement exits the innermost enclosing loop when not inside a nested switch?§break;§continue;§case 0:§break terminates the nearest loop or switch that encloses it.
decrement§Which update counts down one step when i is a signed int greater than zero?§--i§++i§i += 2§Decrement decreases the stored value by one.
step-two§Which update advances an integer counter by two each pass?§i += 2§i++§i = 2§Adding two to the stored value preserves the progression.
inclusive§Which header visits every value from 1 through 4 in order?§for (int i = 1; i <= 4; ++i)§for (int i = 1; i < 4; ++i)§for (int i = 0; i <= 4; ++i)§Start at one and include four by using <=.
nontermination§What is a common cause of a counting while loop that never finishes?§Its body never changes the counter used by the test§Its counter starts at zero§Its body contains two statements§If nothing changes a true condition to false and no exit runs, the loop does not terminate.
sentinel§What is a sentinel value used for in an input loop?§Marking the end of useful input§Holding the sum of every input§Selecting the integer type§A sentinel is a distinguished value that signals the loop should stop processing inputs.
accumulator§Which starting value gives an integer running sum the correct empty total?§0§1§-1§Zero is the additive identity; adding no values leaves a total of zero.
product§Which starting value should an accumulator use to multiply a series of positive ints?§1§0§-1§One is the multiplicative identity and lets the first factor contribute normally.
`, String.raw`
nested-count§How many iterations of the inner body does this code report?§6§5§9§The inner body runs three times for each of the two outer iterations.§int n = 0;⏎for (int i = 0; i < 2; ++i) {⏎    for (int j = 0; j < 3; ++j) {⏎        ++n;⏎    }⏎}⏎printf("%d", n);
scope§Can a variable declared in a for initializer be referred to by name after the loop ends?§No, its scope ends with the loop§Yes, until the function returns§Only if it is decremented§The loop’s scope covers its clauses and body, not statements that follow.
continue-update§If continue runs in a for body, what happens before the next test?§The update clause runs if present§The initializer runs again§The loop always exits§continue transfers to the continuation point, so the third clause still runs.
while-continue§In a while loop, where does continue transfer control?§Back to the condition check§To the statement after the loop§To a for-style update clause§A while loop has no separate update clause; the condition is checked again.
skips§What sequence does this loop print?§013§0123§2§The continue skips only the print for i equal to 2.§for (int i = 0; i < 4; ++i) {⏎    if (i == 2) continue;⏎    printf("%d", i);⏎}
inner-break§A break is executed inside the inner of two nested loops. What happens?§The inner loop ends and outer execution continues§Both loops end§Only the outer loop ends§break targets the nearest loop unless a closer switch contains it.
semicolon§Why might for (int i = 0; i < 3; ++i); followed by puts print only once?§The semicolon is the loop body§puts cannot be used in a loop§The loop runs only its initialization§The empty statement repeats; the later puts is separate.
first-match§After finding the desired element in a simple search loop, what can end the search immediately?§break§continue§An extra comparison with no branch§Once the result is saved, break stops further iterations.
moving-goal§Why copy a changing loop bound before a loop if you intend a fixed number of passes?§The condition can otherwise see a new bound each time§C checks every bound only once§A copied bound makes every iteration constant time§Regular loop conditions are evaluated repeatedly and use the current values.
omitted-condition§In for (;;), how does the missing condition behave?§As a nonzero condition§As false§As a syntax error§A missing for condition is treated as a nonzero constant; an explicit exit is needed to stop.
loop-equivalence§Which loop checks at the bottom even after a continue in the body?§do-while§while§for§The continuation point of do-while leads to its final condition.
empty-input§For an average, what must be checked after summing inputs until a sentinel?§That the count is nonzero before division§That the sentinel is part of the sum§That the count is always even§An immediate sentinel can leave zero values; there is no average to divide for.
`, String.raw`
unsigned-reverse§Why does for (size_t i = n; i >= 0; --i) fail as a countdown?§An unsigned i is always at least zero§size_t cannot be decremented§The initializer executes every pass§An unsigned counter wraps from zero to its maximum rather than becoming negative.
reverse-idiom§Which header visits valid indexes in reverse without decrementing zero?§for (size_t i = n; i > 0; ) { use(--i); }§for (size_t i = n; i >= 0; --i) { use(i); }§for (size_t i = n; i > 0; --i) { use(i); }§Check that i is positive first, then subtract one to select the last unused valid index.
invariant§What is a loop invariant?§A condition true at a designated point on each iteration§A variable whose value never changes§A rule that every loop must execute once§An invariant describes maintained state, such as a prefix already being sorted.
progress-measure§What helps show that a loop must terminate?§A nonnegative remaining-work measure that strictly decreases§An invariant that is always true by itself§Updating unrelated variables repeatedly§A decreasing nonnegative integer cannot decrease forever.
digits§For small positive integer n, what does repeatedly doing n /= 10 until zero remove each time?§One decimal digit from the right§One bit from the left§An arbitrary number of even digits§Integer division by ten truncates the ones digit of a positive value.
read-loop§Which condition should control a loop that processes an int after each scanf("%d", &n)?§scanf("%d", &n) == 1§!feof(stdin) alone§n != 0 before reading it§Process the value only after a successful assignment; checking EOF alone misses matching failures.
half-search§In a binary search on a sorted array, which update shows progress when the middle element is too small?§Move the lower bound past the middle§Use the middle again as an unchanged lower bound§Move the upper bound below all valid values§Discard the middle and all smaller candidates. Keeping the middle can stall.
while-vs-for§When converting for (init; cond; update) to while, what must continue paths still do?§Run update before testing cond again§Run init again§Skip directly to the first body statement§A naive while conversion can miss update on continue and change behavior.
limit-check§Why can a signed loop that increments through INT_MAX have undefined behavior?§The final increment may overflow before the next condition test§Comparison at INT_MAX is undefined§INT_MAX is unsigned on every compiler§Stop before the exceeding increment or exit from the final iteration explicitly.
guard-count§Which guard avoids overreading a when looking for a zero in n elements?§i < n && a[i] != 0§a[i] != 0 && i < n§i <= n && a[i] != 0§Check the boundary first. Short circuiting then skips the element access at i equal to n.
`],
  arrays: [String.raw`
decl§Which declaration creates five int elements?§int values[5];§int values = 5;§int[5] values;§The bracketed bound follows the declarator name.
element-type§What type is each element of int samples[4]?§int§size_t§A pointer to int§An array stores elements of its declared element type.
infer§How many elements does int a[] = {4, 6, 8}; define?§3§2§A size selected at runtime§With no bound and a list of three entries, the array has three elements.
last§What is the final valid index in an array of n elements when n is positive?§n - 1§n§n + 1§Counting starts at zero and ends just before the element count.
zero-initializer§What does int data[4] = {0}; do?§Sets every element to zero§Sets only data[3] to zero§Leaves all elements indeterminate§The first initializer is zero, and the omitted elements are zero-initialized.
read-update§Which statement changes the third int in a to 12?§a[2] = 12;§a[3] = 12;§a = 12;§The third element is indexed by 2.
positions§Does assigning a[0] automatically change a[1]?§No, they are separate element objects§Yes, arrays duplicate every assignment§Only when a has exactly two elements§Writing one element leaves the others unchanged.
total§What is the sum printed by this traversal?§9§6§12§The loop adds each of the three int elements, including the first and last.§int a[] = {2, 3, 4};⏎int s = 0;⏎for (int i = 0; i < 3; ++i) {⏎    s += a[i];⏎}⏎printf("%d", s);
scan-element§Which argument lets scanf write a %d value into a[1]?§&a[1]§a[1]§&a§The conversion needs an int pointer to the specific element.
count-not-capacity§In a partially used array, what should the program track separately from capacity?§The number of initialized, meaningful entries§The indentation of the array definition§The size of every enum in the program§Capacity is space available. A separate length records how many entries belong to the logical collection.
`, String.raw`
copy§Can two ordinary int arrays be copied with dst = src; in C?§No, copy elements explicitly or use a suitable byte-copy function§Yes, when both arrays have equal bounds§Yes, after assigning dst[0]§Arrays are not assignable objects. Match sizes and copy the appropriate elements.
param-bound§When calling void show(int a[], size_t n), why pass n?§The array parameter is adjusted to a pointer and carries no element count§Integer arrays always end with zero§The callee uses n to create the original array§Pass the length alongside the pointer so the function can stay within bounds.
array-designated§What does this designated initializer print?§7 0§0 7§7 7§The initializer sets index two. The missing element at index one is zero.§int a[4] = {[2] = 7};⏎printf("%d %d", a[2], a[1]);
matrix§How many int elements does int grid[2][3] hold in total?§6§5§3§There are two rows, each an array of three int elements.
matrix-index§Which expression names row 1, column 2 of a matrix when indexes are already zero-based?§grid[1][2]§grid[2][1]§grid[1, 2]§Index the outer array for the row, then the inner array for the column.
matrix-param§Which parameter can receive a two-dimensional int array with three columns?§int a[][3]§int **a§int a[][]§The parameter becomes a pointer to a row of three ints. The inner bound is needed.
swap§Why save a[i] in a temporary before assigning a[j] to a[i] during a swap?§The original a[i] would otherwise be lost§C arrays cannot contain equal values§Assignment can only write into temporary variables§A swap must preserve one value while overwriting its original position.
max-init§Why initialise a maximum from a[0] after confirming a is nonempty?§Starting from zero gives the wrong result for all-negative input§Positive values can never be compared with zero§a[0] is always the largest item§The first known element is a candidate regardless of sign.
shift-right§How should you shift an occupied array region one place right in place, with room at the end?§Move elements from right to left§Move elements from left to right§Assign every destination from a[0]§Copy from high indexes first so you do not overwrite the next source element.
matrix-output§What does this indexing expression print?§5§3§6§Row one is the second row, and column zero is its first element.§int g[2][2] = {⏎    {2, 3},⏎    {5, 6}⏎};⏎printf("%d", g[1][0]);
`, String.raw`
memmove§Which library function supports copying overlapping regions of one array?§memmove§memcpy§memcmp§memmove is specified as if it uses a temporary buffer, so overlapping ranges work.
array-address§For int a[3], what type has &a?§Pointer to an array of three int§Pointer to pointer to int§Pointer to one int§Address-of prevents the array-to-pointer conversion and takes the address of the entire array.
row-bounds§Can g[0][3] read the first element of the next row when int g[2][3] is declared?§No, it is beyond the first row’s valid element indexes§Yes, contiguous storage makes it always valid§Yes, provided g is not const§The second index must stay within the selected row array even though rows are contiguous.
byte-count§For size_t count with an int *p, what should be passed as the memcpy byte count after validating capacity and multiplication?§count * sizeof *p§count§sizeof p§Copy length is in bytes. sizeof p measures the pointer rather than an element.
vla§What does a positive runtime bound in int a[n]; mean inside a function, on a C17 implementation supporting VLAs?§a has a variable-length array type§a holds a single pointer object§a is always an array of n bytes§A variable-length array has a bound determined at runtime and stores n int elements.
`],
  strings: [String.raw`
literal-quotes§Which token is a C string literal containing the letter x?§"x"§'x'§x§Double quotes make a string literal. Single quotes make a character constant.
empty-string§Which initializer gives a writable empty string?§char empty[1] = "";§char empty[1] = {'x'};§char empty[1] = {' '};§The empty literal initializes a single terminating null byte.
capacity§How much space is needed to store "cat" as a C string?§At least four char elements§Exactly three char elements§One char element§There are three letters and a terminating null byte.
first-character§How do you read the first character of a valid nonempty string s?§s[0]§s[1]§s[-1]§String characters occupy an array starting at index zero.
escape-tab§Which escape represents a horizontal tab in a C string?§\t§\n§\\§Backslash followed by t represents a horizontal tab.
quote-escape§Which escape writes a double quote inside a double-quoted literal?§\"§\0§\n§Escaping the quote keeps it from closing the literal.
empty-test§How can you test whether a valid string s is empty without measuring its full length?§s[0] == '\0'§s[1] == '\0'§s == ""§An empty string has the terminator at its first position.
write-letter§What text is printed after the first character changes?§hat§cat§h§The initialized array is writable, and the other characters and terminator remain unchanged.§char s[] = "cat";⏎s[0] = 'h';⏎printf("%s", s);
newline-capacity§How many non-null characters does the literal "A\n" contain?§2§3§1§The newline escape denotes one character after A.
literal-concat§What string results from adjacent literals "code" "quiz"?§codequiz§code quiz§quiz§Adjacent literals are concatenated during translation without adding a space.
`, String.raw`
first-null§What length is printed for this array?§1§3§4§strlen stops at the first null byte even though more array elements follow.§char s[] = {'a', '\0', 'b', '\0'};⏎printf("%zu", strlen(s));
missing-null§Why is char s[3] = "dog"; unsuitable as the argument for an unbounded %s?§It has no room for a terminating null byte§It allocates too many elements§It stores a pointer instead of the letters§C permits this initialization, but no terminator is stored. An unbounded string operation is invalid.
append-capacity§What minimum capacity is needed to append "cd" to the string "ab" using strcat?§5 chars§4 chars§6 chars§Four letters plus one final null byte fit in five chars. strcat replaces the former terminator.
copy-terminator§What does strcpy copy besides the source characters?§The terminating null byte§All bytes in the source array after the terminator§The source pointer’s object representation§strcpy copies a string including its terminator. The destination must have enough space and must not overlap the source.
compare-sign§How do you test that strcmp(a, b) sorts a before b?§strcmp(a, b) < 0§strcmp(a, b) == -1§strcmp(a, b) > 0§Only the sign of a nonzero strcmp result is specified, not its magnitude.
find-char§What does strchr(s, 'x') return when x is absent from a valid string s?§A null pointer§A pointer to the first byte§The string length as int§strchr returns a pointer to the first match, or null if no match exists.
find-last§Which C library function finds the last occurrence of a character in a string?§strrchr§strchr§strlen§strrchr searches for the last match, whereas strchr finds the first.
find-substring§Which function searches for a substring such as "cat" inside a larger C string?§strstr§strchr§strcat§strstr finds a substring and returns a pointer to its first occurrence or null.
newline-removal§If a string from fgets contains a newline, how can you remove it without deleting the last character of a line with no newline?§Find '\n' and replace it with '\0' only if found§Always overwrite the last character§Always write '\0' at index one§A short buffer or an input file without a final newline can produce a string with no newline.
string-weeks§Which type suits an array of pointers to string literals for seven weekday names?§const char *days[7]§char days[7]§const char days§Each entry is a pointer through which the literal cannot be modified.
`, String.raw`
strncpy§Why may a buffer filled by strncpy(dst, src, n) lack a terminating null?§The source length can be at least n§strncpy never copies character data§n always excludes the first source character§If the first n source characters are all non-null, strncpy writes those n characters and no terminator.
compare-limited§Which function compares at most a chosen number of characters of two valid strings?§strncmp§strcpy§strrchr§strncmp limits comparison to n characters and stops after a terminator when encountered.
terminator-search§What does strchr(s, '\0') find in a valid string?§The terminator’s address§Always a null pointer§The address just past the terminator§The terminator is included in strchr’s search.
utf8-length§For a valid UTF-8 string, what does strlen count?§Bytes before the first null§Visible characters in every case§Unicode code points in every case§UTF-8 can use multiple bytes per code point. strlen measures bytes, not visual characters.
literal-identity§Why is pointer equality between separate "same" literal occurrences not a portable content test?§Implementations may share storage for identical literals or keep them separate§Pointers to literals always compare unequal§strcmp compares pointer storage only§Use a string comparison for contents; the C standard does not require distinct literal arrays.
`],
}

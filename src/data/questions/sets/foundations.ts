export const foundations = {
  fundamentals: [String.raw`
extension§Which filename is normally used for a C implementation file?§hello.c§hello.exe§hello.png§A .c extension conventionally identifies C source text.
source§What is source code?§Text written by a programmer§The pixels shown by a monitor§Only the result of compiling§Source code is the human-readable input to the compiler.
case§Are total and Total the same identifier in C?§No, letter case matters§Yes, names ignore case§Only at file scope§C identifiers are case-sensitive.
braces§Which pair encloses a compound statement?§{ and }§[ and ]§< and >§Curly braces enclose a block of declarations and statements.
identifier§Which is a valid variable name?§item_count§3items§while§A name can contain underscores and digits, but cannot begin with a digit or be a keyword.
indent§Why indent statements inside a block?§To show structure to readers§To replace the braces§To make the executable smaller§Indentation helps people follow the nesting; braces define the block.
block-comment§How does a block comment end?§*/§//§;)§A block comment begins with /* and ends at the first */.
exit-status§What does returning zero from main report to the host?§Successful termination§The number of bytes printed§A compiler warning§The return value from main acts as an exit status, and zero indicates success.
`, String.raw`
header-role§Why include a header before calling a library function?§To make its declaration available§To run the function immediately§To place its machine code inside the program text§A header exposes declarations. A call and the linked implementation are separate.
diagnostic§What do line and column numbers in a syntax diagnostic identify?§A source location related to the problem§The program’s exit status§The compiler version§The location may be where parsing first failed, so also inspect nearby previous lines.
build-run§After editing a .c file, why might running the old executable show old output?§The program has not been rebuilt§The edit changed only machine code§All C executables ignore their source§Editing source does not update a previously built binary.
preprocessor§Which line is handled as a preprocessing directive?§#include <stdio.h>§return 0;§int count;§The preprocessor handles directives introduced by #, before ordinary C compilation.
translation-unit§After preprocessing, what is a translation unit?§The source file with its expanded includes and preprocessing applied§An individual expression§All executable files on the computer§Each source file is preprocessed as a unit and can be compiled separately.
falloff-main§If execution reaches the closing brace of int main(void) in hosted C17, what happens?§It is equivalent to returning zero§It always causes undefined behavior§The function runs again§Hosted C17 gives falling off the end of main the effect of return 0.
`],
  variables: [String.raw`
definition§Which declaration initializes score to 12?§int score = 12;§int score == 12;§score int 12;§A definition can supply an initial value after the equals sign.
assignment§What changes after points = 6; if points is already an int?§The value stored in points§The declared type of points§The spelling of the identifier§Assignment stores a new value without changing the variable’s type.
double§Which type is appropriate for a fractional measurement like 2.75?§double§int§void§A double can represent fractional values; an int stores whole numbers.
unsigned§Which declaration gives count an unsigned integer type?§unsigned int count;§int unsigned_count;§double count;§The keyword unsigned changes the integer type; spelling a variable name does not.
negative-unsigned§Can unsigned int represent a negative value?§No§Yes, down to -1§Only after adding zero§All representable unsigned values are nonnegative.
init-list§Which line defines two int objects in one declaration?§int first = 1, second = 2;§int first second;§first, second int;§A single type specifier can be followed by a comma-separated list of declarators.
size-type§What type does sizeof produce?§size_t§Always int§double§sizeof returns a size_t value, an unsigned integer type suitable for object sizes.
sizeof-char§What is sizeof(char) in C?§1§Always 8§It is never a constant§C measures sizes in bytes and defines char as exactly one byte; that byte need not have eight bits.
bool-header§Which header supplies bool, true, and false macros in C17?§<stdbool.h>§<stdint.h>§<math.h>§C17 provides those convenience names in stdbool.h for the built-in _Bool type and values.
literal-float§Which literal has type float?§2.5f§2.5§2.5L§The f suffix gives a floating constant type float. Unsuffixed it is double; L gives long double.
`, String.raw`
truncate§What does conversion of 3.75 to int produce when the result fits?§3§4§An error in every case§Floating-to-integer conversion discards the fractional part toward zero.
promotion§What happens to an int value used in an addition with a double, before the addition?§It converts to double§The double always converts to int§Both convert to char§With a double operand and an int operand, the usual arithmetic conversions use double.
shadow§What happens if an inner block declares a new int with the same name as an outer int?§The inner name hides the outer name inside that block§Both names refer to the same object§The outer object is permanently deleted§A nested declaration can shadow the outer identifier without changing the outer object.
static-zero§What is the initial value of an uninitialized file-scope int definition?§0§An indeterminate value§The first value printed§Objects with static storage duration are zero-initialized when no explicit initializer supplies a value.
automatic-init§How should you handle an automatic int that has not been initialized?§Assign a value before reading it§Expect it to contain zero§Print it once to initialize it§An uninitialized automatic int has an indeterminate value. Assign first.
bool-conversion§What does this conversion print?§1§7§0§Converting a nonzero scalar value to _Bool produces 1; it promotes to int for printf.§_Bool b = 7;⏎printf("%d", b);
decimal-cast§Where must a cast go so a divided by b uses floating-point division if both are ints?§(double)a / b§(double)(a / b)§a / b + 0.0§Casting an operand changes the division. Casting or adding after division cannot recover the discarded fraction.
limits§Which macro gives the largest value representable by int?§INT_MAX§CHAR_BIT§ULONG_MAX§INT_MAX in limits.h is the upper bound of int; it reflects the implementation.
fixed-min§Which type family guarantees at least a requested integer width when provided by stdint.h?§int_leastN_t§floatN_t§charN_t§The least-width signed types guarantee at least N bits, unlike exact-width types that require a matching representation.
typedef§What does typedef unsigned int Count; introduce?§An alias named Count for unsigned int§A variable named Count§A new incompatible integer type§A typedef gives a different name to an existing type.
`, String.raw`
unsigned-convert§What value does (unsigned int)-1 produce?§UINT_MAX§0§A negative unsigned integer§Conversion to unsigned is modulo one more than the largest representable value.
float-equality§Why can testing separately computed floating results with == be fragile?§Rounding may differ between computations§The equality operator is absent for floats§Equal values are always reported as unequal§Finite precision means mathematically equal expressions can produce different representable values.
const-integer§In C17, is a block-scope const int automatically an integer constant expression usable as a case label?§No§Yes, for every initializer§Only when the name is uppercase§A const object cannot be modified through that identifier, but referring to it is not an integer constant expression.
enum-constant§In C17, what type has the identifier red after enum Shade { red = 2 };?§int§char§The type of an enum pointer§Enumeration constants are declared as int constants in C17; an object of the enum type is a different matter.
integer-min§Why avoid assuming int can store 100000 on every C17 implementation?§Its guaranteed range may be smaller§Decimal literals are always unsigned§The standard forbids int values above 99999§C guarantees int can hold at least -32767 through 32767. Wider ranges depend on the implementation.
`],
  io: [String.raw`
printf-text§Which call prints the text Ready without adding a newline?§printf("Ready");§puts("Ready");§scanf("Ready");§printf prints the format text as written here. puts always appends a newline.
puts-line§Which call prints a string followed by a newline?§puts("Ready");§putchar('R');§printf("Ready");§puts writes its string and then adds a newline.
one-char§Which function writes one character to standard output?§putchar§getchar§fgets§putchar writes one character; getchar reads one.
decimal-format§Which printf conversion displays an int as signed decimal?§%d§%s§%c§The d conversion formats a signed decimal integer.
string-format§What should correspond to %s in printf?§A pointer to a null-terminated string§An int holding the length§A single int character value§Without a precision limit, %s reads characters through the terminating null byte.
char-format§Which printf conversion displays one character?§%c§%f§%p§The c conversion displays a character from an int argument.
stdout§What does stdout refer to?§The standard output stream§The program’s last variable§The current compiler§stdout is a standard stream used for ordinary output and may be redirected.
read-char-type§Why usually store getchar’s return value in int?§To distinguish a character value from EOF§Because chars have eight bytes§Because getchar returns double§getchar returns an unsigned char converted to int, or EOF to indicate end or failure.
input-fail§If scanf("%d", &n) sees a letter instead of a number as its first input, what does it return?§0 if the letter causes a matching failure§Always 1§The character code of that letter§The conversion did not assign an int, so a matching failure returns zero.
format-space§What does a literal space in the middle of a printf format do?§Prints a space§Skips whitespace from input§Terminates the format§Ordinary characters in a printf format are written as text.
`, String.raw`
leading-zero§What does this formatting call print?§007§7§700§The flag 0 pads on the left with zeros up to the requested width of three.§printf("%03d", 7);
precision§What is printed with this floating formatting?§2.50§2.5§2.500000§The precision after the dot requests two digits after the decimal point in the default C locale.§printf("%.2f", 2.5);
width§Which bracketed text is printed?§[  7]§[7  ]§[007]§A positive field width pads to the left by default with spaces.§printf("[%3d]", 7);
line-read§What does fgets keep if it reads the newline before exhausting its buffer?§The newline in the destination string§Only the characters after the newline§No terminator§fgets retains a newline if it reads one, then writes a terminating null byte.
fgets-size§With char line[8], how many input characters can fgets(line, sizeof line, stdin) store at most?§7§8§9§fgets reserves one slot for the terminating null byte.
double-input§Which scanf conversion expects a double *?§%lf§%f§%d§In scanf, f expects float * while lf expects double *.
char-space§Why use scanf(" %c", &ch) to read the next non-whitespace character?§The leading space consumes any intervening whitespace§%c always discards whitespace by itself§The space initializes ch§Whitespace in scanf’s format skips input whitespace, while %c alone does not.
scan-percent§How do you put a literal percent sign in a scanf format?§%%§%c without any argument§%s without any argument§%% matches a literal percent sign without assigning to a destination.
stderr§Which call writes directly to the standard error stream?§fprintf(stderr, "Oops");§printf("Oops");§fputs("Oops", stdout);§fprintf sends formatted output to the file stream passed as its first argument.
buffer-flush§Why might you call fflush(stdout) after printing a prompt without a newline?§To pass pending output to the host before waiting for input§To discard the next keyboard entry§To reset the printf format§stdout can be buffered; flushing output sends pending bytes onward.
`, String.raw`
snprintf-return§If snprintf into a small buffer truncates its output, what does a nonnegative return report?§The character count it would have written excluding the terminator§The number of bytes read from the buffer§Always zero§Compare the required character count to the buffer capacity to detect truncation.
sscanf§Which function parses a string already in memory using a scanf-style format?§sscanf§fscanf§sprintf§sscanf reads characters from a supplied string rather than a stream.
puts-diff§Which function writes a string to a specified stream without adding a newline?§fputs§puts§fgets§fputs writes the given string to your chosen stream; puts adds a newline and uses stdout.
scanf-width§With char word[9], which format limits a single word to space for the terminator?§%8s§%9s§%s§scanf can write up to the field width characters plus a terminating null byte for %s.
file-error§After fgetc returns EOF on an open stream, how can you distinguish a read error from end of file?§Check ferror and feof on the stream§Test whether the file has a name§Cast EOF to char and compare again§EOF is returned in either case, while stream indicator functions tell you why.
`],
}

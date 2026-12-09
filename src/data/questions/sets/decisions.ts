export const decisions = {
  operators: [String.raw`
subtract§Which operator computes the difference of a and b?§a - b§a / b§a + b§The binary minus operator subtracts its right operand from its left operand.
negate§What does -x mean when x is the signed int 4?§The value -4§Store zero in x§Subtract 4 from x§Unary minus changes the sign of the value and does not assign it back to x.
multiply§Which operator multiplies two numbers?§*§^§%§Use an asterisk for multiplication. The caret means bitwise XOR.
not-equal§Which expression checks whether a and b differ?§a != b§a ! b§a = b§!= is the inequality operator; = performs assignment.
less-equal§Which expression checks at most ten?§n <= 10§n < 10§n >= 10§At most includes ten, so use less than or equal to.
logic-not§What is the value of !0?§1§0§-1§Logical NOT makes a zero operand true, represented by the int 1.
prefix§What does ++x do when x is a small int?§Increments x and yields the new value§Yields x without modifying it§Always produces the old value§Prefix increment changes the object before yielding the incremented value.
postfix§Given x is initially 4, what does this print?§4 5§5 5§4 4§Postfix increment yields the old value to initialize y and also increments x.§int x = 4;⏎int y = x++;⏎printf("%d %d", y, x);
compound§Which shorthand adds 5 to a simple int variable n and stores it?§n += 5§n =+ 5§n + 5§Compound addition assignment is +=; n =+ 5 assigns positive five.
paren§Which expression multiplies the sum of a and b by c?§(a + b) * c§a + b * c§a * b + c§Parentheses group the addition before multiplication.
division-zero§How should a program handle a possible zero integer divisor?§Check it before evaluating division§Divide first and compare the result to zero§Replace / with % and continue§Both integer division and remainder with a zero divisor have undefined behavior.
truth-result§What type does a relational comparison such as x > 3 yield in C?§int§float§size_t§Relational operators produce the int value 1 or 0.
greater§Which condition says score is strictly above 80?§score > 80§score >= 80§score <= 80§Strictly above excludes the boundary value.
`, String.raw`
short-and§When is the right side of a && b not evaluated?§When a is zero§When b is zero§When a is nonzero§Once the left operand is false, the result must be false.
short-or§When is the right side of a logical OR not needed?§When the left side is true§When the left side is false§Whenever the right side has side effects§A true left side fixes the result of logical OR.
negative-rem§What does this signed remainder expression print?§-1§1§-2§The quotient is truncated toward zero, so -7 equals (-2 * 3) plus the remainder -1.§printf("%d", -7 % 3);
comma§What does a comma operator expression (a, b) yield if both operands are ordinary int expressions?§The value of b§The value of a§The sum of a and b§The comma operator evaluates a, discards its result, then evaluates and yields b.
binary-and§For unsigned mask, what does mask & 1u isolate?§The least significant bit§All bits except the least significant§The sign bit§Bitwise AND retains only positions set in both operands. 1u sets the low bit.
binary-or§How can an unsigned flag set bit 2 without clearing other bits?§flag |= 4u§flag &= 4u§flag ^= 4u§OR with the mask sets those positions; the value 4 is the bit-2 mask.
xor§What does applying the same XOR mask twice do to an unsigned value?§Restores the original value§Clears every bit§Sets every bit§The first XOR toggles the masked bits, and the second toggles them back.
right-shift§What does shifting the unsigned value 12u right by two positions produce?§3u§6u§48u§A valid unsigned right shift divides by the corresponding power of two, discarding the remainder.
left-shift§What does this small unsigned shift print?§16§8§64§The shift advances the bit pattern by three positions, multiplying this value by eight.§printf("%u", 2u << 3);
bitwise-not§What does ~x compute for an unsigned int x?§The complement of all its bits§Logical true or false only§The negated sign bit only§Bitwise complement flips each bit in the promoted unsigned representation.
two-tests§Which test checks that x is strictly between 0 and 10?§0 < x && x < 10§0 < x < 10§0 < x & 10§C evaluates a chained comparison left to right as separate binary operations. Join two comparisons with logical AND.
right-assoc§How is a = b = 2 grouped?§a = (b = 2)§(a = b) = 2§(a == b) = 2§Assignment associates right to left; the inner expression yields the value stored in b.
same-level§How is a - b - c grouped?§(a - b) - c§a - (b - c)§It is unspecified§Binary subtraction associates left to right.
`, String.raw`
dependent§Which expression has undefined behavior when i is an int and initially 1?§i++ + i++§i + i§(i++, i++)§The operands of + are unsequenced, so two modifications of i are undefined. The comma operator sequences them.
shift-width§What if an unsigned shift count equals the width of the promoted left operand?§The behavior is undefined§The result is guaranteed to be zero§The count automatically wraps to zero§C requires a nonnegative shift count strictly smaller than the promoted operand’s width.
negative-shift§In C17, how is right shift of a negative signed int specified?§Implementation-defined§Always division rounded toward zero§Always undefined§The C17 implementation documents the result of right-shifting negative signed values.
unsigned-wrap§What does UINT_MAX + 1u produce?§0u§Undefined behavior§UINT_MAX§Unsigned addition is reduced modulo the size of the range.
signed-overflow§What happens if addition of two int operands has a mathematical result above INT_MAX?§The behavior is undefined§C guarantees wrap to INT_MIN§The result is automatically widened to long§The result of int addition must be representable in int. Cast before adding when wider arithmetic is required.
remainder-parity§Which condition recognises all odd signed int values without assuming they are positive?§n % 2 != 0§n % 2 == 1§n / 2 != 0§Negative odd values can have remainder -1. Testing for any nonzero remainder handles both signs.
and-equality§Which condition correctly tests whether the mask’s lowest bit is set?§(mask & 1u) != 0u§mask & (1u == 0u)§(mask | 1u) == 0u§Parentheses apply bitwise AND before the comparison, making the mask test explicit.
sizeof-not-runtime§What happens to i in sizeof(i++) when i is an int?§It is unchanged§It is incremented once§Its value becomes sizeof(int)§sizeof does not evaluate this operand; variable-length array types have separate rules.
compound-once§Why is a[i++] += 3 safer than copying a[i++] twice into a plain assignment?§Compound assignment evaluates its left operand only once§The index is never incremented§It treats every a element as unsigned§The compound form locates the destination once. Repeating the side effect on both sides can make the expression undefined.
`],
  conditions: [String.raw`
simple-if§Which keyword starts a conditional branch?§if§goto§typedef§if executes its following statement when its condition is nonzero.
if-syntax§Which statement has valid C if syntax?§if (ready) puts("Go");§if ready: puts("Go");§if [ready] puts("Go");§C puts parentheses around the controlling expression.
negative-true§Does if (-3) enter its body?§Yes§No§Only if -3 is converted to unsigned§Any nonzero scalar value is treated as true in a condition.
two-lines§How do you make two statements both conditional on a single if?§Enclose both in braces§Separate them with a blank line§Indent both without braces§A braced compound statement is a single body for the if.
else-if§In an if/else if chain, when is the second test evaluated?§Only when the first test is false§Before the first test§Whenever the first test is true§The second if is part of the first else branch.
final-else§What is a final else commonly used for?§Handling cases not caught by earlier tests§Repeating the first true branch§Declaring the condition again§It gives the chain a fallback when none of its conditions succeeded.
exclusive§What differs between two separate if statements and an if/else pair?§Both separate bodies can run§Separate if statements must share a condition§Both bodies in an if/else always run§Each separate if is checked independently.
single-statement§How many statements belong to an if body without braces?§One§All following indented statements§Everything to the end of the function§An unbraced if controls exactly its next statement.
case-label§Which keyword introduces a labeled choice within a switch?§case§then§when§case labels mark possible entry points in the switch body.
default-label§Which label handles unmatched values when present?§default:§else:§otherwise:§default is a special fallback label in a switch.
case-type§Which switching expression type is allowed in C?§int§double§char *§A switch controlling expression must have integer type.
range§Which pair of tests selects 18 through 65 inclusive?§age >= 18 && age <= 65§age > 18 && age < 65§age <= 18 && age >= 65§The inclusive comparisons keep both boundary values and logical AND requires both.
false-value§Which int value always acts as false in an if?§0§-1§1§Only zero is false for integers.
`, String.raw`
order§When both x > 0 and x > 10 are true, which branch runs in a chain that checks x > 0 first?§The x > 0 branch§Both branches§The x > 10 branch automatically§A chain takes the first matching branch. Put narrower tests first when they need their own behavior.
dangling§Which if receives an else when two if statements are nested without braces?§The nearest preceding unmatched if§The outermost if by default§The if with matching indentation§The else binds to the nearest syntactically available if, regardless of indentation.
empty-body§Why is if (ready); work(); probably a bug?§The semicolon is an empty body and work runs unconditionally§work runs only when ready is true§A semicolon after if is rejected by every C compiler§The null statement is the body. work is the next independent statement.
fallthrough§What does this switch print?§AB§A§B§Execution enters case 1 and continues through case 2 because there is no break between them.§switch (1) {⏎case 1:⏎    printf("A");⏎case 2:⏎    printf("B");⏎    break;⏎}
group-cases§How do two case values share the same statements?§Stack their labels before those statements§Use the same case value twice§Write a separate default for each§Adjacent labels can refer to the same entry point.
case-constant§Which is a valid case label if n is a modifiable local int?§case 2 + 3:§case n:§case 2.5:§A case value must be an integer constant expression, not a runtime variable or floating constant.
case-duplicate§Why is it invalid to put case 2 and case 1 + 1 in the same switch?§Their constant values are equal§Only plain literals are allowed§A switch can contain only one case§Case values must be distinct after conversion to the promoted controlling type.
assignment-test§What does if (x = 3) do when x is a modifiable int?§Assigns 3, then takes the true branch§Tests whether x was 3§Always skips its body§An assignment expression yields the value stored. Use == for equality.
max-expression§Which conditional expression selects the larger of a and b?§a > b ? a : b§a > b ? b : a§a == b ? 0 : a§The second operand is selected when the condition is true; otherwise the third is selected.
select-once§In flag ? first() : second(), what happens after flag is evaluated?§Only the chosen function is called§Both functions are called§Neither function can be called in a conditional expression§The conditional operator evaluates just one of its two result operands.
fallback-placement§Must default be the last label in a C switch?§No§Yes, or there is a constraint violation§Yes, unless the type is unsigned§The default label can appear anywhere; fall-through still follows source order.
boolean-range§How do you check whether x is outside the inclusive interval 1–4?§x < 1 or x > 4§x < 1 and x > 4§x >= 1 and x <= 4§An outside value can be below the lower bound or above the upper bound.
`, String.raw`
null-guard§How can you safely require that p is non-null and *p is positive, assuming every non-null p here is valid?§p != NULL && *p > 0§*p > 0 && p != NULL§p != NULL & *p > 0§Logical AND evaluates the pointer check first and skips the read if it is false.
pointer-test§If p is a pointer, what exactly does if (p) test?§Whether p is non-null§Whether its pointee is nonzero§Whether p points to an allocated object§The condition checks the pointer value, not the object, allocation, or validity.
conditional-common§What value does this print after the conditional expression's usual arithmetic conversions?§2.0§2§0.5§The int result operand is converted to double because the other result operand has type double.§printf("%.1f", 1 ? 2 : 0.5);
switch-string§Which is a portable way to branch on a string’s contents?§Use if/else with strcmp checks§Switch directly on the char pointer§Use case "yes": in an integer switch§C switch does not accept string comparisons. strcmp can compare the contents of valid strings.
promoted-case§Why is it misleading to assume switch on a small integer type compares labels in that exact type?§The controlling expression undergoes integer promotions§Every case is converted to char§Switch always uses floating-point comparisons§C promotes the controlling integer type before matching converted case values.
break-scope§If a switch inside a loop executes break directly in a case, what exits?§The switch only§The loop only§Both the switch and loop§break terminates the innermost switch or loop that contains it.
continue-switch§If continue appears in a switch inside a loop, what is its target?§The surrounding loop’s continuation point§The next case label§The statement after the switch body only§continue targets an iteration statement; a switch is not a loop.
unreachable-prefix§In a switch whose body has an ordinary statement before the first label, does that statement run on initial dispatch?§No, dispatch jumps to a case or default or skips the body§Yes, before testing cases§Only for even controlling values§Switch selects a label rather than entering the beginning of the compound statement.
conditional-lvalue§Can you assign through (pick ? a : b) = 3 in standard C17 if a and b are ints?§No, the conditional result is not an lvalue§Yes, it always assigns to both§Yes, but only if pick is 0§Use an if/else or choose between pointers then dereference the result.
signed-branch§Does if (-1 < 1u) enter its body?§No§Yes§It depends on the width of int§The comparison converts -1 to unsigned int, giving UINT_MAX, which is greater than 1u.
`],
}

/** True when two ordered question-id lists are identical. */
export function sameQuestions(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

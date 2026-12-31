// One shared promise so features that must wait for the entrance (Google One
// Tap) can do so without polling or a fixed delay.
let announce: () => void = () => {}
let finished = false

export const introFinished = new Promise<void>(resolve => { announce = resolve })

export function markIntroFinished(): void {
  if (finished) return
  finished = true
  announce()
}

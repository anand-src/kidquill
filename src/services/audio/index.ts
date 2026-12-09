import { useSettings } from '../../stores/settings'

// Frequency (Hz), duration (seconds), relative strength.
const tones = {
  click: [[415, 0.045, 0.20]],
  select: [[560, 0.060, 0.25]],
  correct: [[587, 0.078, 0.38], [784, 0.135, 0.33]],
  wrong: [[440, 0.075, 0.29], [349, 0.115, 0.23]],
  continue: [[392, 0.067, 0.23], [494, 0.079, 0.20]],
  complete: [[523, 0.086, 0.33], [659, 0.086, 0.29], [784, 0.145, 0.32]],
  level: [[392, 0.082, 0.29], [523, 0.085, 0.31], [659, 0.089, 0.30], [880, 0.180, 0.27]],
} as const
let context: AudioContext | undefined
let master: GainNode | undefined
let voice: { bus: GainNode; notes: OscillatorNode[]; end: number } | undefined
const floor = 0.0001

export function play(effect: keyof typeof tones) {
  const { sound, volume } = useSettings.getState().preferences
  if (!sound || volume === 0 || typeof AudioContext === 'undefined') return
  try {
    context ??= new AudioContext()
    const audio = context
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    if (!master) {
      master = audio.createGain()
      master.gain.value = volume * 0.21
      master.connect(audio.destination)
    }
    let start = audio.currentTime
    if (voice && voice.end > start) {
      const stop = start + 0.012
      voice.bus.gain.setValueAtTime(1, start)
      voice.bus.gain.linearRampToValueAtTime(0, stop)
      for (const note of voice.notes) note.stop(stop)
      start = stop
    }
    const output = audio.createGain()
    output.connect(master)
    const notes = tones[effect].map(([frequency, duration, strength], index, sequence) => {
      const osc = audio.createOscillator()
      const envelope = audio.createGain()
      osc.frequency.value = frequency
      const end = start + duration
      envelope.gain.setValueAtTime(floor, start)
      envelope.gain.exponentialRampToValueAtTime(strength, start + 0.014)
      envelope.gain.exponentialRampToValueAtTime(floor, end)
      osc.connect(envelope).connect(output)
      osc.start(start)
      osc.stop(end)
      osc.onended = () => {
        osc.disconnect()
        envelope.disconnect()
        if (index === sequence.length - 1) output.disconnect()
      }
      start = end
      return osc
    })
    voice = { bus: output, notes, end: start }
  } catch { /* Audio availability does not affect the quiz. */ }
}
useSettings.subscribe(state => {
  if (master && context) master.gain.setTargetAtTime(state.preferences.sound ? state.preferences.volume * 0.21 : 0, context.currentTime, 0.01)
})

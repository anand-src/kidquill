import { expect, it, vi } from 'vitest'
import { useSettings } from '../../src/stores/settings'

function parameter() {
  return { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() }
}

it('lazily creates one context and fades the prior cue before a new one begins', async () => {
  const gains: { gain: ReturnType<typeof parameter> }[] = []
  const notes: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
  const resume = vi.fn().mockResolvedValue(undefined)
  const initialized = vi.fn()
  class FakeContext {
    state = 'suspended'
    currentTime = 0
    destination = {}
    resume = resume
    constructor() { initialized() }
    createGain() {
      const node = { gain: parameter(), connect: vi.fn(), disconnect: vi.fn() }
      gains.push(node)
      return node
    }
    createOscillator() {
      const node = { frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: vi.fn((target) => target), disconnect: vi.fn() }
      notes.push(node)
      return node
    }
  }
  vi.stubGlobal('AudioContext', FakeContext)
  try {
    const { play } = await import('../../src/services/audio')
    const { update } = useSettings.getState()
    update({ sound: false, volume: 0.35 })
    play('click')
    expect(initialized).not.toHaveBeenCalled()
    update({ sound: true })
    play('select')
    play('correct')
    expect(initialized).toHaveBeenCalledTimes(1)
    expect(resume).toHaveBeenCalled()
    expect(notes[0].stop).toHaveBeenLastCalledWith(0.012)
    expect(notes[1].start).toHaveBeenCalledWith(0.012)
    expect(gains[1].gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 0.012)
    update({ volume: 0.5 })
    expect(gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0.105, 0, 0.01)
    update({ sound: false })
    expect(gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.01)
    play('level')
    expect(notes).toHaveLength(3)
  } finally { vi.unstubAllGlobals() }
})

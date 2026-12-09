// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { SoundButton } from '../../src/components/ui'
import { defaults, useSettings } from '../../src/stores/settings'

afterEach(() => { cleanup(); useSettings.getState().update(defaults); vi.unstubAllGlobals() })
it('exposes the sound control to the keyboard and persists the new preference', async () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key), setItem: (key: string, value: string) => storage.set(key, value) })
  const user = userEvent.setup()
  render(<SoundButton />)
  await user.tab()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mute sound' }))
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Unmute sound' })).toBeTruthy()
  expect(JSON.parse(window.localStorage.getItem('codequiz.preferences.v1') ?? '{}').sound).toBe(false)
})

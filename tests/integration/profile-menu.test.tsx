// @vitest-environment jsdom
import { useRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ProfileMenu } from '../../src/components/layout/ProfileMenu'

afterEach(cleanup)

function Harness({ onClose }: { onClose: () => void }) {
  const trigger = useRef<HTMLButtonElement>(null)
  return <MemoryRouter>
    <button ref={trigger}>Open menu</button>
    <div data-testid="outside">Outside</div>
    <ProfileMenu open onClose={onClose} trigger={trigger} user={null} />
  </MemoryRouter>
}

it('moves focus into the account menu, contains Tab, closes on Escape and outside click', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  render(<Harness onClose={onClose} />)
  const close = screen.getByRole('button', { name: 'Close account menu' })
  await waitFor(() => expect(document.activeElement).toBe(close))
  const links = screen.getAllByRole('link')
  const last = links.at(-1)!
  last.focus()
  await user.tab()
  expect(document.activeElement).toBe(close)
  await user.tab({ shift: true })
  expect(document.activeElement).toBe(last)
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledTimes(1)
  await user.click(screen.getByTestId('outside'))
  expect(onClose).toHaveBeenCalledTimes(2)
})

it('keeps every existing destination and shows no leaderboard opt-in control', () => {
  render(<Harness onClose={() => {}} />)
  for (const name of ['Create an account', 'Saved Questions', 'Achievements', 'Settings']) {
    expect(screen.getByRole('link', { name })).toBeTruthy()
  }
  expect(screen.queryByText(/join the leaderboard/i)).toBeNull()
  expect(screen.queryByText(/hide my display name/i)).toBeNull()
  expect(screen.queryByText(/hide optional statistics/i)).toBeNull()
})

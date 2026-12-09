// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { OtpInput } from '../../src/features/auth/OtpInput'

afterEach(cleanup)

function Harness({ onChange = () => {} }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState('')
  return <OtpInput label="Test code" value={value} onChange={next => { setValue(next); onChange(next) }} />
}

it('accepts digits, moves focus and supports backspace navigation', async () => {
  const changes: string[] = []
  render(<Harness onChange={value => changes.push(value)} />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Digit 1 of 6'), '123456')
  expect(changes.at(-1)).toBe('123456')
  await user.type(screen.getByLabelText('Digit 6 of 6'), '{backspace}')
  expect(changes.at(-1)).toBe('12345')
})

it('ignores non-numeric input and caps the code length', async () => {
  const onChange = vi.fn()
  render(<Harness onChange={onChange} />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Digit 1 of 6'), 'a1b2c3d4e5f6g7')
  expect(onChange).toHaveBeenLastCalledWith('123456')
})

import { useRef } from 'react'
import { otpDigits, otpLength, sanitizeOtp } from './otp'

/**
 * Six-box numeric code entry. Supports typing, paste, backspace navigation and
 * the mobile one-time-code keyboard. The code lives only in the parent's state.
 */
export function OtpInput({ value, onChange, disabled, label }: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  label: string
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = otpDigits(value)
  const commit = (next: string[]) => onChange(sanitizeOtp(next.join('')))

  function change(index: number, raw: string) {
    const clean = sanitizeOtp(raw)
    if (!clean) {
      const next = [...digits]
      next[index] = ''
      commit(next)
      return
    }
    const next = [...digits]
    let cursor = index
    for (const char of clean) {
      if (cursor >= otpLength) break
      next[cursor] = char
      cursor += 1
    }
    commit(next)
    refs.current[Math.min(cursor, otpLength - 1)]?.focus()
  }

  return <div className="otp-input" role="group" aria-label={label}>
    {digits.map((digit, index) => <input
      key={index}
      ref={element => { refs.current[index] = element }}
      inputMode="numeric"
      spellCheck={false}
      pattern="[0-9]*"
      autoComplete={index === 0 ? 'one-time-code' : 'off'}
      value={digit}
      disabled={disabled}
      aria-label={`Digit ${index + 1} of ${otpLength}`}
      autoFocus={index === 0}
      onChange={event => change(index, event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Backspace' && !digits[index] && index > 0) {
          event.preventDefault()
          const next = [...digits]
          next[index - 1] = ''
          commit(next)
          refs.current[index - 1]?.focus()
        } else if (event.key === 'ArrowLeft' && index > 0) {
          event.preventDefault()
          refs.current[index - 1]?.focus()
        } else if (event.key === 'ArrowRight' && index < otpLength - 1) {
          event.preventDefault()
          refs.current[index + 1]?.focus()
        }
      }}
      onPaste={event => {
        event.preventDefault()
        const pasted = sanitizeOtp(event.clipboardData.getData('text'))
        if (!pasted) return
        onChange(pasted)
        refs.current[Math.min(pasted.length, otpLength - 1)]?.focus()
      }}
    />)}
  </div>
}

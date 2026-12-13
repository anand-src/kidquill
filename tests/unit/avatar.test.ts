// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { prepareAvatar } from '../../src/features/gamification/avatar'

it('rejects disguised and oversized uploads before decoding them', async () => {
  await expect(prepareAvatar(new File(['<svg/>'], 'avatar.svg', { type: 'image/svg+xml' })))
    .rejects.toThrow('JPEG, PNG or WebP')
  await expect(prepareAvatar(new File(['not an image'], 'avatar.jpg', { type: 'image/jpeg' })))
    .rejects.toThrow('not a readable image')
  const oversized = new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })
  await expect(prepareAvatar(oversized)).rejects.toThrow('smaller than 8 MB')
})

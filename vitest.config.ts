import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/{unit,integration}/**/*.test.{ts,tsx}'],
    globalSetup: ['./tests/global-setup.ts'],
    environmentOptions: { jsdom: { url: 'http://localhost' } },
  },
})

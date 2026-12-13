import type { Page, PageScreenshotOptions } from '@playwright/test'

/**
 * OneDrive can briefly lock a screenshot target on Windows. Retry the write
 * instead of failing an otherwise successful browser flow; assertions are
 * untouched and the final error is still surfaced.
 */
export async function screenshotWithRetry(page: Page, path: string, options: PageScreenshotOptions = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.screenshot({ path, ...options })
      return
    } catch (error) {
      if (attempt >= 3) throw error
      await new Promise(resolve => setTimeout(resolve, 250 * attempt))
    }
  }
}

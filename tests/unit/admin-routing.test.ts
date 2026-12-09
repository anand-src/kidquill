import { describe, expect, it } from 'vitest'
import {
  adminBase, adminHref, adminPaths, adminRoute, adminSection,
  isAdminLoginPath, isAdminPath, isDeprecatedAdminPath,
} from '../../src/features/admin/routes'

describe('administrator portal routing', () => {
  it('keeps every private URL inside the portal', () => {
    for (const path of [adminBase, adminPaths.login, adminPaths.recovery,
      `${adminBase}/questions`, `${adminBase}/quizzes`, `${adminBase}/import`,
      `${adminBase}/daily`, `${adminBase}/lessons`, `${adminBase}/courses`, `${adminBase}/audit`]) {
      expect(isAdminPath(path), path).toBe(true)
    }
    for (const path of ['/', '/learn', '/account', '/kq-studio', '/kq-studio-7x9m4v2p-extra']) {
      expect(isAdminPath(path), path).toBe(false)
    }
  })

  it('treats the old public /admin URLs as deprecated, not as the portal', () => {
    for (const path of ['/admin', '/admin/login', '/admin/questions']) {
      expect(isAdminPath(path), path).toBe(false)
      expect(isDeprecatedAdminPath(path), path).toBe(true)
    }
    expect(isDeprecatedAdminPath('/administrator')).toBe(false)
    expect(isDeprecatedAdminPath(adminPaths.login)).toBe(false)
  })

  it('has a dedicated sign-in route separate from the dashboard', () => {
    expect(isAdminLoginPath(adminPaths.login)).toBe(true)
    expect(isAdminLoginPath(adminBase)).toBe(false)
    expect(isAdminLoginPath(`${adminBase}/questions`)).toBe(false)
  })

  it('centralises hrefs and route-relative paths', () => {
    expect(adminHref()).toBe(adminBase)
    expect(adminHref('questions?new=question')).toBe(`${adminBase}/questions?new=question`)
    expect(adminRoute(adminPaths.login)).toBe('kq-studio-7x9m4v2p/login')
  })

  it('maps portal sections onto existing Studio sections without dropping any', () => {
    expect(adminSection()).toBe('overview')
    expect(adminSection('courses')).toBe('curriculum')
    for (const section of ['questions', 'quizzes', 'import', 'daily', 'lessons', 'audit']) {
      expect(adminSection(section)).toBe(section)
    }
  })
})

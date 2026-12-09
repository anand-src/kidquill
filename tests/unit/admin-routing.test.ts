import { describe, expect, it } from 'vitest'
import { adminSection, isAdminLoginPath, isAdminPath } from '../../src/features/admin/routes'

describe('administrator portal routing', () => {
  it('keeps every /admin URL inside the clean-URL portal', () => {
    for (const path of ['/admin', '/admin/login', '/admin/questions', '/admin/quizzes', '/admin/import',
      '/admin/daily', '/admin/lessons', '/admin/courses', '/admin/audit']) {
      expect(isAdminPath(path), path).toBe(true)
    }
    for (const path of ['/', '/learn', '/learn/c', '/account', '/administer', '/administrator']) {
      expect(isAdminPath(path), path).toBe(false)
    }
  })

  it('has a dedicated sign-in route separate from the dashboard', () => {
    expect(isAdminLoginPath('/admin/login')).toBe(true)
    expect(isAdminLoginPath('/admin')).toBe(false)
    expect(isAdminLoginPath('/admin/questions')).toBe(false)
  })

  it('maps portal sections onto existing Studio sections without dropping any', () => {
    expect(adminSection()).toBe('overview')
    expect(adminSection('courses')).toBe('curriculum')
    for (const section of ['questions', 'quizzes', 'import', 'daily', 'lessons', 'audit']) {
      expect(adminSection(section)).toBe(section)
    }
  })
})

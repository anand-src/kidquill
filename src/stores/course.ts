import { create } from 'zustand'
import { languages } from '../data/curriculum'

const storageKey = 'kidquill.course.v1'
export function isKnownCourse(id?: string | null) {
  return Boolean(id && languages.some(course => course.id === id))
}
function readCourse(): string {
  try {
    const stored = window.localStorage.getItem(storageKey)
    // Missing or obsolete preferences fall back safely; explicit content
    // routes never consult this value and validate their own language.
    return isKnownCourse(stored) ? stored! : languages[0].id
  } catch { return languages[0].id }
}
interface CourseState { course: string; select: (id: string) => boolean }
export const useCourse = create<CourseState>(set => ({
  course: readCourse(),
  select: id => {
    if (!isKnownCourse(id)) return false
    try { window.localStorage.setItem(storageKey, id) } catch { /* local preference only */ }
    set({ course: id })
    return true
  },
}))

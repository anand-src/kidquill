import { Navigate, useParams } from 'react-router-dom'
import { hasCourse, resolveCourse } from '../../data/curriculum'
import { lessonsFor } from '../../data/lesson-index'

export function legacyPracticePath(path = '') {
  const [language, segment, lessonId, ...rest] = path.replace(/\/+$/, '').split('/')
  if (!path) return '/practice'
  if (!hasCourse(language) || rest.length) return '/practice?archived=1'
  if (!segment) return `/practice/${language}`
  const topic = segment === 'lesson' ? lessonsFor(language).find(lesson => lesson.id === lessonId)?.topic : segment
  if (!topic || (segment !== 'lesson' && lessonId) || !resolveCourse(language).topics.some(item => item.id === topic)) {
    return '/practice?archived=1'
  }
  return `/practice/${language}/${topic}`
}

export function LegacyPracticeRedirect() {
  const params = useParams()
  return <Navigate replace to={legacyPracticePath(params['*'])} />
}

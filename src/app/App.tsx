import { lazy, Suspense, useEffect, useRef } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AppShell } from '../components/layout/AppShell'
import { Dashboard } from '../features/dashboard/Dashboard'
import { readDashboardSessions, readLearning } from '../services/database'
import { useWorkspace } from '../services/database/workspace'
import { authStorageKey, oneTapEnabled } from '../services/cloud/config'
import { isAdminPath, isDeprecatedAdminPath, adminPaths, adminRoute } from '../features/admin/routes'
import { callbackWorkspace, isAuthPath, readAuthFragment, studentAuthPaths } from '../features/auth/routing'
import { IntroExperience } from '../features/intro/IntroExperience'
const AuthSuccessToast = lazy(() => import('../features/auth/AuthSuccessToast').then(module => ({ default: module.AuthSuccessToast })))

const OneTapSignIn = lazy(() => import('../features/auth/OneTapSignIn').then(module => ({ default: module.OneTapSignIn })))
const LegacyPracticeRedirect = lazy(() => import('../features/practice/routes').then(module => ({ default: module.LegacyPracticeRedirect })))
const Practice = lazy(() => import('../features/practice/Practice'))
const Quiz = lazy(() => import('../features/quiz/Quiz'))
const Results = lazy(() => import('../features/results/Results'))
const Progress = lazy(() => import('../features/progress/Progress'))
const Settings = lazy(() => import('../features/settings/Settings'))
const Bookmarks = lazy(() => import('../features/bookmarks/Bookmarks'))
const Account = lazy(() => import('../features/account/AccountGate'))
const PublishedLibrary = lazy(() => import('../features/learn/PublishedLibrary'))
const LeaderboardPage = lazy(() => import('../features/gamification/pages/LeaderboardPage'))
const AchievementsPage = lazy(() => import('../features/gamification/pages/AchievementsPage'))
const PublicProfilePage = lazy(() => import('../features/gamification/pages/PublicProfilePage'))
const XpHistoryPage = lazy(() => import('../features/gamification/pages/XpHistoryPage'))
const AdminLogin = lazy(() => import('../features/admin/AdminLogin'))
const AuthCallback = lazy(() => import('../features/auth/AuthCallback'))
const ResetPassword = lazy(() => import('../features/auth/ResetPassword'))
const SignUpPage = lazy(() => import('../features/auth/AuthPages').then(module => ({ default: module.SignUpPage })))
const SignInPage = lazy(() => import('../features/auth/AuthPages').then(module => ({ default: module.SignInPage })))
const VerifyEmailPage = lazy(() => import('../features/auth/AuthPages').then(module => ({ default: module.VerifyEmailPage })))
const ForgotPasswordPage = lazy(() => import('../features/auth/AuthPages').then(module => ({ default: module.ForgotPasswordPage })))
const WelcomePage = lazy(() => import('../features/auth/AuthPages').then(module => ({ default: module.WelcomePage })))
const ProfileSetup = lazy(() => import('../features/account/ProfileSetup'))
const PreviewV13 = import.meta.env.DEV ? lazy(() => import('../features/design/PreviewV13')) : null
const Studio = lazy(() => import('../features/studio/Studio').catch(() => ({
  default: () => <main className="quiz-main"><h1>Studio requires a connection</h1><Link to="/">Back to Kidquill</Link></main>,
})))
const status = <p className="route-status" role="status">Opening Kidquill…</p>

export function App() {
  const scope = useWorkspace(state => state.scope)
  useEffect(() => {
    if (!authStorageKey) return
    const url = new URL(window.location.href)
    if (isAdminPath(url.pathname) || callbackWorkspace(url) === 'studio') return
    const initialize = () => void import('../services/cloud/account')
      .then(module => module.initializeCloud()).catch(() => {})
    const parameters = new URLSearchParams(window.location.search)
    const callback = ['kidquill_auth', 'code', 'token_hash', 'error', 'error_code'].some(key => parameters.has(key)) ||
      Boolean(readAuthFragment(window.location.hash).accessToken)
    const onStorage = (event: StorageEvent) => {
      if (event.key === authStorageKey && event.newValue) initialize()
    }
    window.addEventListener('storage', onStorage)
    try {
      if (callback || window.localStorage.getItem(authStorageKey)) initialize()
    } catch {
      initialize()
    }
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return <>
    <IntroExperience />
    <Workspace key={scope ?? 'guest'} />
    {oneTapEnabled && <Suspense fallback={null}><OneTapSignIn /></Suspense>}
    {scope && <Suspense fallback={null}><AuthSuccessToast /></Suspense>}
  </>
}
function Workspace() {
  const { pathname, search } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    if (previous.current !== pathname) {
      window.scrollTo(0, 0)
      previous.current = pathname
    }
  }, [pathname])
  // v1.3 previews are development-only and removed before release.
  if (import.meta.env.DEV && PreviewV13 && pathname.startsWith('/__v13')) return <Suspense fallback={status}>
    <Routes><Route path="__v13/:surface?" element={<PreviewV13 />} /></Routes>
  </Suspense>
  // Old public /admin URLs are genuinely not found; they are never redirected
  // into the private portal because that would confirm where it moved. The
  // browser pathname is checked because hash routing reports "/" as its path.
  if (isDeprecatedAdminPath(window.location.pathname)) return <main className="quiz-main"><section className="card empty">
    <h1>Page not found</h1><p>The page you requested does not exist.</p>
    <Link to="/" className="button primary">Back to overview</Link>
  </section></main>
  // The administrator and authentication portals are independent of learner
  // storage: they must open even when learning data is unavailable, and they
  // never render the student shell.
  if (isAdminPath(pathname) || isAuthPath(pathname) || studentAuthPaths.includes(pathname)) return <Suspense fallback={status}><Routes>
    <Route path={adminRoute(adminPaths.login)} element={<AdminLogin />} />
    <Route path={adminRoute(adminPaths.recovery)} element={<AdminLogin initialMode="recover" />} />
    <Route path={adminRoute(adminPaths.resetPassword)} element={<ResetPassword workspace="studio" />} />
    <Route path={adminRoute(`${adminPaths.dashboard}/:section?/:action?/:id?`)} element={<Studio />} />
    <Route path="auth/callback" element={<AuthCallback />} />
    <Route path="auth/reset-password" element={<ResetPassword />} />
    <Route path="sign-up" element={<SignUpPage />} />
    <Route path="sign-in" element={<SignInPage />} />
    <Route path="verify-email" element={<VerifyEmailPage />} />
    <Route path="forgot-password" element={<ForgotPasswordPage />} />
    <Route path="reset-password" element={<ResetPassword />} />
    <Route path="welcome" element={<WelcomePage />} />
    <Route path="profile-setup" element={<ProfileSetup />} />
    <Route path="*" element={<section className="card empty"><h1>Page not found</h1><Link to="/" className="button primary">Back to overview</Link></section>} />
  </Routes></Suspense>
  if (pathname === '/') return <Routes><Route element={<AppShell />}>
    <Route index element={<Home />} />
  </Route></Routes>
  return <LearnerRoutes pathname={pathname} search={search} />
}

function Home() {
  const sessions = useLiveQuery(() => readDashboardSessions().catch(() => null), [])
  if (sessions === null) return <StorageRecovery />
  return <Dashboard sessions={sessions ?? []} pending={!sessions} />
}

function StorageRecovery() {
  return <><h1>Data unavailable</h1><p>Check that browser storage is available, then reload. If you have a backup, you can try restoring it from Settings.</p>
    <div className="quiz-actions"><button className="button primary" onClick={() => location.reload()}>Reload</button><Link className="button secondary" to="/settings">Open recovery settings</Link></div></>
}

function LearnerRoutes({ pathname, search }: { pathname: string; search: string }) {
  const data = useLiveQuery(() => readLearning().then(data => ({ data })).catch(() => ({ data: null })), [])
  if (!data) return status
  if (!data.data) return <main className="quiz-main">
    {pathname === '/settings' || pathname === '/account' ? <Suspense fallback={status}>{pathname === '/settings' ? <Settings /> : <Account />}</Suspense> :
      <StorageRecovery />}
  </main>
  const { sessions, bookmarks, lessons } = data.data
  const saved = new Set(bookmarks.map(b => b.questionId))
  return <>
    <Suspense fallback={status}><Routes>
      <Route element={<AppShell />}>
        <Route path="practice/:language?/:topic?" element={<Practice sessions={sessions} lessons={lessons} saved={saved} />} />
        <Route path="learn/*" element={<LegacyPracticeRedirect />} />
        <Route path="library" element={<PublishedLibrary sessions={sessions} />} />
        <Route path="progress" element={<Progress sessions={sessions} lessons={lessons} />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="achievements" element={<AchievementsPage />} />
        <Route path="xp" element={<XpHistoryPage />} />
        <Route path="u/:username" element={<PublicProfilePage />} />
        <Route path="adaptive" element={<Navigate replace to={`/practice${search || '?mode=mixed'}`} />} />
        <Route path="bookmarks" element={<Bookmarks saved={saved} />} />
        <Route path="settings" element={<Settings />} />
        <Route path="account" element={<Account />} />
        <Route path="*" element={<section className="card empty"><h1>Page not found</h1><Link to="/" className="button primary">Back to overview</Link></section>} />
      </Route>
      <Route path="quiz/:sessionId" element={<Quiz sessions={sessions} saved={saved} />} />
      <Route path="auth/callback" element={<AuthCallback />} />
      <Route path="auth/reset-password" element={<ResetPassword />} />
      <Route path="results/:sessionId" element={<Results sessions={sessions} saved={saved} />} />
    </Routes></Suspense>
  </>
}

// Dev-only v1.3.0 UI refinement previews. Removed before release.
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Cloud, LogOut,
  MoreHorizontal, Settings2, ShieldCheck, UserRound, Volume2, VolumeX,
} from 'lucide-react'
import { Brand } from '../../components/ui'
import { languages } from '../../data/curriculum'
import { cLessons } from '../../data/lesson-index'
import './preview-v13.css'

type Surface = 'header' | 'menu' | 'type' | 'buttons' | 'glass' | 'courses' | 'lesson'
const surfaces: { id: Surface; name: string }[] = [
  { id: 'header', name: 'Header' },
  { id: 'menu', name: 'Profile menu' },
  { id: 'type', name: 'Typography' },
  { id: 'buttons', name: 'Buttons' },
  { id: 'glass', name: 'Glass surfaces' },
  { id: 'courses', name: 'Language paths' },
  { id: 'lesson', name: 'Lesson reader' },
]
const scale = [
  ['Page title', 'clamp(26px, 2.4vw, 34px)', '26-28 / 32-36', '680'],
  ['Section title', '22px', '20-22', '640'],
  ['Card heading', '18px', '17-18', '600'],
  ['Lesson article', '17px', '16', '400'],
  ['Body', '16px', '16', '400'],
  ['Navigation', '14px', '13-14', '500'],
  ['Supporting', '14px', '14', '400'],
  ['Metadata', '12.5px', '12-13', '450'],
  ['Code', '14px mono', '13-14', '400'],
]

function Header({ signedIn }: { signedIn: boolean }) {
  return <header className="appbar pv-appbar">
    <span className="appbar-brand"><Brand /></span>
    <span className="appbar-sep" aria-hidden="true" />
    <button className="course-switch" type="button">C Programming <ChevronDown size={13} aria-hidden="true" /></button>
    <div className="appbar-tools">
      <button className="icon-button appbar-tool" type="button" aria-label="Theme: system. Switch theme"><span aria-hidden="true">◐</span></button>
      {signedIn
        ? <div className="profile-menu">
          <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded="false">
            <span className="avatar" aria-hidden="true">AL</span><span className="profile-trigger-name">Ananya</span><ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>
        : <>
          <Link className="auth-action auth-action-quiet" to="#" onClick={event => event.preventDefault()}>Sign in</Link>
          <Link className="auth-action auth-action-primary" to="#" onClick={event => event.preventDefault()}>Sign up</Link>
        </>}
    </div>
  </header>
}

function ProfileMenu() {
  const [sound, setSound] = useState(true)
  return <div className="pv-stage pv-stage-start">
    <div className="profile-menu pv-menu-demo">
      <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded="true">
        <span className="avatar" aria-hidden="true">AL</span><span className="profile-trigger-name">Ananya</span><ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className="profile-dropdown glass" role="menu" aria-label="Profile menu">
        <div className="profile-dropdown-head"><span className="avatar" aria-hidden="true">AL</span><div><strong>Ananya Learner</strong><span>ananya@example.com</span></div></div>
        <button className="profile-menu-item" role="menuitem" type="button"><UserRound size={15} /> My profile</button>
        <div className="profile-menu-sync" role="status"><Cloud size={15} /><span>Up to date · just now</span></div>
        <button className="profile-menu-item" role="menuitemcheckbox" aria-checked={sound} type="button" onClick={() => setSound(value => !value)}>
          {sound ? <Volume2 size={15} /> : <VolumeX size={15} />} Sound effects <span className={`pv-switch${sound ? ' is-on' : ''}`} aria-hidden="true" />
        </button>
        <button className="profile-menu-item" role="menuitem" type="button"><Settings2 size={15} /> Settings</button>
        <button className="profile-menu-item" role="menuitem" type="button"><LogOut size={15} /> Sign out</button>
      </div>
    </div>
    <p className="pv-note">Sound uses the existing preference state, so toggling it here changes the real app sound immediately.</p>
    <div className="pv-guest-menu">
      <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded="true" aria-label="Guest options">
        <span className="avatar" aria-hidden="true"><UserRound size={15} /></span><span className="profile-trigger-name">Guest</span><ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className="profile-dropdown glass" role="menu" aria-label="Guest options">
        <button className="profile-menu-item" role="menuitem" type="button"><Settings2 size={15} /> Settings</button>
        <button className="profile-menu-item" role="menuitem" type="button"><VolumeX size={15} /> Sound off</button>
      </div>
    </div>
  </div>
}

function TypePreview() {
  return <div className="pv-page">
    <h1 className="pv-h1">Variables and data types</h1>
    <p className="pv-section">Section 2 · Working with data</p>
    <p className="pv-body">A variable is a name that refers to a value. In C you declare the type before you use the name; in Python the value carries the type. Both languages still need a clear, readable explanation.</p>
    <h2 className="pv-h2">Lesson article</h2>
    <p className="pv-article">Python does not require an explicit type declaration before assignment. <code>age = 19</code> creates an integer object and binds the name <code>age</code> to it. Reassigning <code>age = "19"</code> is allowed, but the value is now a string.</p>
    <p className="pv-meta">Metadata · 5 min read · Beginner · 6 questions</p>
    <pre className="pv-code"><code>{`name = "Anand"\nage = 19\nprint(f"{name} is {age}")`}</code></pre>
    <div className="pv-compare">
      <div>
        <h2 className="pv-h2">Inter Variable <span className="pv-tag">current · local WOFF2</span></h2>
        <p className="pv-article">Handling integer overflow requires checking the limits of the type before the operation, not after the result wraps.</p>
      </div>
      <div className="pv-system">
        <h2 className="pv-h2">System UI <span className="pv-tag">fallback comparison</span></h2>
        <p className="pv-article">Handling integer overflow requires checking the limits of the type before the operation, not after the result wraps.</p>
      </div>
    </div>
    <p className="pv-note">Geist and Manrope are not available offline in this environment, so they could not be compared honestly. Inter remains the recommendation unless the owner supplies licensed WOFF2 files.</p>
    <table className="quiet-table pv-scale"><thead><tr><th>Role</th><th>Token</th><th>Mobile / desktop</th><th>Weight</th></tr></thead>
      <tbody>{scale.map(([role, token, size, weight]) => <tr key={role}><th scope="row">{role}</th><td className="mono-figure">{token}</td><td>{size}</td><td>{weight}</td></tr>)}</tbody>
    </table>
  </div>
}

function Buttons() {
  return <div className="pv-page">
    <h1 className="pv-h1">Buttons and controls</h1>
    <h2 className="pv-h2">Variants</h2>
    <div className="pv-row">
      <button className="button primary" type="button">Continue learning</button>
      <button className="button secondary" type="button">Review mistakes</button>
      <button className="button quiet" type="button">Read lesson</button>
      <button className="button danger" type="button">Delete account</button>
      <button className="icon-button" type="button" aria-label="More options"><MoreHorizontal size={18} /></button>
    </div>
    <h2 className="pv-h2">Sizes</h2>
    <div className="pv-row pv-row-end">
      <button className="pv-btn pv-btn-sm" type="button">Small · 34</button>
      <button className="pv-btn" type="button">Default · 42</button>
      <button className="pv-btn pv-btn-lg" type="button">Large · 48</button>
    </div>
    <h2 className="pv-h2">States</h2>
    <div className="pv-row">
      <button className="button primary" type="button">Default</button>
      <button className="button primary pv-hover" type="button">Hover</button>
      <button className="button primary" type="button" disabled>Disabled</button>
      <button className="button primary pv-loading" type="button" disabled><span className="pv-spinner" aria-hidden="true" />Saving…</button>
      <button className="button secondary pv-focus" type="button">Focus visible</button>
    </div>
    <p className="pv-note">Loading keeps the original width, prevents a second submit and never scales or lifts the control.</p>
  </div>
}

function Glass() {
  const [solid, setSolid] = useState(false)
  return <div className="pv-page">
    <h1 className="pv-h1">Restrained glass surfaces</h1>
    <p className="pv-body">Glass is limited to floating surfaces: menus, popovers, selected controls and modal backdrops. It is never applied to lessons, answers, code or the dashboard itself.</p>
    <label className="pv-toggle"><input type="checkbox" checked={solid} onChange={event => setSolid(event.target.checked)} /> Solid fallback (unsupported backdrop-filter)</label>
    <div className={`pv-glass-demo${solid ? ' is-solid' : ''}`}>
      <div className="pv-glass-bg" aria-hidden="true"><span /><span /><span /><span /></div>
      <div className="pv-popover glass" role="menu" aria-label="Example menu">
        <strong>Practice options</strong>
        <button role="menuitem" type="button"><Check size={14} /> Improve weak topics</button>
        <button role="menuitem" type="button">Smart revision</button>
        <button role="menuitem" type="button">Mixed practice</button>
      </div>
      <div className="pv-toast glass" role="status"><ShieldCheck size={15} /> Progress saved on this device</div>
    </div>
    <ul className="pv-list">
      <li><strong>Blur</strong><span>10 px, with a 1 px translucent border and a solid token fallback.</span></li>
      <li><strong>Contrast</strong><span>Text never sits on the blurred layer; the surface keeps at least a 4.5:1 ratio.</span></li>
      <li><strong>Motion and cost</strong><span>No animated blur. Fixed 8-16 px blur on small surfaces only.</span></li>
      <li><strong>Forced colours</strong><span>The fallback drops translucency entirely.</span></li>
    </ul>
  </div>
}

function Courses() {
  const cTopics = languages[0].topics.length
  const cQuestions = languages[0].topics.reduce((total, topic) => total + topic.questionCount, 0)
  return <div className="pv-page">
    <div className="pv-courses-head">
      <div><h1 className="pv-h1">Learn</h1><p className="pv-body">Choose a course. Your progress is kept separately for each language.</p></div>
      <div className="pv-course-switch" role="group" aria-label="Current course">
        <button type="button" aria-pressed="true">C Programming</button>
        <button type="button" aria-pressed="false" disabled>Python Programming <span className="pv-tag">planned</span></button>
      </div>
    </div>
    <div className="pv-course-grid">
      <article className="pv-course">
        <div className="pv-course-logo pv-logo-c" aria-hidden="true">C</div>
        <div className="pv-course-copy">
          <h2 className="pv-h2">C Programming</h2>
          <p className="pv-body">Pointers, memory and the foundations every programmer benefits from.</p>
          <p className="pv-meta">{cLessons.length} lessons · {cTopics} topics · {cQuestions} questions</p>
        </div>
        <button className="button primary" type="button">Continue learning <ArrowRight size={15} /></button>
      </article>
      <article className="pv-course">
        <div className="pv-course-logo pv-logo-py" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" role="img" aria-label="Python"><path fill="#3776AB" d="M11.9 2c-2 0-3.5.5-3.5 2.5V7h4v.8H6.2C4.2 7.8 2.6 9 2.6 11.5s1.3 3.6 3.2 3.6h1.7v-2.5c0-2 1.5-3.4 3.4-3.4h3.4c1.7 0 3-1.3 3-3V4.5C17.3 2.7 15.5 2 11.9 2Zm-1.7 1.7a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6Z" /><path fill="#FFD43B" d="M12.1 22c2 0 3.5-.5 3.5-2.5V17h-4v-.8h6.2c2 0 3.6-1.2 3.6-3.7s-1.3-3.6-3.2-3.6h-1.7v2.5c0 2-1.5 3.4-3.4 3.4H9.7c-1.7 0-3 1.3-3 3v2.7c0 1.8 1.8 2.5 5.4 2.5Zm1.7-1.7a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6Z" /></svg>
        </div>
        <div className="pv-course-copy">
          <h2 className="pv-h2">Python Programming <span className="pv-tag">in development</span></h2>
          <p className="pv-body">Readable syntax, data structures and the standard library for beginners.</p>
          <p className="pv-meta">Planned: 20 lessons · 6 sections · 100 questions</p>
        </div>
        <button className="button secondary" type="button" disabled>Curriculum not published yet</button>
      </article>
    </div>
    <p className="pv-note">Python counts are the approved delivery plan, not published content. C counts come from the real curriculum.</p>
    <div className="pv-course-preview">
      <h2 className="pv-h2">Course switcher</h2>
      <button className="course-switch" type="button">C Programming <ChevronDown size={13} aria-hidden="true" /></button>
      <button className="course-switch" type="button" disabled>Python Programming <span className="pv-tag">planned</span></button>
    </div>
  </div>
}

function Lesson() {
  const [panels, setPanels] = useState(true)
  const entry = cLessons[0]
  return <div className={`lesson-workspace pv-reader${panels ? '' : ' panels-hidden'}`}>
    <nav className="lesson-index" aria-label="Lesson index" hidden={!panels}>
      <h2>Lessons</h2>
      <ol>{cLessons.slice(0, 8).map((item, index) => <li key={item.id} className={item.id === entry.id ? 'is-current' : index < 3 ? 'is-done' : ''}>
        <a href="#" onClick={event => event.preventDefault()}><span className="mono-figure">{String(index + 1).padStart(2, '0')}</span><span>{item.title}</span>{index < 3 && <Check size={13} aria-label="Complete" />}</a>
      </li>)}</ol>
    </nav>
    <article className="reading lesson-article">
      <div className="lesson-toolbar">
        <a className="text-link" href="#" onClick={event => event.preventDefault()}><ArrowLeft size={17} /> C roadmap</a>
        <button className="button quiet panel-toggle" type="button" aria-pressed={panels} onClick={() => setPanels(value => !value)}>{panels ? 'Hide side panels' : 'Show side panels'}</button>
      </div>
      <header className="page-heading reading-heading">
        <span className="meta-line">C programming · Lesson 1 of 14 · about 4 min</span>
        <h1>Introduction and syntax</h1>
        <p>Every C program starts as text. Learn how the compiler turns that text into a running program.</p>
      </header>
      <section className="reading-section">
        <h2>Comparing C and Python</h2>
        <p>Both programs print a greeting. C needs a header, a function and a format string; Python calls one function with a string.</p>
        <pre className="reading-output"><code>{`#include <stdio.h>

int main(void) {
  printf("Hello, world!\\n");
  return 0;
}`}</code></pre>
        <pre className="reading-output pv-py"><code>{`print("Hello, world!")`}</code></pre>
        <h3>What changes in Python</h3>
        <p>Indentation defines blocks instead of braces, and no explicit type declaration is required. The explanation should teach that difference instead of translating the C line word for word.</p>
        <ul className="reading-list"><li>C braces define a block; Python uses indentation.</li><li>C needs a declaration for <code>printf</code>; Python imports nothing for <code>print</code>.</li><li>String escapes behave the same in both.</li></ul>
      </section>
      <section className="reading-section">
        <h2>Learning objectives</h2>
        <ul className="objective-list">{['Identify the entry point of a C program', 'Explain what #include does', 'Compare a Python statement with its C equivalent'].map((item, index) => <li key={item}><label><input type="checkbox" defaultChecked={index === 2} /> {item}</label></li>)}</ul>
      </section>
      <nav className="reading-nav" aria-label="Lesson navigation">
        <a className="button secondary" href="#" onClick={event => event.preventDefault()}><ArrowLeft size={17} /> C roadmap</a>
        <a className="button primary" href="#" onClick={event => event.preventDefault()}>Next: Output and comments <ArrowRight size={17} /></a>
      </nav>
    </article>
    <aside className="lesson-tools" aria-label="Lesson tools" hidden={!panels}>
      <section><h2>This lesson</h2><dl className="lesson-tools-list">
        <div><dt>Position</dt><dd>1 of 14</dd></div><div><dt>Reading time</dt><dd>4 min</dd></div>
        <div><dt>Objectives</dt><dd>1 of 3</dd></div><div><dt>Status</dt><dd>In progress</dd></div>
      </dl></section>
      <section><h2>Keep learning</h2>
        <a className="aside-link" href="#" onClick={event => event.preventDefault()}><BookOpen size={15} /><span className="grow"><strong>Practice this topic</strong><span className="muted">Open the question sets</span></span><ChevronRight size={14} /></a>
      </section>
    </aside>
  </div>
}

export default function PreviewV13() {
  const params = useParams()
  const [search] = useSearchParams()
  const surface = (surfaces.find(item => item.id === params.surface)?.id ?? 'header') as Surface
  const [theme, setTheme] = useState<'light' | 'dark'>(search.get('theme') === 'dark' ? 'dark' : 'light')
  const chrome = search.get('chrome') !== '0'
  return <div className="pv" data-theme={theme}>
    {chrome && <div className="pv-bar">
      <span className="pv-bar-tag">v1.3 preview · dev only</span>
      <div className="pv-bar-group" aria-label="Preview">
        {surfaces.map(item => <Link key={item.id} className={item.id === surface ? 'is-active' : ''} to={`#/__v13/${item.id}${theme === 'dark' ? '?theme=dark' : ''}`}>{item.name}</Link>)}
      </div>
      <div className="pv-bar-group" aria-label="Theme">
        {(['light', 'dark'] as const).map(item => <button key={item} type="button" className={theme === item ? 'is-active' : ''} aria-pressed={theme === item} onClick={() => setTheme(item)}>{item}</button>)}
      </div>
      <span className="pv-bar-note">Sample content · not production</span>
    </div>}
    {surface === 'header' && <div className="pv-page pv-page-wide">
      <h1 className="pv-h1">Header refinement</h1>
      <p className="pv-body">The standalone volume and settings controls are removed. Both remain available in the menus below.</p>
      <section className="pv-card-block"><h2 className="pv-h2">Signed in</h2><Header signedIn /></section>
      <section className="pv-card-block"><h2 className="pv-h2">Guest</h2><Header signedIn={false} /></section>
      <p className="pv-note">Mobile keeps the same actions at 320 px, with the theme and menu inside the compact bar.</p>
    </div>}
    {surface === 'menu' && <div className="pv-page"><h1 className="pv-h1">Profile menu</h1><p className="pv-body">Identity first, then actions. Sound reuses the app preference.</p><ProfileMenu /></div>}
    {surface === 'type' && <TypePreview />}
    {surface === 'buttons' && <Buttons />}
    {surface === 'glass' && <Glass />}
    {surface === 'courses' && <Courses />}
    {surface === 'lesson' && <Lesson />}
  </div>
}

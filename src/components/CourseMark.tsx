/**
 * Original, dependency-free language marks. They evoke each language without
 * copying a trademarked logo, so they can ship under the project's licence.
 */
export function CourseMark({ id, size = 20, label }: { id: string; size?: number; label?: string }) {
  if (id === 'python') return <svg width={size} height={size} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
    <path fill="#f6c344" d="M11.6 2c-2 0-3.6.3-4.6.9-1.2.7-1.6 1.7-1.6 3.2v2.1h6.2v.9H3.9c-1.4 0-2.4.6-3 1.8-.7 1.4-.9 3-.9 4.6s.2 3.2.9 4.6c.6 1.2 1.6 1.8 3 1.8h2V20c0 1.5.4 2.5 1.6 3.2 1.3.7 3 1 4.6 1s3.3-.3 4.6-1c1.2-.7 1.6-1.7 1.6-3.2v-2.1h-6.2v-.9h7.7c1.4 0 2.4-.6 3-1.8.7-1.4.9-3 .9-4.6s-.2-3.2-.9-4.6c-.6-1.2-1.6-1.8-3-1.8h-2V5.9c0-1.5-.4-2.5-1.6-3.2C15 2.3 13.3 2 11.6 2Zm-1.9 1.9a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z" />
    <path fill="#4b8bbe" d="M12.4 22c2 0 3.6-.3 4.6-.9 1.2-.7 1.6-1.7 1.6-3.2v-2.1h-6.2v-.9h7.7c1.4 0 2.4-.6 3-1.8.7-1.4.9-3 .9-4.6s-.2-3.2-.9-4.6c-.6-1.2-1.6-1.8-3-1.8h-2V4c0-1.5-.4-2.5-1.6-3.2-1.3-.7-3-1-4.6-1s-3.3.3-4.6 1C5.5 1.5 5.1 2.5 5.1 4v2.1h6.2v.9H3.6c-1.4 0-2.4.6-3 1.8-.7 1.4-.9 3-.9 4.6s.2 3.2.9 4.6c.6 1.2 1.6 1.8 3 1.8h2V20c0 1.5.4 2.5 1.6 3.2 1.3.7 3 1 4.6 1Zm1.9-1.9a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z" opacity=".9" />
  </svg>
  if (id === 'c') return <svg width={size} height={size} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
    <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#283593" />
    <path fill="#fff" d="M15.8 15.6a5.6 5.6 0 0 1-8.4-4.8 5.6 5.6 0 0 1 8.4-4.8l-1.5 2.4a2.9 2.9 0 1 0 0 4.8l1.5 2.4Z" />
  </svg>
  if (id === 'java') return <svg width={size} height={size} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
    <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#e76f00" />
    <path fill="#fff" d="M7 10.5h8.2v4.7a4.1 4.1 0 0 1-8.2 0v-4.7Zm8.2 1h1.3a2.1 2.1 0 0 1 0 4.2h-1.3" />
    <path fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" d="M8.7 8.2c-.9-.9.7-1.5 0-2.8M11.9 8.2c-.9-.9.7-1.5 0-2.8" />
  </svg>
  return <span aria-hidden="true">{id.slice(0, 2).toUpperCase()}</span>
}

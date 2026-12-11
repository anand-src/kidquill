import { memo, useEffect, useState } from 'react'

// Register a grammar only for shipped courses; unknown languages render as a
// plain code block instead of loading an unused bundle.
const grammars = {
  c: () => import('shiki/langs/c.mjs'),
  python: () => import('shiki/langs/python.mjs'),
}
const highlighters = new Map<string, ReturnType<typeof loadHighlighter>>()
async function loadHighlighter(language: keyof typeof grammars) {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, { default: grammar }, { default: theme }] =
    await Promise.all([import('shiki/core'), import('shiki/engine/javascript'), grammars[language](), import('shiki/themes/github-dark.mjs')])
  return createHighlighterCore({ langs: [grammar], themes: [theme], engine: createJavaScriptRegexEngine() })
}
export const CodeBlock = memo(function CodeBlock({ code, language, label }: { code: string; language: string; label?: string }) {
  const [highlight, setHighlight] = useState<{ code: string; language: string; html: string }>()
  const [copied, setCopied] = useState('')
  useEffect(() => {
    if (!Object.hasOwn(grammars, language)) return
    let current = true
    const highlighter = highlighters.get(language) ?? loadHighlighter(language as keyof typeof grammars)
    highlighters.set(language, highlighter)
    void highlighter.then(value => {
      if (current) setHighlight({ code, language, html: value.codeToHtml(code, {
        lang: language, theme: 'github-dark',
        transformers: [{ pre(node) { delete node.properties.tabindex; delete node.properties.tabIndex } }],
      }) })
    }).catch(() => {})
    return () => { current = false }
  }, [code, language])
  return <div className="code-panel"><div className="code-label">{label ?? `${language.toUpperCase()} SOURCE`}
    {typeof navigator !== 'undefined' && navigator.clipboard && <button className="code-copy" type="button"
      onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied('Copied')).catch(() => setCopied('Copy failed'))}>
      <span aria-live="polite">{copied || 'Copy code'}</span></button>}
  </div>
    <div className="code-scroll" tabIndex={0} role="region" aria-label={label ?? 'Code snippet'}>
      {highlight?.code === code && highlight.language === language ? <div dangerouslySetInnerHTML={{ __html: highlight.html }} /> : <pre><code>{code}</code></pre>}
    </div>
  </div>
})

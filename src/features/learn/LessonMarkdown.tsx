import { CodeBlock } from '../../components/CodeBlock'

function inline(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={index}>{part.slice(1,-1)}</code>
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={index}>{part.slice(2,-2)}</strong>
    return part
  })
}

// Render a bounded Markdown subset as React elements. Raw HTML and link syntax
// remain text; code blocks never produce executable DOM.
export function LessonMarkdown({ markdown, language }: { markdown: string; language: string }) {
  const blocks = markdown.replaceAll('\r\n','\n').split(/^```([a-z0-9+-]*)[ \t]*\n([\s\S]*?)^```[ \t]*(?:\n|$)/gim)
  return <div className="reading-section">{blocks.map((block, index) => {
    if (index % 3 === 1) return null
    if (index % 3 === 2) return <CodeBlock key={index} code={block.replace(/\n$/, '')} language={blocks[index - 1] || language} />
    return block.trim().split(/\n[ \t]*\n/).filter(Boolean).map((paragraph, paragraphIndex) => {
      const key = `${index}/${paragraphIndex}`
      const lines = paragraph.split('\n')
      if (lines.every(line => /^[-*] /.test(line))) return <ul className="reading-list" key={key}>
        {lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.slice(2))}</li>)}
      </ul>
      if (lines.length === 1 && /^#{1,6} /.test(paragraph)) return <h3 key={key}>{inline(paragraph.replace(/^#+ /, ''))}</h3>
      return <p key={key}>{inline(paragraph)}</p>
    })
  })}</div>
}

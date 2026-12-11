export function download(content: unknown, name: string, type = 'application/json') {
  const body = typeof content === 'string' ? content : JSON.stringify(content, null, 2)
  const blob = content instanceof Blob ? content : new Blob([body], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
